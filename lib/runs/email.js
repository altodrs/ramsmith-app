import { Resend } from "resend";
import { vehicleById } from "@/lib/runs/priceGuide";

// Server-only. Runs emails: claim / counter-offer notices and new-run alerts.
// A failed email never undoes a claim — the board itself also shows both
// sides each other's name and mobile once a run is claimed.
const resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null;
const FROM_ADDRESS = process.env.RESEND_FROM || "Ramsforge <onboarding@resend.dev>";
const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://ramsforge.co.uk";

const route = (run) => `${run.from_label} to ${run.to_label}`;

async function send(msg) {
  if (!resend) {
    console.warn("RESEND_API_KEY not set — skipping Runs email:", msg.subject);
    return;
  }
  try {
    const { error } = await resend.emails.send({ from: FROM_ADDRESS, ...msg });
    if (error) console.error("Runs email failed:", error.message);
  } catch (err) {
    console.error("Runs email failed:", err);
  }
}

export async function sendClaimEmails({ run, poster, posterEmail, driver, driverEmail }) {
  await Promise.all([
    send({
      to: posterEmail,
      subject: `Your run's been claimed: ${route(run)}`,
      text:
        `${driver.display_name} has claimed your run.\n\n` +
        `${route(run)} · ${run.load} · £${run.price} (${run.payment})\n` +
        `Collect: ${run.collect_window}\n\n` +
        `Their mobile: ${driver.mobile}\n` +
        `Their email: ${driverEmail}\n\n` +
        `Give them a ring to sort the pickup. You pay them direct on the day. Ramsforge doesn't take a cut.\n\n` +
        `${SITE_URL}/runs`,
    }),
    send({
      to: driverEmail,
      subject: `You've claimed a run: ${route(run)}`,
      text:
        `The run's yours.\n\n` +
        `Pickup: ${run.from_postcode}\n` +
        `Drop-off: ${run.to_postcode}\n` +
        `Load: ${run.load} (${vehicleById(run.vehicle_id).label})\n` +
        `Collect: ${run.collect_window}\n` +
        `Price: £${run.price}, ${run.payment}\n\n` +
        `Posted by ${poster.display_name}, mobile ${poster.mobile}, email ${posterEmail}.\n` +
        `Give them a ring to confirm the exact address and time.\n\n` +
        `${SITE_URL}/runs`,
    }),
  ]);
}

export async function sendCounterEmail({ run, posterEmail, driver, driverEmail, price }) {
  await send({
    to: posterEmail,
    subject: `£${price} counter-offer on your run: ${route(run)}`,
    text:
      `${driver.display_name} would do your run for £${price} (you posted it at £${run.price}).\n\n` +
      `${route(run)} · ${run.load}\n\n` +
      `If that works for you, ring them on ${driver.mobile} or email ${driverEmail} to sort it.\n` +
      `Your run stays on the board until someone claims it or you take it down.\n\n` +
      `${SITE_URL}/runs`,
  });
}

// One batch call to Resend, each email to one driver (no shared To list).
export async function sendNewRunAlerts(run, recipients) {
  if (!recipients.length) return;
  if (!resend) {
    console.warn("RESEND_API_KEY not set — skipping", recipients.length, "Runs alerts.");
    return;
  }
  const flags = [run.urgent ? "Same-day" : "", run.heavy ? "2-person lift" : ""].filter(Boolean).join(", ");
  const emails = recipients.map((r) => ({
    from: FROM_ADDRESS,
    to: r.email,
    subject: `New run in ${run.area}: ${route(run)}, £${run.price}`,
    text:
      `New run near you.\n\n` +
      `${route(run)} (~${run.miles} mi)\n` +
      `Load: ${run.load} (${vehicleById(run.vehicle_id).label})\n` +
      `Collect: ${run.collect_window}\n` +
      `Price: £${run.price}, ${run.payment}${flags ? `\n${flags}` : ""}\n\n` +
      `First to claim it gets it: ${SITE_URL}/runs\n\n` +
      `You're getting this because you asked for new-run emails for ${run.area}. ` +
      `To change or stop them, open the board and tap "Your details & alerts".`,
  }));
  try {
    const { error } = await resend.batch.send(emails);
    if (error) console.error("Runs alerts failed:", error.message);
  } catch (err) {
    console.error("Runs alerts failed:", err);
  }
}
