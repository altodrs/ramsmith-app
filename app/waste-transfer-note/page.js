import ToolHeader from "@/components/hub/ToolHeader";
import WtnBuilder from "@/components/wtn/WtnBuilder";

export const metadata = {
  title: "Free Waste Transfer Note Generator (UK) – PDF, No Login | Ramsforge",
  description:
    "Fill in a UK Duty of Care waste transfer note on your phone, sign it on screen and download the PDF. Free, no account, 15 common EWC codes built in.",
  alternates: { canonical: "https://ramsforge.co.uk/waste-transfer-note" },
};

export default function WasteTransferNotePage() {
  return (
    <main className="tool-page">
      <ToolHeader pill="Free" pillTone="free" title="Waste Transfer Note">
        Fill it in, both sign on screen, download the PDF. It has the details a Duty of Care
        transfer note asks for. No login, and nothing is saved on our side.
      </ToolHeader>

      <WtnBuilder />

      <section className="tool-panel" style={{ marginTop: 28 }}>
        <h2>What a waste transfer note is for</h2>
        <p>
          When waste leaves a site, the Duty of Care (Environmental Protection Act 1990, section 34)
          means whoever hands it over and whoever takes it should both have a written description of
          it. That's the transfer note. Both sides keep a copy for at least 2 years.
        </p>
        <p style={{ marginBottom: 0 }}>
          Check the carrier is registered before you hand anything over: the Environment Agency,
          SEPA and Natural Resources Wales all have free public registers you can search.
        </p>
      </section>
    </main>
  );
}
