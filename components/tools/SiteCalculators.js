"use client";

import { useState } from "react";

const num = (v) => {
  const n = parseFloat(String(v).replace(/[^0-9.]/g, ""));
  return Number.isFinite(n) ? n : 0;
};
const fmt = (n, dp = 2) => n.toLocaleString("en-GB", { minimumFractionDigits: dp, maximumFractionDigits: dp });
const money = (n) => `£${fmt(n)}`;

// ---------- HAVS ----------
// HSE exposure points: points = 2 x a^2 x T (a in m/s^2, T in hours).
// 100 points = exposure action value (2.5 m/s^2 A(8)), 400 = limit value (5 m/s^2 A(8)).
function HavsCalc() {
  const [rows, setRows] = useState([{ tool: "", a: "", mins: "" }]);
  const set = (i, k) => (e) => setRows((r) => r.map((row, j) => (j === i ? { ...row, [k]: e.target.value } : row)));

  const perTool = rows.map((r) => {
    const a = num(r.a);
    const hours = num(r.mins) / 60;
    return { a, hours, points: Math.round(2 * a * a * hours) };
  });
  const total = perTool.reduce((s, t) => s + t.points, 0);
  const a8 = Math.sqrt(perTool.reduce((s, t) => s + t.a * t.a * t.hours, 0) / 8);
  const tone = total >= 400 ? "bad" : total >= 100 ? "warn" : "ok";
  const verdict =
    total >= 400
      ? "Over the exposure limit value. Stop: cut trigger time or swap the tool today."
      : total >= 100
        ? "Over the exposure action value. Control it: rotate the job, lower-vibration tools, and health surveillance."
        : "Under the exposure action value.";

  return (
    <section className="tool-panel" aria-labelledby="havs-title">
      <h2 id="havs-title">HAVS exposure</h2>
      <p className="tool-panel-sub">
        Vibration figure from the tool's handbook (m/s²) and trigger time, not time on site.
      </p>
      {rows.map((r, i) => (
        <div className="calc-inline" key={i} style={{ marginBottom: 8 }}>
          <div className="field">
            <label htmlFor={`havs-tool-${i}`}>Tool</label>
            <input id={`havs-tool-${i}`} value={r.tool} onChange={set(i, "tool")} placeholder="Breaker" />
          </div>
          <div className="field">
            <label htmlFor={`havs-a-${i}`}>m/s²</label>
            <input id={`havs-a-${i}`} value={r.a} onChange={set(i, "a")} inputMode="decimal" placeholder="10" />
          </div>
          <div className="field">
            <label htmlFor={`havs-m-${i}`}>Minutes</label>
            <input id={`havs-m-${i}`} value={r.mins} onChange={set(i, "mins")} inputMode="numeric" placeholder="30" />
          </div>
        </div>
      ))}
      <button
        type="button"
        className="button-ghost"
        onClick={() => setRows((r) => [...r, { tool: "", a: "", mins: "" }])}
      >
        + Add another tool
      </button>
      <div className={`calc-result calc-result--${tone}`} aria-live="polite">
        <small>Daily exposure points</small>
        <span className="calc-result-big">{total}</span>
        <small>
          A(8) {fmt(a8)} m/s². {verdict}
        </small>
      </div>
      <p className="field-hint" style={{ marginTop: 8 }}>
        100 points = action value (2.5 m/s² A(8)). 400 points = limit value (5 m/s² A(8)). Based on HSE's
        points system.
      </p>
    </section>
  );
}

// ---------- Concrete / skip volume ----------
const SKIPS = [2, 4, 6, 8, 12];
const YD3 = 0.764555;

