import { sql } from "@/lib/db";
import { vehicleById, VEHICLES } from "@/lib/runs/priceGuide";
import { parseAlertAreas } from "@/lib/runs/postcodeAreas";

// Server-only, same rule as lib/db.js — never import from a "use client" file.
// Everything the Runs board reads or writes in Postgres goes through here.

const POSTCODE_RE = /^[A-Z]{1,2}\d[A-Z\d]?(\s*\d[A-Z]{2})?$/; // full postcode or just the district
const MOBILE_RE = /^(\+44|0)7\d{9}$/;
const MAX_RUNS_PER_DAY = 10;
const RUN_LIFETIME_DAYS = 14;

// Always "KA11 2DL" form, even if typed "ka112dl", so the public district
// ("KA11") can be split off reliably.
export const normPostcode = (pc) => {
  const p = String(pc || "").trim().toUpperCase().replace(/\s+/g, "");
  const m = p.match(/^([A-Z]{1,2}\d[A-Z\d]?)(\d[A-Z]{2})$/);
  return m ? `${m[1]} ${m[2]}` : p;
};
export const outcodeOf = (pc) => normPostcode(pc).split(" ")[0];
export const areaOf = (pc) => (normPostcode(pc).match(/^[A-Z]{1,2}/) || [""])[0];
const clean = (s, max) => String(s ?? "").trim().replace(/\s+/g, " ").slice(0, max);

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const GONE = { error: "That run's no longer on the board." };

export function isValidPostcode(pc) {
  return POSTCODE_RE.test(normPostcode(pc));
}

// ---------- Profiles ----------

export async function getProfile(userId) {
  const rows = await sql`SELECT * FROM runs_profiles WHERE user_id = ${userId}`;
  return rows[0] || null;
}

export function profileForClient(p) {
  if (!p) return null;
  return {
    name: p.display_name,
    mobile: p.mobile,
    postcode: p.home_postcode,
    vehicle: p.vehicle_id,
    alertAreas: p.alert_areas || [],
    alertsEmail: !!p.alerts_email,
  };
}

// Returns { profile } or { error } — the error is shown to the user as-is.
export async function saveProfile(userId, input) {
  const name = clean(input.name, 80);
  const mobile = String(input.mobile || "").replace(/\s+/g, "");
  const postcode = normPostcode(input.postcode);
  const vehicle = input.vehicle === "none" || VEHICLES.some((v) => v.id === input.vehicle) ? input.vehicle : "none";
  const { areas, unknown } = parseAlertAreas(input.alertAreas);
  const alertsEmail = !!input.alertsEmail;

  if (!name || !MOBILE_RE.test(mobile) || !isValidPostcode(postcode)) {
    return { error: "Add your name, a UK mobile (07...) and your postcode." };
  }
  if (alertsEmail && unknown.length) {
    return {
      error: `We didn't recognise "${unknown.join('", "')}". Try a town or region (e.g. Glasgow, Ayrshire) or the postcode letters (e.g. G, KA).`,
    };
  }
  if (alertsEmail && areas.length === 0) {
    return { error: "Add at least one area for alerts, e.g. Glasgow or Ayrshire." };
  }

  const rows = await sql`
    INSERT INTO runs_profiles (user_id, display_name, mobile, home_postcode, vehicle_id, alert_areas, alerts_email)
    VALUES (${userId}, ${name}, ${mobile}, ${postcode}, ${vehicle}, ${areas}, ${alertsEmail})
    ON CONFLICT (user_id) DO UPDATE SET
      display_name = EXCLUDED.display_name,
      mobile = EXCLUDED.mobile,
      home_postcode = EXCLUDED.home_postcode,
      vehicle_id = EXCLUDED.vehicle_id,
      alert_areas = EXCLUDED.alert_areas,
      alerts_email = EXCLUDED.alerts_email,
      updated_at = now()
    RETURNING *
  `;
  return { profile: rows[0] };
}

// ---------- Reading runs ----------

// Shapes a DB row for the browser. Full postcodes and phone numbers are
// only included for the two people on a claimed run, never for the public.
// Public label is always rebuilt from the district + stored town, so a
// full postcode can never reach the board even if a label was saved badly.
function publicLabel(postcode, label) {
  const town = String(label || "").split(" ").slice(1).join(" ").trim();
  return `${outcodeOf(postcode)}${town ? ` ${town}` : ""}`;
}

