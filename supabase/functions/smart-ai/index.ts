// OPTIONAL: upgrades Smart Analysis from built-in analysis to a real Claude AI.
// Deploy: supabase functions deploy smart-ai ; supabase secrets set ANTHROPIC_API_KEY=sk-ant-...
// Then in site/config.js add:  aiUrl: "https://woagwogqsagtkkthuvhg.supabase.co/functions/v1/smart-ai"
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, apikey, content-type" };
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const { question, digest, history } = await req.json();
  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "x-api-key": Deno.env.get("ANTHROPIC_API_KEY")!, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({
      model: "claude-sonnet-5-5", max_tokens: 700,
      system: "You are the business analyst for CATTLEMAN, a Zambian Western wear shop. Currency is ZMW. Answer only from the DATA given, in short plain language with concrete numbers and clear next steps. If data is missing, say so. Use **bold** for key figures.",
      messages: [...(history || []).map((m: any) => ({ role: m.r === "u" ? "user" : "assistant", content: m.t })), { role: "user", content: `DATA:\n${JSON.stringify(digest)}\n\nQUESTION: ${question}` }],
    }),
  });
  const j = await r.json();
  return new Response(JSON.stringify({ answer: j.content?.[0]?.text || "" }), { headers: { ...cors, "content-type": "application/json" } });
});
