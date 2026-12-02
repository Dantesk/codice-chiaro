/*
 * Who runs the site (shown in the legal page). Set in the deploy workflow or .env:
 * NEXT_PUBLIC_OWNER_NAME (person or business name) and NEXT_PUBLIC_CONTACT_EMAIL.
 */
export const OWNER = {
  name: process.env.NEXT_PUBLIC_OWNER_NAME || "",
  email: process.env.NEXT_PUBLIC_CONTACT_EMAIL || "",
};

/** Last update of the legal texts (change it when they change). */
export const LEGAL_UPDATED = "2026-12-02";
