import Page, { generateMetadata as langMetadata } from "../../[lang]/articles/page";

const it = { params: Promise.resolve({ lang: "it" }), searchParams: Promise.resolve({}) } as never;

export const generateMetadata = () => langMetadata(it);

export default function ItalianPage() {
  return Page(it);
}
