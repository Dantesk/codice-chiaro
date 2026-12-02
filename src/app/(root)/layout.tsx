import type { ReactNode } from "react";

export const metadata = { title: "Codice Chiaro" };

export default function RootRedirectLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body style={{ background: "#05060d", color: "#cbd5e1", fontFamily: "system-ui, sans-serif" }}>{children}</body>
    </html>
  );
}
