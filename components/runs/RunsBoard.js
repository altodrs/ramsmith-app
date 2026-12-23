"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import NextStepBanner from "@/components/hub/NextStepBanner";
import { AREAS, SAMPLE_RUNS, SAMPLE_SURPLUS } from "@/lib/runs/sampleRuns";
import { VEHICLES, EXTRA_HEAVY, EXTRA_URGENT, guidePrice, isLowOffer, estimateMiles, vehicleById, looksLikePostcode } from "@/lib/runs/priceGuide";
import { areaName, parseAlertAreas } from "@/lib/runs/postcodeAreas";
import { runsSignIn, saveRunsProfile, postRun, takeDownRun, claimRun, sendCounterOffer } from "@/app/runs/actions";

// Real runs come from Postgres (app/runs/page.js passes them in). Posting,
// claiming and counter-offers need the same email-link sign-in as RAMS
// customers. Sample runs only show when an area has no real ones yet, and
// are always labelled "Example".

const areaOf = (postcode) => {
  const m = String(postcode || "").trim().toUpperCase().match(/^[A-Z]{1,2}/);
  return m ? m[0] : "";
};

function Reliability({ poster }) {
  if (!poster) return null;
  if (!poster.runs) return <span className="run-badge run-badge--new">{poster.name ? `${poster.name} · ` : ""}New poster</span>;
  const title = poster.onTime != null ? `${poster.runs} runs posted, ${poster.onTime}% collected on time` : `${poster.runs} runs posted`;
  return (
    <span className="run-badge" title={title}>
      <svg aria-hidden="true" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
        <path d="M5 12.5l4.5 4.5L19 7.5" />
      </svg>
      {poster.name} · {poster.runs} runs{poster.onTime != null ? ` · ${poster.onTime}% on time` : ""}
    </span>
  );
}

function ContactBox({ run }) {
  const c = run.contact;
  if (!c) return null;
  return (
    <div className="run-contact">
      {c.role === "poster" ? (
        <>
          <strong>You claimed this run.</strong> Ring {c.name} on <a href={`tel:${c.mobile}`}>{c.mobile}</a> to sort the
          pickup. Pickup {c.fromPostcode}, drop-off {c.toPostcode}.
        </>
      ) : (
        <>
          <strong>Claimed by {c.name}.</strong> Their mobile: <a href={`tel:${c.mobile}`}>{c.mobile}</a>. You pay them
          direct on the day.
        </>
      )}
    </div>
  );
}

