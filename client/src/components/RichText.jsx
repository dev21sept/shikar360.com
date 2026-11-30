import React from 'react';
import { safeHref } from '../utils/college';

// Renders the simple text format admins write in the college editor:
//   ## Heading          ### Sub-heading
//   - bullet point
//   | col | col |       (consecutive table lines; first row = header)
//   **bold**  [link text](https://...)
//   blank line = new paragraph
// Everything is rendered as React elements (no innerHTML), so admin text
// can never inject scripts.

function renderInline(text, keyPrefix) {
  const parts = [];
  const re = /\*\*(.+?)\*\*|\[([^\]]+)\]\(([^)\s]+)\)/g;
  let last = 0;
  let m;
  let i = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) parts.push(text.slice(last, m.index));
    if (m[1] !== undefined) {
      parts.push(<strong key={`${keyPrefix}-b${i++}`} className="font-semibold text-slate-900">{m[1]}</strong>);
    } else {
      const href = safeHref(m[3]);
      parts.push(
        href ? (
          <a key={`${keyPrefix}-a${i++}`} href={href} target={href.startsWith('/') ? undefined : '_blank'} rel="noreferrer" className="text-[#1a56db] hover:underline">
            {m[2]}
          </a>
        ) : (
          m[2]
        )
      );
    }
    last = re.lastIndex;
  }
  if (last < text.length) parts.push(text.slice(last));
  return parts;
}

function parseBlocks(src) {
  const lines = String(src || '').replace(/\r/g, '').split('\n');
  const blocks = [];
  let para = [];

  const flushPara = () => {
    if (para.length) blocks.push({ type: 'p', text: para.join(' ') });
    para = [];
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) { flushPara(); continue; }

    if (line.startsWith('### ')) { flushPara(); blocks.push({ type: 'h3', text: line.slice(4) }); continue; }
    if (line.startsWith('## ')) { flushPara(); blocks.push({ type: 'h2', text: line.slice(3) }); continue; }

    if (/^[-*] /.test(line)) {
      flushPara();
      const items = [];
      while (i < lines.length && /^[-*] /.test(lines[i].trim())) {
        items.push(lines[i].trim().slice(2));
        i++;
      }
      i--;
      blocks.push({ type: 'ul', items });
      continue;
    }

    if (line.startsWith('|')) {
      flushPara();
      const rows = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        const cells = lines[i].trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
        // skip markdown separator rows like |---|---|
        if (!cells.every((c) => /^:?-{2,}:?$/.test(c))) rows.push(cells);
        i++;
      }
      i--;
      blocks.push({ type: 'table', rows });
      continue;
    }

    para.push(line);
  }
  flushPara();
  return blocks;
}

export default function RichText({ text, className = '' }) {
  const blocks = parseBlocks(text);
  if (!blocks.length) return null;

  return (
    <div className={`space-y-3 text-sm text-slate-700 leading-relaxed ${className}`}>
      {blocks.map((b, idx) => {
        const k = `blk${idx}`;
        switch (b.type) {
          case 'h2':
            return <h2 key={k} className="text-lg font-bold text-slate-900 pt-2 first:pt-0">{renderInline(b.text, k)}</h2>;
          case 'h3':
            return <h3 key={k} className="text-[15px] font-bold text-slate-800 pt-1">{renderInline(b.text, k)}</h3>;
          case 'ul':
            return (
              <ul key={k} className="list-disc pl-5 space-y-1.5 marker:text-slate-400">
                {b.items.map((it, j) => <li key={j}>{renderInline(it, `${k}-${j}`)}</li>)}
              </ul>
            );
          case 'table': {
            const [head, ...body] = b.rows;
            return (
              <div key={k} className="overflow-x-auto rounded-lg border border-slate-200">
                <table className="w-full text-sm border-collapse">
                  <thead>
                    <tr className="bg-slate-100">
                      {head.map((h, j) => (
                        <th key={j} className="text-left font-semibold text-slate-800 px-4 py-2.5 border-b border-slate-200">{renderInline(h, `${k}-h${j}`)}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {body.map((row, r) => (
                      <tr key={r} className="odd:bg-white even:bg-slate-50/60">
                        {row.map((cell, j) => (
                          <td key={j} className="px-4 py-2.5 border-b border-slate-100 align-top">{renderInline(cell, `${k}-${r}-${j}`)}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          }
          default:
            return <p key={k}>{renderInline(b.text, k)}</p>;
        }
      })}
    </div>
  );
}
