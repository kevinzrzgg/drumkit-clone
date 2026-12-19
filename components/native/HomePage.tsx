import home from "@/content/home.json";
import config from "@/lib/site-config.json";
import { site } from "@/components/site/site";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { LoopToKit } from "@/components/native/LoopToKit";
import { Sections, FaqBlock, type ContentSection } from "@/components/site/Parts";
import { uiStringsFor } from "@/lib/ui-strings";

const ui = uiStringsFor("en");
const c = home as unknown as { h1: string; dateModified?: string; heroText?: string; lede?: string; sections: ContentSection[]; faq: { question: string; answer: string }[]; faqDownload?: { question: string; answer: string }[] };
const hero = (config as { hero?: { lede?: string; ctas?: { label: string; href: string }[] } }).hero;

export default function HomePage() {
  return (
    <>
      <a className="dkc-skip" href="#main">{ui.skipLabel}</a>
      <SiteHeader config={site} />
      <main id="main">
        <div className="dkc-hero">
          <h1 id="dkc-title">{c.h1}</h1>
          <LoopToKit ui={ui} id="loop-to-kit" />
          <p className="dkc-lede">{c.heroText || c.lede || hero?.lede}</p>
        </div>
        <div className="dkc-body">
          <Sections
            sections={c.sections}
            extra={(id) => id === "faq" ? <FaqBlock items={c.faq} /> : id === "download-faq" ? <FaqBlock items={c.faqDownload} /> : id === "start" ? (
              <p><a className="dkc-backtool" href="#loop-to-kit">{ui.sliceALoop}</a></p>
            ) : null}
          />
          {c.dateModified ? (
            <p className="dkc-updated">Last updated: <time dateTime={c.dateModified}>{c.dateModified}</time></p>
          ) : null}
        </div>
      </main>
      <SiteFooter config={site} />
    </>
  );
}
