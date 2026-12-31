const ALLOWED_ORIGIN = "https://jatothnithin162-eng.github.io";
const corsHeaders = {
  "Access-Control-Allow-Origin": ALLOWED_ORIGIN,
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Access-Control-Max-Age": "86400",
  "Content-Type": "application/json; charset=utf-8",
  "Vary": "Origin"
};

function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: corsHeaders });
}

async function askGemini(env, model, system, userText, maxOutputTokens = 8192) {
  const url = "https://generativelanguage.googleapis.com/v1beta/models/" +
    encodeURIComponent(model) + ":generateContent?key=" +
    encodeURIComponent(env.GEMINI_API_KEY);
  const retryable = new Set([429, 500, 502, 503, 504]);
  let lastError;
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: system }] },
          contents: [{ role: "user", parts: Array.isArray(userText) ? userText : [{ text: userText }] }],
          generationConfig: { temperature: 0.25, maxOutputTokens }
        })
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        const error = new Error(data?.error?.message || "Gemini request failed (HTTP " + response.status + ").");
        error.status = response.status;
        if (!retryable.has(response.status) || attempt === 3) throw error;
        lastError = error;
      } else {
        const text = (data?.candidates?.[0]?.content?.parts || [])
          .map(part => part.text || "").join("").trim();
        if (!text) throw new Error("Gemini returned an empty response.");
        return text;
      }
    } catch (error) {
      lastError = error;
      if (error.status && !retryable.has(error.status)) throw error;
      if (attempt === 3) throw error;
    }
    // Retry transient Gemini overload/rate-limit/server errors with bounded backoff.
    await new Promise(resolve => setTimeout(resolve, 1000 * (2 ** attempt)));
  }
  throw lastError || new Error("Gemini request failed after retries.");
}

function cleanCode(text) {
  return text
    .replace(/^\u0060\u0060\u0060(?:html)?\s*/i, "")
    .replace(/\s*\u0060\u0060\u0060\s*$/, "")
    .trim();
}


function jobCors(request) {
  const origin = request.headers.get("Origin") || "";
  if (origin && origin !== ALLOWED_ORIGIN) return null;
  return corsHeaders;
}

export class AlexJobStore {
  constructor(state, env) { this.state = state; this.env = env; }

  async fetch(request) {
    const url = new URL(request.url);
    const path = url.pathname;
    if (request.method === "OPTIONS") return new Response(null,{status:204,headers:corsHeaders});
    if (path === "/create" && request.method === "POST") {
      const body = await request.json();
      const job = {
        id: body.id, accessKey: body.accessKey, prompt: body.prompt,
        projectType: body.projectType || "Website", output: body.output || "HTML, CSS and JavaScript",
        skillLevel: body.skillLevel || "Beginner", status: "queued", stage: "queued",
        progress: 0, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString()
      };
      await this.state.storage.put("job", job);
      await this.state.storage.setAlarm(Date.now() + 100);
      return json({ok:true,id:job.id,status:job.status});
    }
    const auth = (request.headers.get("Authorization") || "").replace(/^Bearer\s+/i,"");
    let job = await this.state.storage.get("job");
    if (!job || !auth || auth !== job.accessKey) return json({error:"Job not found or access denied."},404);
    if (path === "/status" && request.method === "GET") {
      const {accessKey,...safe}=job;
      return json(safe);
    }
    if (path === "/pause" && request.method === "POST") {
      const body = await request.json().catch(()=>({}));
      const minutes = Math.min(30,Math.max(20,Number(body.minutes)||20));
      job.pauseAt = Date.now() + minutes*60*1000;
      job.updatedAt = new Date().toISOString();
      await this.state.storage.put("job",job);
      await this.state.storage.setAlarm(Date.now() + 100);
      return json({ok:true,pauseAt:job.pauseAt,minutes});
    }
    if (path === "/resume" && request.method === "POST") {
      if (job.status === "completed") return json({error:"This build is already complete."},409);
      job.pauseAt = null;
      job.status = "queued";
      job.updatedAt = new Date().toISOString();
      await this.state.storage.put("job",job);
      await this.state.storage.setAlarm(Date.now()+100);
      return json({ok:true,status:job.status});
    }
    if (path === "/stop" && request.method === "POST") {
      job.status = "paused";
      job.pauseAt = null;
      job.stage = job.stage || "paused";
      job.updatedAt = new Date().toISOString();
      await this.state.storage.put("job",job);
      await this.state.storage.deleteAlarm();
      return json({ok:true,status:job.status});
    }
    return json({error:"Unknown job action."},404);
  }

