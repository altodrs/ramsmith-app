import Link from "next/link";
import StatusPill from "@/components/hub/StatusPill";
import { SAMPLE_RUNS } from "@/lib/runs/sampleRuns";

// Real open runs from the board, or the examples while it's quiet. The
// import is dynamic so a missing/broken database only ever falls back to
// the examples and can never take the homepage down.
async function latestRuns() {
  try {
    const { latestOpenRuns } = await import("@/lib/runs/server");
    const real = await latestOpenRuns(3);
    if (real.length) return { runs: real, real: true };
  } catch (err) {
    console.error("RunsHero: falling back to example runs:", err.message);
  }
  return { runs: SAMPLE_RUNS.slice(0, 3), real: false };
}

// Homepage lead: the Runs board, with a peek at the latest runs.
export default async function RunsHero() {
  const { runs: latest, real } = await latestRuns();
  return (
    <section className="runs-hero" aria-labelledby="runs-hero-title">
      <div className="runs-hero-inner">
        <div className="runs-hero-copy">
          <StatusPill tone="live">Ramsforge Runs · Beta</StatusPill>
          <h1 id="runs-hero-title">Need it shifted? Post a run.</h1>
          <p className="runs-hero-lede">
            Fixed-price local van &amp; trailer runs for trades. Post a pickup from the merchant or
            shift your site surplus. A local driver claims it, you pay each other direct. No cut,
            no faff.
          </p>
          <div className="runs-hero-ctas">
            <Link href="/runs?post=1" className="button runs-hero-primary">
              + Post a run
            </Link>
            <Link href="/runs" className="runs-hero-secondary">
              Browse the board <span aria-hidden="true">&rarr;</span>
            </Link>
          </div>
          <ul className="runs-hero-points">
            <li>Free to browse, free to post</li>
            <li>Fair price guide built in</li>
            <li>Cash or bank transfer on the day</li>
          </ul>
        </div>

        <div className="runs-hero-board" aria-label="Latest runs">
          <div className="runs-hero-board-head">
            <span>Latest runs</span>
            <span className="runs-hero-board-note">{real ? "Live on the board" : "Example runs while we're in beta"}</span>
          </div>
          {latest.map((r) => (
            <Link key={r.id} href="/runs" className="runs-mini">
              <div className="runs-mini-main">
                <p className="runs-mini-route">
                  {r.from} <span aria-hidden="true">&rarr;</span>
                  <span className="sr-only"> to </span> {r.to}
                </p>
                <p className="runs-mini-meta">
                  {r.load} · {r.vehicle} · {r.window}
                </p>
              </div>
              <div className="runs-mini-price">
                <span>£{r.price}</span>
                <small>~{r.miles} mi</small>
              </div>
            </Link>
          ))}
          <Link href="/runs" className="runs-hero-board-all">
            See all runs <span aria-hidden="true">&rarr;</span>
          </Link>
        </div>
      </div>
    </section>
  );
}