function runForClient(r, viewerId) {
  const mine = !!viewerId && r.poster_id === viewerId;
  const claimedByMe = !!viewerId && r.claimed_by === viewerId;
  const out = {
    id: r.id,
    real: true,
    area: r.area,
    from: publicLabel(r.from_postcode, r.from_label),
    to: publicLabel(r.to_postcode, r.to_label),
    miles: r.miles,
    load: r.load,
    vehicle: vehicleById(r.vehicle_id).label,
    window: r.collect_window,
    price: r.price,
    payment: r.payment,
    heavy: r.heavy,
    urgent: r.urgent,
    status: r.status,
    postedAt: new Date(r.created_at).toISOString(),
    mine,
    claimedByMe,
    poster: { name: r.poster_name || "Ramsforge member", runs: Number(r.poster_runs || 0) },
  };
  if (mine && r.status === "claimed") {
    out.contact = { role: "driver", name: r.driver_name, mobile: r.driver_mobile };
  }
  if (claimedByMe) {
    out.contact = {
      role: "poster",
      name: r.poster_name,
      mobile: r.poster_mobile,
      fromPostcode: r.from_postcode,
      toPostcode: r.to_postcode,
    };
  }
  return out;
}

// Open runs for everyone, plus the viewer's own runs and runs they claimed.
export async function listRuns(viewerId) {
  const rows = await sql`
    SELECT r.*,
           pp.display_name AS poster_name, pp.mobile AS poster_mobile,
           dp.display_name AS driver_name, dp.mobile AS driver_mobile,
           (SELECT count(*) FROM runs x WHERE x.poster_id = r.poster_id AND x.status <> 'cancelled') AS poster_runs
    FROM runs r
    LEFT JOIN runs_profiles pp ON pp.user_id = r.poster_id
    LEFT JOIN runs_profiles dp ON dp.user_id = r.claimed_by
    WHERE r.created_at > now() - make_interval(days => ${RUN_LIFETIME_DAYS})
      AND (
        r.status = 'open'
        OR (${viewerId}::uuid IS NOT NULL AND r.status = 'claimed'
            AND (r.poster_id = ${viewerId}::uuid OR r.claimed_by = ${viewerId}::uuid))
      )
    ORDER BY r.is_boosted DESC, r.created_at DESC
    LIMIT 100
  `;
  return rows.map((r) => runForClient(r, viewerId));
}

// For the homepage hero: newest few open runs, public fields only.
export async function latestOpenRuns(limit = 3) {
  const rows = await sql`
    SELECT r.*, pp.display_name AS poster_name, 0 AS poster_runs
    FROM runs r LEFT JOIN runs_profiles pp ON pp.user_id = r.poster_id
    WHERE r.status = 'open' AND r.created_at > now() - make_interval(days => ${RUN_LIFETIME_DAYS})
    ORDER BY r.is_boosted DESC, r.created_at DESC
    LIMIT ${limit}
  `;
  return rows.map((r) => runForClient(r, null));
}

// ---------- Writing runs ----------

export async function createRun(userId, input) {
  const from = normPostcode(input.from);
  const to = normPostcode(input.to);
  const load = clean(input.load, 140);
  const window = clean(input.window, 80);
  const price = Math.round(Number(input.price));
  const miles = Math.max(0, Math.min(999, Math.round(Number(input.miles) || 0)));
  const vehicle = vehicleById(input.vehicleId).id;
  const payment = input.payment === "Instant bank transfer" ? "Instant bank transfer" : "Cash on delivery";

  const missing = [];
  if (!isValidPostcode(from)) missing.push("a real pickup postcode");
  if (!isValidPostcode(to)) missing.push("a real drop-off postcode");
  if (!load) missing.push("the load");
  if (!window) missing.push("a collection window");
  if (!(price > 0 && price <= 2000)) missing.push("your price (£1 to £2,000)");
  if (missing.length) return { error: `Still needed: ${missing.join(", ")}.` };

  const [{ n }] = await sql`
    SELECT count(*)::int AS n FROM runs WHERE poster_id = ${userId} AND created_at > now() - interval '24 hours'
  `;
  if (n >= MAX_RUNS_PER_DAY) {
    return { error: `That's ${MAX_RUNS_PER_DAY} runs in 24 hours, the most for now. Try again tomorrow.` };
  }

  const label = (pc, town) => clean(`${outcodeOf(pc)} ${clean(town, 40)}`, 60);
  const rows = await sql`
    INSERT INTO runs (poster_id, area, from_postcode, to_postcode, from_label, to_label, miles, load,
                      vehicle_id, collect_window, price, payment, heavy, urgent)
    VALUES (${userId}, ${areaOf(from)}, ${from}, ${to}, ${label(from, input.fromTown)}, ${label(to, input.toTown)},
            ${miles}, ${load}, ${vehicle}, ${window}, ${price}, ${payment}, ${!!input.heavy}, ${!!input.urgent})
    RETURNING *
  `;
  return { run: rows[0] };
}