  async alarm() {
    let job = await this.state.storage.get("job");
    if (!job || ["completed","failed","paused"].includes(job.status)) return;
    if (job.pauseAt && Date.now() >= job.pauseAt) {
      job.status = "paused";
      job.pauseReason = "background allowance ended";
      job.updatedAt = new Date().toISOString();
      await this.state.storage.put("job",job);
      return;
    }
    job.status = "running";
    job.updatedAt = new Date().toISOString();
    await this.state.storage.put("job",job);
    const model = this.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
    try {
      if (job.stage === "queued") {
        job.stage = "planning";
        await this.state.storage.put("job",job);
        job.brief = await askGemini(this.env,model,
          "You are Alex Planner Agent, a senior product architect. Create a concise actionable implementation brief with user goals, screens, interactions, responsive design, accessibility and technical constraints. Do not write code.",
          "Project type: "+job.projectType+"\nOutput: "+job.output+"\nSkill level: "+job.skillLevel+"\nRequest:\n"+job.prompt,1800);
        job.progress = 25;
        job.stage = "building";
      } else if (job.stage === "building") {
        job.draft = await askGemini(this.env,model,
          "You are Alex Builder Agent, a senior frontend engineer. Return one complete runnable HTML document with inline CSS and JavaScript, no Markdown fences. Make it responsive, accessible, polished and interactive. Never pretend unconfigured services are live.",
          "Project type: "+job.projectType+"\nOutput: "+job.output+"\nImplementation brief:\n"+job.brief,8192);
        job.progress = 65;
        job.stage = "reviewing";
      } else if (job.stage === "reviewing") {
        const reviewed = await askGemini(this.env,model,
          "You are Alex Reviewer Agent. Correct obvious syntax, JavaScript, usability, responsiveness and accessibility issues. Return only the complete corrected HTML document, no Markdown fences.",
          "User request:\n"+job.prompt+"\n\nDraft HTML:\n"+cleanCode(job.draft),8192);
        const code = cleanCode(reviewed);
        if (!/^<!doctype html|^<html/i.test(code)) throw new Error("Reviewer did not return a complete HTML document.");
        job.code = code;
        job.progress = 100;
        job.status = "completed";
        job.stage = "completed";
        job.completedAt = new Date().toISOString();
      } else {
        throw new Error("Unknown saved build stage.");
      }
      job.updatedAt = new Date().toISOString();
      await this.state.storage.put("job",job);
      if (job.status !== "completed") await this.state.storage.setAlarm(Date.now()+1000);
    } catch (error) {
      job.status = "failed";
      job.error = String(error?.message || "Build stage failed.").slice(0,500);
      job.updatedAt = new Date().toISOString();
      await this.state.storage.put("job",job);
    }
  }
}