function RunCard({ run, onClaim, onCounter, onTakeDown, busy }) {
  const claimed = run.status === "claimed";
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
        {run.mine ? <span className="run-tag run-tag--mine">Your run</span> : null}
        {!run.real ? <span className="run-tag">Example</span> : null}
        {claimed ? <span className="run-tag">Claimed</span> : null}
        {run.urgent ? <span className="run-tag run-tag--urgent">Same-day</span> : null}
        {run.heavy ? <span className="run-tag">2-person lift</span> : null}
        {run.mine ? null : <Reliability poster={run.poster} />}
      </div>
      <ContactBox run={run} />
      {run.mine ? (
        claimed ? null : (
          <div className="run-actions">
            <button type="button" className="run-counter" disabled={busy} onClick={() => onTakeDown(run)}>
              Take it down
            </button>
          </div>
        )
      ) : claimed ? null : (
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
        <span className="run-tag">Example</span>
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

// Live read-back of what the alert areas box will be saved as, so typos
// show up before saving.
function AreaPreview({ text, postcode }) {
  const typed = String(text || "").trim();
  const { areas, unknown } = parseAlertAreas(typed || areaOf(postcode));
  if (unknown.length) {
    return (
      <span className="field-hint field-hint--warn">
        Not recognised: {unknown.join(", ")}. Try a town or region, or the postcode letters (e.g. G, KA).
      </span>
    );
  }
  if (!areas.length) {
    return <span className="field-hint">Towns, regions or postcode letters, separated by commas. E.g. Glasgow, Ayrshire.</span>;
  }
  return (
    <span className="field-hint">
      {typed ? "" : "Your home area: "}We'll email you new runs in {areas.map((a) => `${areaName(a)} (${a})`).join(", ")}.
    </span>
  );
}

// One dialog for every step: sign in, your details & alerts, claim,
// counter-offer, and the "this is only an example" note.
// state = { kind: "signin" | "profile" | "claim" | "counter" | "example", item?, next? }
function RunsDialog({ state, profile, onClose, onProfileSaved, onDone }) {
  const ref = useRef(null);
  const [f, setF] = useState({});
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (state) {
      setError("");
      setResult(null);
      setF({
        name: profile?.name || "",
        mobile: profile?.mobile || "",
        postcode: profile?.postcode || "",
        vehicle: profile?.vehicle || "swb",
        alertsEmail: profile ? profile.alertsEmail : true,
        alertAreas: profile ? [...new Set(profile.alertAreas.map(areaName))].join(", ") : "",
        counter: "",
      });
      if (!d.open) d.showModal();
    } else if (d.open) {
      d.close();
    }
    // Only reset when a new dialog is asked for.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value }));
  const close = () => ref.current?.close();
  const kind = state?.kind;
  const target = state?.item;

  const saveProfile = (e) => {
    e.preventDefault();
    const alertAreas = f.alertAreas.trim() || areaOf(f.postcode);
    startTransition(async () => {
      const res = await saveRunsProfile({ ...f, alertAreas });
      if (res?.error) return setError(res.error);
      onProfileSaved(res.profile, state);
    });
  };

  const doClaim = () => {
    startTransition(async () => {
      const res = await claimRun(target.id);
      if (res?.needsProfile) return onProfileSaved(null, { kind: "profile", then: state });
      if (res?.error) return setError(res.error);
      setResult({ claimed: res.contact });
      onDone();
    });
  };

  const doCounter = (e) => {
    e.preventDefault();
    startTransition(async () => {
      const res = await sendCounterOffer(target.id, f.counter);
      if (res?.needsProfile) return onProfileSaved(null, { kind: "profile", then: state });
      if (res?.error) return setError(res.error);
      setResult({ counter: res.price });
    });
  };

  const eyebrow = { signin: "Sign in", profile: "Your details", claim: "Claim", counter: "Counter-offer", example: "Example run" }[kind] || "";
  const title =
    kind === "signin"
      ? "Sign in with your email"
      : kind === "profile"
        ? "Your details & alerts"
        : kind === "example"
          ? "This one's just an example"
          : result
            ? result.claimed
              ? "It's yours"
              : "Sent"
            : kind === "claim"
              ? "Claim this run?"
              : "Send a counter-offer";

  return (
    <dialog ref={ref} className="sample-modal join-modal" onClose={onClose} aria-labelledby="join-title">
      <div className="sample-modal-head">
        <div>
          <p className="sample-modal-eyebrow">{eyebrow}</p>
          <h2 id="join-title">{title}</h2>
        </div>
        <button type="button" className="sample-modal-close" onClick={close} aria-label="Close">
          &times;
        </button>
      </div>

      {(kind === "claim" || kind === "counter") && target && !result ? (
        <p className="join-target" style={{ margin: "14px 20px 0" }}>
          <strong>
            {target.from} → {target.to}
          </strong>{" "}
          · £{target.price} · {target.window}
        </p>
      ) : null}

      {kind === "signin" ? (
        <form className="join-body" action={runsSignIn}>
          <p>We'll email you a link. Tap it and you're in, no password. Same sign-in as RAMS customers.</p>
          <input type="hidden" name="next" value={state.next || ""} />
          <div className="field">
            <label htmlFor="runs-email">Email address</label>
            <input id="runs-email" name="email" type="email" required autoComplete="email" placeholder="you@example.com" />
          </div>
          <button type="submit" className="button tool-primary-modal">
            Send sign-in link
          </button>
          <p className="field-hint">
            Free to post and claim. See our <a href="/privacy">Privacy Policy</a>.
          </p>
        </form>
      ) : null}

      {kind === "profile" ? (
        <form className="join-body" onSubmit={saveProfile} noValidate>
          <p className="field-hint" style={{ marginTop: 0 }}>
            Your name and mobile only go to the other person once a run is claimed. They're never shown on the board.
          </p>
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
          <label className="check-row">
            <input type="checkbox" checked={!!f.alertsEmail} onChange={set("alertsEmail")} />
            <span>Email me when a new run is posted near me</span>
          </label>
          {f.alertsEmail ? (
            <div className="field">
              <label htmlFor="join-areas">Areas to get runs for</label>
              <input
                id="join-areas"
                value={f.alertAreas}
                onChange={set("alertAreas")}
                placeholder={areaOf(f.postcode) ? `e.g. ${areaName(areaOf(f.postcode))}` : "e.g. Glasgow, Ayrshire"}
              />
              <AreaPreview text={f.alertAreas} postcode={f.postcode} />
            </div>
          ) : null}
          {error ? <p className="notice" role="alert">{error}</p> : null}
          <button type="submit" className="button tool-primary-modal" disabled={pending}>
            {pending ? "Saving..." : state?.then ? "Save and carry on" : "Save"}
          </button>
        </form>
      ) : null}

      {kind === "claim" && !result ? (
        <div className="join-body">
          <p>
            First to claim gets it. We'll send the poster your name and mobile, and send you their number and the full
            postcodes. You pay each other direct.
          </p>
          {error ? <p className="notice" role="alert">{error}</p> : null}
          <button type="button" className="button tool-primary-modal" onClick={doClaim} disabled={pending}>
            {pending ? "Claiming..." : "Claim this run"}
          </button>
        </div>
      ) : null}

      {kind === "counter" && !result ? (
        <form className="join-body" onSubmit={doCounter} noValidate>
          <div className="field">
            <label htmlFor="join-counter">Your price (£), only the poster sees it</label>
            <input id="join-counter" value={f.counter} onChange={set("counter")} inputMode="decimal" />
          </div>
          <p className="field-hint">The poster gets your offer and your mobile by email, and rings you if it works for them.</p>
          {error ? <p className="notice" role="alert">{error}</p> : null}
          <button type="submit" className="button tool-primary-modal" disabled={pending}>
            {pending ? "Sending..." : "Send counter-offer"}
          </button>
        </form>
      ) : null}

      {result ? (
        <div className="join-body">
          {result.claimed ? (
            <p className="notice notice--info">
              Ring {result.claimed.name} on <a href={`tel:${result.claimed.mobile}`}>{result.claimed.mobile}</a> to
              confirm the time. Pickup {result.claimed.fromPostcode}, drop-off {result.claimed.toPostcode}. We've emailed you
              both the details too.
            </p>
          ) : (
            <p className="notice notice--info">
              Your £{result.counter} offer's gone to the poster. If it works for them, they'll ring you.
            </p>
          )}
          <button type="button" className="button tool-primary-modal" onClick={close}>
            Back to the board
          </button>
        </div>
      ) : null}

      {kind === "example" ? (
        <div className="join-body">
          <p className="notice notice--info">
            Examples show how the board works while your area is quiet. Real runs posted by trades show up above them,
            and you can claim those.
          </p>
          <button type="button" className="button tool-primary-modal" onClick={close}>
            Back to the board
          </button>
        </div>
      ) : null}
    </dialog>
  );
}

// Shown under a postcode box when what's typed isn't a postcode (e.g. a town).
function PostcodeHint({ value }) {
  const v = String(value || "").trim();
  if (v.length < 2 || looksLikePostcode(v)) return null;
  return <span className="field-hint field-hint--warn">Needs a postcode, not a town. E.g. G52 2RW (or just G52).</span>;
}

function PostRunForm({ onPosted, onCancel, profile, onNeedProfile }) {
  const [f, setF] = useState({
    from: profile?.postcode || "",
    to: "",
    load: "",
    vehicleId: profile?.vehicle && profile.vehicle !== "none" ? profile.vehicle : "swb",
    window: "",
    payment: "Cash on delivery",
    miles: "",
    offer: "",
    heavy: false,
    urgent: false,
  });
  const [towns, setTowns] = useState({ fromTown: "", toTown: "" });
  const [lookup, setLookup] = useState({ state: "idle", note: "" });
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value }));

  // Estimate miles (and town names for the card) once both postcodes look complete enough.
  useEffect(() => {
    if (!looksLikePostcode(f.from) || !looksLikePostcode(f.to)) return;
    let cancelled = false;
    const t = setTimeout(async () => {
      setLookup({ state: "busy", note: "" });
      try {
        const est = await estimateMiles(f.from, f.to);
        if (cancelled) return;
        if (est) {
          setF((p) => ({ ...p, miles: String(est.miles) }));
          setTowns({ fromTown: est.fromTown, toTown: est.toTown });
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
    if (!looksLikePostcode(f.from)) missing.push("a pickup postcode (e.g. KA11 2DL)");
    if (!looksLikePostcode(f.to)) missing.push("a drop-off postcode (e.g. G52 2RW)");
    if (!f.load.trim()) missing.push("load");
    if (!f.window.trim()) missing.push("collection window");
    if (!(parseFloat(f.offer) > 0)) missing.push("your price");
    if (missing.length) {
      setError(`Still needed: ${missing.join(", ")}.`);
      return;
    }
    setError("");
    startTransition(async () => {
      const res = await postRun({ ...f, ...towns, price: f.offer });
      if (res?.needsProfile) return onNeedProfile();
      if (res?.error) return setError(res.error);
      onPosted({ from: f.from.trim().toUpperCase(), to: f.to.trim().toUpperCase(), price: Math.round(parseFloat(f.offer)) });
    });
  };

  return (
    <form className="tool-panel run-post" onSubmit={submit} noValidate>
      <h2>Post a run</h2>
      <p className="tool-panel-sub">
        Set a fixed price. Local van and trailer owners claim it. Only the postcode district shows on the board; the full
        postcode goes to whoever claims it.
      </p>
      <div className="form-grid">
        <div className="field">
          <label htmlFor="run-from">Pickup postcode</label>
          <input id="run-from" value={f.from} onChange={set("from")} placeholder="e.g. KA11 1AA" autoCapitalize="characters" />
          <PostcodeHint value={f.from} />
        </div>
        <div className="field">
          <label htmlFor="run-to">Drop-off postcode</label>
          <input id="run-to" value={f.to} onChange={set("to")} placeholder="e.g. KA1 2BB" autoCapitalize="characters" />
          <PostcodeHint value={f.to} />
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
        <button type="submit" className="button tool-primary" disabled={pending}>
          {pending ? "Posting..." : "Post run"}
        </button>
        <button type="button" className="button-ghost" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}

export default function RunsBoard({ initialRuns = [], viewer = null }) {
  const router = useRouter();
  const [area, setArea] = useState("all");
  const [tab, setTab] = useState("runs");
  const [profile, setProfile] = useState(viewer?.profile || null);
  const [dialog, setDialog] = useState(null);
  const [posting, setPosting] = useState(false);
  const [justPosted, setJustPosted] = useState(null);
  const [busy, startTransition] = useTransition();
  const signedIn = !!viewer;

  useEffect(() => setProfile(viewer?.profile || null), [viewer]);

  // Opens the post flow at whatever step the user is at: sign in, add
  // details, or straight to the form.
  const startPost = () => {
    setJustPosted(null);
    setTab("runs");
    if (!signedIn) return setDialog({ kind: "signin", next: "post" });
    if (!profile) return setDialog({ kind: "profile", then: { kind: "post" } });
    setPosting(true);
  };

  // /runs?post=1 (the homepage "Post a run" button, and the sign-in link
  // from the post flow) opens the post flow.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("post") === "1") startPost();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const needsAccount = (next) => {
    if (!signedIn) return setDialog({ kind: "signin" }), true;
    if (!profile) return setDialog({ kind: "profile", then: next }), true;
    return false;
  };

  const openClaim = (run) => {
    if (!run.real) return setDialog({ kind: "example" });
    const next = { kind: "claim", item: run };
    if (!needsAccount(next)) setDialog(next);
  };
  const openCounter = (run) => {
    if (!run.real) return setDialog({ kind: "example" });
    const next = { kind: "counter", item: run };
    if (!needsAccount(next)) setDialog(next);
  };

  const onProfileSaved = (saved, state) => {
    if (saved) setProfile(saved);
    const then = state?.then;
    if (!saved) return setDialog(state); // asked to add details first
    if (then?.kind === "post") {
      setDialog(null);
      setPosting(true);
    } else if (then) {
      setDialog(then);
    } else {
      setDialog(null);
    }
  };

  const onTakeDown = (run) => {
    startTransition(async () => {
      await takeDownRun(run.id);
      router.refresh();
    });
  };

  const onPosted = (run) => {
    setPosting(false);
    setJustPosted(run);
    setArea("all");
    router.refresh();
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const realRuns = useMemo(
    () => (area === "all" ? initialRuns : initialRuns.filter((r) => r.area === area)),
    [area, initialRuns]
  );
  // Examples only fill the gap while an area has no real open runs.
  const examples = useMemo(() => {
    if (realRuns.some((r) => r.status === "open" && !r.mine)) return [];
    return area === "all" ? SAMPLE_RUNS : SAMPLE_RUNS.filter((r) => r.area === area);
  }, [area, realRuns]);
  const surplus = useMemo(
    () => (area === "all" ? SAMPLE_SURPLUS : SAMPLE_SURPLUS.filter((s) => s.area === area)),
    [area]
  );

  const cardProps = { onClaim: openClaim, onCounter: openCounter, onTakeDown, busy };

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

      <p className="runs-account">
        {signedIn ? (
          <>
            Signed in as {viewer.email}.{" "}
            <button type="button" className="link-button" onClick={() => setDialog({ kind: "profile" })}>
              Your details &amp; alerts
            </button>
            {profile?.alertsEmail && profile.alertAreas.length
              ? ` · Emailing you new runs in ${[...new Set(profile.alertAreas.map(areaName))].join(", ")}`
              : ""}
          </>
        ) : (
          <>
            Free to browse.{" "}
            <button type="button" className="link-button" onClick={() => setDialog({ kind: "signin" })}>
              Sign in
            </button>{" "}
            to post, claim, or get emailed new runs near you.
          </>
        )}
      </p>

      {justPosted ? (
        <div style={{ marginBottom: 18 }}>
          <div className="done-card">
            <h2>Your run is on the board</h2>
            <p>
              {justPosted.from} → {justPosted.to}, £{justPosted.price}. Drivers who asked for alerts in that area are
              being emailed now. We'll email you the moment someone claims it.
            </p>
          </div>
          <NextStepBanner text="Starting work on-site? Generate a RAMS for this job in 2 minutes." cta="Create my RAMS" />
        </div>
      ) : null}

      {posting && profile ? (
        <PostRunForm
          profile={profile}
          onPosted={onPosted}
          onCancel={() => setPosting(false)}
          onNeedProfile={() => setDialog({ kind: "profile", then: { kind: "post" } })}
        />
      ) : null}

      {tab === "runs" ? (
        <>
          <div className="runs-list">
            {realRuns.map((r) => (
              <RunCard key={r.id} run={r} {...cardProps} />
            ))}
          </div>
          {examples.length ? (
            <>
              <p className="runs-examples-note">
                {realRuns.length ? "Quiet here just now. " : "No real runs posted here yet. "}
                These are examples of how runs look:
              </p>
              <div className="runs-list">
                {examples.map((r) => (
                  <RunCard key={r.id} run={r} {...cardProps} />
                ))}
              </div>
            </>
          ) : null}
          {!realRuns.length && !examples.length ? (
            <p className="runs-empty">Nothing in this area yet. Be the first to post one.</p>
          ) : null}
        </>
      ) : (
        <>
          <p className="runs-examples-note">Site Surplus is coming soon. These are examples of how it'll look:</p>
          <div className="runs-list">
            {surplus.length ? (
              surplus.map((s) => <SurplusCard key={s.id} item={s} onClaim={() => setDialog({ kind: "example" })} />)
            ) : (
              <p className="runs-empty">Nothing in this area yet.</p>
            )}
          </div>
        </>
      )}

      <RunsDialog
        state={dialog}
        profile={profile}
        onClose={() => setDialog(null)}
        onProfileSaved={onProfileSaved}
        onDone={() => router.refresh()}
      />
    </div>
  );
}
