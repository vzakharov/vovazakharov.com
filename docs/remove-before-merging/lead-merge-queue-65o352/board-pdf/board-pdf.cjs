// node board-pdf.cjs <built board dir> <out.pdf>: the whole board on one PDF page at its own scale
const { chromium } = require('playwright');
const path = require('path');

const [dir, out] = process.argv.slice(2).map((p) => path.resolve(p));
const PAD = 96;

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({
    viewport: { width: 2400, height: 2400 },
  });
  await page.emulateMedia({ media: 'screen' });
  await page.goto('file://' + dir + '/local.html#snapshot');
  await page.waitForFunction(
    () => document.body.dataset.ready === 'true',
    null,
    { timeout: 90000 },
  );
  const { w, h, broken } = await page.evaluate((pad) => {
    const cam = document.getElementById('camera');
    cam.style.transform = 'translate(0px, 0px) scale(1)';
    let l = Infinity;
    let t = Infinity;
    let r = -Infinity;
    let d = -Infinity;
    for (const el of document.querySelectorAll('#world *, #lines *')) {
      const q = el.getBoundingClientRect();
      if (!q.width && !q.height) continue;
      l = Math.min(l, q.left);
      t = Math.min(t, q.top);
      r = Math.max(r, q.right);
      d = Math.max(d, q.bottom);
    }
    cam.style.transform = `translate(${pad - Math.floor(l)}px, ${pad - Math.floor(t)}px) scale(1)`;
    return {
      w: Math.ceil(r - l) + 2 * pad,
      h: Math.ceil(d - t) + 2 * pad,
      broken: [...document.images].filter((i) => !i.naturalWidth).length,
    };
  }, PAD);
  await page.addStyleTag({
    content: `@page { size: ${w}px ${h}px; margin: 0 } html, body { width: ${w}px; height: ${h}px } * { -webkit-print-color-adjust: exact } html:root { --lift: 0 1px 0 rgb(29 42 48 / 16%), 2px 4px 0 rgb(29 42 48 / 7%) } .item::before, .item::after { box-shadow: none !important }`,
  });
  await page.pdf({
    path: out,
    width: `${w}px`,
    height: `${h}px`,
    printBackground: true,
    pageRanges: '1',
  });
  console.log(JSON.stringify({ w, h, points: [w * 0.75, h * 0.75], broken }));
  await browser.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
