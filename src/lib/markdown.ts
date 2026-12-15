import { Marked, type Tokens } from "marked";

/*
 * Article bodies are Markdown. Raw HTML is dropped, and links keep only safe destinations (an allow-list:
 * http(s), mailto, in-page anchors and site paths): anything else, such as javascript: or data:, becomes plain
 * text. Images load only over https.
 */

const SAFE_HREF = /^(https?:\/\/|mailto:|#|\/(?!\/))/i;

/** The link destination if it is safe to put in an href, otherwise null. */
export const safeHref = (href: string): string | null => {
  const h = href.trim();
  return SAFE_HREF.test(h) ? h : null;
};

const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const md = new Marked({ gfm: true, breaks: false });
md.use({
  renderer: {
    html: () => "",
    // returning false hands the token back to marked's default renderer
    link(token: Tokens.Link) {
      return safeHref(token.href) ? false : this.parser.parseInline(token.tokens);
    },
    image(token: Tokens.Image) {
      return /^https:\/\//i.test(token.href.trim()) ? false : escapeHtml(token.text);
    },
  },
});

export const mdToHtml = (src: string) => md.parse(src, { async: false }) as string;
export const mdInline = (src: string) => md.parseInline(src, { async: false }) as string;
