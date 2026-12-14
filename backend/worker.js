const corsHeaders = {
  "Access-Control-Allow-Origin": "https://jatothnithin162-eng.github.io",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Content-Type": "application/json; charset=utf-8"
};

function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: corsHeaders });
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    if (origin && origin !== "https://jatothnithin162-eng.github.io") {
      return json({ error: "Origin not allowed." }, 403);
    }
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders });
    }
    if (request.method === "GET") {
      return json({ status: "Alex AI backend is online." });
    }
    if (request.method !== "POST") {
      return json({ error: "Use POST for generation." }, 405);
    }
    if (!env.GEMINI_API_KEY) {
      return json({ error: "Backend is missing its GEMINI_API_KEY secret." }, 503);
    }

    try {
      const body = await request.json();
      const prompt = String(body.prompt || "").trim();
      const projectType = String(body.projectType || "Website");
      const output = String(body.output || "HTML, CSS and JavaScript");
      if (!prompt) return json({ error: "Add a project description first." }, 400);
      if (prompt.length > 18000) return json({ error: "Prompt is too long. Keep it under 18,000 characters." }, 413);

      const model = env.GEMINI_MODEL || "gemini-2.5-flash";
      const system = "You are Alex, a senior product engineer. Build a polished, responsive, accessible, production-minded first version. Return only complete runnable HTML with inline CSS and JavaScript, without Markdown fences. Use realistic interactions and sample data where backend services are not configured. Do not claim a real payment, login, database, or external integration works unless it is actually implemented. Clearly label demo-only behavior in the UI. Avoid cartoon styling; use professional product design. The requested output preference is: " + output + ".";
      const response = await fetch("https://generativelanguage.googleapis.com/v1beta/models/" + encodeURIComponent(model) + ":generateContent?key=" + encodeURIComponent(env.GEMINI_API_KEY), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: system }] },
          contents: [{ role: "user", parts: [{ text: "Project type: " + projectType + "\nRequirements:\n" + prompt }] }],
          generationConfig: { temperature: 0.35, maxOutputTokens: 8192 }
        })
      });
      const data = await response.json();
      if (!response.ok) {
        const message = data?.error?.message || "Gemini request failed.";
        return json({ error: message }, response.status === 429 ? 429 : 502);
      }
      const code = (data?.candidates?.[0]?.content?.parts || []).map(part => part.text || "").join("").trim();
      if (!code) return json({ error: "Gemini returned no project code. Try a shorter prompt." }, 502);
      const cleaned = code.replace(/^\u0060\u0060\u0060(?:html)?\s*/i, "").replace(/\s*\u0060\u0060\u0060\s*$/, "");
      return json({ code: cleaned, model, projectType });
    } catch (error) {
      return json({ error: error?.message || "Unexpected backend error." }, 500);
    }
  }
};