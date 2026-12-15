"use client";

import Link from "next/link";
import { useState, type ComponentProps } from "react";

/*
 * Link that prefetches the target page only when the reader shows intent (pointer over it, keyboard focus, touch),
 * not as soon as it scrolls into view: a page full of article links no longer downloads every linked page
 * (one request per link) on load. Pattern from the Next.js prefetching guide ("Hover-triggered prefetch").
 */
export function IntentLink({ onMouseEnter, onFocus, onTouchStart, ...props }: ComponentProps<typeof Link>) {
  const [intent, setIntent] = useState(false);
  const show = () => setIntent(true);
  return (
    <Link
      {...props}
      prefetch={intent ? null : false}
      onMouseEnter={(e) => (show(), onMouseEnter?.(e))}
      onFocus={(e) => (show(), onFocus?.(e))}
      onTouchStart={(e) => (show(), onTouchStart?.(e))}
    />
  );
}
