"use client";

import { useState } from "react";
import { DEFAULT_PROFILE_ID, PROFILE_STORAGE_KEY, PROFILES, type Profile } from "@/lib/profiles";

export function Onboarding({ onPick }: { onPick: (id: string) => void }) {
  const [selected, setSelected] = useState(DEFAULT_PROFILE_ID);

  function confirm() {
    try {
      localStorage.setItem(PROFILE_STORAGE_KEY, selected);
    } catch {
      // private mode
    }
    onPick(selected);
  }

  return (
    <div>
      <div className="wordmark" style={{ marginBottom: 22 }}>
        Dog Density
      </div>
      <h1>What do you want at the park?</h1>
      <p className="lede">
        We count dogs and kids the same way for everyone. Your pick only changes the score and the
        order of nearby places.
      </p>
      <div className="profile-grid">
        {PROFILES.map((p: Profile) => (
          <button
            key={p.id}
            type="button"
            className="profile-card"
            data-selected={p.id === selected}
            onClick={() => setSelected(p.id)}
          >
            <div className="label">{p.label}</div>
          </button>
        ))}
      </div>
      <div className="sticky-cta">
        <button className="btn" type="button" onClick={confirm}>
          Show me nearby parks
        </button>
      </div>
    </div>
  );
}
