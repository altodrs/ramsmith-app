"use client";

import { useEffect, useRef, useState } from "react";

// Opens a watermarked sample RAMS (public/sample-rams.pdf, rendered from
// the real EV charger template with a dummy site) so buyers can see the
// layout before paying. Shows page images rather than an embedded PDF,
// because most phone browsers won't render a PDF inside a page. The images
// only load once the modal is opened, so this costs nothing up front.
export default function SampleRamsButton({ className = "sample-btn", label = "See a sample RAMS" }) {
  const dialogRef = useRef(null);
  const [opened, setOpened] = useState(false);

  useEffect(() => {
    const d = dialogRef.current;
    if (!d) return;
    const onClick = (e) => {
      if (e.target === d) d.close();
    };
    d.addEventListener("click", onClick);
    return () => d.removeEventListener("click", onClick);
  }, []);

  const open = () => {
    setOpened(true);
    dialogRef.current?.showModal();
  };

  return (
    <>
      <button type="button" className={className} onClick={open}>
        <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <path d="M14 2v6h6M8 13h8M8 17h5" />
        </svg>
        {label}
      </button>
      <dialog ref={dialogRef} className="sample-modal" aria-labelledby="sample-modal-title">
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
    </>
  );
}
