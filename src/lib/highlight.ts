import { codeToHtml } from "shiki";

const EXT: Record<string, string> = { ts: "typescript", tsx: "tsx", js: "javascript", mjs: "javascript", py: "python", sh: "bash", yml: "yaml", yaml: "yaml", md: "markdown", json: "json", sql: "sql", go: "go", rs: "rust", toml: "toml", dockerfile: "docker" };

export function langOf(filename: string, declared?: string) {
  const ext = filename.toLowerCase().split(".").pop() ?? "";
  return (declared || EXT[ext] || ext || "text").toLowerCase();
}

/** Shiki HTML (one <span class="line"> per line), with a plain-text fallback for unknown languages. */
export async function highlight(code: string, lang: string): Promise<string> {
  try {
    return await codeToHtml(code, { lang, theme: "github-dark-default" });
  } catch {
    return codeToHtml(code, { lang: "text", theme: "github-dark-default" });
  }
}
