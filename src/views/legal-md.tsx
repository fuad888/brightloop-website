/** @jsxImportSource hono/jsx */
// Renders the small markdown subset of the legal drafts (docs/legal/*.md): headings, paragraphs, lists, tables, quotes,
// **bold**, _italic_, links to our own pages. Output goes through hono/jsx, so every text is escaped (no raw HTML anywhere).
// Text in [square brackets] is a placeholder the owner has to fill in before launch: it is highlighted so it cannot be missed.
import type { Child } from "hono/jsx";
import type { Lang } from "../i18n/strings";

const LINK = /\[([^\]]+)\]\((\/\[lang\][^)\s]*|https?:\/\/[^)\s]+)\)/;

function inline(text: string, lang: Lang, key: string): Child[] {
  // 1) links to our pages, 2) bold, 3) italic, 4) placeholders; each splits the text and recurses into the rest.
  const link = LINK.exec(text);
  if (link) {
    const [all, label, href] = link;
    const before = text.slice(0, link.index);
    const after = text.slice(link.index + all.length);
    // Subscription terms are not published in Release 1: the name stays, the link is dropped.
    const target = href.replace("/[lang]", `/${lang}`);
    const node = href.includes("subscription-terms") ? <span>{label}</span> : <a href={target}>{label}</a>;
    return [...inline(before, lang, `${key}b`), node, ...inline(after, lang, `${key}a`)];
  }
  const bold = /\*\*([^*]+)\*\*/.exec(text);
  if (bold) return [...inline(text.slice(0, bold.index), lang, `${key}x`), <strong>{inline(bold[1], lang, `${key}s`)}</strong>, ...inline(text.slice(bold.index + bold[0].length), lang, `${key}y`)];
  const ital = /(^|[\s(])_([^_]+)_(?=$|[\s).,;:])/.exec(text);
  if (ital) {
    const start = ital.index + ital[1].length;
    return [...inline(text.slice(0, start), lang, `${key}i`), <em>{inline(ital[2], lang, `${key}j`)}</em>, ...inline(text.slice(start + ital[2].length + 2), lang, `${key}k`)];
  }
  const ph = /\[[^\]]*\]/.exec(text);
  if (ph) return [text.slice(0, ph.index), <mark class="legal-todo" title="To be filled in by the owner before launch">{ph[0]}</mark>, ...inline(text.slice(ph.index + ph[0].length), lang, `${key}p`)];
  return [text];
}

const cells = (line: string) => line.replace(/^\||\|$/g, "").split("|").map((s) => s.trim());

export function LegalMarkdown({ md, lang, skipTitle = false }: { md: string; lang: Lang; skipTitle?: boolean }) {
  const lines = md.replace(/\r\n?/g, "\n").split("\n");
  const out: Child[] = [];
  let i = 0;
  let n = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) { i++; continue; }
    const k = `n${n++}`;
    let m: RegExpExecArray | null;
    if ((m = /^(#{1,3}) (.*)$/.exec(line))) {
      const level = m[1].length;
      i++;
      if (level === 1 && skipTitle) continue;
      out.push(level === 1 ? <h1>{inline(m[2], lang, k)}</h1> : level === 2 ? <h2>{inline(m[2], lang, k)}</h2> : <h3>{inline(m[2], lang, k)}</h3>);
      continue;
    }
    if (/^\|/.test(line) && /^\|[\s:|-]+\|?$/.test(lines[i + 1] ?? "")) {
      const head = cells(line);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && /^\|/.test(lines[i])) rows.push(cells(lines[i++]));
      out.push(
        <div class="legal-table"><table>
          <thead><tr>{head.map((h, x) => <th>{inline(h, lang, `${k}h${x}`)}</th>)}</tr></thead>
          <tbody>{rows.map((r, y) => <tr>{r.map((c, x) => <td>{inline(c, lang, `${k}r${y}${x}`)}</td>)}</tr>)}</tbody>
        </table></div>,
      );
      continue;
    }
    if (/^> ?/.test(line)) {
      const q: string[] = [];
      while (i < lines.length && /^> ?/.test(lines[i])) q.push(lines[i++].replace(/^> ?/, ""));
      out.push(<blockquote>{inline(q.join(" "), lang, k)}</blockquote>);
      continue;
    }
    const li = /^(\s*)(-|\d+\.) (.*)$/.exec(line);
    if (li) {
      const ordered = /\d/.test(li[2]);
      const items: string[] = [];
      while (i < lines.length) {
        const mm = /^(-|\d+\.) (.*)$/.exec(lines[i]);
        if (mm && (/\d/.test(mm[1]) === ordered)) { items.push(mm[2]); i++; continue; }
        if (/^\s+\S/.test(lines[i]) && items.length) { items[items.length - 1] += ` ${lines[i].trim()}`; i++; continue; }
        break;
      }
      const els = items.map((t, x) => <li>{inline(t, lang, `${k}l${x}`)}</li>);
      out.push(ordered ? <ol>{els}</ol> : <ul>{els}</ul>);
      continue;
    }
    // Paragraph: consecutive plain lines (a trailing two-space break is not used in the drafts; lines are joined).
    const p: string[] = [];
    while (i < lines.length && lines[i].trim() && !/^(#{1,3} |\||> ?|\s*(-|\d+\.) )/.test(lines[i])) p.push(lines[i++].trim());
    if (p.length === 1 && /^_[^_].*_$/.test(p[0])) out.push(<p class="updated">{inline(p[0].slice(1, -1), lang, k)}</p>);
    else out.push(<p>{p.flatMap((t, x) => (x ? [<br />, ...inline(t, lang, `${k}p${x}`)] : inline(t, lang, `${k}p${x}`)))}</p>);
  }
  return <>{out}</>;
}
