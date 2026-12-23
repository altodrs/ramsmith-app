import Link from "next/link";
import TradeForm from "@/components/TradeForm";
import HeroPhoneOverlay from "@/components/HeroPhoneOverlay";
import PillarCards from "@/components/hub/PillarCards";
import RunsHero from "@/components/runs/RunsHero";
import SampleRamsButton from "@/components/hub/SampleRamsButton";
import SampleRamsModal from "@/components/hub/SampleRamsModal";
import { trades } from "@/lib/trades";
import { industries } from "@/lib/industries";

export const metadata = {
  title: "Ramsforge — Local Van Runs, UK RAMS & Free Trade Tools",
  description:
    "Fixed-price local van & trailer runs, 2-minute UK RAMS for £15 per document, free digital waste transfer notes, and free quote builder & site calculators for UK trades.",
  alternates: { canonical: "https://ramsforge.co.uk" },
};

// The hero shows the latest real runs; re-check every 5 minutes (posting a
// run also refreshes it straight away).
export const revalidate = 300;

const SITE_URL = "https://ramsforge.co.uk";

// Organization + WebSite markup lets Google show "Ramsforge" as the site
// name in results instead of the bare domain.
const organizationSchema = {
  "@context": "https://schema.org",
  "@type": "Organization",
  name: "Ramsforge",
  url: `${SITE_URL}/`,
  logo: `${SITE_URL}/logo.svg`,
  sameAs: ["https://www.instagram.com/ramsforgeuk/"],
};

const websiteSchema = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: "Ramsforge",
  url: `${SITE_URL}/`,
};

export default function HomePage() {
  return (
    <main className="page-home">
      <RunsHero />

      <div className="page-home-inner">
        <div className="intro hero-orange-zone">
          <div className="hero-orange-top">
            <p className="hero-rams-eyebrow">Paperwork for the job</p>
            <h2 className="hero-rams-title">Generate a site-specific UK RAMS in minutes</h2>
            <p>
              Built around CDM 2015 and HSE guidance: pick your job, add the
              site, and get a RAMS ready to review and sign in minutes, with
              the hazards, controls and PPE for your trade.
            </p>
          </div>
          <div className="chip-row trust-row">
            <span className="badge-green">&#10003; No account needed</span>
            <span className="badge-green">&#10003; No subscription</span>
            <span className="badge-green">&#10003; Preview before you pay</span>
          </div>
        </div>
      </div>

      <HeroPhoneOverlay />

      <div className="hero-below-orange" id="start">
        <div className="hero-below-orange-inner">
          <TradeForm trades={[...trades, ...industries]} />
          <p className="browse-link">
            Not sure what to search?{" "}
            <Link href="/rams">Browse all trades</Link> or{" "}
            <Link href="/industries">browse all industries</Link>
          </p>
        </div>
      </div>

      <div className="trust-strip">
        <ul className="trust-strip-list">
          <li>Built around CDM 2015 &amp; HSE guidance</li>
          <li>Instant PDF download</li>
          <li>Secure card payment by Stripe</li>
          <li>Free corrections within 14 days</li>
        </ul>
        <SampleRamsButton />
      </div>

      <PillarCards />

      {/* One shared modal for every "See a sample" button on the page. */}
      <SampleRamsModal />

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteSchema) }}
      />
    </main>
  );
}
