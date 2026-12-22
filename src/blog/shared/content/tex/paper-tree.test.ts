import type { ElementContent, Root } from 'hast';
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { paperTree } from './paper-tree.ts';

/** The tree as HTML, attributes left bare: what a page would hold. */
function html(node: Root | ElementContent): string {
  if (node.type === 'text' || node.type === 'raw') return node.value;
  if (node.type !== 'root' && node.type !== 'element') return '';

  const inner = node.children
    .map((child) => (child.type === 'doctype' ? '' : html(child)))
    .join('');

  if (node.type === 'root') return inner;

  const attributes = Object.entries(node.properties)
    .filter(([, value]) => value !== undefined)
    .map(([name, value]) => ` ${name}="${String(value)}"`)
    .join('');

  return `<${node.tagName}${attributes}>${inner}</${node.tagName}>`;
}

function paper(body: string, preamble = String.raw`\title{A Paper}`) {
  return paperTree(
    `${preamble}\n\\begin{document}\n${body}\n\\end{document}\n`,
    'swarm',
  );
}

function page(body: string): string {
  return html(paper(body).tree);
}

const REFERENCES = String.raw`
\begin{thebibliography}{4}
\providecommand{\natexlab}[1]{#1}
\bibitem[Bu et~al.(2022)Bu, Fang, and Huang]{bu2022}
Tong Bu and Tiejun Huang.
\newblock Optimal conversion.
\newblock \emph{ICLR}, 2022.

\bibitem[Oja(1982)]{oja1982}
Erkki Oja.

\bibitem[Shapiro et~al.(2011)Shapiro]{shapiro2011}
Nuno Pregui{\c c}a, Stanis{\l}aw Wo{\'z}niak.

\bibitem[Zed(2012)]{zed:2012}
Zed.
\end{thebibliography}`;

describe('paperTree', () => {
  it('titles the paper from its preamble, forced breaks as spaces', () => {
    assert.equal(
      paper('', String.raw`\title{Fire and Forget:\\ A \emph{Study}}`).title,
      'Fire and Forget: A Study',
    );
  });

  it('fails on a source with no document', () => {
    assert.throws(
      () => paperTree(String.raw`\title{A}`, 'swarm'),
      /swarm\.tex has no/,
    );
  });

  it('sets headings, paragraphs and what TeX types for punctuation', () => {
    assert.equal(
      page(
        "\\section{One}\nIt's ``so'' --- 10\\% of~2--3.\n% a comment\n\nNext.\n\\subsection{Two}",
      ),
      '<h2>One</h2><p>It’s “so” — 10% of\u00A02–3.</p><p>Next.</p><h3>Two</h3>',
    );
  });

  it('runs a paragraph heading into the text after it', () => {
    assert.equal(
      page('\\paragraph{With loss.}\nIt \\emph{breaks}.'),
      '<p><strong>With loss.</strong> It <em>breaks</em>.</p>',
    );
  });

  it('sets a one-paragraph list item as the item’s own text', () => {
    assert.equal(
      page(
        '\\begin{itemize}\n  \\item \\textbf{A.} One.\n  \\item Two.\n\n    More.\n\\end{itemize}',
      ),
      '<ul><li><strong>A.</strong> One.</li><li><p>Two.</p><p>More.</p></li></ul>',
    );
  });

  it('sets math as MathML', () => {
    assert.match(
      page('With $k$ copies.'),
      /^<p>With <math>.*k.*<\/math> copies/,
    );
    assert.match(
      page('\\begin{equation}\n  s = 1\n\\end{equation}'),
      /^<div className="content-equation"><math[^>]*display="block"/,
    );
  });

  it('numbers references in the order they stand and links to them', () => {
    const set = page(
      String.raw`A \citep{oja1982,bu2022}, \citep{bu2022,shapiro2011,oja1982}, \citet{bu2022}.${REFERENCES}`,
    );

    assert.ok(
      set.startsWith(
        '<p>A [<a href="#ref-bu2022">1</a>, <a href="#ref-oja1982">2</a>], ' +
          '[<a href="#ref-bu2022">1</a>–<a href="#ref-shapiro2011">3</a>], ' +
          'Bu et\u00A0al. [<a href="#ref-bu2022">1</a>].</p>',
      ),
      set,
    );
    assert.match(
      set,
      /<li id="ref-bu2022">Tong Bu and Tiejun Huang\. Optimal conversion\. <em>ICLR<\/em>, 2022\.<\/li>/,
    );
    assert.match(
      set,
      /<li id="ref-shapiro2011">Nuno Preguiça, Stanisław Woźniak\.<\/li>/,
    );
    assert.match(set, /<li id="ref-zed-2012">/);
  });

  it('numbers tables and figures apart, under their captions', () => {
    const set = page(String.raw`
See Table~\ref{tab:dead} and Figure~\ref{fig:sweep}.
\begin{figure}[t]
  \centering
  \plot{sweep}
  \alttext{Two lines
    falling.}
  \caption{As more die.}
  \label{fig:sweep}
\end{figure}
\begin{table}[t]
  \small
  \caption{Damage.}
  \label{tab:dead}
  \setlength{\tabcolsep}{4pt}
  \begin{tabular}{lr}
    \toprule
    & Correct (\%) \\
    \midrule
    \addlinespace \multicolumn{2}{l}{\emph{Dead}} \\
    One copy & 28.0~\textpm~1.1 \\
    \bottomrule
  \end{tabular}
\end{table}`);

    assert.match(
      set,
      /^<p>See Table\u00A0<a href="#tab-dead">1<\/a> and Figure\u00A0<a href="#fig-sweep">1<\/a>\.<\/p>/,
    );
    assert.match(
      set,
      /<figure id="fig-sweep"[^>]*><img src="\.\/swarm\/generated\/sweep\.light\.svg" alt="Two lines falling\."/,
    );
    assert.ok(
      set.endsWith(
        '<figure id="tab-dead"><figcaption><strong>Table 1: </strong>Damage.</figcaption><table>' +
          '<thead><tr><th align="left"></th><th align="right">Correct (%)</th></tr></thead>' +
          '<tbody><tr><td colSpan="2" align="left"><em>Dead</em></td></tr>' +
          '<tr><td align="left">One copy</td><td align="right">28.0\u00A0±\u00A01.1</td></tr></tbody>' +
          '</table></figure>',
      ),
      set,
    );
  });

  for (const [what, body, message] of [
    ['an unknown macro', String.raw`A \smallcaps{B}.`, /macro `\\smallcaps`/],
    [
      'an unknown environment',
      String.raw`\begin{verse}A\end{verse}`,
      /environment `verse`/,
    ],
    [
      'an unknown reference',
      String.raw`\citep{nobody}`,
      /No reference is called `nobody`/,
    ],
    [
      'an unknown label',
      String.raw`\ref{tab:none}`,
      /No table or figure is called `tab:none`/,
    ],
    [
      'an unknown command inside a figure',
      String.raw`\begin{figure}\plot{a}\alttext{A}\label{fig:a}\unknown{Lost}\end{figure}`,
      /\\unknown/,
    ],
    [
      'a second caption inside a table',
      String.raw`\begin{table}\label{tab:a}\caption{First}\caption{Second}\begin{tabular}{l}x\end{tabular}\end{table}`,
      /Second/,
    ],
    [
      'a figure without a description',
      String.raw`\begin{figure}\plot{a}\label{fig:a}\end{figure}`,
      /has no `\\alttext`/,
    ],
  ] as const) {
    it(`fails on ${what}`, () => {
      assert.throws(() => page(body), message);
    });
  }
});
