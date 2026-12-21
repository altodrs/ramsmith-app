import ToolHeader from "@/components/hub/ToolHeader";
import RunsBoard from "@/components/runs/RunsBoard";

export const metadata = {
  title: "Ramsforge Runs: Fixed-Price Van & Trailer Runs for Trades (Beta) | Ramsforge",
  description:
    "Need materials picked up from the merchant? Post a fixed-price local van or trailer run, or shift site surplus and offcuts. Free to browse, no login.",
  alternates: { canonical: "https://ramsforge.co.uk/runs" },
  // Kept out of Google while the board only shows sample runs.
  robots: { index: false, follow: true },
};

export default function RunsPage() {
  return (
    <main className="tool-page">
      <ToolHeader pill="Beta board" pillTone="live" title="Ramsforge Runs">
        Fixed-price local runs for materials, and a place to shift site surplus. Post a run, a
        local van or trailer owner claims it, you pay each other direct.
      </ToolHeader>

      <p className="notice notice--info">
        <strong>Beta:</strong> the runs below are samples to show how the board works. Materials and
        surplus only. Carrying waste for payment needs a waste carrier registration, and anyone
        doing paid runs should have hire-and-reward insurance on their vehicle.
      </p>

      <RunsBoard />

      <section className="tool-panel" style={{ marginTop: 28 }}>
        <h2>How Runs works</h2>
        <ol className="runs-how">
          <li>
            <strong>Post it.</strong> Pickup, drop-off, what it is, when, and your fixed price. The
            price guide tells you what's fair.
          </li>
          <li>
            <strong>Someone claims it.</strong> A local van or trailer owner takes the run, or sends
            you a private counter-offer.
          </li>
          <li>
            <strong>Pay on the day.</strong> Cash on delivery or bank transfer, straight between you.
            Ramsforge doesn't take a cut.
          </li>
        </ol>
      </section>
    </main>
  );
}
