import type { ReactNode } from "react";
import Link from "next/link";
import { Faq, Section } from "@/components/Layout";
import { uiStringsFor, type FaqItem } from "@/lib/ui-strings";

export type ContentSection = {
  id: string; title: string; body?: string;
  /** True: the section opens collapsed (a bare <details>, the kit's expandable row) so a page keeps its depth out of the first read. */
  collapsed?: boolean;
  items?: { title: string; body: string }[];
  steps?: { title: string; body: string }[];
  table?: { caption?: string; columns: string[]; rows: { cells: string[] }[] };
  image?: { src: string; alt: string; width?: number; height?: number; caption?: string };
  /** Non-collapsed only: a side column beside the body (Layout composes it), so long prose never leaves an empty half. */
  aside?: { title?: string; items?: { title: string; body: string }[] };
};

const ui = uiStringsFor("en");

/** Body text with its [links](href) made real. */
export function md(text: string | undefined): ReactNode[] {
  return (text || "").split(/(\[[^\]]+\]\([^)]+\))/g).filter(Boolean).map((part, i) => {
    const m = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(part);
    if (!m) return part;
    const external = /^https?:/.test(m[2]);
    return external
      ? <a key={i} href={m[2]} target="_blank" rel="noopener noreferrer">{m[1]}</a>
      : <Link key={i} href={m[2]}>{m[1]}</Link>;
  });
}

export function Paragraphs({ body }: { body?: string }) {
  return <>{(body || "").split(/\n{2,}/).filter(Boolean).map((p, i) => <p key={i}>{md(p)}</p>)}</>;
}

/** One section's inner content, shared by the open and the collapsed rendering. */
function SectionContent({ s, extra }: { s: ContentSection; extra?: (id: string) => ReactNode }) {
  return (
    <>
      {s.body ? <Paragraphs body={s.body} /> : null}
      {s.image ? (
        <figure className="dkc-figure">
          <img src={s.image.src} alt={s.image.alt} width={s.image.width} height={s.image.height} loading="lazy" decoding="async" />
          {s.image.caption ? <figcaption>{s.image.caption}</figcaption> : null}
        </figure>
      ) : null}
      {s.items?.length ? (
        <dl className="dkc-defs">
          {s.items.map((it) => <div key={it.title}><dt>{it.title}</dt><dd>{md(it.body)}</dd></div>)}
        </dl>
      ) : null}
      {s.steps?.length ? (
        <ol className="dkc-steps">
          {s.steps.map((st) => <li key={st.title}><h3>{st.title}</h3><p>{md(st.body)}</p></li>)}
        </ol>
      ) : null}
      {s.table ? (
        <div className="ss-scroll dkc-table">
          <table>
            {s.table.caption ? <caption>{s.table.caption}</caption> : null}
            <thead><tr>{s.table.columns.map((c) => <th key={c} scope="col">{c}</th>)}</tr></thead>
            <tbody>{s.table.rows.map((r, n) => <tr key={n}>{r.cells.map((c, j) => j === 0 ? <th key={j} scope="row">{md(c)}</th> : <td key={j}><span className="ss-cell">{md(c)}</span></td>)}</tr>)}</tbody>
          </table>
        </div>
      ) : null}
      {extra?.(s.id)}
    </>
  );
}

/** A section's side column: short facts beside long prose, so the body never leaves an empty half. */
export function renderAside(a?: ContentSection["aside"]): ReactNode {
  if (!a || !a.items?.length) return undefined;
  return (
    <>
      {a.title ? <h3>{a.title}</h3> : null}
      <dl className="dkc-defs">
        {a.items.map((it) => <div key={it.title}><dt>{it.title}</dt><dd>{md(it.body)}</dd></div>)}
      </dl>
    </>
  );
}

/** The page's sections, in the order the content lists them. */
export function Sections({ sections, lead, extra }: { sections: ContentSection[]; lead?: ReactNode; extra?: (id: string) => ReactNode }) {
  return (
    <>
      {sections.map((s, i) => s.collapsed ? (
        /** Collapsed section: the kit's bare-details expandable row, title as summary, all copy kept. */
        <details key={s.id || i} id={s.id}>
          <summary>{s.title}</summary>
          <SectionContent s={s} extra={extra} />
        </details>
      ) : (
        <Section key={s.id || i} id={s.id} title={s.title} lead={i === 0 ? lead : undefined} aside={renderAside(s.aside)}>
          <SectionContent s={s} extra={extra} />
        </Section>
      ))}
    </>
  );
}

export function PageHead({ title, text, aside }: { title: string; text?: string; aside?: ReactNode }) {
  return (
    <div className="dkc-pagehead">
      <h1>{title}</h1>
      {text ? <p className="dkc-lede">{md(text)}</p> : null}
      {aside}
    </div>
  );
}

/** Links to each section: a long page's index. */
export function onPage(sections: ContentSection[]) {
  return (
    <nav className="dkc-onpage" aria-label={ui.onPage}>
      <p>{ui.onPage}</p>
      <ol>{sections.map((s) => <li key={s.id}><a href={`#${s.id}`}>{s.title}</a></li>)}</ol>
    </nav>
  );
}

export function FaqBlock({ items }: { items: FaqItem[] | undefined }) {
  return items?.length ? <Faq items={items} /> : null;
}

/** A reading page's way back to the tool, by its own verb. */
export function BackToTool({ title, line }: { title: string; line: string }) {
  return (
    <Section id="back-to-the-tool" title={title} band className="ss-closing">
      <p>{md(line)}</p>
      <p><Link className="dkc-btn" href="/#loop-to-kit">{ui.sliceALoop}</Link></p>
    </Section>
  );
}
