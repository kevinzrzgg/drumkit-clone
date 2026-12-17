import home from "@/content/home.json";
import config from "@/lib/site-config.json";
import { site } from "@/components/site/site";
import { ContactForm } from "@/components/site/ContactForm";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { LoopToKit } from "@/components/native/LoopToKit";
import { Sections, FaqBlock, type ContentSection } from "@/components/site/Parts";
import { uiStringsFor } from "@/lib/ui-strings";

const ui = uiStringsFor("en");
const c = home as unknown as { h1: string; heroText?: string; lede?: string; sections: ContentSection[]; faq: { question: string; answer: string }[] };
const hero = (config as { hero?: { lede?: string; ctas?: { label: string; href: string }[] } }).hero;

export default function HomePage() {
  return (
    <>
      <a className="dkc-skip" href="#main">{ui.skipLabel}</a>
      <SiteHeader config={site} />
      <main id="main">
        <section className="dkc-hero" aria-labelledby="dkc-title">
          <h1 id="dkc-title">{c.h1}</h1>
          <LoopToKit ui={ui} id="loop-to-kit" />
          <p className="dkc-lede">{c.heroText || c.lede || hero?.lede}</p>
        </section>
        <div className="dkc-body">
          <Sections
            sections={c.sections}
            extra={(id) => id === "faq" ? <FaqBlock items={c.faq} /> : id === "start" ? (
              <p><a className="dkc-backtool" href="#loop-to-kit">{ui.sliceALoop}</a></p>
            ) : null}
          />
        </div>
        <section className="dkc-body dkc-contact" id="contact" aria-labelledby="dkc-contact-title">
          <h2 id="dkc-contact-title">{ui.contactHeading}</h2>
          <p>{ui.contactLine}</p>
          <ContactForm />
          <p><a className="dkc-backtool" href="#loop-to-kit">{ui.sliceALoop}</a></p>
        </section>
      </main>
      <SiteFooter config={site} />
    </>
  );
}
