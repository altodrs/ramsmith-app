import localFont from "next/font/local";
import { Anton } from "next/font/google";
import SiteNav from "@/components/SiteNav";
import "./globals.css";
import "./pillars.css";

const satoshi = localFont({
  src: [
    { path: "./fonts/satoshi-400.woff2", weight: "400", style: "normal" },
    { path: "./fonts/satoshi-500.woff2", weight: "500", style: "normal" },
    { path: "./fonts/satoshi-700.woff2", weight: "700", style: "normal" },
  ],
  variable: "--font-satoshi",
  display: "swap",
});

// Bold condensed display face for main headings only, matching the
// reference site — Satoshi stays the body/UI font everywhere else.
const anton = Anton({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-headline",
  display: "swap",
});

export const metadata = {
  metadataBase: new URL("https://ramsforge.co.uk"),
  title: "Ramsforge — UK RAMS Generator",
  description:
    "Generate a site-specific Risk Assessment & Method Statement in minutes.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${satoshi.variable} ${anton.variable}`}>
      <body style={{ fontFamily: "var(--font-satoshi), system-ui, sans-serif" }}>
        <SiteNav />
        {children}
        <footer className="site-footer">
          <div className="site-footer-cols">
            <div className="site-footer-col">
              <p className="site-footer-head">Tools</p>
              <a href="/runs">Ramsforge Runs</a>
              <a href="/">RAMS Generator</a>
              <a href="/waste-transfer-note">Waste Transfer Notes</a>
              <a href="/tools">Site Tools</a>
            </div>
            <div className="site-footer-col">
              <p className="site-footer-head">RAMS</p>
              <a href="/rams">Trades</a>
              <a href="/industries">Industries</a>
              <a href="/about-rams">About RAMS</a>
              <a href="/pricing">Pricing</a>
            </div>
            <div className="site-footer-col">
              <p className="site-footer-head">Free stuff</p>
              <a href="/resources">Free Resources</a>
              <a href="/tools/quote">Quote Builder</a>
              <a href="/tools#calculators">Site Calculators</a>
            </div>
          </div>
          <div className="site-footer-inner">
            <span>&copy; {new Date().getFullYear()} Ramsforge</span>
            <a href="/terms">Terms &amp; Declarations</a>
            <a href="/privacy">Privacy</a>
          </div>
        </footer>
      </body>
    </html>
  );
}
