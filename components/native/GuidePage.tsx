import Link from "next/link";

import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { BackToTool, FaqBlock, onPage, PageHead, Sections, type ContentSection } from "@/components/site/Parts";
import { site } from "@/components/site/site";
import { uiStringsFor } from "@/lib/ui-strings";
import content from "@/content/how-to-extract-drum-samples-from-a-song.json";

const ui = uiStringsFor("en");
type Cta = { label: string; href: string; primary?: boolean };
const c = content as unknown as {
  h1: string;
  heroText?: string;
  ctas?: Cta[];
  sections: ContentSection[];
  faq?: { question: string; answer: string }[];
};

/** The how-to guide: its words come from content/how-to-extract-drum-samples-from-a-song.json as they are. */
export default function GuidePage() {
  return (
    <>
      <a className="dkc-skip" href="#main">{ui.skipLabel}</a>
      <SiteHeader config={site} />
      <main id="main">
        <PageHead title={c.h1} text={c.heroText} />
        {c.ctas?.length ? (
          <p className="dkc-actions">
            {c.ctas.map((cta) =>
              cta.primary
                ? <Link key={cta.href} className="dkc-backtool" href={cta.href}>{cta.label}</Link>
                : <Link key={cta.href} href={cta.href}>{cta.label}</Link>
            )}
          </p>
        ) : null}
        <div className="dkc-read">
          {onPage(c.sections)}
          <Sections sections={c.sections} />
        </div>
        <FaqBlock items={c.faq} />
        <BackToTool title={ui.backTitle} line={ui.backLine} />
      </main>
      <SiteFooter config={site} />
    </>
  );
}
