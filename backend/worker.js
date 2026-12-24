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
  const response = await fetch(
    "https://generativelanguage.googleapis.com/v1beta/models/" +
      encodeURIComponent(model) + ":generateContent?key=" +
      encodeURIComponent(env.GEMINI_API_KEY),
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: "user", parts: Array.isArray(userText) ? userText : [{ text: userText }] }],
        generationConfig: { temperature: 0.25, maxOutputTokens }
      })
    }
  );
  const data = await response.json();
  if (!response.ok) {
    const message = data?.error?.message || "Gemini request failed.";
    const error = new Error(message);
    error.status = response.status;
    throw error;
  }
  const text = (data?.candidates?.[0]?.content?.parts || [])
    .map(part => part.text || "").join("").trim();
  if (!text) throw new Error("Gemini returned an empty response.");
  return text;
}

function cleanCode(text) {
  return text
    .replace(/^\u0060\u0060\u0060(?:html)?\s*/i, "")
    .replace(/\s*\u0060\u0060\u0060\s*$/, "")
    .trim();
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    if (origin && origin !== ALLOWED_ORIGIN) {
      return json({ error: "Origin not allowed." }, 403);
    }
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders });
    }
    if (request.method === "GET") {
      return json({
        status: "Alex AI backend is online.",
        service: "alex-ai-backend",
        workflow: ["Planner Agent", "Builder Agent", "Reviewer Agent"],
        model: env.GEMINI_MODEL || "gemini-2.5-flash"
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
      if (body.mode === "chat") {
        const message = String(body.message || "").trim();
        if (!message) return json({ error: "Write or speak a message first." }, 400);
        if (message.length > 12000) return json({ error: "Message is too long." }, 413);
        const language = String(body.language || "en-IN");
        const history = Array.isArray(body.history) ? body.history.slice(-16) : [];
        const parts = [];
        for (const item of history) {
          if (!item || !["user", "assistant"].includes(item.role)) continue;
          const content = String(item.text || "").slice(0, 5000);
          if (content) parts.push({ role: item.role === "assistant" ? "model" : "user", parts: [{ text: content }] });
        }
        const userParts = [{ text: message }];
        if (typeof body.screenImage === "string" && body.screenImage.length < 1800000) {
          userParts.push({ inlineData: { mimeType: "image/jpeg", data: body.screenImage } });
        }
        const languageNames = { "en-IN":"English", "te-IN":"Telugu", "hi-IN":"Hindi", "bn-IN":"Bengali", "ta-IN":"Tamil", "kn-IN":"Kannada", "ml-IN":"Malayalam", "mr-IN":"Marathi", "gu-IN":"Gujarati", "pa-IN":"Punjabi", "ur-IN":"Urdu", "or-IN":"Odia", "as-IN":"Assamese", "ne-NP":"Nepali", "sa-IN":"Sanskrit", "sat-IN":"Santali", "lmn-IN":"Lambadi / Banjara" };
        const conversationText = parts.map(p => (p.role === "model" ? "Alex: " : "User: ") + p.parts.map(x => x.text || "").join(" ")).join("\n");
        const chatParts = [{ text: conversationText + "\nUser: " + message }, ...userParts.slice(1)];
        const reply = await askGemini(
          env, env.GEMINI_MODEL || "gemini-2.5-flash",
          "You are Alex, the live AI build partner inside Screen Sharing in Alex Websites and Apps. Reply in " + (languageNames[language] || "the user's language") + ". Help the user discuss, plan, design, debug and build websites, apps and games. Remember the conversation context provided. Be direct, practical and conversational. When asked for technical details, provide complete actionable steps and code snippets for HTML, CSS, JavaScript, APIs, backend and deployment. Never claim a project was deployed or an API key was created. Never ask for or expose secret API keys; explain that provider keys must be stored as server-side secrets. If an image is attached, inspect the visible screen and guide the user based on it.",
          chatParts,
          2200
        );
        return json({ reply, mode: "chat" });
      }
      const prompt = String(body.prompt || "").trim();
      const projectType = String(body.projectType || "Website").trim();
      const output = String(body.output || "HTML, CSS and JavaScript").trim();
      const skillLevel = String(body.skillLevel || "Beginner").trim();

      if (!prompt) return json({ error: "Add a project description first." }, 400);
      if (prompt.length > 18000) {
        return json({ error: "Prompt is too long. Keep it under 18,000 characters." }, 413);
      }

      const model = env.GEMINI_MODEL || "gemini-2.5-flash";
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
