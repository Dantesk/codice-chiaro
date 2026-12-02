import { LangRedirect } from "./redirect";

/** "/" picks the language from the browser (static hosting: no server redirects). */
export default function Root() {
  return <LangRedirect />;
}
