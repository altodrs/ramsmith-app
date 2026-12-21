"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

// The 4 core tools. Kept to 4 single links (no dropdowns) on purpose; the
// SEO pages that used to live here (Trades, Industries, About RAMS,
// Pricing, Free Resources) are linked from the footer in app/layout.js.
const PILLARS = [
  { href: "/runs", label: "Runs Board", sub: "Van & trailer runs, site surplus" },
  { href: "/rams", label: "RAMS Generator", sub: "£15 per document" },
  { href: "/waste-transfer-note", label: "Waste Notes", sub: "Free waste transfer notes" },
  { href: "/tools", label: "Site Tools", sub: "Free quotes & calculators" },
];

// Mobile menu state needs a Client Component; the masthead itself still
// renders on every page via app/layout.js (a Server Component) same as
// before, homepage included.
export default function SiteNav() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const [signedIn, setSignedIn] = useState(false);

  // Asked from the browser (not the server) so the 150+ statically built
  // pages stay static — reading the session on the server would make every
  // page dynamic.
  useEffect(() => {
    fetch("/api/auth/session")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => setSignedIn(!!data?.user))
      .catch(() => {});
  }, []);
  const isActive = (href) => pathname === href || pathname.startsWith(`${href}/`);

  return (
    <div className="masthead">
      <div className="masthead-inner">
        <a className="wordmark" href="/">
          <img src="/logo.svg" alt="Ramsforge" />
        </a>

        <nav className="site-nav" aria-label="Main">
          {PILLARS.map((p) => (
            <Link key={p.href} href={p.href} className={isActive(p.href) ? "active" : undefined}>
              {p.label}
            </Link>
          ))}
        </nav>

        <div className="masthead-actions">
          <Link href={signedIn ? "/account" : "/login"} className="masthead-signin">
            {signedIn ? "Account" : "Sign in"}
          </Link>
          <Link href="/#start" className="button masthead-cta">
            Create my RAMS
          </Link>
        </div>

        <button
          type="button"
          className="masthead-toggle"
          aria-expanded={open}
          aria-controls="masthead-mobile-menu"
          onClick={() => setOpen((v) => !v)}
        >
          <span className="sr-only">Menu</span>
          <span className="masthead-toggle-bar" />
          <span className="masthead-toggle-bar" />
          <span className="masthead-toggle-bar" />
        </button>
      </div>

      {open ? (
        <div id="masthead-mobile-menu" className="masthead-mobile-menu">
          {PILLARS.map((p) => (
            <Link key={p.href} href={p.href} onClick={() => setOpen(false)}>
              {p.label}
              <span className="masthead-mobile-sub">{p.sub}</span>
            </Link>
          ))}
          <Link href={signedIn ? "/account" : "/login"} onClick={() => setOpen(false)}>
            {signedIn ? "Account" : "Sign in"}
          </Link>
          <Link href="/#start" className="button" onClick={() => setOpen(false)}>
            Create my RAMS
          </Link>
        </div>
      ) : null}
    </div>
  );
}
