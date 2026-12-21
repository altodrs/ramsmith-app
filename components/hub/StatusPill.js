// FREE / £15 PAYG / BETA BOARD style labels used on cards and tool headers.
export default function StatusPill({ tone = "free", children }) {
  return <span className={`status-pill status-pill--${tone}`}>{children}</span>;
}
