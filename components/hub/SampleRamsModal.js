"use client";

import { useEffect, useRef, useState } from "react";
import { OPEN_SAMPLE_EVENT } from "./SampleRamsButton";

// The watermarked sample RAMS (public/sample-rams.pdf, rendered from the
// real EV charger template with a dummy site). Render this once per page;
// every SampleRamsButton opens this same instance. Shows page images rather
// than an embedded PDF, because most phone browsers won't render a PDF
// inside a page. The images only load once the modal is first opened.
export default function SampleRamsModal() {
  const dialogRef = useRef(null);
  const [opened, setOpened] = useState(false);

  useEffect(() => {
    const d = dialogRef.current;
    const open = () => {
      setOpened(true);
      if (d && !d.open) d.showModal();
    };
    const onBackdrop = (e) => {
      if (e.target === d) d.close();
    };
    window.addEventListener(OPEN_SAMPLE_EVENT, open);
    d?.addEventListener("click", onBackdrop);
    return () => {
      window.removeEventListener(OPEN_SAMPLE_EVENT, open);
      d?.removeEventListener("click", onBackdrop);
    };
  }, []);

  return (
    <dialog ref={dialogRef} id="sample-rams-modal" className="sample-modal" aria-labelledby="sample-modal-title">
      <div className="sample-modal-head">
        <div>
          <p className="sample-modal-eyebrow">Sample document</p>
          <h2 id="sample-modal-title">EV charger installation RAMS</h2>
        </div>
        <button
          type="button"
          className="sample-modal-close"
          onClick={() => dialogRef.current?.close()}
          aria-label="Close sample"
        >
          &times;
        </button>
      </div>
      <p className="sample-modal-note">
        This is what you get for £15: method statement, rated hazards, PPE and
        emergency procedures, with your site address and name on it. Yours
        comes without the watermark.
      </p>
      <div className="sample-modal-pages">
        {opened ? (
          <>
            <img src="/sample-rams-p1.webp" alt="Sample RAMS page 1: regulations, method statement and hazard assessment" width="1075" height="1521" />
            <img src="/sample-rams-p2.webp" alt="Sample RAMS page 2: PPE, emergency procedures and sign-off" width="1075" height="1521" loading="lazy" />
          </>
        ) : null}
      </div>
      <div className="sample-modal-foot">
        <a href="/sample-rams.pdf" target="_blank" rel="noopener" className="sample-modal-pdf">
          Open the sample PDF
        </a>
        <a href="/#start" className="button sample-modal-cta" onClick={() => dialogRef.current?.close()}>
          Create my RAMS — £15
        </a>
      </div>
    </dialog>
  );
}
