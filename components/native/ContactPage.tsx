import { Section } from "@/components/Layout";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { site } from "@/components/site/site";
import { BackToTool, FaqBlock, md, onPage, PageHead, Sections, type ContentSection } from "@/components/site/Parts";
import { ContactForm } from "@/components/site/ContactForm";
import content from "@/content/contact.json";
import { uiStringsFor } from "@/lib/ui-strings";

const ui = uiStringsFor("en");

const c = content as unknown as { title: string; heroText?: string; dateModified?: string; sections: ContentSection[]; faq?: { question: string; answer: string }[] };

export default function ContactPage() {
  return (
    <>
      <a className="dkc-skip" href="#main">{ui.skipLabel}</a>
      <SiteHeader config={site} />
      <main id="main">
        <article className="dkc-read">
          <PageHead title={c.title} />
          <div className="dkc-contact">
            <ContactForm />
          </div>
          {/* The explanation follows the form, so the first screen is the form. */}
          {c.heroText ? <p className="dkc-lede dkc-lede-after">{md(c.heroText)}</p> : null}
          <Sections sections={c.sections} />
          {c.dateModified ? (
            <p className="dkc-updated">Last updated: <time dateTime={c.dateModified}>{c.dateModified}</time></p>
          ) : null}
        </article>
      </main>
      <SiteFooter config={site} />
    </>
  );
}
