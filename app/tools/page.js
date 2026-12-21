import Link from "next/link";
import ToolHeader from "@/components/hub/ToolHeader";
import StatusPill from "@/components/hub/StatusPill";
import SiteCalculators from "@/components/tools/SiteCalculators";

export const metadata = {
  title: "Free Trade & Site Tools: Quote PDF, HAVS, Concrete, Skip & VAT Calculators | Ramsforge",
  description:
    "Free tools for UK trades: a 60-second quote PDF builder plus HAVS exposure, concrete, skip size and markup/VAT calculators. No login, works on your phone.",
  alternates: { canonical: "https://ramsforge.co.uk/tools" },
};

export default function ToolsPage() {
  return (
    <main className="tool-page">
      <ToolHeader pill="Free" pillTone="free" title="Trade & Site Tools">
        Quick jobs done on your phone. No login, nothing to install.
      </ToolHeader>

      <div className="tool-links">
        <Link href="/tools/quote" className="tool-link-card">
          <StatusPill tone="free">Free</StatusPill>
          <h2>60-second quote builder</h2>
          <p>Items, what's not included and payment terms, sent as a tidy PDF with your name on it.</p>
          <span className="tool-link-go">Build a quote &rarr;</span>
        </Link>
        <Link href="/resources" className="tool-link-card">
          <StatusPill tone="free">Free</StatusPill>
          <h2>Toolbox talks & free resources</h2>
          <p>Ready-to-print toolbox talks with a sign-off sheet, plus checklists and guides.</p>
          <span className="tool-link-go">Open free resources &rarr;</span>
        </Link>
      </div>

      <h2 className="tool-section-title" id="calculators">
        Site calculators
      </h2>
      <SiteCalculators />
    </main>
  );
}
