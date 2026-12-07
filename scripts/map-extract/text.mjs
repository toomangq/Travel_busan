import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import fs from 'fs';
const data = new Uint8Array(fs.readFileSync(process.argv[2]));
const doc = await getDocument({ data, cMapUrl: './node_modules/pdfjs-dist/cmaps/', cMapPacked: true, standardFontDataUrl: './node_modules/pdfjs-dist/standard_fonts/' }).promise;
const out = {};
for (let p = 1; p <= doc.numPages; p++) {
  const page = await doc.getPage(p);
  const vp = page.getViewport({ scale: 1 });
  const tc = await page.getTextContent();
  out[p] = tc.items.filter(i => i.str && i.str.trim()).map(i => {
    const [a,b,c,d,e,f] = i.transform;
    return { s: i.str, x: +e.toFixed(1), y: +(vp.height - f).toFixed(1), h: +Math.hypot(c,d).toFixed(1), w: +i.width.toFixed(1), font: i.fontName };
  });
  console.log('page', p, out[p].length);
}
fs.writeFileSync('text.json', JSON.stringify(out));
