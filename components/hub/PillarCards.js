import Link from "next/link";
import StatusPill from "./StatusPill";
import SampleRamsButton from "./SampleRamsButton";

const CARDS = [
  {
    href: "/runs",
    pill: "Beta board",
    tone: "live",
    title: "Ramsforge Runs",
    body: "Need plaster picked up from the merchant? Post a fixed-price run and a local van or trailer owner claims it. Got site surplus? Shift it here.",
    cta: "Browse runs",
  },
  {
    href: "/#start",
    pill: "£15 PAYG",
    tone: "paid",
    title: "2-Minute RAMS",
    body: "Pick your job, add the site, preview it free. £15 per document, no account needed. Unlimited is there if you do loads.",
    cta: "Create my RAMS",
    sample: true,
  },
  {
    href: "/waste-transfer-note",
    pill: "Free",
    tone: "free",
    title: "Waste Transfer Notes",
    body: "Fill it in on your phone, both sign on screen, download the PDF. No login, nothing to install.",
    cta: "Make a waste note",
  },
  {
    href: "/tools",
    pill: "Free",
    tone: "free",
    title: "Quotes & Site Tools",
    body: "Send a tidy quote PDF in a minute. HAVS, concrete, skip and VAT calculators that work on site.",
    cta: "Open the tools",
  },
];

// The 4 core tools as equal action cards. Each card is one big tap target
// (a stretched link), with the RAMS card's sample button sitting above it.
export default function PillarCards() {
  return (
    <section className="pillar-band" aria-labelledby="pillar-band-title">
      <div className="pillar-band-inner">
        <div className="pillar-band-head">
          <h2 id="pillar-band-title">Four tools. Paperwork sorted.</h2>
          <p>Pay-as-you-go RAMS, local van runs, and free everyday site tools.</p>
        </div>
        <div className="pillar-grid">
          {CARDS.map((c) => (
            <article key={c.href} className="pillar-card">
              <StatusPill tone={c.tone}>{c.pill}</StatusPill>
              <h3>{c.title}</h3>
              <p>{c.body}</p>
              <div className="pillar-card-foot">
                <Link href={c.href} className="pillar-card-link">
                  {c.cta} <span aria-hidden="true">&rarr;</span>
                </Link>
                {c.sample ? <SampleRamsButton className="sample-btn sample-btn--small" label="See a sample" /> : null}
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
