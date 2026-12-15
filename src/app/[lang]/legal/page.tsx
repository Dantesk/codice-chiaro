import { pageMeta } from "@/lib/seo";
import { notFound } from "next/navigation";
import { isLang, type Lang } from "@/lib/content";
import { fmtDate, REPO_URL } from "@/lib/i18n";
import { LEGAL_UPDATED, OWNER } from "@/lib/site";

export async function generateMetadata({ params }: PageProps<"/[lang]/legal">) {
  const { lang } = await params;
  return isLang(lang) ? pageMeta(lang, "legal/", lang === "en" ? "Legal notes" : "Note legali") : {};
}

const contact = (lang: Lang) =>
  OWNER.email ? (
    <a href={`mailto:${OWNER.email}`}>{OWNER.email}</a>
  ) : REPO_URL ? (
    <a href={`${REPO_URL}/issues`} target="_blank" rel="noreferrer">
      {lang === "en" ? "GitHub issues" : "le issue di GitHub"}
    </a>
  ) : (
    <span>—</span>
  );

export default async function Legal({ params }: PageProps<"/[lang]/legal">) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const owner = OWNER.name || "Codice Chiaro";
  const repo = REPO_URL ? (
    <a href={REPO_URL} target="_blank" rel="noreferrer">
      GitHub
    </a>
  ) : (
    "GitHub"
  );
  return (
    <div className="page legal">
      <h1 className="page-title">{lang === "en" ? "Legal notes" : "Note legali"}</h1>
      <p className="page-text">
        {lang === "en" ? "Terms of use, privacy and cookies, and the rules for the code published on this site." : "Termini d'uso, privacy e cookie, e le regole sul codice pubblicato in questo sito."}{" "}
        <span className="legal-date">
          {lang === "en" ? "Last updated" : "Ultimo aggiornamento"}: {fmtDate(LEGAL_UPDATED, lang)}
        </span>
      </p>

      <nav className="legal-toc">
        {(lang === "en" ? ["Terms of use", "The code on this site", "Privacy", "Cookies", "Licenses and trademarks", "Use of artificial intelligence", "Contacts"] : ["Termini d'uso", "Il codice di questo sito", "Privacy", "Cookie", "Licenze e marchi", "Uso dell'intelligenza artificiale", "Contatti"]).map((x, i) => (
          <a key={x} href={`#l${i + 1}`}>
            {x}
          </a>
        ))}
      </nav>

      {lang === "en" ? (
        <div className="prose legal-body">
          <h2 id="l1">1. Terms of use</h2>
          <p>
            Codice Chiaro is a personal technical blog run by {owner} (VAT IT{OWNER.vat}). Its content (articles, figures, code examples) is published for <strong>educational and informational purposes</strong> only and does not
            constitute professional advice, an audit or a security assessment of your systems.
          </p>
          <p>
            Content is written with care and technically reviewed, but it may contain errors or become outdated: versions, vulnerabilities and best practices change quickly. Always check the cited
            sources and the official documentation before acting. To the extent permitted by law, the author is not liable for damages arising from the use of the content.
          </p>
          <p>Using the site means accepting these terms. They may be updated: the date at the top shows the current version.</p>

          <h2 id="l2">2. The code on this site</h2>
          <p>
            The code examples are <strong>teaching material</strong>: they exist to make a concept understandable, not to be copied into production as they are. Before using any of them:
          </p>
          <ul>
            <li>read it and understand what every part does;</li>
            <li>adapt it to your context (versions, configuration, threat model) and test it in an isolated environment;</li>
            <li>have it reviewed like any other code that enters your systems.</li>
          </ul>
          <p>
            The examples are provided <strong>&quot;as is&quot;</strong>, without warranties of any kind (see the license). The security content is <strong>defensive only</strong>: it shows how to recognize,
            prevent and mitigate risks. This site does not publish exploits, payloads, malware or instructions to attack systems, and examples are checked for this before publication.
          </p>
          <p>
            It is <strong>forbidden</strong> to use the content to access systems without authorization, to harm users or third parties, or to circumvent security measures. Test only on systems you own or
            are explicitly authorized to test.
          </p>
          <p>If you find an error or code that could be harmful, please report it (see Contacts): it will be corrected or removed.</p>

          <h2 id="l3">3. Privacy</h2>
          <p>
            The site <strong>does not collect personal data</strong>: there are no forms, accounts, comments, newsletters, analytics or advertising. Fonts are served by the site itself, with no requests to
            third parties.
          </p>
          <p>
            The site is hosted on GitHub Pages: to deliver the pages and protect the service, GitHub (GitHub, Inc.) processes technical data such as the IP address of visitors, as described in the{" "}
            <a href="https://docs.github.com/site-policy/privacy-policies/github-general-privacy-statement" target="_blank" rel="noreferrer">
              GitHub Privacy Statement
            </a>
            . The author has no access to these logs.
          </p>
          <p>Links to external sites (sources, GitHub, social networks) lead to services with their own privacy policies.</p>
          <p>
            If you write to the contact below, your email address and message are used only to reply. You can exercise the rights provided by the GDPR (access, rectification, erasure, objection) by
            writing to the same contact, and lodge a complaint with your data protection authority.
          </p>

          <h2 id="l4">4. Cookies</h2>
          <p>
            The site <strong>does not use cookies</strong> or similar technologies (local storage, tracking pixels, fingerprinting), neither technical nor for profiling. For this reason no cookie banner is
            shown. If this ever changes, this page and the consent mechanism will be updated before it happens.
          </p>

          <h2 id="l5">5. Licenses and trademarks</h2>
          <p>
            The code examples are released under the MIT license (see the repository on {repo}). Texts and figures are © {owner}: you can quote them with a link to the source. Product and company names
            mentioned in the articles are trademarks of their respective owners and are cited for informational purposes only.
          </p>

          <h2 id="l6">6. Use of artificial intelligence</h2>
          <p>
            Articles, figures, code examples and social posts are <strong>drafted with the help of generative AI</strong> (Claude, by Anthropic), starting from the cited sources. Every piece is then
            reviewed by {owner}, who checks facts, sources and code, changes or discards what does not hold up, and takes <strong>editorial responsibility</strong> for what is published.
          </p>
          <p>
            The voice that narrates the videos on social networks is a <strong>synthetic voice generated with AI</strong>: this is stated in the video and in the caption. The site does not publish
            AI-generated images or audio that imitate real people.
          </p>
          <h2 id="l7">7. Contacts</h2>
          <p>For reports, corrections or privacy requests: {contact(lang)}.</p>
        </div>
      ) : (
        <div className="prose legal-body">
          <h2 id="l1">1. Termini d&apos;uso</h2>
          <p>
            Codice Chiaro è un blog tecnico personale curato da {owner} (P. IVA {OWNER.vat}). I contenuti (articoli, figure, esempi di codice) sono pubblicati <strong>a solo scopo didattico e informativo</strong> e non
            costituiscono consulenza professionale, audit o valutazione di sicurezza dei tuoi sistemi.
          </p>
          <p>
            I contenuti sono scritti con cura e revisionati tecnicamente, ma possono contenere errori o diventare obsoleti: versioni, vulnerabilità e buone pratiche cambiano in fretta. Verifica sempre le
            fonti citate e la documentazione ufficiale prima di agire. Nei limiti consentiti dalla legge, l&apos;autore non risponde di danni derivanti dall&apos;uso dei contenuti.
          </p>
          <p>Usare il sito significa accettare questi termini. Possono essere aggiornati: la data in alto indica la versione in vigore.</p>

          <h2 id="l2">2. Il codice di questo sito</h2>
          <p>
            Gli esempi di codice sono <strong>materiale didattico</strong>: servono a rendere comprensibile un concetto, non a essere copiati e incollati in produzione così come sono. Prima di usarne uno:
          </p>
          <ul>
            <li>leggilo e capisci cosa fa ogni parte;</li>
            <li>adattalo al tuo contesto (versioni, configurazione, modello di minaccia) e provalo in un ambiente isolato;</li>
            <li>fallo revisionare come qualsiasi altro codice che entra nei tuoi sistemi.</li>
          </ul>
          <p>
            Gli esempi sono forniti <strong>&quot;così come sono&quot;</strong>, senza garanzie di alcun tipo (vedi la licenza). I contenuti di sicurezza sono <strong>esclusivamente difensivi</strong>: mostrano
            come riconoscere, prevenire e mitigare i rischi. Il sito non pubblica exploit, payload, malware o istruzioni per attaccare sistemi, e gli esempi vengono controllati per questo prima della
            pubblicazione.
          </p>
          <p>
            È <strong>vietato</strong> usare i contenuti per accedere a sistemi senza autorizzazione, danneggiare utenti o terzi o aggirare misure di sicurezza. Fai test solo su sistemi tuoi o per i quali hai
            un&apos;autorizzazione esplicita.
          </p>
          <p>Se trovi un errore o un codice che potrebbe essere dannoso, segnalalo (vedi Contatti): verrà corretto o rimosso.</p>

          <h2 id="l3">3. Privacy</h2>
          <p>
            Il sito <strong>non raccoglie dati personali</strong>: non ci sono moduli, account, commenti, newsletter, strumenti di analisi o pubblicità. I font sono serviti dal sito stesso, senza richieste a
            terzi.
          </p>
          <p>
            Il sito è ospitato su GitHub Pages: per distribuire le pagine e proteggere il servizio, GitHub (GitHub, Inc.) tratta dati tecnici come l&apos;indirizzo IP dei visitatori, come descritto nella{" "}
            <a href="https://docs.github.com/site-policy/privacy-policies/github-general-privacy-statement" target="_blank" rel="noreferrer">
              GitHub Privacy Statement
            </a>
            . L&apos;autore non ha accesso a questi log.
          </p>
          <p>I link a siti esterni (fonti, GitHub, social network) portano a servizi con una propria informativa privacy.</p>
          <p>
            Se scrivi al contatto indicato sotto, indirizzo email e messaggio sono usati solo per risponderti. Puoi esercitare i diritti previsti dal GDPR (accesso, rettifica, cancellazione, opposizione)
            scrivendo allo stesso contatto, e proporre reclamo al Garante per la protezione dei dati personali.
          </p>

          <h2 id="l4">4. Cookie</h2>
          <p>
            Il sito <strong>non usa cookie</strong> né tecnologie simili (local storage, pixel di tracciamento, fingerprinting), né tecnici né di profilazione. Per questo non viene mostrato alcun banner. Se in
            futuro cambiasse, questa pagina e il meccanismo di consenso verranno aggiornati prima.
          </p>

          <h2 id="l5">5. Licenze e marchi</h2>
          <p>
            Gli esempi di codice sono rilasciati con licenza MIT (vedi il repository su {repo}). Testi e figure sono © {owner}: puoi citarli con un link alla fonte. I nomi di prodotti e aziende citati negli
            articoli sono marchi dei rispettivi titolari e sono usati solo a scopo informativo.
          </p>

          <h2 id="l6">6. Uso dell&apos;intelligenza artificiale</h2>
          <p>
            Articoli, figure, esempi di codice e post social sono <strong>scritti con l&apos;aiuto dell&apos;intelligenza artificiale generativa</strong> (Claude, di Anthropic), partendo dalle fonti
            citate. Ogni contenuto è poi rivisto da {owner}, che verifica fatti, fonti e codice, corregge o scarta ciò che non regge e si assume la <strong>responsabilità editoriale</strong> di
            ciò che viene pubblicato.
          </p>
          <p>
            La voce che racconta i video sui social è una <strong>voce sintetica generata con l&apos;IA</strong>: è indicato nel video e nella didascalia. Il sito non pubblica immagini o audio
            generati con l&apos;IA che imitano persone reali.
          </p>
          <h2 id="l7">7. Contatti</h2>
          <p>Per segnalazioni, correzioni o richieste sulla privacy: {contact(lang)}.</p>
        </div>
      )}
    </div>
  );
}
