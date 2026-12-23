import ToolHeader from "@/components/hub/ToolHeader";
import RunsBoard from "@/components/runs/RunsBoard";
import { auth } from "@/auth";
import { getProfile, listRuns, profileForClient } from "@/lib/runs/server";

export const metadata = {
  title: "Ramsforge Runs: Fixed-Price Van & Trailer Runs for Trades (Beta) | Ramsforge",
  description:
    "Need materials picked up from the merchant? Post a fixed-price local van or trailer run. Free to browse, free to post and claim. No cut taken.",
  alternates: { canonical: "https://ramsforge.co.uk/runs" },
  // Kept out of Google during the beta. Flip to index once real runs are flowing.
  robots: { index: false, follow: true },
};

export default async function RunsPage() {
  const session = await auth();
  const userId = session?.user?.id || null;
  let runs = [];
  let profile = null;
  try {
    [runs, profile] = await Promise.all([listRuns(userId), userId ? getProfile(userId) : null]);
  } catch (err) {
    // e.g. the Runs tables haven't been created yet (node scripts/migrate.mjs).
    // The board still shows the examples rather than an error page.
    console.error("Runs board: couldn't load runs:", err.message);
  }
  const viewer = userId ? { email: session.user.email, profile: profileForClient(profile) } : null;

  return (
    <main className="tool-page">
      <ToolHeader pill="Beta board" pillTone="live" title="Ramsforge Runs">
        Fixed-price local runs for materials, and a place to shift site surplus. Post a run, a
        local van or trailer owner claims it, you pay each other direct.
      </ToolHeader>

      <p className="notice notice--info">
        <strong>Beta:</strong> free to post and free to claim. Materials and surplus only. Carrying waste for payment needs a waste carrier registration, and anyone
        doing paid runs should have hire-and-reward insurance on their vehicle.
      </p>

      <RunsBoard initialRuns={runs} viewer={viewer} />

      <section className="tool-panel" style={{ marginTop: 28 }}>
        <h2>How Runs works</h2>
        <ol className="runs-how">
          <li>
            <strong>Post it.</strong> Pickup, drop-off, what it is, when, and your fixed price. The
            price guide tells you what's fair.
          </li>
          <li>
            <strong>Someone claims it.</strong> A local van or trailer owner takes the run, or sends
            you a private counter-offer. You both get each other's mobile by email.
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
