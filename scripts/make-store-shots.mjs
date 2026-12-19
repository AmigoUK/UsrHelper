/**
 * Composes the Chrome Web Store screenshots (docs/store-assets/screenshots/,
 * 1280×800 PNG, the size the dashboard requires) from the user-guide
 * screenshots, each with a headline. Regenerate the guide shots first:
 *
 *   npm run build && xvfb-run -a node scripts/make-docs-shots.mjs
 *   node scripts/make-store-shots.mjs
 */
import { chromium } from 'playwright';
import { mkdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const IMAGES = resolve('docs/manual/images');
const OUT = resolve('docs/store-assets/screenshots');
mkdirSync(OUT, { recursive: true });

const img = (name) => `data:image/png;base64,${readFileSync(join(IMAGES, name)).toString('base64')}`;

/** A full-width screenshot under the headline; `top` crops that many source pixels off its top. */
const main = (name, top = 0, bg = '#fff') =>
  `<div class="shot" style="background:${bg}"><img src="${img(name)}" style="margin-top:${-top * 0.8125}px"></div>`;

/** The whole screenshot, scaled to fit under the headline (nothing cut off). */
const whole = (name) => `<div class="shot whole"><img src="${img(name)}"></div>`;

const esc = (v) => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const str = (v) => `<span class="s">"${esc(v)}"</span>`;
const key = (k) => `<span class="k">"${k}"</span>: `;

/** An excerpt of the real report file the docs run saved (docs/store-assets/report-sample.json). */
function reportExcerpt() {
  const r = JSON.parse(readFileSync(resolve('docs/store-assets/report-sample.json'), 'utf8'));
  const e = r.environment;
  const line = (indent, html) => `${'  '.repeat(indent)}${html}`;
  return [
    '{',
    line(1, `${key('description')}${str(r.description)},`),
    line(1, `${key('capturedAt')}${str(r.capturedAt)},`),
    line(1, `${key('pageUrl')}${str(r.pageUrl)},`),
    line(1, `${key('environment')}{`),
    line(2, `${key('platform')}${str(e.platform)}, ${key('architecture')}${str(e.architecture)},`),
    line(2, `${key('browser')}${str(e.browser)},`),
    line(2, `${key('viewport')}${str(e.viewport)}`),
    line(1, '},'),
    line(1, `${key('consoleErrors')}[{`),
    line(2, `${key('message')}${str(r.consoleErrors[0]?.message ?? '')}`),
    line(1, '}],'),
    line(1, `${key('notes')}[{ ${key('index')}<span class="n">${r.notes[0]?.index}</span>, ${key('text')}${str(r.notes[0]?.text ?? '')} }],`),
    line(1, `${key('files')}[${str(r.files[0])}],`),
    line(1, '<span class="c">…</span>'),
    '}',
  ].join('\n');
}

const SLIDES = [
  {
    file: '01-annotate.png',
    title: 'Show exactly what is wrong',
    sub: 'Arrows, frames, numbered steps and sticky notes — plus a mosaic brush that removes private data from the file for good.',
    body: main('editor.png'),
  },
  {
    file: '02-record.png',
    title: 'Record your screen, your voice and a live camera',
    sub: 'Drag the camera bubble anywhere, even mid-recording. Clicks show as ripples, shortcuts as captions — ordinary typing never.',
    body: whole('recording-overlay.png'),
  },
  {
    file: '03-recording-state.png',
    title: 'You always know when it is recording',
    sub: 'A 3-2-1 countdown on the page you record, a blinking REC badge on the toolbar icon, and Pause or Stop right from the popup.',
    body: `${whole('recording-countdown.png')}<div class="popup"><img src="${img('popup-recording.png')}"></div>`,
  },
  {
    file: '04-report.png',
    title: 'A complete report, saved on your computer',
    sub: 'Next to the image, a details file answers the usual questions: page, time, browser and system, page errors, your notes. Send it by email or copy it as Markdown.',
    body: `<div class="pair"><div class="pic"><img src="${img('editor-saved.png')}"></div><pre class="json">${reportExcerpt()}</pre></div>`,
  },
  {
    file: '05-profiles.png',
    title: 'One setup for the whole team',
    sub: 'Project profiles hold recipients, the Downloads folder and a description template. Export one file; testers import it in two clicks.',
    body: main('settings.png', 140, '#0b1120'),
  },
];

const page = (slide) => `<!doctype html><html><head><meta charset="utf-8"><style>
  * { box-sizing: border-box; }
  html, body { margin: 0; width: 1280px; height: 800px; overflow: hidden; }
  body {
    font-family: 'Noto Sans', 'Segoe UI', system-ui, sans-serif;
    background: linear-gradient(180deg, #1e3a8a 0%, #0f172a 70%);
    color: #fff; position: relative;
  }
  header { padding: 34px 64px 0; display: flex; gap: 22px; align-items: flex-start; }
  .logo { flex: none; width: 56px; height: 56px; border-radius: 14px; background: #2563eb;
          font: 700 34px/56px 'Noto Sans', sans-serif; text-align: center; }
  h1 { margin: 0; font-size: 38px; line-height: 1.15; font-weight: 700; letter-spacing: -0.01em; }
  p { margin: 8px 0 0; font-size: 19px; line-height: 1.4; color: #cbd5e1; max-width: 1060px; text-wrap: balance; }
  .shot { position: absolute; left: 120px; top: 178px; width: 1040px; height: 650px; overflow: hidden;
          border-radius: 12px 12px 0 0; box-shadow: 0 18px 50px rgba(0,0,0,.55); background: #fff; }
  .shot img { display: block; width: 1040px; }
  .shot.whole { left: 142px; width: 996px; height: 622px; }
  .shot.whole img { width: 996px; }
  .pair { position: absolute; left: 64px; right: 64px; top: 186px; bottom: 40px; display: flex; gap: 28px; align-items: center; }
  .pic { flex: none; width: 560px; height: 288px; overflow: hidden; border-radius: 10px; box-shadow: 0 18px 50px rgba(0,0,0,.55); }
  .pic img { display: block; width: 969px; margin: -45px 0 0 -91px; }
  .json { flex: 1; margin: 0; padding: 22px 24px; border-radius: 10px; background: #0b1120; box-shadow: 0 18px 50px rgba(0,0,0,.55);
          outline: 1px solid rgba(255,255,255,.12); font: 14.5px/1.6 'Noto Sans Mono', 'DejaVu Sans Mono', monospace; color: #e2e8f0;
          white-space: pre-wrap; word-break: break-word; }
  .json .k { color: #93c5fd; } .json .s { color: #fde68a; } .json .n { color: #fca5a5; } .json .c { color: #64748b; }
  .popup { position: absolute; right: 70px; top: 250px; width: 288px; height: 360px; overflow: hidden;
           border-radius: 12px; box-shadow: 0 18px 50px rgba(0,0,0,.6); outline: 1px solid rgba(255,255,255,.15); }
  .popup img { display: block; width: 288px; }
</style></head><body>
  <header><div class="logo">U</div><div><h1>${slide.title}</h1><p>${slide.sub}</p></div></header>
  ${slide.body}
</body></html>`;

const browser = await chromium.launch();
const tab = await browser.newPage({ viewport: { width: 1280, height: 800 } });
for (const slide of SLIDES) {
  await tab.setContent(page(slide));
  await tab.screenshot({ path: join(OUT, slide.file) });
  console.log(`wrote ${join(OUT, slide.file)}`);
}
await browser.close();
