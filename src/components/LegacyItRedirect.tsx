"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

const BASE = process.env.NEXT_PUBLIC_BASE_PATH || "";

/** Old /it/... address: Italian now lives at the root, go there keeping the rest of the path. */
export function LegacyItRedirect() {
  const pathname = usePathname();
  const to = `${BASE}${pathname.replace(/^\/it(?=\/|$)/, "") || "/"}`;
  useEffect(() => {
    location.replace(to + location.search + location.hash);
  }, [to]);
  return (
    <p style={{ padding: 40, fontFamily: "system-ui, sans-serif" }}>
      <a href={to}>Codice Chiaro</a>
    </p>
  );
}
