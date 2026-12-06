// Local stand-in for the model, so the app runs end to end with no gateway and no credits.
// It quotes whole sentences from the notes, so its receipts always pass the check.
// It also adds one invented win, to show the check dropping it.
export const fakeModelFetch = (async (_url: string, init: RequestInit) => {
  const body = JSON.parse(String(init.body)) as { messages: { content: string }[] };
  const notes = body.messages[0].content.split("<<<NOTES\n")[1]?.split("\nNOTES>>>")[0] ?? "";
  const sentences = notes.split(/(?<=[.!?])\s+|\n+/).map((s) => s.trim().replace(/[.!?]$/, "")).filter((s) => s.split(" ").length >= 5);
  const pick = sentences.slice(0, 6);
  const half = Math.ceil(pick.length / 2);
  const win = (s: string) => ({ claim: `I ${s.charAt(0).toLowerCase()}${s.slice(1)}.`, impact: "", receipts: [s] });
  const review = {
    headline: "A year of steady, visible work",
    themes: [
      { title: "Early in the year", wins: pick.slice(0, half).map(win) },
      { title: "Later in the year", wins: [...pick.slice(half).map(win), { claim: "I tripled revenue.", impact: "", receipts: ["revenue tripled under my lead"] }] },
    ],
    growth: ["Writing things down as I go."],
    nextYear: ["Keep notes every week."],
  };
  await new Promise((r) => setTimeout(r, 1200));
  return new Response(JSON.stringify({ content: [{ type: "text", text: JSON.stringify(review) }] }));
}) as unknown as typeof fetch;
