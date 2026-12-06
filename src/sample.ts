// "Try a sample year": a made-up person's notes and the review they produce.
// Shown without any AI call, so visitors and judges see the whole flow at zero credit cost.
// A unit test runs this review through the same receipts check as live reviews.
import type { Review } from "../netlify/lib/receipts.ts";

export const SAMPLE_ROLE = "Product designer at a small travel startup";

export const SAMPLE_NOTES = `January: took over the booking flow redesign after Sam left. Spent two weeks just watching session recordings.
Found that 1 in 3 people gave up on the dates screen. Rebuilt it as a single calendar with prices on each day.
March: new booking flow shipped. Drop-off on the dates screen went from 33% to 12% in the first month.
Ran our first proper usability tests, 8 people over Zoom. Wrote a one-page guide so anyone on the team can run one.
May was rough. The rebrand slipped twice and I said yes to too much. Learned to ask "what do we drop?" before saying yes.
June: paired with Lena from support every Friday. We fixed 14 small annoyances from her ticket list.
Support tickets about payment errors fell by about half after we rewrote the error messages in plain words.
August: started the design system. Moved buttons, inputs and colours into one Figma library with the devs.
Front-end now builds new screens from the library. Lena said the app "finally feels like one product".
October: mentored our intern Ade. She shipped the saved-trips screen on her own by November.
Gave a talk at the local UX meetup about the dates screen, about 60 people.
Next year I want to get dark mode done, run usability tests every month, and learn enough SQL to pull my own numbers.`;

export const SAMPLE_REVIEW: Review = {
  headline: "I made booking easier, built shared foundations, and helped others grow.",
  themes: [
    {
      title: "Made booking easier",
      wins: [
        {
          claim: "I redesigned the booking dates screen as one calendar with prices on each day.",
          impact: "Drop-off on that screen fell from 33% to 12% in the first month.",
          receipts: ["Found that 1 in 3 people gave up on the dates screen", "Drop-off on the dates screen went from 33% to 12% in the first month"],
        },
        {
          claim: "I rewrote payment error messages in plain words.",
          impact: "Payment error tickets fell by about half.",
          receipts: ["Support tickets about payment errors fell by about half after we rewrote the error messages in plain words"],
        },
      ],
    },
    {
      title: "Built shared foundations",
      wins: [
        {
          claim: "I started our design system with the developers.",
          impact: "New screens are now built from one shared library.",
          receipts: ["Moved buttons, inputs and colours into one Figma library with the devs", "Front-end now builds new screens from the library"],
        },
        {
          claim: "I set up usability testing and made it easy for anyone to run.",
          impact: "",
          receipts: ["Ran our first proper usability tests, 8 people over Zoom", "Wrote a one-page guide so anyone on the team can run one"],
        },
      ],
    },
    {
      title: "Helped others grow",
      wins: [
        {
          claim: "I paired with support every week to fix small problems.",
          impact: "We fixed 14 small annoyances from the support ticket list.",
          receipts: ["paired with Lena from support every Friday", "We fixed 14 small annoyances from her ticket list"],
        },
        {
          claim: "I mentored our intern until she shipped a screen on her own.",
          impact: "",
          receipts: ["She shipped the saved-trips screen on her own by November"],
        },
        {
          claim: "I shared our work at a local meetup.",
          impact: "",
          receipts: ["Gave a talk at the local UX meetup about the dates screen, about 60 people"],
        },
      ],
    },
  ],
  growth: ["Asking what to drop before saying yes to more work.", "Running usability tests and teaching others to run them."],
  nextYear: ["Ship dark mode.", "Run usability tests every month.", "Learn enough SQL to pull my own numbers."],
};
