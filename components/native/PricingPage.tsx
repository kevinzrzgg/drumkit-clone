import Link from "next/link";
import { site } from "@/components/site/site";
import { Section } from "@/components/Layout";
import { Sections } from "@/components/site/Parts";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { BackToTool, FaqBlock, onPage, PageHead, Paragraphs, renderAside, md, type ContentSection } from "@/components/site/Parts";
import { uiStringsFor } from "@/lib/ui-strings";
import content from "@/content/pricing.json";

const ui = uiStringsFor("en");
const c = content as unknown as { title: string; heroText?: string; sections: ContentSection[]; faq?: { question: string; answer: string }[] };
const plans = c.sections.find((s) => s.id === "plans");
const compare = c.sections.find((s) => s.id === "compare");
const other = c.sections.filter((s) => s !== plans && s !== compare);
const RECOMMENDED = /recommended/i;

/** "$8 a month." → price and the rest of the line. */
function splitPrice(body: string): { price: string; per: string; rest: string } {
  const m = /^(\$[\d.,]+)([^.]*)\.\s*(.*)$/.exec(body);
  if (!m) return { price: "", per: "", rest: body };
  return { price: m[1], per: m[2].trim(), rest: m[3] };
}

export default function PricingPage() {
  const t = c.sections.find((s) => s.id === "plans")?.table;
  return (
    <>
      <a className="dkc-skip" href="#main">{ui.skipLabel}</a>
      <SiteHeader config={site} />
      <main id="main">
        <PageHead title="Drumkit Clone pricing" text={c.heroText} />
        <Section id="plans" title={plans?.title || "The plans"}>
          <Paragraphs body={plans?.body} />
          <div className="dkc-glance">{renderAside(plans?.aside)}</div>
          <ul className="dkc-plans">
            {(plans?.items || []).map((it) => {
              const rec = RECOMMENDED.test(it.title);
              const { price, per, rest } = splitPrice(it.body);
              return (
                <li key={it.title} className="dkc-plan" data-featured={rec ? "" : undefined}>
                  <h3>{md(it.title.replace(/ – .*/, ""))}</h3>
                  {price ? <p className="dkc-price"><strong>{price}</strong>{per ? <span> {per}</span> : null}</p> : <p className="dkc-price"><strong>{md(it.body)}</strong></p>}
                  {price ? <p>{md(rest)}</p> : null}
                  {rec ? <p className="dkc-plan-flag">{ui.recommended}</p> : null}
                </li>
              );
            })}
          </ul>
          <p className="dkc-noted">{ui.salesClosed} <Link href="/">{ui.freeToolLink}</Link></p>
        </Section>
        <Section id="compare" title={compare?.title}>
          <Paragraphs body={compare?.body} />
          {compare?.table ? (
            <div className="ss-scroll dkc-table">
              <table>
                {compare.table.caption ? <caption>{compare.table.caption}</caption> : null}
                <thead><tr><th scope="col">{ui.feature}</th>{compare.table.columns.map((col) => <th key={col} scope="col">{col}</th>)}</tr></thead>
                <tbody>{compare.table.rows.map((r, n) => <tr key={n}><td className="dkc-rowhead">{r.cells[0]}</td>{r.cells.slice(1).map((v, j) => <td key={j}>{v}</td>)}</tr>)}</tbody>
              </table>
            </div>
          ) : null}
        </Section>
        <Sections sections={other} />
        <FaqBlock items={c.faq} />
        <BackToTool title={ui.backTitle} line={ui.backLine} />
      </main>
      <SiteFooter config={site} />
    </>
  );
}
