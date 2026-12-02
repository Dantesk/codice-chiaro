"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

export function LangRedirect() {
  const router = useRouter();
  useEffect(() => {
    router.replace(navigator.language?.toLowerCase().startsWith("it") ? "/it/" : "/en/");
  }, [router]);
  return (
    <p style={{ padding: 40 }}>
      <Link href="/it/">Italiano</Link> · <Link href="/en/">English</Link>
    </p>
  );
}
