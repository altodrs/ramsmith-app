"use client";

// Opens the one shared sample RAMS modal (SampleRamsModal), wherever the
// button sits on the page. If no modal is on the page, falls back to
// opening the sample PDF in a new tab.
export const OPEN_SAMPLE_EVENT = "ramsforge:open-sample-rams";

export default function SampleRamsButton({ className = "sample-btn", label = "See a sample RAMS" }) {
  const open = () => {
    if (document.getElementById("sample-rams-modal")) {
      window.dispatchEvent(new Event(OPEN_SAMPLE_EVENT));
    } else {
      window.open("/sample-rams.pdf", "_blank", "noopener");
    }
  };

  return (
    <button type="button" className={className} onClick={open} aria-haspopup="dialog">
      <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
        <path d="M14 2v6h6M8 13h8M8 17h5" />
      </svg>
      {label}
    </button>
  );
}
