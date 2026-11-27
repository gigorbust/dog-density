"use client";

import { PROFILE_STORAGE_KEY, PROFILES, type Profile } from "@/lib/profiles";

export function ProfileSwitcher({
  open,
  currentId,
  onClose,
  onPick,
}: {
  open: boolean;
  currentId: string;
  onClose: () => void;
  onPick: (id: string) => void;
}) {
  if (!open) return null;
  return (
    <div className="card" style={{ marginBottom: 16 }}>
      <div className="section-label">
        <span>What do you want at the park?</span>
        <button type="button" className="chip" onClick={onClose}>
          Close
        </button>
      </div>
      <div className="profile-grid">
        {PROFILES.map((p: Profile) => (
          <button
            key={p.id}
            type="button"
            className="profile-card"
            data-selected={p.id === currentId}
            onClick={() => {
              try {
                localStorage.setItem(PROFILE_STORAGE_KEY, p.id);
              } catch {
                /* ignore */
              }
              onPick(p.id);
              onClose();
            }}
          >
            <div className="label">{p.label}</div>
          </button>
        ))}
      </div>
    </div>
  );
}
