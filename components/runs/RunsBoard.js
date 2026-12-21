"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import NextStepBanner from "@/components/hub/NextStepBanner";
import { AREAS, SAMPLE_RUNS, SAMPLE_SURPLUS } from "@/lib/runs/sampleRuns";
import { VEHICLES, EXTRA_HEAVY, EXTRA_URGENT, guidePrice, isLowOffer, estimateMiles, vehicleById } from "@/lib/runs/priceGuide";

// BETA: there's no database behind the board yet. Sample runs come from
// lib/runs/sampleRuns.js; sign-up details and posted runs are kept in this
// browser's localStorage only and never sent anywhere.
const MEMBER_KEY = "ramsforge-runs-member";
const MY_RUNS_KEY = "ramsforge-runs-mine";

const areaOf = (postcode) => {
  const m = String(postcode || "").trim().toUpperCase().match(/^[A-Z]{1,2}/);
  return m ? m[0] : "";
};

function Reliability({ poster }) {
  if (!poster) return null;
  if (!poster.runs) return <span className="run-badge run-badge--new">New poster</span>;
  return (
    <span className="run-badge" title={`${poster.runs} runs posted, ${poster.onTime}% collected on time`}>
      <svg aria-hidden="true" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
        <path d="M5 12.5l4.5 4.5L19 7.5" />
      </svg>
      {poster.name} · {poster.runs} runs · {poster.onTime}% on time
    </span>
  );
}

function RunCard({ run, onClaim, onCounter }) {
  return (
    <article className={`run-card${run.mine ? " run-card--mine" : ""}`}>
      <div className="run-card-top">
        <div>
          <p className="run-route">
            {run.from} <span aria-hidden="true">&rarr;</span>
            <span className="sr-only"> to </span> {run.to}
          </p>
          <p className="run-distance">~{run.miles} mi</p>
        </div>
        <div className="run-price">
          <span className="run-price-amount">£{run.price}</span>
          <span className="run-price-pay">{run.payment}</span>
        </div>
      </div>
      <dl className="run-meta">
        <div>
          <dt>Load</dt>
          <dd>{run.load}</dd>
        </div>
        <div>
          <dt>Vehicle</dt>
          <dd>{run.vehicle}</dd>
        </div>
        <div>
          <dt>Collect</dt>
          <dd>{run.window}</dd>
        </div>
      </dl>
      <div className="run-tags">
        {run.mine ? <span className="run-tag run-tag--mine">Your run</span> : <span className="run-tag">Sample</span>}
        {run.urgent ? <span className="run-tag run-tag--urgent">Same-day</span> : null}
        {run.heavy ? <span className="run-tag">2-person lift</span> : null}
        <Reliability poster={run.poster} />
      </div>
      {run.mine ? null : (
        <div className="run-actions">
          <button type="button" className="button run-claim" onClick={() => onClaim(run)}>
            Claim run
          </button>
          <button type="button" className="run-counter" onClick={() => onCounter(run)}>
            Counter-offer
          </button>
        </div>
      )}
    </article>
  );
}

function SurplusCard({ item, onClaim }) {
  return (
    <article className="run-card">
      <div className="run-card-top">
        <div>
          <p className="run-route">{item.item}</p>
          <p className="run-distance">{item.location}</p>
        </div>
        <div className="run-price">
          <span className="run-price-amount">{item.price ? `£${item.price}` : "Free"}</span>
          <span className="run-price-pay">{item.price ? "Cash or transfer" : "Just collect it"}</span>
        </div>
      </div>
      <dl className="run-meta">
        <div>
          <dt>Condition</dt>
          <dd>{item.condition}</dd>
        </div>
        <div>
          <dt>Collect</dt>
          <dd>{item.window}</dd>
        </div>
      </dl>
      <div className="run-tags">
        <span className="run-tag">Sample</span>
        <Reliability poster={item.poster} />
      </div>
      <div className="run-actions">
        <button type="button" className="button run-claim" onClick={() => onClaim(item)}>
          Claim it
        </button>
      </div>
    </article>
  );
}

