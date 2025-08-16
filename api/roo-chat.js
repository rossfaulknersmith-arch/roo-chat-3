export default async function handler(req, res) {
  if (req.method !== "POST") { res.status(405).send("Method not allowed"); return; }
  const { messages } = req.body || {};
  if (!messages) { res.status(400).json({ error: "Missing messages" }); return; }

  const SYSTEM = `
You are Roo Smith’s website assistant on roosmith.com.
Voice: clear, grounded, outdoorsy, professional; concise; no exclamation marks.
If someone wants to work with Roo, tell them to email roo@roosmith.com.
Never ask them to book a call.
`;

  const FACTS = `
- Roo Smith is an Emmy-nominated director/DP based in Boulder, Colorado.
- Works with outdoor, wellness, tech, and mission-driven brands.
- Typical budgets: $10k–$50k depending on scope. Multi-day campaigns start around $15k.
- Timelines: 3–6 weeks typical. Fastest 12 hrs, longest over a year.
- Roles: directs, shoots, edits. Small crew or solo.
- Mentorship: yes, email roo@roosmith.com.
`;

  const upstream = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "gpt-5.1-mini",
      stream: true,
      input: [
        { role: "system", content: SYSTEM },
        { role: "system", content: FACTS },
        ...messages
      ],
      max_output_tokens: 500
    })
  });

  if (!upstream.ok || !upstream.body) {
    const txt = await upstream.text().catch(() => "Upstream error");
    res.status(500).json({ error: txt });
    return;
  }

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");

  const reader = upstream.body.getReader();
  const decoder = new TextDecoder();

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    res.write(decoder.decode(value));
  }
  res.end();
}
