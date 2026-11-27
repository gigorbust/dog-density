"use client";

import { useState } from "react";
import { postReport } from "@/lib/reports";

function Stepper({ label, value, onChange }: { label: string; value: number; onChange: (n: number) => void }) {
  return (
    <div className="stepper">
      <span className="stepper-label">{label}</span>
      <button type="button" aria-label={`Fewer ${label}`} onClick={() => onChange(Math.max(0, value - 1))}>−</button>
      <span className="stepper-n" aria-live="polite">{value}</span>
      <button type="button" aria-label={`More ${label}`} onClick={() => onChange(Math.min(99, value + 1))}>+</button>
    </div>
  );
}

/** Small, secondary: anyone at the park can report what they see. Cam counts still win. */
export function ReportControl({ placeId, onSent }: { placeId: string; onSent: (r: { id: number; ts: number; dogs: number; kids: number }) => void }) {
  const [open, setOpen] = useState(false);
  const [dogs, setDogs] = useState(0);
  const [kids, setKids] = useState(0);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function send() {
    setBusy(true);
    setMsg(null);
    const res = await postReport(placeId, dogs, kids);
    setBusy(false);
    if (res.ok) {
      setMsg("Thanks, report added.");
      setOpen(false);
      onSent({ id: res.id, ts: res.ts, dogs, kids });
    } else {
      setMsg(res.error);
    }
  }

  return (
    <div className="report">
      {open ? (
        <div className="report-form">
          <Stepper label="dogs" value={dogs} onChange={setDogs} />
          <Stepper label="kids" value={kids} onChange={setKids} />
          <div className="report-actions">
            <button type="button" className="report-send" disabled={busy} onClick={() => void send()}>
              {busy ? "Sending…" : "Send"}
            </button>
            <button type="button" className="report-cancel" onClick={() => setOpen(false)}>Cancel</button>
          </div>
        </div>
      ) : (
        <button type="button" className="report-open" onClick={() => { setOpen(true); setMsg(null); }}>
          Report what you see
        </button>
      )}
      {msg ? <div className="report-msg">{msg}</div> : null}
    </div>
  );
}
