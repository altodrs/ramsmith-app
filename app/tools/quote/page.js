import ToolHeader from "@/components/hub/ToolHeader";
import QuoteBuilder from "@/components/tools/QuoteBuilder";
import { allListings } from "@/lib/listings";

export const metadata = {
  title: "Free Quote Template for Trades (UK) – Make a PDF Quote in 60 Seconds | Ramsforge",
  description:
    "Free quote builder for UK tradespeople. Add your items, exclusions and payment terms and download a clean PDF quote. No login.",
  alternates: { canonical: "https://ramsforge.co.uk/tools/quote" },
};

export default function QuotePage() {
  // Only the job names and slugs go to the browser (for the "turn this into
  // a RAMS" match), never the paid RAMS content.
  const jobs = allListings.map((l) => ({ slug: l.slug, trade: l.trade, task_name: l.task_name }));
  return (
    <main className="tool-page">
      <ToolHeader pill="Free" pillTone="free" title="Quote & Scope Builder">
        Itemised work, what's not included and payment terms, as a clean PDF you can send to
        the client. Nothing is stored on our side.
      </ToolHeader>
      <QuoteBuilder jobs={jobs} />
    </main>
  );
}