export async function cancelRun(userId, runId) {
  if (!UUID_RE.test(runId)) return GONE;
  const rows = await sql`
    UPDATE runs SET status = 'cancelled'
    WHERE id = ${runId} AND poster_id = ${userId} AND status = 'open'
    RETURNING id
  `;
  return rows.length ? { ok: true } : { error: "That run has already been claimed or taken down." };
}

// First come, first served: the WHERE status = 'open' makes the claim
// atomic, so two drivers tapping at once can't both get it.
export async function claimRun(userId, runId) {
  if (!UUID_RE.test(runId)) return GONE;
  const rows = await sql`
    UPDATE runs SET status = 'claimed', claimed_by = ${userId}, claimed_at = now()
    WHERE id = ${runId} AND status = 'open' AND poster_id <> ${userId}
    RETURNING *
  `;
  if (!rows.length) return { error: "Someone's beaten you to it, or the run's been taken down." };
  await sql`
    INSERT INTO run_claims (run_id, driver_id, kind) VALUES (${runId}, ${userId}, 'claim')
    ON CONFLICT DO NOTHING
  `;
  return { run: rows[0] };
}

export async function counterOffer(userId, runId, price) {
  if (!UUID_RE.test(runId)) return GONE;
  const p = Math.round(Number(price));
  if (!(p > 0 && p <= 2000)) return { error: "Put in your price in pounds." };
  const runs = await sql`SELECT * FROM runs WHERE id = ${runId} AND status = 'open' AND poster_id <> ${userId}`;
  if (!runs.length) return { error: "That run's no longer open." };
  const rows = await sql`
    INSERT INTO run_claims (run_id, driver_id, kind, counter_price)
    VALUES (${runId}, ${userId}, 'counter', ${p})
    ON CONFLICT (run_id, driver_id, kind) DO NOTHING
    RETURNING id
  `;
  if (!rows.length) return { error: "You've already sent a counter-offer on this run." };
  return { run: runs[0], price: p };
}

export async function getUserEmail(userId) {
  const rows = await sql`SELECT email FROM users WHERE id = ${userId}`;
  return rows[0]?.email || null;
}

// ---------- Alerts ----------

// Resend's free plan allows 100 emails a day, shared with sign-in links and
// RAMS emails. New-run alerts are capped below that (rolling 24 hours) so
// alerts can never stop people signing in or getting their RAMS.
export const ALERT_DAILY_CAP = Math.max(0, parseInt(process.env.RUNS_ALERT_DAILY_CAP || "50", 10) || 0);

// Picks who to alert for a new run and records them, so a run never alerts
// the same driver twice. Returns [{ user_id, email, display_name }].
export async function claimAlertRecipients(run) {
  if (!ALERT_DAILY_CAP) return [];
  const [{ n }] = await sql`
    SELECT count(*)::int AS n FROM run_alerts_sent WHERE sent_at > now() - interval '24 hours'
  `;
  const room = ALERT_DAILY_CAP - n;
  if (room <= 0) return [];

  const candidates = await sql`
    SELECT p.user_id, u.email, p.display_name
    FROM runs_profiles p JOIN users u ON u.id = p.user_id
    WHERE p.alerts_email AND ${run.area} = ANY(p.alert_areas)
      AND p.user_id <> ${run.poster_id} AND u.email IS NOT NULL
    ORDER BY p.updated_at DESC
    LIMIT ${room}
  `;
  const out = [];
  for (const c of candidates) {
    const ins = await sql`
      INSERT INTO run_alerts_sent (run_id, user_id) VALUES (${run.id}, ${c.user_id})
      ON CONFLICT DO NOTHING RETURNING user_id
    `;
    if (ins.length) out.push(c);
  }
  return out;
}
