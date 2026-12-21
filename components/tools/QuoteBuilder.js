"use client";

import { useEffect, useMemo, useState } from "react";
import Fuse from "fuse.js";
import NextStepBanner from "@/components/hub/NextStepBanner";

const pad = (n) => String(n).padStart(2, "0");
const num = (v) => {
  const n = parseFloat(String(v).replace(/[^0-9.]/g, ""));
  return Number.isFinite(n) ? n : 0;
};
const money = (n) => `£${n.toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const DEFAULT_TERMS =
  "50% deposit to book the work in, balance on completion. Bank transfer within 7 days of the invoice.";

// Business details are remembered on this device only (localStorage), so
// the next quote is quicker. Nothing is sent to a server.
const STORE_KEY = "ramsforge-quote-business";

export default function QuoteBuilder({ jobs }) {
  const [biz, setBiz] = useState({ businessName: "", businessContact: "", businessAddress: "" });
  const [f, setF] = useState({
    clientName: "",
    siteAddress: "",
    jobTitle: "",
    exclusions: "",
    paymentTerms: DEFAULT_TERMS,
    notes: "",
    validDays: "30",
    vat: "20",
  });
  const [items, setItems] = useState([{ description: "", qty: "1", unit: "" }]);
  const [number, setNumber] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(null);
  const [ramsSlug, setRamsSlug] = useState("");

  useEffect(() => {
    const d = new Date();
    setNumber(`Q${String(d.getFullYear()).slice(2)}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}`);
    try {
      const saved = JSON.parse(localStorage.getItem(STORE_KEY) || "null");
      if (saved) setBiz((b) => ({ ...b, ...saved }));
    } catch {}
  }, []);

  const setBizField = (k) => (e) => setBiz((b) => ({ ...b, [k]: e.target.value }));
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value }));
  const setItem = (i, k) => (e) =>
    setItems((list) => list.map((it, j) => (j === i ? { ...it, [k]: e.target.value } : it)));
  const addItem = () => setItems((list) => [...list, { description: "", qty: "1", unit: "" }]);
  const removeItem = (i) => setItems((list) => (list.length > 1 ? list.filter((_, j) => j !== i) : list));

  const parsed = items.map((it) => ({ description: it.description.trim(), qty: num(it.qty) || 0, unit: num(it.unit) }));
  const subtotal = parsed.reduce((s, it) => s + it.qty * it.unit, 0);
  const vatRate = num(f.vat);
  const vat = Math.round(subtotal * vatRate) / 100;
  const total = subtotal + vat;

  // Best RAMS job match for the job title, for the 1-click handoff.
  const fuse = useMemo(
    () =>
      new Fuse(jobs, {
        keys: [
          { name: "task_name", weight: 0.6 },
          { name: "trade", weight: 0.4 },
        ],
        threshold: 0.4,
        ignoreLocation: true,
      }),
    [jobs]
  );
  const suggestions = useMemo(
    () => (f.jobTitle.trim().length > 2 ? fuse.search(f.jobTitle.trim()).slice(0, 4).map((r) => r.item) : []),
    [fuse, f.jobTitle]
  );

  const onSubmit = async (e) => {
    e.preventDefault();
    setError("");
    const realItems = parsed.filter((it) => it.description || it.unit);
    const missing = [];
    if (!biz.businessName.trim()) missing.push("your business name");
    if (!f.clientName.trim()) missing.push("client name");
    if (!f.jobTitle.trim()) missing.push("job");
    if (!realItems.length) missing.push("at least one item with a price");
    if (missing.length) {
      setError(`Still needed: ${missing.join(", ")}.`);
      return;
    }
    setBusy(true);
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(biz));
    } catch {}
    try {
      const [{ buildQuotePdf }, { downloadPdf }] = await Promise.all([
        import("@/lib/clientPdf/quotePdf"),
        import("@/lib/clientPdf/common"),
      ]);
      const d = new Date();
      const bytes = await buildQuotePdf({
        ...biz,
        ...f,
        number,
        date: `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`,
        validDays: num(f.validDays),
        items: realItems,
        subtotal,
        vatRate,
        vat,
        total,
      });
      const fileName = `Quote-${number}.pdf`;
      downloadPdf(bytes, fileName);
      setDone({ bytes, fileName });
      if (!ramsSlug && suggestions[0]) setRamsSlug(suggestions[0].slug);
    } catch (err) {
      console.error(err);
      setError("Something went wrong making the PDF. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    const params = new URLSearchParams({ slug: ramsSlug, siteAddress: f.siteAddress });
    const ramsHref = ramsSlug ? `/preview?${params.toString()}` : "/#start";
    const matched = jobs.find((j) => j.slug === ramsSlug);
    return (
      <div>
        <div className="done-card">
          <h2>Quote {number} downloaded</h2>
          <p>Send it over to {f.clientName || "your client"}. Your business details are saved on this phone for next time.</p>
          <div className="tool-actions">
            <button
              type="button"
              className="button-ghost"
              onClick={async () => (await import("@/lib/clientPdf/common")).downloadPdf(done.bytes, done.fileName)}
            >
              Download again
            </button>
            <button type="button" className="button-ghost" onClick={() => setDone(null)}>
              Edit the quote
            </button>
          </div>
        </div>
        {suggestions.length ? (
          <div className="field" style={{ marginTop: 16 }}>
            <label htmlFor="q-rams-job">Closest RAMS job</label>
            <select id="q-rams-job" value={ramsSlug} onChange={(e) => setRamsSlug(e.target.value)}>
              {suggestions.map((s) => (
                <option key={s.slug} value={s.slug}>
                  {s.trade}: {s.task_name}
                </option>
              ))}
              <option value="">None of these, I'll search</option>
            </select>
          </div>
        ) : null}
        <NextStepBanner
          text={
            matched
              ? `Won the job? Turn these job details into a RAMS in 1 click (${matched.task_name}).`
              : "Won the job? Turn these job details into a RAMS in 1 click."
          }
          href={ramsHref}
          cta={matched ? "Preview this RAMS" : "Create my RAMS"}
        />
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate>
      <section className="tool-panel">
        <h2>Your business</h2>
        <p className="tool-panel-sub">Saved on this device so you only type it once.</p>
        <div className="form-grid">
          <div className="field">
            <label htmlFor="q-biz">Business name</label>
            <input id="q-biz" value={biz.businessName} onChange={setBizField("businessName")} autoComplete="organization" />
          </div>
          <div className="field">
            <label htmlFor="q-contact">Phone / email</label>
            <input id="q-contact" value={biz.businessContact} onChange={setBizField("businessContact")} />
          </div>
          <div className="field span-2">
            <label htmlFor="q-baddr">
              Address <span className="field-optional">(optional)</span>
            </label>
            <input id="q-baddr" value={biz.businessAddress} onChange={setBizField("businessAddress")} />
          </div>
        </div>
      </section>

      <section className="tool-panel">
        <h2>Client & job</h2>
        <div className="form-grid">
          <div className="field">
            <label htmlFor="q-client">Client name</label>
            <input id="q-client" value={f.clientName} onChange={set("clientName")} />
          </div>
          <div className="field">
            <label htmlFor="q-site">Site address</label>
            <input id="q-site" value={f.siteAddress} onChange={set("siteAddress")} />
          </div>
          <div className="field span-2">
            <label htmlFor="q-job">The job</label>
            <input id="q-job" value={f.jobTitle} onChange={set("jobTitle")} placeholder="e.g. Combi boiler replacement" />
          </div>
        </div>
      </section>

      <section className="tool-panel">
        <h2>What's included</h2>
        <p className="tool-panel-sub">One line per item. Prices are before VAT.</p>
        <div className="line-items">
          {items.map((it, i) => (
            <div className="line-item" key={i}>
              <div className="field">
                <label htmlFor={`q-desc-${i}`}>Item</label>
                <input id={`q-desc-${i}`} value={it.description} onChange={setItem(i, "description")} placeholder="e.g. Labour, 2 days" />
              </div>
              <div className="field">
                <label htmlFor={`q-qty-${i}`}>Qty</label>
                <input id={`q-qty-${i}`} value={it.qty} onChange={setItem(i, "qty")} inputMode="decimal" />
              </div>
              <div className="field">
                <label htmlFor={`q-unit-${i}`}>Price (£)</label>
                <input id={`q-unit-${i}`} value={it.unit} onChange={setItem(i, "unit")} inputMode="decimal" />
              </div>
              <button type="button" className="line-item-remove" onClick={() => removeItem(i)} aria-label="Remove item">
                &times;
              </button>
            </div>
          ))}
        </div>
        <button type="button" className="button-ghost" onClick={addItem}>
          + Add item
        </button>
        <div className="form-grid" style={{ marginTop: 16 }}>
          <div className="field">
            <label htmlFor="q-vat">VAT</label>
            <select id="q-vat" value={f.vat} onChange={set("vat")}>
              <option value="20">20% (standard)</option>
              <option value="5">5% (reduced rate)</option>
              <option value="0">Not VAT registered / 0%</option>
            </select>
          </div>
          <div className="totals">
            <div>
              <span>Subtotal</span>
              <span>{money(subtotal)}</span>
            </div>
            <div>
              <span>VAT</span>
              <span>{money(vat)}</span>
            </div>
            <div className="totals-grand">
              <span>Total</span>
              <span>{money(total)}</span>
            </div>
          </div>
        </div>
      </section>

      <section className="tool-panel">
        <h2>The small print</h2>
        <div className="form-grid">
          <div className="field span-2">
            <label htmlFor="q-excl">Not included</label>
            <textarea
              id="q-excl"
              value={f.exclusions}
              onChange={set("exclusions")}
              placeholder="e.g. Making good and decorating. Skip hire. Any hidden faults found once work starts."
            />
          </div>
          <div className="field span-2">
            <label htmlFor="q-terms">Payment terms</label>
            <textarea id="q-terms" value={f.paymentTerms} onChange={set("paymentTerms")} />
          </div>
          <div className="field">
            <label htmlFor="q-valid">Quote valid for (days)</label>
            <input id="q-valid" value={f.validDays} onChange={set("validDays")} inputMode="numeric" />
          </div>
          <div className="field">
            <label htmlFor="q-notes">
              Notes <span className="field-optional">(optional)</span>
            </label>
            <input id="q-notes" value={f.notes} onChange={set("notes")} />
          </div>
        </div>
      </section>

      {error ? <p className="notice" role="alert">{error}</p> : null}
      <div className="tool-actions">
        <button type="submit" className="button tool-primary" disabled={busy}>
          {busy ? "Making your PDF..." : `Download quote (${money(total)})`}
        </button>
      </div>
    </form>
  );
}
