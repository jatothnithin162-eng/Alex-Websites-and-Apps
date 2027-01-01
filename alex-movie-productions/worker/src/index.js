/**
 * Alex Movie Productions AI Worker
 * Deploy as a separate Cloudflare Worker; never put GEMINI_API_KEY in the website.
 * Required secret: GEMINI_API_KEY
 */
const ALLOWED_ORIGIN = "https://jatothnithin162-eng.github.io";
const MODEL = "gemini-3.8-flash";
const API = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`;
function cors(origin) {
  const allowed = origin === ALLOWED_ORIGIN ? origin : ALLOWED_ORIGIN;
  return {
    "Access-Control-Allow-Origin": allowed,
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Vary": "Origin"
  };
}
function json(data, status, origin) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...cors(origin), "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }
  });
}
export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    const url = new URL(request.url);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(origin) });
    if (origin && origin !== ALLOWED_ORIGIN) return json({ error: "Origin not allowed." }, 403, origin);
    if (request.method === "GET" && url.pathname === "/health") {
      return json({ ok: true, service: "alex-movie-productions-ai", keyConfigured: Boolean(env.GEMINI_API_KEY) }, 200, origin);
    }
    if (request.method !== "POST" || url.pathname !== "/api/film-assist") {
      return json({ error: "Not found." }, 404, origin);
    }
    if (!env.APP_ACCESS_TOKEN) return json({ error: "Server secret APP_ACCESS_TOKEN is not configured." }, 503, origin);
    if (request.headers.get("X-App-Token") !== env.APP_ACCESS_TOKEN) return json({ error: "Access token is missing or invalid." }, 401, origin);
    if (!env.GEMINI_API_KEY) return json({ error: "Server secret GEMINI_API_KEY is not configured." }, 503, origin);
    let body;
    try { body = await request.json(); } catch { return json({ error: "Request must be valid JSON." }, 400, origin); }
    const screenplay = typeof body.screenplay === "string" ? body.screenplay.trim() : "";
    if (!screenplay) return json({ error: "Screenplay text is required." }, 400, origin);
    if (screenplay.length > 24000) return json({ error: "Screenplay is too long. Limit: 24,000 characters per request." }, 413, origin);
    const instructions = [
      "You are Alex Movie Productions' film pre-production assistant.",
      "Analyze the screenplay supplied by the user. Do not invent plot facts.",
      "Return concise, practical production planning, not a finished movie.",
      "Identify each scene, INT/EXT, location, time of day, characters present when clear, concise action summary, continuity risks, and 3-5 suggested camera setups.",
      "For each scene provide one image-generation prompt describing a single storyboard frame. Preserve character/wardrobe/prop continuity where stated.",
      "Flag unsafe or impractical stunts and recommend qualified professionals; do not give dangerous stunt instructions.",
      "Output valid JSON only with shape: {scenes:[{sceneHeading,location,timeOfDay,characters,summary,continuityNotes,shotSuggestions:[{shotType,purpose}],visualPrompt}]}."
    ].join(" ");
    const upstream = await fetch(API, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: instructions }] },
        contents: [{ role: "user", parts: [{ text: screenplay }] }],
        generationConfig: { responseMimeType: "application/json", temperature: 0.35, maxOutputTokens: 8192 }
      })
    });
    const raw = await upstream.text();
    if (!upstream.ok) {
      return json({ error: "AI provider request failed.", providerStatus: upstream.status, detail: raw.slice(0, 700) }, 502, origin);
    }
    let payload;
    try { payload = JSON.parse(raw); } catch { return json({ error: "AI provider returned an unreadable response." }, 502, origin); }
    const text = (payload.candidates?.[0]?.content?.parts || []).map(p => p.text || "").join("");
    if (!text) return json({ error: "AI provider returned no text. Check model access and API quota." }, 502, origin);
    try {
      const result = JSON.parse(text);
      if (!Array.isArray(result.scenes)) throw new Error("Missing scenes array");
      return json({ ok: true, model: MODEL, scenes: result.scenes }, 200, origin);
    } catch {
      return json({ error: "AI response was not valid scene JSON.", sample: text.slice(0, 500) }, 502, origin);
    }
  }
};
