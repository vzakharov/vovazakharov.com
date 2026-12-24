/**
 * Stands in for `next/font/google` where the game's page is bundled without
 * Next: each face loads from Google Fonts, and the class it hands back sets the
 * CSS variable the page's styles read. A face the page's `config/fonts.ts` adds
 * needs its export here, and the bundle fails until it has one.
 */

type Asked = { variable: string; style?: string; weight?: string };

const face =
  (family: string) =>
  ({ variable, style, weight }: Asked): { variable: string } => {
    const name = variable.slice(2);
    const axes =
      weight === undefined
        ? 'wght@300..900'
        : `ital,wght@${style === 'italic' ? 1 : 0},${weight}`;
    const sheet = document.createElement('link');
    sheet.rel = 'stylesheet';
    sheet.href = `https://fonts.googleapis.com/css2?family=${family}:${axes}&display=swap`;
    const rule = document.createElement('style');
    rule.textContent = `.${name} { ${variable}: '${family}'; }`;
    document.head.append(sheet, rule);
    return { variable: name };
  };

export const Figtree = face('Figtree');
export const Newsreader = face('Newsreader');
