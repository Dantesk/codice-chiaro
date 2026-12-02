import { Marked } from "marked";

// Article bodies are Markdown; raw HTML is dropped.
const md = new Marked({ gfm: true, breaks: false });
md.use({ renderer: { html: () => "" } });

export const mdToHtml = (src: string) => md.parse(src, { async: false }) as string;
export const mdInline = (src: string) => md.parseInline(src, { async: false }) as string;
