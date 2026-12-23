"use server";

import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { auth, signIn } from "@/auth";
import * as runs from "@/lib/runs/server";
import { sendClaimEmails, sendCounterEmail, sendNewRunAlerts } from "@/lib/runs/email";

// Every action re-checks the session itself; nothing from the browser is
// trusted about who the user is.
async function requireUser() {
  const session = await auth();
  return session?.user?.id || null;
}

const SIGNED_OUT = { error: "You've been signed out. Refresh the page and sign in again." };
const NO_PROFILE = { error: "Add your details first.", needsProfile: true };

function refresh() {
  revalidatePath("/runs");
  revalidatePath("/");
}

// Same email-link sign-in as RAMS customers, landing back on the board.
export async function runsSignIn(formData) {
  const email = String(formData.get("email") || "").trim();
  const next = formData.get("next") === "post" ? "/runs?post=1" : "/runs";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return;
  await signIn("resend", { email, redirectTo: next });
}

export async function saveRunsProfile(input) {
  const userId = await requireUser();
  if (!userId) return SIGNED_OUT;
  const res = await runs.saveProfile(userId, input || {});
  if (res.error) return res;
  refresh();
  return { profile: runs.profileForClient(res.profile) };
}

export async function postRun(input) {
  const userId = await requireUser();
  if (!userId) return SIGNED_OUT;
  if (!(await runs.getProfile(userId))) return NO_PROFILE;

  const res = await runs.createRun(userId, input || {});
  if (res.error) return res;

  // Alerts go out after the response, so posting stays quick.
  const run = res.run;
  after(async () => {
    try {
      const recipients = await runs.claimAlertRecipients(run);
      await sendNewRunAlerts(run, recipients);
    } catch (err) {
      console.error("Runs alerts failed:", err);
    }
  });

  refresh();
  return { ok: true, id: run.id };
}

export async function takeDownRun(runId) {
  const userId = await requireUser();
  if (!userId) return SIGNED_OUT;
  const res = await runs.cancelRun(userId, String(runId));
  refresh();
  return res;
}

export async function claimRun(runId) {
  const userId = await requireUser();
  if (!userId) return SIGNED_OUT;
  const driver = await runs.getProfile(userId);
  if (!driver) return NO_PROFILE;

  const res = await runs.claimRun(userId, String(runId));
  if (res.error) {
    refresh();
    return res;
  }
  const run = res.run;
  const [poster, posterEmail, driverEmail] = await Promise.all([
    runs.getProfile(run.poster_id),
    runs.getUserEmail(run.poster_id),
    runs.getUserEmail(userId),
  ]);
  after(() => sendClaimEmails({ run, poster, posterEmail, driver, driverEmail }));

  refresh();
  return {
    ok: true,
    contact: {
      name: poster?.display_name,
      mobile: poster?.mobile,
      fromPostcode: run.from_postcode,
      toPostcode: run.to_postcode,
    },
  };
}

export async function sendCounterOffer(runId, price) {
  const userId = await requireUser();
  if (!userId) return SIGNED_OUT;
  const driver = await runs.getProfile(userId);
  if (!driver) return NO_PROFILE;

  const res = await runs.counterOffer(userId, String(runId), price);
  if (res.error) return res;
  const [posterEmail, driverEmail] = await Promise.all([
    runs.getUserEmail(res.run.poster_id),
    runs.getUserEmail(userId),
  ]);
  after(() => sendCounterEmail({ run: res.run, posterEmail, driver, driverEmail, price: res.price }));
  return { ok: true, price: res.price };
}
