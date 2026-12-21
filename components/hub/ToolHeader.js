import StatusPill from "./StatusPill";

// Shared page header for the 4 pillar tools: pill, Anton H1, one-line intro.
export default function ToolHeader({ pill, pillTone, title, children }) {
  return (
    <header className="tool-header">
      {pill ? <StatusPill tone={pillTone}>{pill}</StatusPill> : null}
      <h1>{title}</h1>
      {children ? <p className="tool-header-lede">{children}</p> : null}
    </header>
  );
}
