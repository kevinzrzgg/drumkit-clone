import { Section } from "@/components/Layout";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { site } from "@/components/site/site";
import { BackToTool, FaqBlock, onPage, PageHead, Sections, type ContentSection } from "@/components/site/Parts";
import { ContactForm } from "@/components/site/ContactForm";
import content from "@/content/contact.json";
import { uiStringsFor } from "@/lib/ui-strings";

const ui = uiStringsFor("en");

const c = content as unknown as { title: string; heroText?: string; sections: ContentSection[]; faq?: { question: string; answer: string }[] };
const first = c.sections.slice(0, 1);
const rest = c.sections.slice(1);

export default function ContactPage() {
  return (
    <>
      <a className="dkc-skip" href="#main">{ui.skipLabel}</a>
      <SiteHeader config={site} />
      <main id="main">
        <article className="dkc-read">
          <PageHead title={c.title} text={c.heroText} />
          <div className="dkc-contact">
            <ContactForm />
            <div className="dkc-contact-side">{first.map((s) => <Sections key={s.id} sections={[s]} />)}</div>
          </div>
          <Sections sections={rest} />
        </article>
      </main>
      <SiteFooter config={site} />
    </>
  );
}