export default {
  async fetch(request, env, ctx) {
    const origin = request.headers.get("Origin") || "";
    if (origin && origin !== ALLOWED_ORIGIN) {
      return json({ error: "Origin not allowed." }, 403);
    }
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders });
    }
    const jobMatch = new URL(request.url).pathname.match(/^\/jobs\/([a-f0-9-]+)(?:\/(pause|resume|stop))?$/i);
    if (jobMatch) {
      if (!env.ALEX_JOBS) return json({error:"Persistent job storage is not configured. Add the ALEX_JOBS Durable Object binding and deploy the Worker."},503);
      const id=jobMatch[1], action=jobMatch[2] || "status";
      const stub=env.ALEX_JOBS.get(env.ALEX_JOBS.idFromName(id));
      return stub.fetch("https://alex-job/"+(action==="status"?"status":action),{
        method:request.method,
        headers:{"Authorization":request.headers.get("Authorization")||"","Content-Type":"application/json"},
        body:request.method==="POST"?await request.text():undefined
      });
    }
    if (request.method === "POST") {
      const body=await request.clone().json().catch(()=>null);
      if (body?.mode === "job_start") {
        if (!env.ALEX_JOBS) return json({error:"Persistent job storage is not configured. Add the ALEX_JOBS Durable Object binding and deploy the Worker."},503);
        const prompt=String(body.prompt||"").trim();
        if (!prompt) return json({error:"Add a project description first."},400);
        if (prompt.length>36000) return json({error:"Prompt is too long. Keep it under 36,000 characters."},413);
        const id=crypto.randomUUID();
        const bytes=crypto.getRandomValues(new Uint8Array(32));
        const accessKey=Array.from(bytes,b=>b.toString(16).padStart(2,"0")).join("");
        const stub=env.ALEX_JOBS.get(env.ALEX_JOBS.idFromName(id));
        const created=await stub.fetch("https://alex-job/create",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({id,accessKey,prompt,projectType:body.projectType,output:body.output,skillLevel:body.skillLevel})});
        if (!created.ok) return json({error:"Could not create the saved build job."},502);
        return json({jobId:id,accessKey,status:"queued",message:"Build saved in Cloudflare and queued for background processing."},202);
      }
    }
    if (request.method === "GET") {
      return json({
        status: "Alex AI backend is online.",
        service: "alex-ai-backend",
        workflow: ["Planner Agent", "Builder Agent", "Reviewer Agent"],
        model: env.GEMINI_MODEL || "gemini-3.5-flash-lite"
      });
    }
    if (request.method !== "POST") {
      return json({ error: "Use POST for generation." }, 405);
    }
    if (!env.GEMINI_API_KEY) {
      return json({ error: "Backend is missing its GEMINI_API_KEY secret." }, 503);
    }

    try {
      const body = await request.json();
      if (body.mode === "blueprint_url" || body.mode === "blueprint") {
        const urlText = String(body.url || "").trim();
        const idea = String(body.idea || "").trim();
        const projectName = String(body.projectName || "Website blueprint").slice(0,120);
        const projectType = String(body.projectType || "Website").slice(0,80);
        const scale = String(body.scale || "MVP").slice(0,80);
        const platform = String(body.platform || "Web").slice(0,80);
        let sourceText = "";
        let sourceUrl = "";
        if (urlText) {
          let parsed;
        try { parsed = JSON.parse(reviewed); }
        catch { return json({error:"Multi-file reviewer returned invalid JSON. Try generating again."},502); }
        const files = parsed && parsed.files && typeof parsed.files === "object" ? parsed.files : null;
        if (!files || !files["index.html"] || !files["styles.css"] || !files["app.js"]) {
          return json({error:"Multi-file project must include index.html, styles.css and app.js."},502);
        }
        const cleanFiles = {};
        for (const [name, value] of Object.entries(files)) {
          if (!/^[a-zA-Z0-9._/-]{1,100}$/.test(name) || name.includes("..") || typeof value !== "string" || value.length > 250000) {
            return json({error:"The generated project contains an invalid file path or oversized file."},502);
          }
          cleanFiles[name] = value;
        }
        if (Object.keys(cleanFiles).length > 20) return json({error:"Multi-file project exceeds the 20-file limit."},502);
        return json({files:cleanFiles, model, projectType, agents:[
          {name:"Planner Agent",status:"completed"},
          {name:"Builder Agent",status:"completed"},
          {name:"Reviewer Agent",status:"completed"}
        ], note:"Multi-file browser project generated. Files are stored in this browser's project workspace; npm/React builds and native APK builds are not included."});
      }

      const brief = await askGemini(
        env, model,
        "You are Alex Planner Agent, a senior product architect. Convert the user's request into a concise, actionable implementation brief. Include user goals, screens, core interactions, visual direction, accessibility, responsive behavior, and technical constraints. For game requests, specify a playable browser game loop, controls, scoring or objectives, and restart behavior. Do not write code. Do not claim external services are configured.",
        "Project type: " + projectType + "\nOutput preference: " + output +
        "\nSkill level: " + skillLevel + "\nUser request:\n" + prompt,
        1800
      );

      const draft = await askGemini(
        env, model,
        "You are Alex Builder Agent, a senior frontend engineer. Build the requested first working version from the implementation brief. Return only one complete runnable HTML document with inline CSS and JavaScript, no Markdown fences. Make it responsive, accessible, polished and interactive. For game projects, implement an actual playable browser prototype with controls, game state, objectives and restart. For app requests, build a web-app prototype unless native tooling is explicitly available. Never pretend a database, authentication, payment, publishing, multiplayer server, or external integration is live unless credentials and services are actually connected. Use clearly labeled demo data for unconfigured services.",
        "Project type: " + projectType + "\nOutput preference: " + output +
        "\nImplementation brief:\n" + brief,
        8192
      );

      const reviewed = await askGemini(
        env, model,
        "You are Alex Reviewer Agent, a careful senior code reviewer and repair engineer. Review the supplied HTML for obvious syntax issues, missing closing tags, broken JavaScript, unusable controls, responsiveness and accessibility. Return the corrected complete runnable HTML document only, without Markdown fences or commentary. Preserve the requested features and do not add claims that external services are connected.",
        "User request:\n" + prompt + "\n\nDraft HTML to review:\n" + cleanCode(draft),
        8192
      );

      const code = cleanCode(reviewed);
      if (!/^<!doctype html|^<html/i.test(code)) {
        return json({ error: "Reviewer did not return a complete HTML document. Try a more focused prompt." }, 502);
      }

      return json({
        code,
        model,
        projectType,
        agents: [
          { name: "Planner Agent", status: "completed" },
          { name: "Builder Agent", status: "completed" },
          { name: "Reviewer Agent", status: "completed" }
        ],
        note: "This is a three-agent, single-HTML prototype pipeline. Multi-file frameworks, native mobile builds, production game engines, cloud storage, publishing and user-specific quotas are not included yet."
      });
    } catch (error) {
      const status = error.status === 429 ? 429 : 502;
      return json({ error: error?.message || "Unexpected backend error." }, status);
    }
  }
};
