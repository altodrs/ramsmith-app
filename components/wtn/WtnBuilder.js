"use client";

import { useEffect, useState } from "react";
import SignaturePad from "@/components/hub/SignaturePad";
import NextStepBanner from "@/components/hub/NextStepBanner";
import { EWC_CODES, SIC_PRESETS, CONTAINMENT, carrierRegLooksValid } from "@/lib/wtn/ewcCodes";

const pad = (n) => String(n).padStart(2, "0");

function newReference() {
  const d = new Date();
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `WTN-${String(d.getFullYear()).slice(2)}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${rand}`;
}

function today() {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function nowTime() {
  const d = new Date();
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

const EMPTY = {
  date: "",
  time: "",
  transferorName: "",
  transferorRole: "Producer of the waste",
  siteAddress: "",
  sitePostcode: "",
  sicChoice: "",
  sicOther: "",
  hierarchy: false,
  carrierName: "",
  carrierReg: "",
  vehicleReg: "",
  ewcChoice: EWC_CODES[0].code,
  ewcOtherCode: "",
  ewcOtherLabel: "",
  description: "",
  containment: "Rubble bags",
  containmentOther: "",
  quantity: "",
  destinationName: "",
  destinationPermit: "",
  transferorSignName: "",
  carrierSignName: "",
};

export default function WtnBuilder() {
  const [f, setF] = useState(EMPTY);
  const [reference, setReference] = useState("");
  const [transferorSig, setTransferorSig] = useState(null);
  const [carrierSig, setCarrierSig] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(null);
  const [formKey, setFormKey] = useState(0);

  // Date, time and reference are filled in on the client only, so the
  // static page doesn't bake in the build time.
  useEffect(() => {
    setReference(newReference());
    setF((prev) => ({ ...prev, date: prev.date || today(), time: prev.time || nowTime() }));
  }, [formKey]);

  const set = (key) => (e) =>
    setF((prev) => ({ ...prev, [key]: e.target.type === "checkbox" ? e.target.checked : e.target.value }));

  const ewc =
    f.ewcChoice === "other"
      ? { code: f.ewcOtherCode.trim(), label: f.ewcOtherLabel.trim() }
      : EWC_CODES.find((e) => e.code === f.ewcChoice);
  const sicPreset = SIC_PRESETS.find((s) => s.code === f.sicChoice);
  const sic = f.sicChoice === "other" ? f.sicOther.trim() : sicPreset ? `${sicPreset.code} - ${sicPreset.label}` : "";
  const regWarning = !carrierRegLooksValid(f.carrierReg);
  const otherCodeLooksHazardous = f.ewcChoice === "other" && f.ewcOtherCode.includes("*");

  const missing = [];
  if (!f.transferorName.trim()) missing.push("transferor name");
  if (!f.siteAddress.trim()) missing.push("site address");
  if (!f.carrierName.trim()) missing.push("carrier name");
  if (!f.carrierReg.trim()) missing.push("carrier registration number");
  if (!ewc?.code) missing.push("EWC code");
  if (!f.description.trim()) missing.push("waste description");
  if (!f.quantity.trim()) missing.push("quantity");
  if (!transferorSig) missing.push("transferor signature");
  if (!carrierSig) missing.push("carrier signature");

  const onSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (missing.length) {
      setError(`Still needed: ${missing.join(", ")}.`);
      return;
    }
    if (otherCodeLooksHazardous) {
      setError("That code is marked * (hazardous). Use a hazardous waste consignment note instead.");
      return;
    }
    setBusy(true);
    try {
      const [{ buildWtnPdf }, { downloadPdf }] = await Promise.all([
        import("@/lib/clientPdf/wtnPdf"),
        import("@/lib/clientPdf/common"),
      ]);
      const [yy, mm, dd] = f.date.split("-");
      const bytes = await buildWtnPdf({
        reference,
        date: f.date ? `${dd}/${mm}/${yy}` : "",
        time: f.time,
        transferorName: f.transferorName,
        transferorRole: f.transferorRole,
        siteAddress: f.siteAddress,
        sitePostcode: f.sitePostcode.toUpperCase(),
        sic,
        hierarchy: f.hierarchy,
        carrierName: f.carrierName,
        carrierReg: f.carrierReg.toUpperCase(),
        vehicleReg: f.vehicleReg.toUpperCase(),
        ewcCode: ewc.code,
        ewcLabel: ewc.label,
        description: f.description,
        containment: f.containment === "Other" ? f.containmentOther || "Other" : f.containment,
        quantity: f.quantity,
        destinationName: f.destinationName,
        destinationPermit: f.destinationPermit,
        transferorSignName: f.transferorSignName || f.transferorName,
        carrierSignName: f.carrierSignName || f.carrierName,
        transferorSig,
        carrierSig,
      });
      downloadPdf(bytes, `${reference}.pdf`);
      setDone({ reference, bytes });
    } catch (err) {
      console.error(err);
      setError("Something went wrong making the PDF. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const startAnother = () => {
    setDone(null);
    setF(EMPTY);
    setTransferorSig(null);
    setCarrierSig(null);
    setFormKey((k) => k + 1);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const downloadAgain = async () => {
    const { downloadPdf } = await import("@/lib/clientPdf/common");
    downloadPdf(done.bytes, `${done.reference}.pdf`);
  };

  if (done) {
    return (
      <div>
        <div className="done-card">
          <h2>Waste transfer note {done.reference} downloaded</h2>
          <p>
            Send a copy to the carrier and keep yours for at least 2 years. Nothing has been
            saved on our side.
          </p>
          <div className="tool-actions">
            <button type="button" className="button-ghost" onClick={downloadAgain}>
              Download again
            </button>
            <button type="button" className="button-ghost" onClick={startAnother}>
              Start another note
            </button>
          </div>
        </div>
        <NextStepBanner text="Doing a strip-out or clearance job? Grab a £15 RAMS before starting on-site." cta="Create my RAMS" />
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} key={formKey} noValidate>
      <section className="tool-panel">
        <h2>1. Transfer</h2>
        <p className="tool-panel-sub">Reference number is made for you.</p>
        <div className="form-grid">
          <div className="field">
            <label htmlFor="wtn-date">Date of transfer</label>
            <input id="wtn-date" type="date" value={f.date} onChange={set("date")} />
          </div>
          <div className="field">
            <label htmlFor="wtn-time">Time</label>
            <input id="wtn-time" type="time" value={f.time} onChange={set("time")} />
          </div>
          <div className="field span-2">
            <label htmlFor="wtn-ref">WTN reference</label>
            <input id="wtn-ref" value={reference} readOnly />
          </div>
        </div>
      </section>

      <section className="tool-panel">
        <h2>2. Transferor</h2>
        <p className="tool-panel-sub">Whoever the waste is coming from: the customer or the firm producing it.</p>
        <div className="form-grid">
          <div className="field">
            <label htmlFor="wtn-tname">Name or company</label>
            <input id="wtn-tname" value={f.transferorName} onChange={set("transferorName")} autoComplete="organization" />
          </div>
          <div className="field">
            <label htmlFor="wtn-role">They are the</label>
            <select id="wtn-role" value={f.transferorRole} onChange={set("transferorRole")}>
              <option>Producer of the waste</option>
              <option>Holder of the waste (e.g. main contractor)</option>
              <option>Importer of the waste</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="wtn-addr">Site address</label>
            <input id="wtn-addr" value={f.siteAddress} onChange={set("siteAddress")} autoComplete="street-address" />
          </div>
          <div className="field">
            <label htmlFor="wtn-pc">Postcode</label>
            <input id="wtn-pc" value={f.sitePostcode} onChange={set("sitePostcode")} autoComplete="postal-code" />
          </div>
          <div className="field span-2">
            <label htmlFor="wtn-sic">
              SIC code <span className="field-optional">(optional)</span>
            </label>
            <select id="wtn-sic" value={f.sicChoice} onChange={set("sicChoice")}>
              <option value="">None / householder</option>
              {SIC_PRESETS.map((s) => (
                <option key={s.code} value={s.code}>
                  {s.code} - {s.label}
                </option>
              ))}
              <option value="other">Other (type it)</option>
            </select>
          </div>
          {f.sicChoice === "other" ? (
            <div className="field span-2">
              <label htmlFor="wtn-sic-other">SIC code</label>
              <input id="wtn-sic-other" value={f.sicOther} onChange={set("sicOther")} inputMode="numeric" />
            </div>
          ) : null}
        </div>
        <label className="check-row">
          <input type="checkbox" checked={f.hierarchy} onChange={set("hierarchy")} />
          <span>
            The transferor confirms they've applied the waste hierarchy (reduce, reuse, recycle before disposal).
          </span>
        </label>
      </section>

      <section className="tool-panel">
        <h2>3. Waste carrier</h2>
        <p className="tool-panel-sub">Whoever is taking the waste away.</p>
        <div className="form-grid">
          <div className="field">
            <label htmlFor="wtn-cname">Carrier name or company</label>
            <input id="wtn-cname" value={f.carrierName} onChange={set("carrierName")} />
          </div>
          <div className="field">
            <label htmlFor="wtn-creg">Waste carrier registration no.</label>
            <input
              id="wtn-creg"
              value={f.carrierReg}
              onChange={set("carrierReg")}
              placeholder="e.g. CBDU123456 or WCR/R/1234567"
              autoCapitalize="characters"
            />
            <span className="field-hint">
              {regWarning
                ? "That doesn't look like an EA/NRW (CBDU or CBDL) or SEPA (WCR/R/) number. Double-check it."
                : "England & Wales: CBDU or CBDL. Scotland: WCR/R/."}
            </span>
          </div>
          <div className="field">
            <label htmlFor="wtn-vreg">Vehicle reg</label>
            <input id="wtn-vreg" value={f.vehicleReg} onChange={set("vehicleReg")} autoCapitalize="characters" />
          </div>
        </div>
      </section>

      <section className="tool-panel">
        <h2>4. The waste</h2>
        <p className="notice">
          Note: Hazardous waste (marked with * such as asbestos 17 06 05*) requires a separate Hazardous
          Waste Consignment Note (in Scotland, a Special Waste Consignment Note). Don't use this form for it.
        </p>
        <div className="form-grid">
          <div className="field span-2">
            <label htmlFor="wtn-ewc">EWC code</label>
            <select id="wtn-ewc" value={f.ewcChoice} onChange={set("ewcChoice")}>
              {EWC_CODES.map((e) => (
                <option key={e.code} value={e.code}>
                  {e.code} - {e.label}
                </option>
              ))}
              <option value="other">Other non-hazardous code (type it)</option>
            </select>
          </div>
          {f.ewcChoice === "other" ? (
            <>
              <div className="field">
                <label htmlFor="wtn-ewc-code">EWC code</label>
                <input id="wtn-ewc-code" value={f.ewcOtherCode} onChange={set("ewcOtherCode")} placeholder="e.g. 17 03 02" />
              </div>
              <div className="field">
                <label htmlFor="wtn-ewc-label">What it is</label>
                <input id="wtn-ewc-label" value={f.ewcOtherLabel} onChange={set("ewcOtherLabel")} />
              </div>
            </>
          ) : null}
          <div className="field span-2">
            <label htmlFor="wtn-desc">Describe the waste</label>
            <textarea
              id="wtn-desc"
              value={f.description}
              onChange={set("description")}
              placeholder="e.g. Old plasterboard and timber stud from a kitchen strip-out"
            />
          </div>
          <div className="field">
            <label htmlFor="wtn-cont">How it's contained</label>
            <select id="wtn-cont" value={f.containment} onChange={set("containment")}>
              {CONTAINMENT.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="wtn-qty">Quantity / weight (estimate)</label>
            <input id="wtn-qty" value={f.quantity} onChange={set("quantity")} placeholder="e.g. 12 bags, approx 0.5 tonne" />
          </div>
          {f.containment === "Other" ? (
            <div className="field span-2">
              <label htmlFor="wtn-cont-other">Containment</label>
              <input id="wtn-cont-other" value={f.containmentOther} onChange={set("containmentOther")} />
            </div>
          ) : null}
        </div>
      </section>

      <section className="tool-panel">
        <h2>5. Where it's going</h2>
        <p className="tool-panel-sub">Optional, but handy if anyone asks later.</p>
        <div className="form-grid">
          <div className="field">
            <label htmlFor="wtn-dest">Transfer station / tip name</label>
            <input id="wtn-dest" value={f.destinationName} onChange={set("destinationName")} />
          </div>
          <div className="field">
            <label htmlFor="wtn-permit">Permit number</label>
            <input id="wtn-permit" value={f.destinationPermit} onChange={set("destinationPermit")} />
          </div>
        </div>
      </section>

      <section className="tool-panel">
        <h2>6. Sign it</h2>
        <p className="tool-panel-sub">Both of you sign on screen. Pass the phone over.</p>
        <div className="sig-grid">
          <div>
            <SignaturePad label="Transferor signature" onChange={setTransferorSig} />
            <div className="field" style={{ marginTop: 10 }}>
              <label htmlFor="wtn-tsign">
                Print name <span className="field-optional">(if different from above)</span>
              </label>
              <input id="wtn-tsign" value={f.transferorSignName} onChange={set("transferorSignName")} />
            </div>
          </div>
          <div>
            <SignaturePad label="Carrier signature" onChange={setCarrierSig} />
            <div className="field" style={{ marginTop: 10 }}>
              <label htmlFor="wtn-csign">
                Print name <span className="field-optional">(if different from above)</span>
              </label>
              <input id="wtn-csign" value={f.carrierSignName} onChange={set("carrierSignName")} />
            </div>
          </div>
        </div>
      </section>

      {error ? <p className="notice" role="alert">{error}</p> : null}
      <div className="tool-actions">
        <button type="submit" className="button tool-primary" disabled={busy}>
          {busy ? "Making your PDF..." : "Download waste transfer note (PDF)"}
        </button>
      </div>
    </form>
  );
}
