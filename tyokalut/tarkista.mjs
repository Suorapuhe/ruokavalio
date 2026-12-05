// Tarkistaa generoidut sivut: HTML-rakenne, yksi H1, title/description-pituudet, canonical,
// JSON-LD, sisäiset linkit ja ankkurit sekä sitemap.xml.   Ajo: node tyokalut/tarkista.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BASE = 'https://vitruvius.fi/';
const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);
const errors = [], warn = [];
const files = [];
(function walk(d) { for (const f of fs.readdirSync(d, { withFileTypes: true })) {
  if (f.name.startsWith('.') || f.name === 'tyokalut' || f.name === 'node_modules' || /^google[0-9a-f]+\.html$/.test(f.name)) continue;   // Search Console -vahvistustiedosto
  const p = path.join(d, f.name); if (f.isDirectory()) walk(p); else if (f.name.endsWith('.html')) files.push(p) } })(ROOT);
const rel = p => path.relative(ROOT, p).split(path.sep).join('/');
const cache = new Map();
const read = p => { if (!cache.has(p)) cache.set(p, fs.readFileSync(p, 'utf8')); return cache.get(p) };
const ids = p => new Set([...read(p).matchAll(/\sid="([^"]+)"/g)].map(m => m[1]));

function checkStructure(f, html) {
  const body = html.replace(/<script\b[\s\S]*?<\/script>/g, '<script></script>').replace(/<style\b[\s\S]*?<\/style>/g, '<style></style>').replace(/<!--[\s\S]*?-->/g, '');
  const stack = [];
  for (const m of body.matchAll(/<(\/?)([a-zA-Z][a-zA-Z0-9]*)\b[^>]*?(\/?)>/g)) {
    const [, close, tag0] = m, tag = tag0.toLowerCase();
    if (VOID.has(tag)) continue;
    if (!close) { stack.push(tag); continue }
    // <p> ja <li> voivat sulkeutua implisiittisesti
    while (stack.length && stack[stack.length - 1] !== tag && ['p', 'li'].includes(stack[stack.length - 1])) stack.pop();
    if (stack[stack.length - 1] === tag) stack.pop();
    else { errors.push(`${f}: odottamaton </${tag}> (avoinna: ${stack.slice(-3).join('>')})`); return }
  }
  const left = stack.filter(t => !['p', 'li'].includes(t));
  if (left.length) errors.push(`${f}: sulkematta ${left.join(', ')}`);
  if (!/^<!DOCTYPE html>/i.test(html)) errors.push(`${f}: DOCTYPE puuttuu`);
  const dupIds = [...body.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]).filter((x, i, a) => a.indexOf(x) !== i);
  if (dupIds.length) errors.push(`${f}: toistuvat id:t ${[...new Set(dupIds)].slice(0, 5).join(', ')}`);
}

