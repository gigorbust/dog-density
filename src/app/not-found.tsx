"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { PlaceDetail } from "@/components/PlaceDetail";
import { BASE_PATH } from "@/lib/base-path";
import { DEFAULT_PROFILE_ID } from "@/lib/profiles";

function slugFromLocation(): string | null {
  if (typeof window === "undefined") return null;
  let path = window.location.pathname;
  if (BASE_PATH && path.startsWith(BASE_PATH)) path = path.slice(BASE_PATH.length);
  const match = path.match(/^\/p\/([^/]+)\/?$/);
  return match ? decodeURIComponent(match[1]) : null;
}

export default function NotFound() {
  const [slug, setSlug] = useState<string | null | undefined>(undefined);

  useEffect(() => {
    setSlug(slugFromLocation());
  }, []);

  if (slug === undefined) {
    return <p className="status">Loading…</p>;
  }

  if (slug) {
    return <PlaceDetail slug={slug} initialProfileId={DEFAULT_PROFILE_ID} />;
  }

  return (
    <div>
      <div className="wordmark">Dog Density</div>
      <h1>That place isn’t in the directory.</h1>
      <Link href="/" className="btn" style={{ maxWidth: 280 }}>
        Back to nearby parks
      </Link>
    </div>
  );
}