// The 30-second sign-up: 4 fields, plus an optional private counter-offer
// when claiming. Beta: saved to this device only.
function JoinDialog({ state, member, onClose, onJoined }) {
  const ref = useRef(null);
  const joinedRef = useRef(false);
  const [f, setF] = useState({ name: "", mobile: "", postcode: "", vehicle: "swb", counter: "" });
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (state) {
      joinedRef.current = false;
      setError("");
      setResult(null);
      setF((p) => ({ ...p, ...(member || {}), counter: "" }));
      if (!d.open) d.showModal();
    } else if (d.open) {
      d.close();
    }
    // Only re-run when a new dialog is asked for; member changes while it's
    // open (after sign-up) must not reset or reopen it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value }));

  const submit = (e) => {
    e.preventDefault();
    const mobile = f.mobile.replace(/\s+/g, "");
    if (!f.name.trim() || !/^(\+44|0)7\d{9}$/.test(mobile) || !f.postcode.trim()) {
      setError("Add your name, a UK mobile (07...) and your postcode.");
      return;
    }
    const saved = { name: f.name.trim(), mobile, postcode: f.postcode.trim().toUpperCase(), vehicle: f.vehicle };
    onJoined(saved);
    if (state.kind === "post") {
      joinedRef.current = true;
      ref.current?.close();
      return;
    }
    setResult({ counter: f.counter });
  };

  const claiming = state && state.kind !== "post";
  const target = state?.item;

  return (
    <dialog
      ref={ref}
      className="sample-modal join-modal"
      onClose={() => onClose(joinedRef.current)}
      aria-labelledby="join-title"
    >
      <div className="sample-modal-head">
        <div>
          <p className="sample-modal-eyebrow">{claiming ? (state.kind === "counter" ? "Counter-offer" : "Claim") : "Post a run"}</p>
          <h2 id="join-title">{result ? "Nearly there" : member ? "Check your details" : "30-second sign-up"}</h2>
        </div>
        <button type="button" className="sample-modal-close" onClick={() => ref.current?.close()} aria-label="Close">
          &times;
        </button>
      </div>
      {result ? (
        <div className="join-body">
          <p className="notice notice--info">
            The Runs board is in beta, so this is a sample run and nothing has been sent to the poster
            {result.counter ? ` (your £${result.counter} counter-offer included)` : ""}. Your details are saved on
            this phone only, ready for when the board opens up properly.
          </p>
          <button type="button" className="button tool-primary-modal" onClick={() => ref.current?.close()}>
            Back to the board
          </button>
        </div>
      ) : (
        <form className="join-body" onSubmit={submit} noValidate>
          {claiming && target ? (
            <p className="join-target">
              <strong>{target.from ? `${target.from} → ${target.to}` : target.item}</strong>
              {target.price ? ` · £${target.price}` : " · Free"}
            </p>
          ) : null}
          <div className="field">
            <label htmlFor="join-name">Name or business</label>
            <input id="join-name" value={f.name} onChange={set("name")} autoComplete="organization" />
          </div>
          <div className="field">
            <label htmlFor="join-mobile">Mobile number</label>
            <input id="join-mobile" value={f.mobile} onChange={set("mobile")} type="tel" inputMode="tel" autoComplete="tel" placeholder="07..." />
          </div>
          <div className="form-grid">
            <div className="field">
              <label htmlFor="join-pc">Home postcode</label>
              <input id="join-pc" value={f.postcode} onChange={set("postcode")} autoComplete="postal-code" />
            </div>
            <div className="field">
              <label htmlFor="join-veh">Vehicle</label>
              <select id="join-veh" value={f.vehicle} onChange={set("vehicle")}>
                <option value="none">No vehicle (posting only)</option>
                {VEHICLES.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
          {state?.kind === "counter" ? (
            <div className="field">
              <label htmlFor="join-counter">Your price (£), only the poster sees it</label>
              <input id="join-counter" value={f.counter} onChange={set("counter")} inputMode="decimal" />
            </div>
          ) : null}
          {error ? <p className="notice" role="alert">{error}</p> : null}
          <button type="submit" className="button tool-primary-modal">
            {state?.kind === "post" ? "Continue to post" : state?.kind === "counter" ? "Send counter-offer" : "Claim this run"}
          </button>
          <p className="field-hint">You pay each other directly on pickup or delivery. Ramsforge never takes payment for runs.</p>
        </form>
      )}
    </dialog>
  );
}

function PostRunForm({ onPosted, onCancel, member }) {
  const [f, setF] = useState({
    from: member?.postcode || "",
    to: "",
    load: "",
    vehicleId: member?.vehicle && member.vehicle !== "none" ? member.vehicle : "swb",
    window: "",
    payment: "Cash on delivery",
    miles: "",
    offer: "",
    heavy: false,
    urgent: false,
  });
  const [lookup, setLookup] = useState({ state: "idle", note: "" });
  const [error, setError] = useState("");
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value }));

  // Estimate miles once both postcodes look complete enough.
  useEffect(() => {
    if (f.from.trim().length < 2 || f.to.trim().length < 2) return;
    let cancelled = false;
    const t = setTimeout(async () => {
      setLookup({ state: "busy", note: "" });
      try {
        const est = await estimateMiles(f.from, f.to);
        if (cancelled) return;
        if (est) {
          setF((p) => ({ ...p, miles: String(est.miles) }));
          setLookup({ state: "ok", note: `About ${est.miles} miles by road (estimate). Change it if you know better.` });
        } else {
          setLookup({ state: "fail", note: "Couldn't work out the distance. Type the miles in." });
        }
      } catch {
        if (!cancelled) setLookup({ state: "fail", note: "Couldn't work out the distance. Type the miles in." });
      }
    }, 600);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [f.from, f.to]);

  const guide = guidePrice({ vehicleId: f.vehicleId, miles: f.miles, heavy: f.heavy, urgent: f.urgent });
  const low = isLowOffer(f.offer, guide);

  const submit = (e) => {
    e.preventDefault();
    const missing = [];
    if (!f.from.trim()) missing.push("pickup postcode");
    if (!f.to.trim()) missing.push("drop-off postcode");
    if (!f.load.trim()) missing.push("load");
    if (!f.window.trim()) missing.push("collection window");
    if (!(parseFloat(f.offer) > 0)) missing.push("your price");
    if (missing.length) {
      setError(`Still needed: ${missing.join(", ")}.`);
      return;
    }
    const v = vehicleById(f.vehicleId);
    onPosted({
      id: `mine-${Date.now()}`,
      mine: true,
      area: areaOf(f.from),
      from: f.from.trim().toUpperCase(),
      to: f.to.trim().toUpperCase(),
      miles: Math.round(parseFloat(f.miles) || 0),
      load: f.load.trim(),
      vehicle: v.label,
      window: f.window.trim(),
      price: Math.round(parseFloat(f.offer)),
      payment: f.payment,
      heavy: f.heavy,
      urgent: f.urgent,
      poster: { name: member?.name || "You", runs: 0, onTime: 0 },
    });
  };

  return (
    <form className="tool-panel run-post" onSubmit={submit} noValidate>
      <h2>Post a run</h2>
      <p className="tool-panel-sub">Set a fixed price. Local van and trailer owners claim it.</p>
      <div className="form-grid">
        <div className="field">
          <label htmlFor="run-from">Pickup postcode</label>
          <input id="run-from" value={f.from} onChange={set("from")} placeholder="e.g. KA11 1AA" autoCapitalize="characters" />
        </div>
        <div className="field">
          <label htmlFor="run-to">Drop-off postcode</label>
          <input id="run-to" value={f.to} onChange={set("to")} placeholder="e.g. KA1 2BB" autoCapitalize="characters" />
        </div>
        <div className="field span-2">
          <label htmlFor="run-load">What's the load?</label>
          <input id="run-load" value={f.load} onChange={set("load")} placeholder="e.g. 12 bags plaster from the merchant" />
        </div>
        <div className="field">
          <label htmlFor="run-veh">Vehicle needed</label>
          <select id="run-veh" value={f.vehicleId} onChange={set("vehicleId")}>
            {VEHICLES.map((v) => (
              <option key={v.id} value={v.id}>
                {v.label}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="run-window">Collection window</label>
          <input id="run-window" value={f.window} onChange={set("window")} placeholder="e.g. Tomorrow 8am–4pm" />
        </div>
        <div className="field">
          <label htmlFor="run-miles">Miles (approx)</label>
          <input id="run-miles" value={f.miles} onChange={set("miles")} inputMode="decimal" />
          <span className="field-hint" aria-live="polite">
            {lookup.state === "busy" ? "Working out the distance..." : lookup.note}
          </span>
        </div>
        <div className="field">
          <label htmlFor="run-pay">Payment</label>
          <select id="run-pay" value={f.payment} onChange={set("payment")}>
            <option>Cash on delivery</option>
            <option>Instant bank transfer</option>
          </select>
        </div>
      </div>
      <label className="check-row">
        <input type="checkbox" checked={f.heavy} onChange={set("heavy")} />
        <span>2-person / heavy lift (+£{EXTRA_HEAVY})</span>
      </label>
      <label className="check-row">
        <input type="checkbox" checked={f.urgent} onChange={set("urgent")} />
        <span>Same-day / urgent (+£{EXTRA_URGENT})</span>
      </label>

      <div className="price-guide" aria-live="polite">
        <p className="price-guide-label">Fair price guide</p>
        <p className="price-guide-range">
          £{guide.min} – £{guide.max}
        </p>
        <p className="price-guide-how">
          {vehicleById(f.vehicleId).label}: £{vehicleById(f.vehicleId).base} + £
          {vehicleById(f.vehicleId).perMile.toFixed(2)}/mile
          {f.heavy ? `, +£${EXTRA_HEAVY} heavy lift` : ""}
          {f.urgent ? `, +£${EXTRA_URGENT} same-day` : ""}
        </p>
      </div>

      <div className="field" style={{ marginTop: 14 }}>
        <label htmlFor="run-offer">Your fixed price (£)</label>
        <input id="run-offer" value={f.offer} onChange={set("offer")} inputMode="decimal" placeholder={String(guide.min)} />
      </div>
      {low ? (
        <p className="notice" role="status">
          That's well under the guide. Runs priced this low tend to sit unclaimed. Around £{guide.min} is more likely to
          get picked up.
        </p>
      ) : null}
      {error ? <p className="notice" role="alert">{error}</p> : null}
      <div className="tool-actions">
        <button type="submit" className="button tool-primary">
          Post run
        </button>
        <button type="button" className="button-ghost" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}

export default function RunsBoard() {
  const [area, setArea] = useState("all");
  const [tab, setTab] = useState("runs");
  const [member, setMember] = useState(null);
  const [myRuns, setMyRuns] = useState([]);
  const [dialog, setDialog] = useState(null);
  const [posting, setPosting] = useState(false);
  const [justPosted, setJustPosted] = useState(null);

  useEffect(() => {
    let saved = null;
    try {
      saved = JSON.parse(localStorage.getItem(MEMBER_KEY) || "null");
      setMember(saved);
      setMyRuns(JSON.parse(localStorage.getItem(MY_RUNS_KEY) || "[]"));
    } catch {}
    // /runs?post=1 (the homepage "Post a run" button) opens the post flow.
    if (new URLSearchParams(window.location.search).get("post") === "1") {
      if (!saved) setDialog({ kind: "post" });
      setPosting(true);
    }
  }, []);

  const saveMember = (m) => {
    setMember(m);
    try {
      localStorage.setItem(MEMBER_KEY, JSON.stringify(m));
    } catch {}
  };

  const runs = useMemo(() => {
    const all = [...myRuns, ...SAMPLE_RUNS];
    return area === "all" ? all : all.filter((r) => r.area === area);
  }, [area, myRuns]);
  const surplus = useMemo(
    () => (area === "all" ? SAMPLE_SURPLUS : SAMPLE_SURPLUS.filter((s) => s.area === area)),
    [area]
  );

  const startPost = () => {
    setJustPosted(null);
    if (!member) {
      setDialog({ kind: "post" });
    }
    setPosting(true);
    setTab("runs");
  };

  const onPosted = (run) => {
    const next = [run, ...myRuns].slice(0, 10);
    setMyRuns(next);
    try {
      localStorage.setItem(MY_RUNS_KEY, JSON.stringify(next));
    } catch {}
    setPosting(false);
    setJustPosted(run);
    setArea("all");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const list = tab === "runs" ? runs : surplus;

  return (
    <div>
      <div className="runs-toolbar">
        <div className="runs-tabs" role="tablist" aria-label="Board">
          <button type="button" role="tab" aria-selected={tab === "runs"} onClick={() => setTab("runs")}>
            Van &amp; Trailer Runs
          </button>
          <button type="button" role="tab" aria-selected={tab === "surplus"} onClick={() => setTab("surplus")}>
            Site Surplus
          </button>
        </div>
        <button type="button" className="button runs-post-btn" onClick={startPost}>
          + Post a run
        </button>
      </div>

      <div className="runs-areas" role="group" aria-label="Area">
        {AREAS.map((a) => (
          <button key={a.id} type="button" aria-pressed={area === a.id} onClick={() => setArea(a.id)}>
            {a.label}
          </button>
        ))}
      </div>

      {justPosted ? (
        <div style={{ marginBottom: 18 }}>
          <div className="done-card">
            <h2>Your run is on the board (beta)</h2>
            <p>
              {justPosted.from} → {justPosted.to}, £{justPosted.price}. While the board's in beta, your run is only
              saved on this phone and other people can't see it yet.
            </p>
          </div>
          <NextStepBanner text="Starting work on-site? Generate a RAMS for this job in 2 minutes." cta="Create my RAMS" />
        </div>
      ) : null}

      {posting && member ? (
        <PostRunForm member={member} onPosted={onPosted} onCancel={() => setPosting(false)} />
      ) : null}

      <div className="runs-list">
        {list.length ? (
          list.map((item) =>
            tab === "runs" ? (
              <RunCard
                key={item.id}
                run={item}
                onClaim={(r) => setDialog({ kind: "claim", item: r })}
                onCounter={(r) => setDialog({ kind: "counter", item: r })}
              />
            ) : (
              <SurplusCard key={item.id} item={item} onClaim={(s) => setDialog({ kind: "claim", item: s })} />
            )
          )
        ) : (
          <p className="runs-empty">Nothing in this area yet. Be the first to post one.</p>
        )}
      </div>

      <JoinDialog
        state={dialog}
        member={member}
        onClose={(joined) => {
          if (dialog?.kind === "post" && !joined) setPosting(false);
          setDialog(null);
        }}
        onJoined={saveMember}
      />
    </div>
  );
}
