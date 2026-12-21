import Link from "next/link";

// "Recommended next step" banner shown on each free tool's done screen,
// pointing back to the paid RAMS generator.
export default function NextStepBanner({ text, href = "/#start", cta = "Create my RAMS" }) {
  return (
    <aside className="next-step">
      <p className="next-step-label">Recommended next step</p>
      <p className="next-step-text">{text}</p>
      <Link href={href} className="next-step-cta">
        {cta} <span aria-hidden="true">&rarr;</span>
      </Link>
    </aside>
  );
}
