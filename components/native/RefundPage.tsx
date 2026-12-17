import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { BackToTool, FaqBlock, onPage, PageHead, Paragraphs, Sections, type ContentSection } from "@/components/site/Parts";
import { site } from "@/components/site/site";
import { uiStringsFor } from "@/lib/ui-strings";
import content from "@/content/refund.json";

const ui = uiStringsFor("en");
const c = content as unknown as { title: string; heroText?: string; sections: ContentSection[]; faq?: { question: string; answer: string }[] };

export default function RefundPage() {
  return (
    <>
      <a className="dkc-skip" href="#main">{ui.skipLabel}</a>
      <SiteHeader config={site} />
      <main id="main">
        <article className="dkc-read dkc-legal">
          <div className="dkc-legal-grid">
            <PageHead title={c.title.replace(/ \| .*| — .*/, "")} text={c.heroText} />
            {onPage(c.sections)}
          </div>
          <Sections sections={c.sections} />
          <FaqBlock items={c.faq} />
          <BackToTool title={ui.backTitle} line={ui.backLine} />
        </article>
      </main>
      <SiteFooter config={site} />
    </>
  );
}