const generated = files.filter(f => rel(f) !== 'index.html');
let links = 0, jsonld = 0;
for (const f of files) {
  const r = rel(f), html = read(f);
  checkStructure(r, html);
  // JSON-LD
  for (const m of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    try { JSON.parse(m[1]); jsonld++ } catch (e) { errors.push(`${r}: JSON-LD ei parsiudu: ${e.message}`) }
  }
  if (r !== 'index.html') {
    const h1 = (html.match(/<h1\b/g) || []).length; if (h1 !== 1) errors.push(`${r}: H1-otsikoita ${h1}`);
    const title = (/<title>([^<]*)<\/title>/.exec(html) || [])[1] || '';
    const t = title.replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"');
    if (!t || t.length > 60) errors.push(`${r}: title ${t.length} merkkiä`);
    const d = ((/<meta name="description" content="([^"]*)"/.exec(html) || [])[1] || '').replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"');
    if (d.length < 140 || d.length > 160) errors.push(`${r}: description ${d.length} merkkiä`);
    const canon = (/<link rel="canonical" href="([^"]+)"/.exec(html) || [])[1];
    const want = BASE + r.replace(/index\.html$/, '');
    if (canon !== want) errors.push(`${r}: canonical ${canon} ≠ ${want}`);
    for (const k of ['og:image', 'og:title', 'og:description', 'twitter:image', 'twitter:card']) if (!html.includes(`"${k}"`)) errors.push(`${r}: ${k} puuttuu`);
    if (!/"BreadcrumbList"/.test(html)) errors.push(`${r}: BreadcrumbList puuttuu`);
  }
  // sisäiset linkit
  const noJs = html.replace(/<script\b[\s\S]*?<\/script>/g, '');   // sovelluksen JS-mallipohjat eivät ole linkkejä
  for (const m of noJs.matchAll(/\s(?:href|src)="([^"]+)"/g)) {
    let u = m[1];
    if (/^(https?:|mailto:|data:|javascript:)/.test(u)) { if (u.startsWith(BASE)) u = path.relative(path.dirname(f), path.join(ROOT, u.slice(BASE.length))).split(path.sep).join('/') || './'; else continue }
    links++;
    const [p, hash] = u.split('#');
    let target = p ? path.resolve(path.dirname(f), decodeURIComponent(p)) : f;
    if (p && (p.endsWith('/') || !path.extname(p))) target = path.join(target, 'index.html');
    if (!fs.existsSync(target)) { errors.push(`${r}: rikkinäinen linkki ${m[1]}`); continue }
    if (hash && target.endsWith('.html')) {
      const isApp = rel(target) === 'index.html';
      if (isApp ? !ids(target).has('v-' + hash) : !ids(target).has(hash)) errors.push(`${r}: ankkuria #${hash} ei löydy (${rel(target)})`);
    }
  }
}
// sitemap
const sm = fs.readFileSync(path.join(ROOT, 'sitemap.xml'), 'utf8');
const locs = [...sm.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
for (const u of locs) { if (!u.startsWith(BASE)) { errors.push('sitemap: vieras URL ' + u); continue }
  let p = path.join(ROOT, u.slice(BASE.length)); if (u.endsWith('/')) p = path.join(p, 'index.html');
  if (!fs.existsSync(p)) errors.push('sitemap: tiedostoa ei ole ' + u) }
const inMap = new Set(locs);
for (const f of files) { const u = BASE + rel(f).replace(/index\.html$/, ''); if (!inMap.has(u)) errors.push('sitemap: puuttuu ' + u) }
if (!new RegExp('^Sitemap: ' + BASE.replace(/[.\/]/g, '\\$&') + 'sitemap\\.xml$', 'm').test(fs.readFileSync(path.join(ROOT, 'robots.txt'), 'utf8'))) errors.push('robots.txt: Sitemap-rivi puuttuu');
// sivut.json ja ekoodit.json
const sivut = JSON.parse(fs.readFileSync(path.join(ROOT, 'tyokalut/sivut.json'), 'utf8'));
if (sivut.length !== generated.length) errors.push(`sivut.json: ${sivut.length} riviä, sivuja ${generated.length}`);
const ek = JSON.parse(fs.readFileSync(path.join(ROOT, 'tyokalut/ekoodit.json'), 'utf8'));
for (const [c, u] of Object.entries(ek)) { const [p, h] = u.slice(BASE.length).split('#'); const t = path.join(ROOT, p);
  if (!fs.existsSync(t) || (h && !ids(t).has(h))) errors.push(`ekoodit.json: ${c} → ${u} ei löydy`) }

console.log(`Tiedostoja ${files.length} (generoituja ${generated.length}), sisäisiä linkkejä ${links}, JSON-LD-lohkoja ${jsonld}, sitemapissa ${locs.length} URL:ia, E-koodeja ${Object.keys(ek).length}`);
warn.forEach(w => console.log('varoitus: ' + w));
if (errors.length) { console.log(`VIRHEITÄ ${errors.length}:`); errors.slice(0, 60).forEach(e => console.log(' - ' + e)); process.exit(1) }
console.log('OK: ei virheitä');