function VolumeCalc() {
  const [mode, setMode] = useState("concrete");
  const [d, setD] = useState({ l: "", w: "", depthMm: "100", waste: "5", bulk: "1.3" });
  const set = (k) => (e) => setD((p) => ({ ...p, [k]: e.target.value }));

  const base = num(d.l) * num(d.w) * (num(d.depthMm) / 1000);
  const concrete = base * (1 + num(d.waste) / 100);
  const bags = Math.ceil((concrete * 2400) / 25);
  const loose = base * (num(d.bulk) || 1);
  const yards = loose / YD3;
  const skip = SKIPS.find((s) => s >= yards);

  return (
    <section className="tool-panel" aria-labelledby="vol-title">
      <h2 id="vol-title">Concrete & skip volume</h2>
      <div className="seg" role="group" aria-label="What are you working out?" style={{ margin: "6px 0 14px" }}>
        <button type="button" aria-pressed={mode === "concrete"} onClick={() => setMode("concrete")}>
          Concrete
        </button>
        <button type="button" aria-pressed={mode === "skip"} onClick={() => setMode("skip")}>
          Skip size
        </button>
      </div>
      <div className="calc-inline">
        <div className="field">
          <label htmlFor="vol-l">Length (m)</label>
          <input id="vol-l" value={d.l} onChange={set("l")} inputMode="decimal" placeholder="4" />
        </div>
        <div className="field">
          <label htmlFor="vol-w">Width (m)</label>
          <input id="vol-w" value={d.w} onChange={set("w")} inputMode="decimal" placeholder="3" />
        </div>
        <div className="field">
          <label htmlFor="vol-d">Depth (mm)</label>
          <input id="vol-d" value={d.depthMm} onChange={set("depthMm")} inputMode="decimal" />
        </div>
      </div>
      {mode === "concrete" ? (
        <>
          <div className="field">
            <label htmlFor="vol-waste">Extra for waste (%)</label>
            <input id="vol-waste" value={d.waste} onChange={set("waste")} inputMode="decimal" />
          </div>
          <div className="calc-result" aria-live="polite">
            <small>Concrete to order</small>
            <span className="calc-result-big">{fmt(concrete)} m³</span>
            <small>
              Roughly {bags.toLocaleString("en-GB")} x 25 kg bags of ready-mix if you're mixing yourself (at about
              2,400 kg per m³). Check the bag for its own yield.
            </small>
          </div>
        </>
      ) : (
        <>
          <div className="field">
            <label htmlFor="vol-bulk">What's going in</label>
            <select id="vol-bulk" value={d.bulk} onChange={set("bulk")}>
              <option value="1.3">Broken concrete / rubble (bulks up ~30%)</option>
              <option value="1.25">Soil dug out (bulks up ~25%)</option>
              <option value="1">Already loose (timber, board, mixed)</option>
            </select>
          </div>
          <div className="calc-result" aria-live="polite">
            <small>Loose volume</small>
            <span className="calc-result-big">
              {fmt(yards, 1)} yd³
            </span>
            <small>
              {fmt(loose)} m³.{" "}
              {skip
                ? `A ${skip}-yard skip should take it, filled level.`
                : "More than a 12-yard skip: think about a grab lorry or two skips."}{" "}
              Heavy stuff like soil and rubble often has a weight limit on bigger skips, so ask the hire firm.
            </small>
          </div>
        </>
      )}
    </section>
  );
}

// ---------- Markup & VAT ----------
function MarkupCalc() {
  const [v, setV] = useState({ cost: "", markup: "20", vatReg: true });
  const set = (k) => (e) => setV((p) => ({ ...p, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value }));

  const cost = num(v.cost);
  const sell = cost * (1 + num(v.markup) / 100);
  const profit = sell - cost;
  const margin = sell > 0 ? (profit / sell) * 100 : 0;
  const vat = v.vatReg ? sell * 0.2 : 0;

  return (
    <section className="tool-panel" aria-labelledby="mk-title">
      <h2 id="mk-title">Job markup & VAT</h2>
      <p className="tool-panel-sub">Markup is on cost. Margin is what you keep from the price.</p>
      <div className="calc-inline" style={{ gridTemplateColumns: "1fr 1fr" }}>
        <div className="field">
          <label htmlFor="mk-cost">Your cost (£)</label>
          <input id="mk-cost" value={v.cost} onChange={set("cost")} inputMode="decimal" placeholder="1000" />
        </div>
        <div className="field">
          <label htmlFor="mk-markup">Markup (%)</label>
          <input id="mk-markup" value={v.markup} onChange={set("markup")} inputMode="decimal" />
        </div>
      </div>
      <label className="check-row">
        <input type="checkbox" checked={v.vatReg} onChange={set("vatReg")} />
        <span>I'm VAT registered (add 20%)</span>
      </label>
      <div className="calc-result" aria-live="polite">
        <small>Price to the client{v.vatReg ? " inc. VAT" : ""}</small>
        <span className="calc-result-big">{money(sell + vat)}</span>
        <small>
          {money(sell)} before VAT{v.vatReg ? ` + ${money(vat)} VAT` : ""}. Profit {money(profit)}, margin{" "}
          {fmt(margin, 1)}%.
        </small>
      </div>
    </section>
  );
}

export default function SiteCalculators() {
  return (
    <div className="calc-grid">
      <HavsCalc />
      <VolumeCalc />
      <MarkupCalc />
    </div>
  );
}
