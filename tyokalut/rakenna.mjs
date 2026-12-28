// Vitruvius – staattisten sivujen generaattori.
// Lukee datan index.html:stä (E-koodit, reseptit, raaka-aineet, info-osiot) ja kirjoittaa
// hakukoneille luettavat sivut, sitemap.xml:n, robots.txt:n sekä tyokalut/sivut.json- ja ekoodit.json-tiedostot.
// Ajo: node tyokalut/rakenna.mjs   (idempotentti: sama data tuottaa samat tiedostot)
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { ELONG } from './ekoodit-tekstit.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BASE = 'https://vitruvius.fi/';
const SP = 'https://suorapuhe.fi/';
const KIRJA = SP + 'kirja.html';
const KIRJOITTAJA = SP + 'kirjoittaja.html';
const PERSON = { '@type': 'Person', '@id': KIRJOITTAJA + '#massikeimo', name: 'Massikeimo', url: KIRJOITTAJA };
const ORG = { '@type': 'Organization', name: 'Suorapuhe', url: SP };
const OG = BASE + 'kuvat/og/vitruvius.jpg';
const JAKO = []; // jakokuvien tilaukset: node tyokalut/jakokuvat.mjs piirtää ne

// ---------------------------------------------------------------- lähdedata
const indexPath = path.join(ROOT, 'index.html');
const HTML = fs.readFileSync(indexPath, 'utf8');
const LASTMOD = new Date(fs.statSync(indexPath).mtime).toISOString().slice(0, 10);
const scripts = [...HTML.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
if (scripts.length < 2) throw new Error('index.html: data- ja sovellusskriptiä ei löytynyt');
const [DATA_JS, APP_JS] = scripts;

const ctx = {};
vm.createContext(ctx);
vm.runInContext(DATA_JS + '\n;globalThis.__d={MK,ING,EDB,SRC,ESRC,R};', ctx);
const { MK, ING, EDB, SRC, ESRC, R } = ctx.__d;

// Poimii sovellusskriptistä yksittäisen const-vakion (sulkeet tasapainottaen, merkkijonot ohittaen)
function constFrom(src, name) {
  const m = new RegExp('(?:^|[;\\n])\\s*const ' + name + '=').exec(src);
  if (!m) throw new Error('Vakiota ei löytynyt: ' + name);
  let i = m.index + m[0].length, depth = 0, q = null;
  const start = i;
  for (; i < src.length; i++) {
    const c = src[i];
    if (q) { if (c === '\\') { i++; continue } if (c === q) q = null; continue }
    if (c === "'" || c === '"' || c === '`') { q = c; continue }
    if (depth === 0 && (c === ';' || c === '\n')) break;
    if ('{[('.includes(c)) depth++;
    else if ('}])'.includes(c)) { depth--; if (depth === 0) { i++; break } }
  }
  return vm.runInNewContext('(' + src.slice(start, i) + ')');
}
// Palauttaa ylätason const-/function-määrittelyn lähdetekstinä (merkkijonot, kommentit ja sulkeet huomioiden)
function declSrc(src, name) {
  const m = new RegExp('(?:^|\\n)(const ' + name.replace('$', '\\$') + '=|function ' + name + '\\()').exec(src);
  if (!m) throw new Error('Määrittelyä ei löytynyt: ' + name);
  const start = m.index + (src[m.index] === '\n' ? 1 : 0), isFn = m[1].startsWith('function');
  let i = start + m[1].length, depth = isFn ? 1 : 0, q = null, opened = false;   // funktiossa parametrien "(" on jo luettu
  for (; i < src.length; i++) {
    const c = src[i];
    if (q) { if (c === '\\') { i++; continue } if (c === q) q = null; continue }
    if (c === '/' && src[i + 1] === '/') { i = src.indexOf('\n', i) - 1; continue }
    if (c === '/' && src[i + 1] === '*') { i = src.indexOf('*/', i) + 1; continue }
    if (c === "'" || c === '"' || c === '`') { q = c; continue }
    if (!isFn && depth === 0 && (c === ';' || c === '\n')) break;
    if ('{[('.includes(c)) { depth++; if (c === '{') opened = true }
    else if ('}])'.includes(c)) { depth--; if (isFn && opened && depth === 0 && c === '}') { i++; break } }
  }
  return src.slice(start, i).replace(/;$/, '') + ';';
}
const ETI_SRC = fs.readFileSync(path.join(ROOT, 'tyokalut/etiketti.lahde.js'), 'utf8');
const TY = constFrom(APP_JS, 'TY');
const SEN = constFrom(APP_JS, 'SEN');
const AIKA = constFrom(APP_JS, 'AIKA');
const AL = constFrom(APP_JS, 'AL');
const LV = constFrom(ETI_SRC, 'LV');
const TIPS = constFrom(APP_JS, 'TIPS');
const ART = constFrom(APP_JS, 'ART');
const AB = constFrom(APP_JS, 'AB');
const ART_PUT = Object.fromEntries([...APP_JS.matchAll(/put\('#(\w+)',\[([\d,]+)\]\)/g)].map(m => [m[1], m[2].split(',').map(Number)]));
// samat oletusajat kuin sovelluksessa
R.forEach(r => { r.aika = r.aika || AIKA[r.id] || (r.t === 'vali' ? 5 : r.t === 'aamu' ? 10 : 40) });
// E-koodien tasojen selitykset datan kommentista
const LEVEL_TXT = Object.fromEntries([...DATA_JS.matchAll(/taso (\d) = ([^\n]+)/g)].map(m => [m[1], m[2].trim()]));

// ---------------------------------------------------------------- apufunktiot
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const R1 = x => Math.round(x);
const r1 = x => (Math.round(x * 10) / 10).toString().replace('.', ',');
const words = s => String(s).replace(/<[^>]+>/g, ' ').split(/\s+/).filter(w => /\w/.test(w)).length;
const strip = s => String(s).replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
const slugify = s => s.toLowerCase().replace(/[äå]/g, 'a').replace(/ö/g, 'o').replace(/é/g, 'e')
  .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80).replace(/-+$/, '');
const steps = s => s.split(/(?<=\.)\s+(?=[A-ZÄÖÅ0-9])/).filter(Boolean);
const ld = o => JSON.stringify(o).replace(/</g, '\\u003c');
function cut(s, max) { if (s.length <= max) return s; const t = s.slice(0, max - 1); return t.slice(0, t.lastIndexOf(' ')).replace(/[,;:–-]+$/, '') + '…' }
// meta description 140–160 merkkiä
function fitDesc(base, fillers) {
  let s = base.trim();
  for (const f of fillers) { if (s.length >= 140) break; const t = s + ' ' + f; if (t.length <= 160) s = t; }
  if (s.length > 160) s = cut(s, 160);
  if (s.length < 140) s = cut(s + ' ' + fillers.join(' '), 158);
  return s;
}
const FILL = ['Ilmainen ruokavaliogeneraattori laskee annokset koko perheelle.', 'Puhdas suomalainen kotiruoka ilman lisäaineita.', 'Vitruvius-ruokavaliogeneraattori.', 'Lue lisää ja kokeile sovellusta.'];
function fitTitle(...opts) { for (const o of opts) if (o.length <= 60) return o; return cut(opts[opts.length - 1], 60) }

// Tasapainoinen <div>-elementin poisto / korvaus merkkijonon perusteella
function replaceDivContaining(html, marker, repl = '') {
  const at = html.indexOf(marker); if (at < 0) return html;
  const start = html.lastIndexOf('<div class="card"', at);
  let i = start, depth = 0;
  const re = /<\/?div\b[^>]*>/g; re.lastIndex = start;
  let m;
  while ((m = re.exec(html))) { depth += m[0][1] === '/' ? -1 : 1; if (depth === 0) { i = re.lastIndex; break } }
  return html.slice(0, start) + repl + html.slice(i);
}

function divContaining(html, marker) {
  const at = html.indexOf(marker); if (at < 0) throw new Error('Div puuttuu: ' + marker);
  const start = html.lastIndexOf('<div class="card"', at);
  const re = /<\/?div\b[^>]*>/g; re.lastIndex = start; let m, depth = 0;
  while ((m = re.exec(html))) { depth += m[0][1] === '/' ? -1 : 1; if (depth === 0) return html.slice(start, re.lastIndex) }
  throw new Error('Div ei sulkeudu: ' + marker);
}

// ---------------------------------------------------------------- Suorapuhe-artikkelit
const ART_JSON = process.env.SUORAPUHE_ARTIKKELIT || path.resolve(ROOT, '../../suorapuhe/suorapuhe-main/tyokalut/artikkelit.json');
const SALLITUT_TULEVAT = { 'perhe/perheen-ruokabudjetti-terveellisesti-ja-edullisesti.html': 'Perheen ruokabudjetti – terveellisesti ja edullisesti' };
// varaotsikot, jos artikkelit.json ei ole saatavilla
const VARA = {
  'terveys-ja-liikunta/mika-on-terveellinen-ruokavalio.html': 'Mikä on terveellinen ruokavalio',
  'terveys-ja-liikunta/ultraprosessoitu-ruoka-hiljainen-tappaja-kaupan-hyllylla.html': 'Ultraprosessoitu ruoka – hiljainen tappaja kaupan hyllyllä',
  'terveys-ja-liikunta/sitruunahappo-e330.html': 'Sitruunahappo (E330) – maissia, Kiinan bioreaktoreita ja mustahometta',
  'terveys-ja-liikunta/sokeririippuvuus-miten-sokeri-tuhoaa-terveytesi-hitaasti-ja-mita-sille-pitaa-tehda.html': 'Sokeririippuvuus – miten sokeri tuhoaa terveytesi hitaasti ja mitä sille pitää tehdä',
  'terveys-ja-liikunta/proteiini-miksi-liian-vahainen-saanti-sabotoi-kehosi-lihaksesi-ja-suorituskykysi-ilman-etta-huomaat-sita.html': 'Proteiini – miksi liian vähäinen saanti sabotoi kehosi',
  'terveys-ja-liikunta/d-vitamiini-suomalaiselle-miksi-lahes-jokainen-tarvitsee-lisaa-ja-mita-tapahtuu-kun-ei-saa.html': 'D-vitamiini suomalaiselle',
  'terveys-ja-liikunta/omega-3-mista-on-oikeasti-nayttoa-ja-kenelle-se-sopii.html': 'Omega-3 – mistä on oikeasti näyttöä ja kenelle se sopii',
  'terveys-ja-liikunta/magnesium-ja-palautuminen-miksi-puutteesta-karsii-niin-moni.html': 'Magnesium ja palautuminen',
  'terveys-ja-liikunta/nesteytyksella-terava-mieli.html': 'Nesteytyksellä terävä mieli',
  'terveys-ja-liikunta/taydellinen-uni.html': 'Täydellinen uni',
  'terveys-ja-liikunta/miten-alkoholi-vaikuttaa-sinuun-ja-miksi-valttaa-sita.html': 'Miten alkoholi vaikuttaa sinuun ja miksi välttää sitä',
  'terveys-ja-liikunta/miten-liikunta-vaikuttaa-sinuun.html': 'Miten liikunta vaikuttaa sinuun',
  'terveys-ja-liikunta/painoharjoittelu-treeniohjelma-rakenna-tuloksia-fiksusti.html': 'Painoharjoittelun treeniohjelma – rakenna tuloksia fiksusti',
  'terveys-ja-liikunta/kehopainoharjoittelu-treeniohjelma-tuloksia-ilman-kuntosalia.html': 'Kehopainoharjoittelun treeniohjelma – tuloksia ilman kuntosalia',
  'terveys-ja-liikunta/venyttelyohje-palautuminen-kayntiin-ja-paikat-auki.html': 'Venyttelyohje – palautuminen käyntiin ja paikat auki',
  'terveys-ja-liikunta/krooninen-tulehdus-kytee-hiljaa-miten-tunnistat-sen-ja-mita-elamantapamuutoksia-se-vaatii.html': 'Krooninen tulehdus kytee hiljaa',
};
let ARTS = null;
try { ARTS = Object.fromEntries(JSON.parse(fs.readFileSync(ART_JSON, 'utf8')).map(a => [a.rel, a.h1])) }
catch { console.warn('! artikkelit.json ei saatavilla (' + ART_JSON + '), käytetään varaotsikoita') }
function article(rel) {
  if (ARTS) { if (ARTS[rel]) return { url: SP + rel, title: ARTS[rel] }; if (SALLITUT_TULEVAT[rel]) return { url: SP + rel, title: SALLITUT_TULEVAT[rel] }; console.warn('! artikkelia ei listassa: ' + rel); return null }
  const t = VARA[rel] || SALLITUT_TULEVAT[rel]; return t ? { url: SP + rel, title: t } : null;
}
const T = 'terveys-ja-liikunta/';
// aihe → Suorapuhe-artikkelit (valinta aiheittain, ei sivukohtaisesti)
const TOPIC_ART = {
  ekoodit: [T + 'sitruunahappo-e330.html', T + 'ultraprosessoitu-ruoka-hiljainen-tappaja-kaupan-hyllylla.html', T + 'mika-on-terveellinen-ruokavalio.html', T + 'sokeririippuvuus-miten-sokeri-tuhoaa-terveytesi-hitaasti-ja-mita-sille-pitaa-tehda.html'],
  makeutus: [T + 'sokeririippuvuus-miten-sokeri-tuhoaa-terveytesi-hitaasti-ja-mita-sille-pitaa-tehda.html', T + 'ultraprosessoitu-ruoka-hiljainen-tappaja-kaupan-hyllylla.html', T + 'mika-on-terveellinen-ruokavalio.html'],
  reseptit: [T + 'mika-on-terveellinen-ruokavalio.html', T + 'proteiini-miksi-liian-vahainen-saanti-sabotoi-kehosi-lihaksesi-ja-suorituskykysi-ilman-etta-huomaat-sita.html', 'perhe/perheen-ruokabudjetti-terveellisesti-ja-edullisesti.html', T + 'ultraprosessoitu-ruoka-hiljainen-tappaja-kaupan-hyllylla.html'],
  kala: [T + 'omega-3-mista-on-oikeasti-nayttoa-ja-kenelle-se-sopii.html', T + 'd-vitamiini-suomalaiselle-miksi-lahes-jokainen-tarvitsee-lisaa-ja-mita-tapahtuu-kun-ei-saa.html', T + 'mika-on-terveellinen-ruokavalio.html'],
  juomat: [T + 'nesteytyksella-terava-mieli.html', T + 'sokeririippuvuus-miten-sokeri-tuhoaa-terveytesi-hitaasti-ja-mita-sille-pitaa-tehda.html', T + 'taydellinen-uni.html', T + 'miten-alkoholi-vaikuttaa-sinuun-ja-miksi-valttaa-sita.html'],
  liikunta: [T + 'painoharjoittelu-treeniohjelma-rakenna-tuloksia-fiksusti.html', T + 'kehopainoharjoittelu-treeniohjelma-tuloksia-ilman-kuntosalia.html', T + 'miten-liikunta-vaikuttaa-sinuun.html', T + 'proteiini-miksi-liian-vahainen-saanti-sabotoi-kehosi-lihaksesi-ja-suorituskykysi-ilman-etta-huomaat-sita.html'],
  vitamiinit: [T + 'd-vitamiini-suomalaiselle-miksi-lahes-jokainen-tarvitsee-lisaa-ja-mita-tapahtuu-kun-ei-saa.html', T + 'omega-3-mista-on-oikeasti-nayttoa-ja-kenelle-se-sopii.html', T + 'magnesium-ja-palautuminen-miksi-puutteesta-karsii-niin-moni.html', T + 'proteiini-miksi-liian-vahainen-saanti-sabotoi-kehosi-lihaksesi-ja-suorituskykysi-ilman-etta-huomaat-sita.html'],
  laatu: [T + 'mika-on-terveellinen-ruokavalio.html', T + 'krooninen-tulehdus-kytee-hiljaa-miten-tunnistat-sen-ja-mita-elamantapamuutoksia-se-vaatii.html', T + 'ultraprosessoitu-ruoka-hiljainen-tappaja-kaupan-hyllylla.html', T + 'proteiini-miksi-liian-vahainen-saanti-sabotoi-kehosi-lihaksesi-ja-suorituskykysi-ilman-etta-huomaat-sita.html'],
  perustuu: [T + 'mika-on-terveellinen-ruokavalio.html', T + 'ultraprosessoitu-ruoka-hiljainen-tappaja-kaupan-hyllylla.html', T + 'd-vitamiini-suomalaiselle-miksi-lahes-jokainen-tarvitsee-lisaa-ja-mita-tapahtuu-kun-ei-saa.html', T + 'krooninen-tulehdus-kytee-hiljaa-miten-tunnistat-sen-ja-mita-elamantapamuutoksia-se-vaatii.html'],
  vauva: [T + 'd-vitamiini-suomalaiselle-miksi-lahes-jokainen-tarvitsee-lisaa-ja-mita-tapahtuu-kun-ei-saa.html', T + 'omega-3-mista-on-oikeasti-nayttoa-ja-kenelle-se-sopii.html', T + 'mika-on-terveellinen-ruokavalio.html'],
  kokkaus: ['perhe/perheen-ruokabudjetti-terveellisesti-ja-edullisesti.html', T + 'mika-on-terveellinen-ruokavalio.html', T + 'ultraprosessoitu-ruoka-hiljainen-tappaja-kaupan-hyllylla.html'],
};
const FOOTER_ART = [T + 'mika-on-terveellinen-ruokavalio.html', T + 'ultraprosessoitu-ruoka-hiljainen-tappaja-kaupan-hyllylla.html', T + 'sitruunahappo-e330.html', 'perhe/perheen-ruokabudjetti-terveellisesti-ja-edullisesti.html', T + 'proteiini-miksi-liian-vahainen-saanti-sabotoi-kehosi-lihaksesi-ja-suorituskykysi-ilman-etta-huomaat-sita.html', T + 'd-vitamiini-suomalaiselle-miksi-lahes-jokainen-tarvitsee-lisaa-ja-mita-tapahtuu-kun-ei-saa.html'];
const FOOTER_SHORT = ['Terveellinen ruokavalio', 'Ultraprosessoitu ruoka', 'Sitruunahappo E330', 'Perheen ruokabudjetti', 'Proteiinin tarve', 'D-vitamiini suomalaiselle'];

// ---------------------------------------------------------------- sivupohja
const NAV = [
  ['', 'Ruokalista'], ['reseptit.html', 'Reseptit'], ['laskurit.html', 'Laskurit'], ['e-koodit.html', 'E-koodit'], ['vitamiinit.html', 'Vitamiinit'],
  ['juomat.html', 'Juomat'], ['liikunta.html', 'Liikunta'], ['mihin-tama-perustuu.html', 'Tietoa'],
];
const OPPAAT = [
  ['reseptit.html', 'Reseptit'], ['laskurit.html', 'Laskurit: BMI, energia, proteiini'], ['e-koodit.html', 'E-koodit ja etikettitarkistin'], ['vitamiinit.html', 'Vitamiinit ja kivennäisaineet'], ['juomat.html', 'Vesi, kahvi ja energiajuomat'],
  ['ravitsemuksen-laatu.html', 'Ravitsemuksen laatu'], ['liikunta.html', 'Liikunta ja pitkäikäisyys'], ['kokkausopas.html', 'Kokkausopas'], ['vauvan-soseet.html', 'Vauvan soseet itse'], ['mihin-tama-perustuu.html', 'Mihin tämä perustuu?'],
];
const PAGES = [];   // {url, title, type, kind}
const HUB_TYPES = new Set(['info', 'reseptihakemisto', 'e-koodihakemisto']);   // hakemistot ja infosivut juuressa, muut kansioissa
const OUT = new Map(); // rel -> html

function crumbsLd(crumbs) {
  return { '@type': 'BreadcrumbList', itemListElement: crumbs.map(([name, rel], i) => ({ '@type': 'ListItem', position: i + 1, name, item: BASE + rel })) };
}
// Kirjakortti: sama rakenne kuin etusivun index.html:ssä (luokka kirja-kortti, tyylit ilme.css:ssä)
function kirjaKortti() {
  const kansi = 'https://suorapuhe.fi/kuvat/kirja-kansi-';
  return `<aside class="kirja-kortti noprint" aria-label="Kirja: Vaurastumisen harha"><a class="kk-kansi" href="${KIRJA}" tabindex="-1" aria-hidden="true"><img src="${kansi}240.jpg" srcset="${kansi}240.jpg 240w, ${kansi}480.jpg 480w" sizes="(max-width:520px) 110px, 170px" width="240" height="185" alt="" loading="lazy" decoding="async"></a><div class="kk-teksti"><span class="kk-kicker">Saman tekijän kirja</span><p class="kk-otsikko"><a href="${KIRJA}">Vaurastumisen harha</a></p><p class="kk-alaotsikko">Tätä sinulle ei kerrota koulussa</p><p class="kk-kuvaus">Terveys on vaurauden ensimmäinen pilari. Kirja käy läpi neljä aluetta – keho, mieli, ympäristö ja raha – ja kertoo, miksi palkkatyö ja säästäminen eivät yksin vaurasta. Lopussa on 30 päivän toimintasuunnitelma.</p><p class="kk-toiminta"><a class="kk-cta" href="${KIRJA}">Lue kirjasta →</a><span class="kk-meta">Massikeimo · noin 180 sivua · <b>24,90 €</b></span></p></div></aside>`;
}
function suorapuheBox(topic) {
  const list = (TOPIC_ART[topic] || []).map(article).filter(Boolean).slice(0, 4);
  if (list.length < 2) return '';
  return `<aside class="card lue-lisaa" aria-label="Lue lisää Suorapuhesta"><h2>Lue lisää Suorapuhesta</h2><ul>${list.map(a => `<li><a href="${a.url}">${esc(a.title)}</a></li>`).join('')}</ul></aside>`;
}
// OTSAKEKUVAT: vapaan lisenssin kuvat (lisenssi tarkistettu kuvan sivulta)
const KUVAT = {"reseptit.html":{"k":"reseptit","alt":"Ruokaa mustassa paistinpannussa","by":"Edward Howell","src":"Unsplash","url":"https://unsplash.com/photos/black-cooking-pan-with-food-hYHQSQrWaL4","e":"webp"},"vitamiinit.html":{"k":"vitamiinit","alt":"Kori täynnä hedelmiä ja vihanneksia","by":"Jan Kraus","src":"Unsplash","url":"https://unsplash.com/photos/a-basket-filled-with-lots-of-different-types-of-fruits-and-vegetables-dOYiKahuO1s","e":"webp"},"juomat.html":{"k":"juomat","alt":"Vesikannu ja juomalasi pöydällä","by":"J. Brouwer","src":"Unsplash","url":"https://unsplash.com/photos/clear-glass-pitcher-beside-clear-drinking-glass-on-table-JM741Q2cIv0","e":"webp"},"liikunta.html":{"k":"liikunta","alt":"Polku metsän halki","by":"Timo Mäkeläinen","src":"Unsplash","url":"https://unsplash.com/photos/a-dirt-path-in-the-middle-of-a-forest-RKl-PmHkpbI","e":"webp"},"ravitsemuksen-laatu.html":{"k":"laatu","alt":"Lehmiä laiduntamassa vihreällä rinteellä","by":"Eugene Chystiakov","src":"Unsplash","url":"https://unsplash.com/photos/cows-grazing-on-grassy-hillside-2M6c-_Tkpcs","e":"webp"},"e-koodit.html":{"k":"ekoodit","alt":"Tuoreita vihanneksia torilla","by":"Javier Balseiro","src":"Unsplash","url":"https://unsplash.com/photos/fresh-vegetables-at-a-market-mSsaeNpHBng","e":"webp"},"vauvan-soseet.html":{"k":"vauva","alt":"Keltaista juuressosetta puulusikassa ja lautasella","by":"Gu Ko","src":"Pexels","url":"https://www.pexels.com/photo/36590620/","e":"jpg"},"kokkausopas.html":{"k":"kokkaus","alt":"Porkkanaa, valkosipulia, sipulia ja yrttejä lihan kanssa pannulla","by":"James Kern","src":"Unsplash","url":"https://unsplash.com/photos/carrots-garlic-onions-and-herb-spicing-meat-on-skillet-qufi5Rm9j2U","e":"webp"},"laskurit.html":{"k":"laskurit","alt":"Kurpitsa keittiövaa'alla","by":"Liana S","src":"Unsplash","url":"https://unsplash.com/photos/orange-pumpkin-on-blue-kitchen-scale-BqrYcxpD5j0","e":"webp"},"mihin-tama-perustuu.html":{"k":"tietoa","alt":"Avoimia keittokirjoja keittiön tasolla","by":"Annie Spratt","src":"Unsplash","url":"https://unsplash.com/photos/open-cookbooks-rest-on-a-kitchen-counter-yjYxtxLOiF4","e":"webp"}};
const otsakeKuva = (rel, pre) => { const x = KUVAT[rel]; if (!x) return ''; return `<figure class="ch-kuva"><img src="${pre}kuvat/${x.k}.${x.e||"webp"}" srcset="${pre}kuvat/${x.k}-800.${x.e||"webp"} 800w, ${pre}kuvat/${x.k}.${x.e||"webp"} 1200w" sizes="(min-width:1100px) 42vw, 100vw" width="1200" height="675" alt="${esc(x.alt)}" fetchpriority="high" decoding="async"><figcaption>Kuva: <a href="${x.url}" rel="nofollow noopener">${esc(x.by)} / ${esc(x.src)}</a></figcaption></figure>`; };
// /OTSAKEKUVAT
// jakokuva: sivukohtainen kuva, jos se on piirretty; muuten oletuskuva.
function ogKuva(rel, h1, label, desc) {
  const out = 'kuvat/og/' + rel.replace(/\.html$/, '').replace(/\//g, '-') + '.jpg';
  const x = KUVAT[rel]; // alasivuilla (reseptit, E-koodit) typografinen kuva ja kuvaus
  JAKO.push({ out, title: h1, kicker: label.replace(/ · Vitruvius$/, ''), src: x ? 'kuvat/' + x.k + '.' + (x.e || 'webp') : '', sub: x ? '' : desc });
  return fs.existsSync(path.join(ROOT, out)) ? BASE + out : OG;
}
function page({ rel, type, title, desc, h1, label, lead = '', crumbs, body, ld: schema = [], topic, active, ogType = 'article', scripts = [] }) {
  const pre = '../'.repeat(rel.split('/').length - 1), home = pre || './';
  // Otsikkotasot eivät saa hypätä h1:stä h3:een: oppaiden osio-otsikot nostetaan h2:ksi,
  // ja pitkille sivuille tehdään "Tällä sivulla" -luettelo sivupalkkiin.
  let toc = '';
  if (!/<h2\b/.test(body) && /<h3\b/.test(body)) {
    const kaytetty = new Set([...body.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
    const slug = (t) => { let s = t.toLowerCase().replace(/<[^>]+>/g, '').replace(/[åä]/g, 'a').replace(/ö/g, 'o').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48) || 'osio'; let k = s, i = 2; while (kaytetty.has(k)) k = s + '-' + i++; kaytetty.add(k); return k; };
    const kohdat = [];
    body = body.replace(/<h3(\s[^>]*)?>([\s\S]*?)<\/h3>/g, (m, attr = '', sis) => {
      let a = attr;
      let id = (a.match(/\sid="([^"]+)"/) || [])[1];
      if (!id) { id = slug(sis); a += ` id="${id}"`; }
      a = /class="/.test(a) ? a.replace(/class="/, 'class="h-osio ') : a + ' class="h-osio"';
      kohdat.push([id, sis.replace(/<[^>]+>/g, '').trim()]);
      return `<h2${a}>${sis}</h2>`;
    });
    if (kohdat.length >= 4) {
      const lista = `<ol>${kohdat.map(([id, t]) => `<li><a href="#${id}">${esc(t)}</a></li>`).join('')}</ol>`;
      toc = `<nav class="as-sivulla" aria-label="Tällä sivulla"><span class="as-kicker">Tällä sivulla</span>${lista}</nav>`;
      // kapealla näytöllä sivupalkki on sisällön alla, joten luettelo avattavana sisällön alussa
      body = `<details class="sivulla-m noprint"><summary>Tällä sivulla <span>${kohdat.length} osiota</span></summary>${lista}</details>\n` + body;
    }
  }
  const url = BASE + rel.replace(/index\.html$/, '');
  const og = ogKuva(rel, h1, label, desc);
  if (title.length > 60) throw new Error('Liian pitkä title: ' + title);
  const graph = [crumbsLd(crumbs), ...schema];
  const nav = NAV.map(([h, n]) => `<a href="${pre}${h || (pre ? '' : './')}"${h === active ? ' class="active" aria-current="page"' : ''}>${n}</a>`).join('');
  const bc = crumbs.map(([n, r], i) => i === crumbs.length - 1 ? `<span>${esc(n)}</span>` : `<a href="${pre}${r || (pre ? '' : './')}">${esc(n)}</a>`).join(' › ');
  const foot = FOOTER_ART.map((r, i) => { const a = article(r); return a ? `<a href="${a.url}">${esc(FOOTER_SHORT[i])}</a>` : '' }).join('');
  const html = `<!DOCTYPE html>
<html lang="fi">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<meta name="author" content="Suorapuhe">
<meta name="robots" content="max-image-preview:large">
<link rel="canonical" href="${url}">
<meta name="theme-color" content="#f6f7f9">
<meta property="og:type" content="${ogType}">
<meta property="og:locale" content="fi_FI">
<meta property="og:site_name" content="Vitruvius – ruokavaliogeneraattori">
<meta property="og:url" content="${url}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:image" content="${og}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(h1)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(desc)}">
<meta name="twitter:image" content="${og}">
<meta name="twitter:image:alt" content="${esc(h1)}">
<link rel="icon" href="https://suorapuhe.fi/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="${pre}tyyli.css">
<link rel="preload" href="${pre}fonts/instrument-sans-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="${pre}fonts/instrument-serif-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${pre}ilme.css">
<script type="application/ld+json">${ld({ '@context': 'https://schema.org', '@graph': graph })}</script>
</head>
<body>
<a class="skip-link" href="#sisalto">Siirry sisältöön</a>
<nav class="site-nav" aria-label="Päävalikko">
  <div class="site-nav-inner">
    <a href="${pre || './'}" class="site-logo" aria-label="Vitruvius, etusivu">Vitruvius<span aria-hidden="true">.</span></a>
    <button class="menu-toggle" id="menu-toggle" aria-label="Avaa valikko" aria-expanded="false"><span></span><span></span><span></span></button>
    <div class="nav-links">${nav}</div>
  </div>
</nav>
<div class="cat-header${KUVAT[rel] ? ' kuvallinen' : ''}">
  ${otsakeKuva(rel, pre)}
  <div class="breadcrumb">${bc}</div>
  <span class="cat-label">${esc(label)}</span>
  <h1>${esc(h1)}</h1>
  ${lead ? `<p class="cat-desc">${lead}</p>` : ''}
</div>
<a href="https://kirjakauppa.bod.fi/vaurastumisen-harha-massikeimo-9789528903147" target="_blank" rel="noopener sponsored" class="book-banner-wide bb-yla noprint"><img src="https://suorapuhe.fi/kuvat/vaurastumisen-harha-banneri-vaaka.webp" alt="Vaurastumisen harha – Massikeimo" width="1024" height="145" decoding="async" fetchpriority="low"></a>
<main class="sivu info" id="sisalto" tabindex="-1"><div class="sivu-runko"><div class="sivu-paa">
${body}
${kirjaKortti()}
</div>
<aside class="sivu-aside noprint" aria-label="Työkalu ja oppaat"><div class="sivu-aside-in">
<a class="as-gen" href="${home}"><span class="as-kicker">Ilmainen työkalu</span><b>Tee perheen ruokalista</b><span>Ruokalista 1–28 päiväksi, ostoslista ja kokkausohjeet. Annokset jokaiselle erikseen.</span><span class="as-cta">Avaa generaattori →</span></a>
${toc}<nav class="as-oppaat" aria-label="Oppaat"><span class="as-kicker">Oppaat</span>${OPPAAT.map(([h, n]) => `<a href="${pre}${h}"${rel === h || rel.startsWith(h.replace(/\.html$/, '/')) ? ' class="on" aria-current="page"' : ''}>${n}</a>`).join('')}</nav>
${suorapuheBox(topic)}
</div></aside></div>
</main>
<footer class="site-footer">
  <div class="footer-inner">
    <div class="footer-top">
      <div class="footer-brand">
        <div class="footer-logo">Vitruvius<span>.</span></div>
        <p class="footer-desc">Ilmainen ruokavaliogeneraattori puhtaaseen, edulliseen ja suomalaiseen arkiruokaan. Tekijä: <a href="${SP}" style="color:#ccc">Suorapuhe</a>. Kirjoittaja: <a href="${KIRJOITTAJA}" style="color:#ccc">Massikeimo</a>.</p>
        <a href="${KIRJA}" class="footer-book-link">Vaurastumisen harha – tilaa kirja 24,90 €</a>
      </div>
      <div class="footer-links-group">
        <div class="footer-col"><h4>Oppaat</h4>${OPPAAT.map(([h, n]) => `<a href="${pre}${h}">${n}</a>`).join('')}</div>
        <div class="footer-col"><h4>Suorapuhe</h4>${foot}</div>
        <div class="footer-col"><h4>Työkalut</h4><a href="${home}">Ruokalistageneraattori</a><a href="${pre}laskurit.html">Laskurit</a><a href="${pre}e-koodit.html#tarkistin">Etikettitarkistin</a><a href="${pre}juomat.html#kofeiinilaskuri">Kofeiinilaskuri</a></div>
      </div>
    </div>
    <div class="footer-bottom">© <span class="cpyr-year">2026</span> Vitruvius-ruokavaliogeneraattori · Tekijä Suorapuhe. Ravintoarvot ovat suuntaa-antavia, eikä sovellus korvaa lääkärin tai ravitsemusterapeutin ohjausta.</div>
  </div>
</footer>
${scripts.map(f => `<script src="${pre}${f}" defer></script>\n`).join('')}<script>(function(){var t=document.getElementById('menu-toggle'),n=document.querySelector('.nav-links');if(t&&n)t.onclick=function(){t.setAttribute('aria-expanded',n.classList.toggle('open'))};var y=document.querySelectorAll('.cpyr-year');for(var i=0;i<y.length;i++)y[i].textContent=new Date().getFullYear()})();</script>
<script src="${pre}ilme.js" defer></script>
</body>
</html>
`;
  if (OUT.has(rel)) throw new Error('Sama sivu kahdesti: ' + rel);
  OUT.set(rel, html);
  PAGES.push({ url, title, type, kind: HUB_TYPES.has(type) ? 'hub' : 'item' });
}
const articleLd = (rel, headline, desc) => ({
  '@type': 'Article', '@id': BASE + rel + '#artikkeli', headline, description: desc, inLanguage: 'fi', image: OG,
  author: PERSON, publisher: ORG, dateModified: LASTMOD, mainEntityOfPage: BASE + rel,
  isPartOf: { '@type': 'WebSite', name: 'Vitruvius – ruokavaliogeneraattori', url: BASE },
});

// ---------------------------------------------------------------- info-osiot index.html:stä
const OWN_PAGE = { laskurit: 'laskurit.html', kofeiini: 'juomat.html#kofeiinilaskuri', liikunta: 'liikunta.html', laatu: 'ravitsemuksen-laatu.html', tietoa: 'mihin-tama-perustuu.html', juomat: 'juomat.html', etiketti: 'e-koodit.html#tarkistin', reseptit: 'reseptit.html', kokkaus: 'kokkausopas.html', vitamiinit: 'vitamiinit.html' };
const OPPAAT_SRC = fs.readFileSync(path.join(ROOT, 'tyokalut/oppaat.html'), 'utf8');
function section(id) {
  const re = new RegExp(`<section id="v-${id}"[^>]*>([\\s\\S]*?)</section>`);
  const m = re.exec(OPPAAT_SRC) || re.exec(HTML);
  if (!m) throw new Error('Osiota ei löytynyt: v-' + id);
  return m[1];
}
function artLinks(key) { return (ART_PUT[key] || []).map(i => `<a href="${AB + ART[i][0]}">${esc(ART[i][1])}</a>`).join(' · ') }
// pre = polku juureen sivulta, jolle osio upotetaan ('' juuressa, '../' kansiossa)
function cleanSection(html, pre) {
  return html
    .replace(/<h2>[\s\S]*?<\/h2>/, '')
    .replace(/<div class="rel noprint">[\s\S]*?<\/div>/g, '')
    .replace(/<p class="oma-sivu[^"]*">[\s\S]*?<\/p>/g, '')
    .replace(/<(p|span) class="muted" id="(art\w+)"[^>]*><\/\1>/g, (_, t, k) => ART_PUT[k] ? `<p class="muted">Lue lisää: ${artLinks(k)}</p>` : '')
    .replace(/ data-go="[^"]*"/g, '')
    .replace(/href="#(\w+)"/g, (_, h) => `href="${OWN_PAGE[h] ? pre + OWN_PAGE[h] : (pre || './') + '#' + h}"`)
    .replace(/<div id="moveOut"><\/div>/g, '')
    .replace(/\n{3,}/g, '\n\n').trim();
}
// Kappaleet ja listakohdat, joissa mainitaan E-koodeja (käytetään E-koodisivuilla)
const MENTION = {};
for (const id of ['liikunta', 'laatu', 'tietoa', 'juomat', 'etiketti']) {
  const sec = cleanSection(section(id), '../');   // maininnat näytetään e-koodit/-kansion sivuilla
  for (const m of sec.matchAll(/<(p|li)\b[^>]*>([\s\S]*?)<\/\1>/g)) {
    const codes = new Set([...m[2].matchAll(/\bE(\d{3,4}[a-d]?)\b/gi)].map(x => 'E' + x[1].toUpperCase()));
    if (/^Lue lisää:/.test(strip(m[2]))) continue;
    codes.forEach(c => { if (EDB[c]) (MENTION[c] = MENTION[c] || []).push({ html: m[2].trim(), src: id }) });
  }
}

// ---------------------------------------------------------------- työkalujen skriptit (js/)
const JSFILES = new Map();
function jsFile(name, code) {
  new vm.Script(code, { filename: name });   // syntaksitarkistus
  const v = crypto.createHash('sha1').update(code).digest('hex').slice(0, 8);
  JSFILES.set('js/' + name, '/* Generoitu (tyokalut/rakenna.mjs). Älä muokkaa käsin. */\n' + code);
  return `js/${name}?v=${v}`;
}
const PRELUDE = "const $=s=>document.querySelector(s);\nconst esc=s=>String(s).replace(/[&<>\"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','\"':'&quot;',\"'\":'&#39;'}[c]));\n";
const LASK_SRC = fs.readFileSync(path.join(ROOT, 'tyokalut/laskurit.lahde.js'), 'utf8');
const LASK_ING = [...new Set([...LASK_SRC.matchAll(/\['(\w+)',\d+,'/g)].map(m => m[1]))];
const JS = {
  etiketti: jsFile('etiketti.js', PRELUDE
    + `const EDB=${JSON.stringify(EDB)};\nconst SRC=${JSON.stringify(SRC)};\nconst ESRC=${JSON.stringify(ESRC)};\n`
    + declSrc(DATA_JS, 'ENAMES') + '\n' + declSrc(DATA_JS, 'srcLinks') + '\n' + ETI_SRC),
  laskurit: jsFile('laskurit.js', PRELUDE
    + ['R1', 'r1', 'clamp', 'KEY', 'bmr', 'FREE_PAL', 'WORK', 'WORKOLD', 'workOf', 'workCalc', 'LAJIT', 'LAJI', 'actList', 'actCalc', 'palFrom', 'palOf', 'protK', 'GOALS', 'goalCalc', 'targets0', 'targets', 'OW_SRC', 'SLOTS']
      .map(n => declSrc(APP_JS, n)).join('\n')
    + `\nconst ING=${JSON.stringify(Object.fromEntries(LASK_ING.map(id => [id, { n: ING[id].n, p: ING[id].p }])))};\n` + LASK_SRC),
  resepti: jsFile('resepti.js', PRELUDE
    + ['R1', 'r1', 'clamp', 'KEY', 'bmr', 'FREE_PAL', 'WORK', 'WORKOLD', 'workOf', 'workCalc', 'LAJIT', 'LAJI', 'actList', 'actCalc', 'palFrom', 'palOf', 'protK', 'goalCalc', 'targets0', 'targets', 'SLOTS', 'MEAL_PRESETS', 'isMain', 'mealKeys', 'slots', 'skipLunch', 'share', 'PCAP', 'GCAP']
      .map(n => declSrc(APP_JS, n)).join('\n') + '\n' + fs.readFileSync(path.join(ROOT, 'tyokalut/resepti.lahde.js'), 'utf8')),
  kofeiini: jsFile('kofeiini.js', fs.readFileSync(path.join(ROOT, 'tyokalut/kofeiini.lahde.js'), 'utf8')),
};
function infoPage({ id, rel, title, h1, desc, lead, topic, transform = x => x, scripts = [], label = 'Opas · Vitruvius', ld: extra = [] }) {
  const body = transform(cleanSection(section(id), ''));
  page({ rel, type: 'info', title, desc, h1, label, lead, topic, active: rel, scripts,
    crumbs: [['Ruokavaliogeneraattori', ''], [h1, rel]], body, ld: [articleLd(rel, h1, desc), ...extra] });
}
infoPage({ id: 'juomat', rel: 'juomat.html', topic: 'juomat',
  title: 'Juomat: vesi, kahvi ja energiajuomat | Vitruvius', h1: 'Juomat: vesi, kahvi ja energiajuomat',
  lead: 'Hanavesi vai pullovesi, paljonko kofeiinia on turvallista ja miksi energiajuomat eivät kuulu tähän ruokavalioon.',
  desc: fitDesc('Onko hanavesi turvallista, kannattaako pullovesi ostaa, paljonko kofeiinia päivässä on turvallista ja miksi energiajuomat eivät kuulu ruokavalioon? Kofeiinilaskuri.', FILL),
  scripts: [JS.kofeiini] });
infoPage({ id: 'laatu', rel: 'ravitsemuksen-laatu.html', topic: 'laatu',
  title: 'Ravitsemuksen laatu 0–100: mitä luvut tarkoittavat', h1: 'Ravitsemuksen laatu',
  lead: 'Mitä ruokalistan luvut, merkit ja pisteet tarkoittavat ja miten ne lasketaan.',
  desc: fitDesc('Miten ruokalistan ravitsemuksellinen laatu (0–100), reseptin pisteet ja terveellisyys osa-alueittain lasketaan: vitamiinit, proteiini, kuitu, rasvat ja natrium.', FILL) });
infoPage({ id: 'liikunta', rel: 'liikunta.html', topic: 'liikunta',
  title: 'Liikunta ja pitkäikäisyys: askeleet, voima ja kunto', h1: 'Liikunta ja pitkäikäisyys',
  lead: 'Mikä liikunta on tutkimuksissa yhteydessä pidempään ikään ja miten generaattori laskee liikunnan kulutuksen.',
  desc: fitDesc('Askeleet, voimaharjoittelu ja kestävyyskunto tutkimusnäytön valossa sekä miten ruokavaliogeneraattori laskee liikunnan energiankulutuksen ja proteiinin.', FILL) });
infoPage({ id: 'tietoa', rel: 'mihin-tama-perustuu.html', topic: 'perustuu',
  transform: h => replaceDivContaining(h, '<h3>Vitamiinit ja kivennäisaineet</h3>', '<div class="card"><h3>Vitamiinit ja kivennäisaineet</h3><p>Generaattori seuraa 22 vitamiinia ja kivennäisainetta jokaiselle perheenjäsenelle. Tarpeet, parhaat lähteet, D-vitamiinisuositus ja turvalliset ylärajat: <a href="vitamiinit.html">Vitamiinit ja kivennäisaineet ruoasta →</a></p></div>'),
  title: 'Mihin ruokavaliogeneraattori perustuu? | Vitruvius', h1: 'Mihin tämä perustuu?',
  lead: 'Annosten laskenta, suolisto, ruoka-aineiden yhdistely, vitamiinit ja ruokavalion periaatteet.',
  desc: fitDesc('Ruokavaliogeneraattorin perusteet: annosten laskenta Mifflin–St Jeor- ja Schofield-kaavoilla, proteiini, kuitu, vitamiinit sekä ruokavalion periaatteet ja lähteet.', FILL) });

infoPage({ id: 'vauva', rel: 'vauvan-soseet.html', topic: 'vauva',
  title: 'Vauvan soseet itse: liha, kala ja ikätaulukko | Vitruvius', h1: 'Näin teet vauvallesi itse terveelliset soseet',
  lead: 'Milloin mitäkin aloitetaan, miksi liha ja kala kuuluvat vauvan ruokaan joka päivä, mitä alle 1-vuotiaalle ei anneta ja miten soseet pakastetaan turvallisesti.',
  desc: fitDesc('Vauvan soseet itse tehtynä: aloitusiät, liha, kala ja kananmuna päivittäin, oliiviöljy, D-vitamiini, kielletyt ruoat alle 1-vuotiaalle sekä turvallinen pakastus.', FILL) });

{
  const h1 = 'BMI-, energia- ja proteiinilaskuri';
  const desc = fitDesc('Laske painoindeksi (BMI) ja normaalipainon alue, vyötärö–pituussuhde, päivän energiantarve työn ja liikunnan mukaan sekä proteiinin tarve grammoina.', FILL);
  infoPage({ id: 'laskurit', rel: 'laskurit.html', topic: 'liikunta', label: 'Ilmainen työkalu · Vitruvius', h1, desc,
    title: 'BMI-, energia- ja proteiinilaskuri | Vitruvius',
    lead: 'Painoindeksi, vyötärö–pituussuhde, energiantarve ja proteiini samoilla kaavoilla kuin ruokalistageneraattori. Tuloksia ei tallenneta eikä lähetetä minnekään.',
    scripts: [JS.laskurit],
    transform: h => h + `
<div class="card"><h2>Painoindeksi (BMI): mitä se kertoo ja mitä ei</h2>
<p><b>Painoindeksi</b> (engl. <i>body mass index</i>, BMI) lasketaan jakamalla paino kilogrammoina pituuden neliöllä metreinä. Esimerkiksi 80-kiloisen ja 175-senttisen BMI on 80 / (1,75 × 1,75) = 26,1. Luvun kehitti belgialainen tilastotieteilijä Adolphe Quetelet jo 1830-luvulla, ja WHO otti sen lihavuuden luokitteluun, koska sen saa laskettua kenestä tahansa vaa’alla ja mittanauhalla.</p><p>Aikuisella normaalipainon alue on 18,5–24,9, ylipaino 25–29,9 ja lihavuus 30 tai yli. Lihavuus jaetaan vielä asteisiin: 30–34,9 on lihavuutta, 35–39,9 vaikeaa ja 40 tai yli sairaalloista lihavuutta.</p>
<p>Rajat eivät ole mielivaltaisia. Suurissa väestöaineistoissa kuolleisuus ja sairastuvuus tyypin 2 diabetekseen, sydän- ja verisuonitauteihin, kohonneeseen verenpaineeseen ja moniin syöpiin alkavat kasvaa BMI:n noustessa yli 25:n, ja kasvu jyrkkenee lihavuuden puolella. <span class="muted"><a href="https://pubmed.ncbi.nlm.nih.gov/27423262/" target="_blank" rel="noopener">Global BMI Mortality Collaboration, Lancet 2016</a></span></p>
<p>BMI:n heikkous on, että se ei erota lihasta rasvasta. Voimaharjoittelija, jolla on paljon lihasta, voi saada ylipainoisen lukeman, vaikka rasvaa on vähän. Toisaalta normaalipainoisella voi olla vatsaontelossa paljon rasvaa ja vähän lihasta.</p><p>Siksi laskuri kysyy myös vyötärönympärystä. Alle 18-vuotiaiden painoa ei arvioida aikuisten rajoilla, koska kehon mittasuhteet muuttuvat kasvun aikana. Lapsilla käytetään kasvukäyrää ja ikään suhteutettua ISO-BMI:tä, jota neuvola ja kouluterveydenhuolto seuraavat.</p>
</div>
<div class="card"><h2>Suomalaisista kaksi kolmesta on ylipainoisia</h2>
<p>THL:n Terve Suomi -tutkimuksessa mitattiin vuonna 2023 noin 5 800 aikuisen pituus, paino ja vyötärö. Mittausten mukaan lihavia (BMI 30 tai yli) oli miehistä 27 % ja naisista 30 %.</p><p>Kun mukaan lasketaan ylipainoiset (BMI 25–29,9), ylipainoisia tai lihavia oli miehistä noin 71 % ja naisista noin 64 %. Normaalipaino on siis Suomessa vähemmistössä: aikuisista vain noin kolmannes on normaalipainoisia. <span class="muted"><a href="https://repo.thl.fi/sites/tervesuomi/ilmioraportit_2023/lihavuus.html" target="_blank" rel="noopener">THL: Terve Suomi 2023, lihavuus</a> · <a href="https://repo.thl.fi/sites/tervesuomi/ilmioraportit_2023/ts_bmi_4lk.html" target="_blank" rel="noopener">painoindeksiluokat sukupuolittain</a></span></p>
<p>Vyötärölihavuutta eli liian suurta vyötärönympärystä (miehillä yli 100 cm, naisilla yli 90 cm) oli 44 %:lla miehistä ja 48 %:lla naisista, eli lähes joka toisella aikuisella. Eläkeikäisillä osuus oli vielä suurempi: miehistä 54 % ja naisista 60 %. Lihavuus yleistyy iän mukana: 20–39-vuotiaista lihavia oli noin joka viides, 40–64-vuotiaista noin joka kolmas.</p>
<p>Luvut ovat mitattuja, eivät itse ilmoitettuja. Kyselyissä ihmiset arvioivat painonsa yleensä todellista pienemmäksi, joten mitattu tilanne on huonompi kuin kyselyt antavat ymmärtää. Kun ylipaino on enemmistön normaali, se alkaa näyttää normaalipainolta, ja normaalipainoinen näyttää laihalta. Siksi oma lukema kannattaa laskea eikä arvioida silmällä.</p>
</div>
<div class="card"><h2>Vyötärö–pituussuhde</h2>
<p>Vatsaontelon sisäinen rasva eli viskeraalirasva on aineenvaihdunnallisesti aktiivista: se erittää tulehdusta ylläpitäviä välittäjäaineita ja rasvahappoja suoraan maksaan. Siksi rasvan sijainti ennustaa sydän- ja verisuonitauteja ja tyypin 2 diabetesta paremmin kuin pelkkä paino.</p><p>Vyötärönympärys kertoo viskeraalirasvasta, mutta pitkällä ihmisellä on luonnostaan isompi vyötärö kuin lyhyellä. Vyötärö–pituussuhde korjaa tämän jakamalla vyötärön pituudella.</p>
<p>Nyrkkisääntö on yksinkertainen: <b>vyötärön pitäisi olla alle puolet pituudesta</b> (suhde alle 0,5). Esimerkiksi 175-senttisellä vyötärö saa olla enintään 87 cm. Britannian terveysviranomainen NICE suosittaa samaa rajaa aikuisille BMI:n rinnalle. <span class="muted"><a href="https://www.nice.org.uk/guidance/ng246" target="_blank" rel="noopener">NICE NG246: Overweight and obesity management</a></span> Mittaa vyötärö mittanauhalla napan kohdalta paljaalta iholta, rennosti uloshengityksen jälkeen, vatsaa sisään vetämättä.</p>
</div>
<div class="card"><h2>Energiantarve: Mifflin–St Jeor, Schofield ja PAL</h2>
<p>Energiantarve lasketaan kahdessa vaiheessa. Ensin arvioidaan <b>lepoaineenvaihdunta</b> eli energia, jonka keho kuluttaa pelkkään elossa pysymiseen: sydämen, aivojen, maksan, munuaisten ja lihasten perustoimintaan sekä ruumiinlämmön ylläpitoon. Useimmilla se on yli puolet päivän kokonaiskulutuksesta. Sitten lepokulutus kerrotaan liikuntakertoimella, joka kuvaa, paljonko työ, arki ja liikunta lisäävät kulutusta.</p>
<p>Lepokulutuksen voi mitata hengityskaasuista (epäsuora kalorimetria), mutta se vaatii laboratorion. Arkikäyttöön on kehitetty kaavoja, jotka on sovitettu mitattuihin arvoihin. <b>Mifflin–St Jeor</b> on yhdysvaltalaisten Mark Mifflinin ja Sachiko St Jeorin tutkimusryhmän vuonna 1990 julkaisema kaava, joka laadittiin 498 terveen 19–78-vuotiaan normaali- ja ylipainoisen aikuisen mittauksista. Kaava on:</p>
<ul>
<li><b>Miehet:</b> 10 × paino (kg) + 6,25 × pituus (cm) − 5 × ikä (v) + 5</li>
<li><b>Naiset:</b> 10 × paino (kg) + 6,25 × pituus (cm) − 5 × ikä (v) − 161</li>
</ul>
<p>Esimerkiksi 35-vuotiaan, 168-senttisen ja 65-kiloisen naisen lepokulutus on 650 + 1 050 − 175 − 161 = noin 1 360 kcal vuorokaudessa. <span class="muted"><a href="https://pubmed.ncbi.nlm.nih.gov/2305711/" target="_blank" rel="noopener">Mifflin ym., Am J Clin Nutr 1990</a></span></p>
<p>Miksi juuri tämä kaava? Yhdysvaltain ravitsemusasiantuntijoiden järjestön systemaattisessa katsauksessa verrattiin yleisimpiä kaavoja mitattuun lepokulutukseen. Mifflin–St Jeor osui useimmin 10 prosentin tarkkuudelle, ja sen virheet olivat pienimmät. Vanhempi ja yhä yleinen Harris–Benedictin kaava vuodelta 1919 yliarvioi nykyihmisten kulutusta. <span class="muted"><a href="https://pubmed.ncbi.nlm.nih.gov/15883556/" target="_blank" rel="noopener">Frankenfield ym., J Am Diet Assoc 2005</a></span></p>
<p>Lapsille Mifflin–St Jeor ei sovi, koska se on tehty aikuisista. Lasten ja nuorten lepokulutus lasketaan <b>Schofieldin kaavoilla</b>. Brittiläinen W. N. Schofield kokosi vuonna 1985 noin 100 tutkimuksen mittaukset yhteen ja laski niistä erilliset kaavat sukupuolelle ja ikäryhmille. YK:n ruoka- ja maatalousjärjestö FAO, WHO ja YK:n yliopisto ottivat ne energiantarpeen arvioinnin perustaksi.</p><p>Kaavat perustuvat pelkkään painoon, koska lapsilla paino ennustaa lepokulutusta hyvin ja kasvu muuttaa pituuden ja kulutuksen suhdetta. Esimerkiksi 3–9-vuotiaalla pojalla lepokulutus on 22,7 × paino + 504 kcal, joten 26-kiloisella noin 1 095 kcal. <span class="muted"><a href="https://pubmed.ncbi.nlm.nih.gov/4044297/" target="_blank" rel="noopener">Schofield, Hum Nutr Clin Nutr 1985</a> · <a href="https://www.fao.org/4/y5686e/y5686e07.htm" target="_blank" rel="noopener">FAO/WHO/UNU 2001: Human energy requirements</a></span></p>
<p><b>PAL</b> (engl. <i>physical activity level</i>) eli liikuntakerroin on kokonaiskulutus jaettuna lepokulutuksella. Kun PAL on 1,4, ihminen kuluttaa päivässä 1,4 kertaa lepokulutuksensa verran. FAO/WHO/UNU jakaa elämäntavat kolmeen luokkaan: istuva tai kevyesti liikkuva 1,40–1,69, kohtalaisen aktiivinen 1,70–1,99 ja hyvin aktiivinen 2,00–2,40.</p><p>Yli 2,4:n tasoa on vaikea ylläpitää pitkään. Laskuri muodostaa PAL:n työn raskaudesta, työpäivien määrästä, vuoron pituudesta ja vapaa-ajan liikunnasta, joten toimistotyöntekijä ja rakennusmies saavat eri luvun, vaikka harrastaisivat saman verran. Tarkemmin työn ja lajien laskennasta: <a href="liikunta.html">Liikunta ja pitkäikäisyys</a>.</p>
<p><b>Tavoite</b> muuttaa tulosta. Laihdutuksessa vaje lasketaan valitusta tahdista: kilo rasvakudosta vastaa noin 7 700 kcal, joten 0,5 kg viikossa vaatii noin 550 kcal vajeen päivässä.</p><p>Vaje on kuitenkin enintään 30 % kulutuksesta, eikä energiaa lasketa lepokulutuksen alle, koska liian suuri vaje vie lihasta ja heikentää jaksamista. Lihasmassan kasvatuksessa energiaa lisätään 10 % ja kehonkoostumuksen muutoksessa vähennetään 5–10 %.</p>
<p>Kaikki kaavat ovat keskiarvoja. Yksittäisen ihmisen todellinen kulutus voi poiketa arviosta 10 % suuntaan tai toiseen. Paras mittari on oma paino: jos se pysyy kahden–kolmen viikon ajan samana ylläpitotavoitteella, laskelma osuu kohdalleen.</p>
</div>
<div class="card"><h2>Proteiinin tarve</h2>
<p>Proteiinin tarve lasketaan painokiloa kohden, koska lihasten, elinten ja immuunipuolustuksen proteiinien uusiutuminen riippuu kehon koosta. Pohjoismaiset ravitsemussuositukset asettavat aikuisen saantisuositukseksi noin 0,83 g painokiloa kohden, mutta se on taso, jolla puutos vältetään, ei taso, jolla lihasmassa säilyy parhaiten. Siksi laskuri käyttää perustarpeena 1,1 g/kg.</p>
<p>Yli 65-vuotiaille tavoite on 1,2 g/kg, koska ikääntyvä lihas reagoi proteiiniin heikommin ja lihaskato on vanhuuden suurimpia toimintakyvyn uhkia. Aktiivisille ja laihduttajille tavoite on 1,4 g/kg ja voimaharjoittelijoille 1,6 g/kg.</p><p>Kun voimaharjoittelija laihduttaa tai kasvattaa lihasta, tavoite on 1,8 g, ja kehonkoostumusta muuttaessa 2,0 g, koska energiavajeessa keho käyttää proteiinia myös energiaksi ja lihaksen säilyminen vaatii enemmän. Laskuri pitää proteiinin enintään 30 %:ssa päivän energiasta. <span class="muted"><a href="https://pubmed.ncbi.nlm.nih.gov/28698222/" target="_blank" rel="noopener">Morton ym., Br J Sports Med 2018</a></span></p>
<p>Kun haluat valmiin ruokalistan näillä luvuilla koko perheelle, <a href="./">avaa ruokalistageneraattori</a>.</p>
</div>`,
    ld: [{ '@type': 'WebApplication', name: h1, url: BASE + 'laskurit.html', applicationCategory: 'HealthApplication', operatingSystem: 'Any', inLanguage: 'fi', isAccessibleForFree: true, offers: { '@type': 'Offer', price: '0', priceCurrency: 'EUR' }, publisher: ORG }] });
}

// Kokkausopas: sovelluksen kokkausnäkymän yleiset ohjeet (ilman perhekohtaista ruokalistaa)
{
  const fn = APP_JS.slice(APP_JS.indexOf('function renderCook()'));
  const prep = [...fn.slice(0, fn.indexOf('let html=')).matchAll(/(?<![)])\s*prep\.push\('([^']+)'\)/g)].map(m => m[1]);
  const cards = [...fn.matchAll(/html\+=`(<div class="card"><h3>[\s\S]*?<\/div>)`;/g)].map(m => m[1]).filter(c => !c.includes('${'));
  if (!prep.length || cards.length < 2) throw new Error('Kokkausoppaan sisältöä ei löytynyt sovelluksesta');
  const KOK_INTRO = `<div class="card"><h3>Miksi valmistustavalla on väliä</h3>
<p>Ruokalista ja ostoslista kertovat, mitä syödään. Tämä opas käsittelee sitä, miten ruoka valmistetaan niin, että se on turvallista ja maistuu hyvältä ja ettei kypsennys tuota haitallisia yhdisteitä.</p><p>Kotona saadut ruokamyrkytykset johtuvat yleensä muutamasta toistuvasta virheestä. Ruokaviraston kuluttajaoppaan mukaan yleisimmät syyt ovat huono käsihygienia, riittämätön kuumennus sekä liian hidas jäähdytys ja säilytys liian lämpimässä.</p>
<p>Opas etenee samassa järjestyksessä kuin keittiötyö: ensin viikon esivalmistelut, sitten paistaminen, kypsyys ja paistorasva, välineet ja liha, ja lopuksi jäähdytys, säilytys ja tähteet. Ohjeiden yhteydessä kerrotaan, miksi niin tehdään, jotta samoja periaatteita voi käyttää myös omissa resepteissä.</p></div>`;
  const KOK_PREP = `<p>Esivalmistelut tehdään kerran viikossa, esimerkiksi sunnuntaina. Kun kananmunat, viljat ja kasvikset ovat valmiina jääkaapissa, arki-iltana jää tehtäväksi pääruoan kypsentäminen. Sovelluksen kokkausnäkymässä lista muodostuu oman ruokalistasi mukaan: siinä on esimerkiksi keitettävien kananmunien määrä ja viljat, joita kannattaa keittää kerralla isompi erä. Alla ovat ohjeet, jotka koskevat jokaista viikkoa.</p>`;
  const KOK_PREP_JALKEEN = `<p><b>Lempeä kypsennys</b> vähentää haitallisia yhdisteitä. Kun lihaa tai kalaa paistetaan kovalla kuumuudella tai grillataan liekissä, pintaan syntyy heterosyklisiä amiineja ja PAH-yhdisteitä (polysyklisiä aromaattisia hiilivetyjä), joista osa on luokiteltu syöpää aiheuttaviksi.</p><p>Tärkkelyspitoiseen ruokaan, kuten perunaan, muodostuu yli 120 asteessa akryyliamidia, ja sitä on sitä enemmän, mitä tummemmaksi pinta paistuu. Keitettäessä lämpötila ei nouse sadan asteen yli, eikä akryyliamidia synny. Siksi perunat paistetaan kullankeltaisiksi ja palaneet kohdat leikataan pois. <span class="muted"><a href="https://ruokavirasto.fi/en/foodstuffs/food-sector/contaminants-and-residues/contaminants/acrylamide" target="_blank" rel="noopener">Ruokavirasto: akryyliamidi</a></span></p>
<p><b>Riisin keittäminen runsaassa vedessä</b> vähentää arseenia. Riisi kerää kasvaessaan maaperästä luontaista arseenia enemmän kuin muut viljat. Huuhtelu ja keittäminen runsaassa vedessä, josta ylimääräinen kaadetaan pois, poistaa siitä osan, ja lisäksi riisiä on ruokalistalla enintään kolmesti viikossa. <span class="muted"><a href="https://ruokavirasto.fi/en/foodstuffs/instructions-for-consumers/safe-use-of-foodstuffs/contaminants/consumer-possibilities-to-reduce-arsenic-intake" target="_blank" rel="noopener">Ruokavirasto: arseeni</a></span></p>
<p><b>Kevyt suolaus</b> pitää natriumin kohtuullisena. Ruokalistan natriumlaskelma olettaa, että pääruoka-annokseen lisätään suolaa noin 0,5 grammaa. Suolasta 39 % on natriumia, joten puoli grammaa suolaa tuo noin 200 mg natriumia. Säilykepapujen ja -kikherneiden liemessä on suolaa, ja huuhtelu poistaa siitä osan. Kun suolaa käytetään vähän, yrtit, pippuri, sitruuna ja sipuli tuovat makua.</p>
<p><b>Valmiiksi keitetyt ruoat säilyvät rajatun ajan.</b> Keitetyt kananmunat säilyvät kuorineen jääkaapissa noin viisi päivää ja keitetyt viljat noin neljä päivää. Ruokaviraston kuluttajaoppaan ohjesäilytysaika valmiille ruoille jääkaapissa on 3–4 vuorokautta. Siksi isompi viljaerä keitetään viikon alussa ja syödään saman viikon aikana, eikä sitä siirretä seuraavalle viikolle.</p>`;
  const KOK_PAISTO = `<div class="card"><h3>Miksi eri lihoilla on eri kypsyyslämpötila</h3>
<p>Ruokamyrkytyksiä aiheuttavat bakteerit ovat raa’assa lihassa sen pinnalla. Kokonaisen naudanpihvin sisus on käytännössä bakteeriton, joten pinnan kuumentaminen riittää, ja pihvin voi syödä punertavana (55–60 °C). Kun liha jauhetaan, pinnan bakteerit sekoittuvat koko lihamassaan. Siksi jauheliha ja lihapullat kypsennetään läpikotaisin, ja sama koskee kaikkea pilkottua ja kuutioitua lihaa.</p>
<p>Siipikarjan liha kypsennetään aina kokonaan, koska kampylobakteeria esiintyy yleisimmin raa’assa siipikarjanlihassa. Naudanlihasta voi saada EHEC-bakteerin, joka aiheuttaa vakavan suolistotulehduksen, ja riski koskee erityisesti jauhelihaa.</p><p>Puutteellisesti kypsennetty sianliha on merkittävin yersinia-tartuntojen lähde. Ruokaviraston oppaan mukaan kotimainen liha ja kananmunat ovat salmonellan suhteen turvallisia, mutta ulkomailla kannattaa syödä vain täysin kypsää lihaa ja kananmunaa.</p>
<p>Kypsyyden voi arvioida silmällä, mutta lämpömittari on varmempi. Mittarin kärki työnnetään palan paksuimpaan kohtaan, koska se kypsyy viimeisenä. Läpikypsä jauheliha on sisältä harmaanruskea, eikä siitä valu punaista nestettä. Raakaa jauhelihaa ei pidä maistaa: jos haluat tarkistaa mausteet, paista pieni maistiaispala pannulla.</p>
<p><span class="muted"><a href="https://www.ruokavirasto.fi/globalassets/tietoa-meista/julkaisut/esitteet/elintarvikkeet/nikseja_ja_neuvoja_turvalliseen_ruoanlaittoon_esite.pdf" target="_blank" rel="noopener">Ruokavirasto (Evira): Niksejä ja neuvoja turvalliseen ruoanlaittoon</a></span></p></div>
<div class="card"><h3>Paistorasva: oliiviöljy ja vähän voita</h3>
<p>Ruokavalion paisto- ja kastikerasva on oliiviöljy. Ostoslistalla se on extra virgin -laatua eli öljyä, joka on puristettu oliiveista pelkästään mekaanisesti ilman kemiallista jalostusta. Valinta perustuu öljyn rasvahappokoostumukseen.</p><p>Oliiviöljyn rasvasta suurin osa on kertatyydyttymätöntä öljyhappoa, jonka hiiliketjussa on yksi kaksoissidos. Monityydyttymättömissä rasvahapoissa kaksoissidoksia on useita, ja ne hapettuvat kuumennettaessa helpommin. Extra virgin -öljyssä on lisäksi luonnostaan polyfenoleja ja E-vitamiinia, jotka hidastavat hapettumista.</p>
<p>Keskilämpöinen paistaminen sopii oliiviöljylle hyvin. Jos öljy alkaa savuta, pannu on liian kuuma: savu kertoo, että rasva hajoaa, ja silloin syntyy ärsyttäviä ja haitallisia yhdisteitä. Nosta pannu hetkeksi sivuun ja laske lämpöä ennen kuin jatkat. Sama sääntö koskee kaikkia rasvoja.</p>
<p>Ruokavaliossa ei käytetä siemenöljysekoituksia eikä margariinia. Ne ovat teollisesti jalostettuja tuotteita, ja niissä on enemmän monityydyttymättömiä rasvahappoja kuin oliiviöljyssä.</p><p>Kalan omega-3-rasvahapot saadaan tässä ruokavaliossa suoraan kalasta. Suomalaiset ravitsemussuositukset suosittelevat rypsiöljyä. Tämän ruokavalion valinnat perustuvat raaka-aineiden käsittelyasteeseen, ja ne on perusteltu sivulla <a href="mihin-tama-perustuu.html">Mihin tämä perustuu?</a></p>
<p>Voita käytetään vähän, lähinnä munavoissa. Voin rasvasta noin kaksi kolmasosaa on tyydyttynyttä (oliiviöljyssä noin 14 %), ja ruokavalio pitää tyydyttyneen rasvan alle 10 prosentissa päivän energiasta.</p><p>Paistamiseen voi sopii huonosti myös siksi, että sen maitoproteiinit ja maitosokeri ruskistuvat ja palavat matalammassa lämmössä kuin öljy. Jos haluat voin maun kalaan tai kasviksiin, lisää nokare pannulle vasta paistamisen lopussa.</p></div>`;
  const KOK_LOPPU = `<div class="card"><h3>Jäähdytys ja säilytys: vaaravyöhyke +6…+60 °C</h3>
<p>Bakteerit lisääntyvät nopeimmin lämpötilassa +6…+60 °C, jota Ruokavirasto kutsuu vaaravyöhykkeeksi. Kypsennys tappaa useimmat bakteerit, mutta Clostridium perfringens ja Bacillus cereus muodostavat itiöitä, jotka kestävät keittämisen. Kun ruoka jäähtyy hitaasti, itiöt itävät ja bakteerit alkavat lisääntyä.</p><p>Ruokaviraston oppaan mukaan Clostridium perfringens on bakteerien aiheuttamien ruokamyrkytysten yleisin syy, ja tyypillisiä lähteitä ovat hitaasti jäähtyneet padat, keitot ja hernekeitto. Bacillus cereuksen tavallisia lähteitä ovat liha- ja riisiruoat.</p>
<p>Ruoka, joka on seissyt vaaravyöhykkeen lämpötilassa yli kaksi tuntia, voi sisältää bakteerien muodostamia myrkkyjä. Ne eivät tuhoudu edes huolellisessa uudelleenkuumennuksessa, joten tällainen ruoka heitetään pois. Siksi valmis ruoka syödään heti tai jäähdytetään heti.</p><p>Ruokaviraston ohje ammattikeittiöille on, että kuuma ruoka jäähdytetään säilytyslämpötilaan enintään neljässä tunnissa ja kerroksen paksuus on mieluiten noin 5 cm ja enintään 10 cm. Kotona sama onnistuu jakamalla ruoka mataliin astioihin tai upottamalla kattila kylmään veteen ja sekoittamalla välillä.</p>
<p>Ison kattilallisen kuumaa ruokaa ei kannata nostaa suoraan jääkaappiin, koska se lämmittää myös muita jääkaapin ruokia. Jäähdytä se ensin vesihauteessa ja siirrä sitten jääkaappiin. Jääkaapin lämpötilan pitää olla +2…+6 °C, ja jauheliha säilytetään mieluiten enintään +4 asteessa ja kala 0…+3 asteessa.</p><p>Kylmintä on yleensä alimpien hyllyjen takaosassa. Jääkaappiin kannattaa hankkia lämpömittari, koska säätimen asteikko ei kerro todellista lämpötilaa. Pakasteet säilytetään −18 asteessa, ja liha ja kala sulatetaan jääkaapissa reunallisessa astiassa alimmalla hyllyllä, jotta sulamisneste ei valu muiden ruokien päälle.</p>
<p><span class="muted"><a href="https://www.ruokavirasto.fi/globalassets/tietoa-meista/julkaisut/esitteet/elintarvikkeet/nikseja_ja_neuvoja_turvalliseen_ruoanlaittoon_esite.pdf" target="_blank" rel="noopener">Ruokavirasto (Evira): Niksejä ja neuvoja turvalliseen ruoanlaittoon</a> · <a href="https://www.ruokavirasto.fi/elintarvikkeet/elintarvikeala/hygieeninen-toiminta/tuotanto--ja-kasittelyhygienia/jaahdyttaminen/" target="_blank" rel="noopener">Ruokavirasto: jäähdyttäminen</a> · <a href="https://www.ruokavirasto.fi/elintarvikkeet/ohjeita-kuluttajille/kasittely-ja-sailyttaminen/lampotila/" target="_blank" rel="noopener">Ruokavirasto: säilytyslämpötilat kotikeittiössä</a></span></p></div>
<div class="card"><h3>Säilytysajat jääkaapissa ja pakastimessa</h3>
<p>Ruokaviraston kuluttajaoppaan ohjesäilytysajat ovat suuntaa-antavia. Ne koskevat avattuja ja pakkaamattomia tuotteita sekä kotona valmistettua ruokaa, ja ne olettavat, että jääkaappi on +2…+6 °C ja pakastin −18 °C. Avaamattoman pakkauksen viimeinen käyttöpäivä on aina pakkauksessa, ja kun pakkaus avataan, tuote säilyy kuten vastaava pakkaamaton tuote.</p>
<ul>
<li><b>Jääkaapissa:</b> jauheliha ja kala 1 vuorokausi, kana 1–2 vuorokautta, muu tuore liha 3–5 vuorokautta, valmiit ruoat 3–4 vuorokautta, kastikkeet ja puurot 1–2 vuorokautta.</li>
<li><b>Pakastimessa:</b> kalafileet 2–3 kuukautta, jauheliha ja sianliha 3–4 kuukautta, valmiit ruoat 3–4 kuukautta, naudanliha 6–12 kuukautta, kasvikset ja marjat 8 kuukautta.</li>
</ul>
<p>Jauheliha säilyy huonosti, koska bakteerit ovat sekoittuneet koko lihamassaan. Kala säilyy huonosti, koska sen valkuaisaineet ja rasva pilaantuvat nopeasti.</p><p>Pakastimessa bakteerit eivät lisäänny, mutta rasva härskiintyy hitaasti, ja siksi kalafileiden ja jauhelihan pakastusaika on lyhyempi kuin naudanlihan. Avatun säilyketölkin sisältö siirretään toiseen astiaan ja käytetään 1–2 vuorokauden kuluessa.</p></div>
<div class="card"><h3>Tähteet ja eväät turvallisesti</h3>
<p>Ruokalistageneraattorissa on oletuksena valinta, jolla päivällisen tähteet syödään seuraavan päivän lounaaksi kotona tai eväänä. Silloin päivällinen valmistetaan kerralla kahdelle aterialle. Maksaruoan tähteitä generaattori ei laita seuraavan päivän lounaaksi, koska maksassa on niin paljon A-vitamiinia, että sitä kannattaa syödä vain harvoin.</p>
<p>Tähteistä tulee turvallinen eväs, kun ne käsitellään kuten muukin valmis ruoka. Lounaaksi jäävä osuus erotetaan omaan rasiaansa heti ruoan valmistuttua, ennen kuin ruoka on seissyt pöydällä ja siitä on otettu ruokailun aikana. Rasia jäähdytetään ja nostetaan jääkaappiin, ja aamulla se kuljetetaan kylmälaukussa kylmävaraajan kanssa tai viedään suoraan työpaikan jääkaappiin.</p>
<p>Lämmitä kerralla vain se määrä, jonka syöt, ja kuumenna se kauttaaltaan kiehuvan kuumaksi. Mikroaaltouuni lämmittää epätasaisesti, joten sekoita ruokaa lämmityksen välissä. Samaa ruokaa ei kannata jäähdyttää ja lämmittää moneen kertaan, koska jokainen kierros vie sen kahdesti vaaravyöhykkeen läpi. Tarjoilusta jäänyt ruoka, joka on lämmennyt huoneenlämmössä, heitetään pois.</p>
<p>Riisi ja muut keitetyt viljat vaativat tähteinä erityistä huolellisuutta, koska Bacillus cereuksen itiöt kestävät keittämisen, ja bakteeri muodostaa myrkkyä, jos keitetty vilja jäähtyy hitaasti. Levitä riisi matalaan astiaan heti keittämisen jälkeen.</p><p>Jääkaapissa valmis ruoka syödään 3–4 vuorokauden ja kastikkeet ja puurot 1–2 vuorokauden kuluessa. Jos tähteitä ei syödä siinä ajassa, pakasta ne heti jäähdyttyään eikä vasta viimeisenä säilytyspäivänä.</p></div>`;
  if (!cards.some(c => c.includes('<h3>Näin paistat pannulla</h3>'))) throw new Error('Kokkausoppaan paistokorttia ei löytynyt sovelluksesta');
  const body = `${KOK_INTRO}\n<div class="card"><h3>Viikon esivalmistelut</h3>${KOK_PREP}<ul>${prep.map(x => `<li>${x}</li>`).join('')}</ul>${KOK_PREP_JALKEEN}<p class="muted">Sovelluksen Kokkausopas-näkymä näyttää lisäksi oman ruokalistasi päivän ruoat koko perheen määrinä, vaiheittaiset ohjeet ja iltamuistutukset. <a href="./#kokkaus">Avaa oma kokkausopas →</a></p></div>\n${cards.map(c => c.includes('<h3>Näin paistat pannulla</h3>') ? c + '\n' + KOK_PAISTO : c).join('\n')}\n${KOK_LOPPU}`;
  const h1 = 'Kokkausopas: esivalmistelut, paistaminen ja liha';
  const desc = fitDesc('Kokkausopas arkeen: viikon esivalmistelut, paistaminen keskilämmöllä, kypsyyslämpötilat, paistorasvan valinta, jäähdytys, säilytysajat ja tähteiden turvallinen käyttö.', FILL);
  page({ rel: 'kokkausopas.html', type: 'info', title: 'Kokkausopas: esivalmistelut ja paistaminen | Vitruvius', desc, h1, label: 'Opas · Vitruvius',
    lead: 'Yleiset ohjeet ruokalistan kokkaamiseen: mitä tehdä valmiiksi, miten paistaa, millä rasvalla, mitä lihaa valita ja miten ruoka jäähdytetään ja säilytetään turvallisesti.', topic: 'kokkaus', active: 'kokkausopas.html',
    crumbs: [['Ruokavaliogeneraattori', ''], ['Kokkausopas', 'kokkausopas.html']], body, ld: [articleLd('kokkausopas.html', h1, desc)] });
}

// ---------------------------------------------------------------- ravintoarvot
function nut(map) {
  const o = { k: 0, p: 0, c: 0, f: 0, fi: 0, s: 0, na: 0, m: new Array(MK.length).fill(0) };
  for (const [id, g] of Object.entries(map)) { const x = ING[id], q = g / 100;
    for (const k of ['k', 'p', 'c', 'f', 'fi', 's', 'na']) o[k] += (x[k] || 0) * q;
    x.m.forEach((v, j) => o.m[j] += v * q); }
  return o;
}
const NUT = Object.fromEntries(R.map(r => [r.id, nut(r.i)]));
// Hinta annokselle: sama hintamalli kuin sovelluksessa (ING.e = €/ostettu kg S-kauppojen edullisimmasta puhtaasta perustuotteesta,
// BUY = kuoret, kannat ja muu hävikki). Ei sesonki- tai laatukertoimia: edullisen tason perushinta.
const BUYM = HTML.match(/const BUY=(\{[\s\S]*?\});/);
if (!BUYM) throw new Error('index.html: BUY-taulukkoa ei löytynyt');
const BUY = vm.runInNewContext('(' + BUYM[1] + ')');
const COST = Object.fromEntries(R.map(r => [r.id, Object.entries(r.i).reduce((a, [id, g]) => a + g * (ING[id].e || 0) * (BUY[id] || 1) / 1000, 0)]));
const eur2 = x => x.toFixed(2).replace('.', ',') + ' €';

// ---------------------------------------------------------------- reseptit
const TYPE = { aamu: ['aamupalat', 'Aamupalat', 'Aamupala'], paa: ['paaruoat', 'Lounaat ja päivälliset', 'Pääruoka'], vali: ['valipalat', 'Väli- ja iltapalat', 'Välipala'] };
const ALN = Object.fromEntries(AL);
const MIN_STEP_WORDS = 15;          // lyhyemmät ohjeet kootaan kategoriasivulle
const isReal = r => !/^valmis sellaisenaan\.?$/i.test(r.s.trim());
const slugs = new Set();
// Nimi on korjattu julkaisun jälkeen: osoite pysyy entisenä, jotta vanhat linkit toimivat.
const PYSYVA_OSOITE = { a_maitokaura: 'Kaurapuuro maitoon ja mustikat', v_iltapuuro: 'Iltapuuro: kaurapuuro maitoon ja puolukat', v_iltapuuro_ohra: 'Iltapuuro: ohrapuuro maitoon ja puolukat', v_maitokaura: 'Kaurapuuro maitoon ja kanelia', n_speltti_vadelma: 'Spelttipuuro maitoon ja vadelmat', n_v_ip_ohra: 'Iltapuuro: ohrapuuro maitoon ja mustikat', n_v_ip_speltti: 'Iltapuuro: spelttipuuro maitoon ja vadelmat', n_kalkkunakeitto: 'Kalkkunapyöryköitä juureskeitossa' };
R.forEach(r => { let s = slugify(PYSYVA_OSOITE[r.id] || r.n); if (slugs.has(s)) s = s + '-' + slugify(r.id); slugs.add(s); r._slug = s;
  r._own = words(r.s) >= MIN_STEP_WORDS && Object.keys(r.i).length >= 2;
  r._href = r._own ? `${s}.html` : `${TYPE[r.t][0]}.html#${s}`; });
const recUrl = r => BASE + 'reseptit/' + r._href;
const ingList = r => Object.entries(r.i).map(([id, g]) => [ING[id].n, R1(g)]);
const allergy = r => [...new Set(Object.keys(r.i).flatMap(id => ING[id].al || []))].filter(a => ALN[a]).map(a => ALN[a]);
function recipeLd(r) {
  const n = NUT[r.id], o = {
    '@type': 'Recipe', '@id': recUrl(r) + (r._own ? '#resepti' : ''), name: r.n, image: OG, inLanguage: 'fi',
    author: PERSON, publisher: ORG, datePublished: LASTMOD,
    description: `${r.n}: ${TY[r.t].toLowerCase()} suomalaisesta kotiruoasta ilman lisäaineita. Määrät yhden aikuisen perusannokselle.`,
    recipeCategory: TYPE[r.t][2], recipeYield: '1 annos', estimatedCost: { '@type': 'MonetaryAmount', currency: 'EUR', value: +COST[r.id].toFixed(2) }, totalTime: `PT${r.aika}M`,
    recipeIngredient: ingList(r).map(([nm, g]) => `${nm} ${g} g`),
    recipeInstructions: steps(r.s).map(t => ({ '@type': 'HowToStep', text: t })),
    nutrition: { '@type': 'NutritionInformation', servingSize: '1 annos', calories: `${R1(n.k)} kcal`, proteinContent: `${r1(n.p)} g`, carbohydrateContent: `${r1(n.c)} g`, fatContent: `${r1(n.f)} g`, saturatedFatContent: `${r1(n.s)} g`, fiberContent: `${r1(n.fi)} g`, sodiumContent: `${R1(n.na)} mg` },
    keywords: [r.fin ? 'suomalainen kotiruoka' : null, r.pe ? 'perinneruoka' : null, 'ilman lisäaineita'].filter(Boolean).join(', '),
  };
  if (r.fin) o.recipeCuisine = 'Suomalainen';
  return o;
}
// Terveyspisteet (0–100) samalla kaavalla kuin sovelluksessa (score() index.html:stä): puhtaus ja pitkäikäisyys, edullisuus, suomalainen maku ja suolisto
const SCORE = (() => {
  const m = /function score\(r\)\{[\s\S]*?\n(?=\/\/ Ravinnetiheys)/.exec(APP_JS);
  if (!m) throw new Error('index.html: score()-funktiota ei löytynyt');
  const VEG = new Set(['kasvis', 'hedelma', 'palko']), PLANT = new Set(['vilja', 'kasvis', 'hedelma', 'palko', 'siemen']);
  const nutS = map => { const o = nut(map); o.veg = Object.entries(map).reduce((a, [id, g]) => a + (VEG.has(ING[id].g) ? g : 0), 0);
    o.e = Object.entries(map).reduce((a, [id, g]) => a + g * (ING[id].e || 0) * (BUY[id] || 1) / 1000, 0); return o };
  const fn = vm.runInNewContext('(' + m[0] + ')', { nut: nutS, ING, PLANT, clamp: (x, a, b) => Math.max(a, Math.min(b, x)),
    r1: x => (Math.round(x * 10) / 10).toString().replace('.', ','), R1: x => Math.round(x), eur: x => x.toFixed(2).replace('.', ',') + ' €', Math, Object });
  return Object.fromEntries(R.map(r => [r.id, fn(r)]));
})();
const scoreBox = r => { const sc = SCORE[r.id], col = sc.t >= 75 ? 'var(--olive)' : sc.t >= 60 ? 'var(--gold)' : 'var(--terra)';
  return `<p><span class="score" style="background:${col}">${sc.t}</span> <b>Terveyspisteet ${sc.t}/100</b> <span class="muted">· ${Object.entries(sc.parts).map(([k, [v, mx]]) => `${esc(k)} ${Math.round(v)}/${mx}`).join(' · ')} · <a href="../ravitsemuksen-laatu.html">miten pisteet lasketaan</a></span></p>` };
function recipeBody(r, hTag = 'h2') {
  const n = NUT[r.id], al = allergy(r);
  const meta = [TY[r.t], `${r.aika} min`, r.se ? 'sesonki: ' + r.se.map(x => SEN[x]).join(', ') : 'ympäri vuoden', r.fin ? 'suomalainen kotiruoka' : null, r.pe ? 'perinteinen suosikki' : null].filter(Boolean);
  return `<p class="muted">${meta.map(esc).join(' · ')}</p>
${scoreBox(r)}
<div class="row" style="align-items:start">
<div class="card"><${hTag}>Ainekset</${hTag}><p class="muted">Yhden aikuisen perusannos</p><ul class="plist">${ingList(r).map(([nm, g]) => `<li><span>${esc(nm)}</span><b>${g} g</b></li>`).join('')}</ul>
${al.length ? `<p class="muted" style="margin-top:8px">Ei sovi rajoitukseen: ${al.map(esc).join(', ')}</p>` : ''}</div>
<div class="card"><${hTag}>Valmistus</${hTag}><ol>${steps(r.s).map(x => `<li>${esc(x)}</li>`).join('')}</ol></div>
</div>
<div class="psum"><span><b>Perusannos</b> ${R1(n.k)} kcal</span><span>proteiini ${r1(n.p)} g</span><span>hiilihydraatit ${r1(n.c)} g</span><span>rasva ${r1(n.f)} g (tyydyttynyttä ${r1(n.s)} g)</span><span>kuitu ${r1(n.fi)} g</span><span>natrium raaka-aineista ${R1(n.na)} mg</span><span>hinta noin ${eur2(COST[r.id])} / annos</span></div>`;
}
const NOTE = '<p class="muted">Määrät ovat yhden aikuisen perusannos. Ruokavaliogeneraattori skaalaa annokset jokaiselle perheenjäsenelle painon, pituuden, iän ja liikunnan mukaan. Ravintoarvot on laskettu Finelin (THL, julkaisu 20, CC BY 4.0) arvoista, ja ne ovat suuntaa-antavia.</p>';
const recTopic = r => r.pr === 'kala' ? 'kala' : 'reseptit';

for (const r of R.filter(r => r._own)) {
  const n = NUT[r.id], rel = 'reseptit/' + r._slug + '.html';
  const sim = R.filter(x => x !== r && x.t === r.t && x.pr === r.pr).sort((a, b) => a.n.localeCompare(b.n, 'fi')).slice(0, 6);
  const talous = { t: r.t, k: +n.k.toFixed(1), i: Object.entries(r.i).map(([id, g]) => [id, ING[id].n, g, ING[id].e || 0, BUY[id] || 1, ING[id].g, ING[id].k, ING[id].p]) };
  const body = `${recipeBody(r)}
<div class="card" id="talous" data-r="${esc(JSON.stringify(talous))}"><h2>Laske taloutesi mukaan</h2><p class="muted">Lisää taloutesi <a href="../#perhe">Perhe-välilehdellä</a>, niin näet tämän reseptin määrät ja hinnan perheellesi. Tietoja ei tallenneta minnekään muualle kuin sinun selaimeesi.</p></div>
${NOTE}
<div class="card"><h2>Samankaltaisia reseptejä</h2><ul>${sim.map(x => `<li><a href="${x._href}">${esc(x.n)}</a></li>`).join('')}</ul><p><a href="${TYPE[r.t][0]}.html">Kaikki: ${TYPE[r.t][1].toLowerCase()} →</a> · <a href="../reseptit.html">Reseptihakemisto →</a></p></div>`;
  const ings = Object.keys(r.i).map(id => ING[id].n.split(' (')[0].toLowerCase());
  const desc = fitDesc(`${r.n} – resepti: ${TY[r.t].toLowerCase()}, ${r.aika} min, ${R1(n.k)} kcal ja ${R1(n.p)} g proteiinia annoksessa. Ainekset: ${ings.join(', ')}.`, FILL);
  page({ rel, type: 'resepti', title: fitTitle(`${r.n} – resepti, ${r.aika} min | Vitruvius`, `${r.n} – resepti, ${r.aika} min`, `${r.n} – resepti`, r.n), desc, h1: r.n, label: 'Resepti · ' + TY[r.t],
    lead: '', topic: recTopic(r), active: 'reseptit.html', crumbs: [['Ruokavaliogeneraattori', ''], ['Reseptit', 'reseptit.html'], [TYPE[r.t][1], 'reseptit/' + TYPE[r.t][0] + '.html'], [r.n, rel]],
    body, ld: [recipeLd(r)], scripts: [JS.resepti] });
}
const recRow = (r, dir = '') => { const n = NUT[r.id]; return `<tr data-t="${r.t}" data-k="${[r.fin ? 'koti' : '', r.pe ? 'perinne' : '', ['kala', 'riista', 'lammas'].includes(r.pr) ? 'kalariista' : ''].filter(Boolean).join(' ')}"><td><a href="${dir}${r._href}">${esc(r.n)}</a></td><td>${r.aika} min</td><td>${R1(n.k)}</td><td>${r1(n.p)} g</td><td>${r1(n.fi)} g</td><td>${eur2(COST[r.id])}</td></tr>` };
const recTable = (list, dir = '') => `<div class="scroll"><table><tr><th>Resepti</th><th>Aika</th><th>kcal*</th><th>Prot.</th><th>Kuitu</th><th>Hinta*</th></tr>${list.map(r => recRow(r, dir)).join('')}</table></div><p class="muted">* Yhden aikuisen perusannos. Hinta on arvio S-kauppojen edullisimmista puhtaista perustuotteista (joulukuu 2026, ilman tarjouksia), ja siinä on mukana kuorien ja kantojen osuus.</p>`;
for (const [t, [slug, name]] of Object.entries(TYPE)) {
  const list = R.filter(r => r.t === t).sort((a, b) => a.n.localeCompare(b.n, 'fi'));
  const own = list.filter(r => r._own), short = list.filter(r => !r._own);
  const rel = 'reseptit/' + slug + '.html';
  const body = `<div class="card"><h2>Kaikki ${esc(name.toLowerCase())} (${list.length})</h2>${recTable(list)}</div>
${short.length ? `<h2>Nopeat ${esc(name.toLowerCase())} (${short.length})</h2>\n` + short.map(r => `<article class="card" id="${r._slug}"><h3>${esc(r.n)}</h3>${recipeBody(r, 'h4')}</article>`).join('\n') : ''}
${NOTE}`;
  const desc = fitDesc(`${name}: ${list.length} reseptiä puhtaasta kotiruoasta ilman lisäaineita ja sokeria. Ainekset grammoina, valmistusohje, valmistusaika, energia, proteiini ja kuitu.`, FILL);
  const items = list.map((r, i) => ({ '@type': 'ListItem', position: i + 1, url: recUrl(r), name: r.n }));
  page({ rel, type: 'reseptikategoria', title: fitTitle(`${name}: ${list.length} reseptiä | Vitruvius`, `${name}: ${list.length} reseptiä`), desc, h1: `${name}: ${list.length} reseptiä`,
    label: 'Reseptit · Vitruvius', lead: `${own.length} reseptillä on oma sivu, ja ${short.length} nopeaa reseptiä on koottu tälle sivulle.`, topic: 'reseptit', active: 'reseptit.html',
    crumbs: [['Ruokavaliogeneraattori', ''], ['Reseptit', 'reseptit.html'], [name, rel]],
    body, ld: [{ '@type': 'CollectionPage', '@id': BASE + rel, name, inLanguage: 'fi', mainEntity: { '@type': 'ItemList', numberOfItems: list.length, itemListElement: items } }, ...short.filter(isReal).map(recipeLd)] });
}
{
  const cats = Object.entries(TYPE).map(([t, [slug, name]]) => `<a href="reseptit/${slug}.html">${esc(name)} (${R.filter(r => r.t === t).length})</a>`).join('');
  const filt = `<div class="row noprint"><div><label for="rq">Hae reseptiä tai raaka-ainetta</label><input id="rq" type="search" placeholder="esim. lohi, keitto, puuro"></div><div><label for="rf">Tyyppi</label><select id="rf"><option value="">Kaikki</option><option value="aamu">Aamupalat</option><option value="paa">Lounaat ja päivälliset</option><option value="vali">Väli- ja iltapalat</option></select></div><div><label for="rk">Ryhmä</label><select id="rk"><option value="">Kaikki</option><option value="koti">Suomalainen kotiruoka</option><option value="perinne">Perinteiset suosikit</option><option value="kalariista">Kala- ja riistaruoat</option></select></div></div><p class="muted noprint" id="rN"></p>`;
  const script = `<script>(function(){var q=document.getElementById('rq'),f=document.getElementById('rf'),k=document.getElementById('rk'),n=document.getElementById('rN'),rows=[].slice.call(document.querySelectorAll('#kaikki tr[data-t]'));function go(){var s=q.value.trim().toLowerCase(),c=0;rows.forEach(function(r){var ok=(!f.value||r.dataset.t===f.value)&&(!k.value||(' '+r.dataset.k+' ').indexOf(' '+k.value+' ')>=0)&&(!s||r.textContent.toLowerCase().indexOf(s)>=0);r.hidden=!ok;if(ok)c++});n.textContent=c===rows.length?rows.length+' reseptiä':c+' / '+rows.length+' reseptiä'}q.addEventListener('input',go);f.addEventListener('change',go);k.addEventListener('change',go);go()})();</script>`;
  const body = `<div class="rel">${cats}</div>
<div class="card tyokalu" id="kaikki"><h2>Kaikki reseptit (${R.length})</h2>${filt}${recTable([...R].sort((a, b) => a.n.localeCompare(b.n, 'fi')), 'reseptit/')}</div>
${NOTE}
${script}`;
  const desc = fitDesc(`Reseptikirjasto: ${R.length} reseptiä puhtaasta kotiruoasta ilman lisäaineita, sokeria ja siemenöljyjä. Aamupalat, lounaat, päivälliset ja välipalat.`, FILL);
  page({ rel: 'reseptit.html', type: 'reseptihakemisto', title: `Reseptit: ${R.length} puhdasta kotiruokareseptiä | Vitruvius`, desc,
    h1: `Reseptit: ${R.length} puhdasta kotiruokareseptiä`, label: 'Reseptit · Vitruvius', topic: 'reseptit', active: 'reseptit.html',
    lead: `${R.filter(r => r.t === 'paa').length} lämmintä ruokaa, ${R.filter(r => r.t === 'aamu').length} aamupalaa ja ${R.filter(r => r.t === 'vali').length} väli- tai iltapalaa. Resepteissä ei ole yhtään E-koodia, sokeria, nitriittiä, margariinia eikä valmisruokaa.`,
    crumbs: [['Ruokavaliogeneraattori', ''], ['Reseptit', 'reseptit.html']],
    body, ld: [{ '@type': 'CollectionPage', '@id': BASE + 'reseptit.html', name: 'Reseptit', inLanguage: 'fi', publisher: ORG }] });
}

// ---------------------------------------------------------------- E-koodit
const EGROUPS = [
  ['variaineet', 'Väriaineet', g => /^(väriaine|atsoväri)/.test(g)],
  ['sailontaaineet', 'Säilöntäaineet', g => g.startsWith('säilöntäaine')],
  ['antioksidantit', 'Antioksidantit', g => g.startsWith('antioksidantti')],
  ['happamuudensaatoaineet', 'Happamuudensäätöaineet', g => g.startsWith('happamuudensäätö')],
  ['emulgointiaineet', 'Emulgointiaineet', g => g.startsWith('emulgointiaine')],
  ['sakeuttamisaineet', 'Sakeuttamis-, hyytelöimis- ja stabilointiaineet', g => /^(sakeuttamisaine|hyytelöimisaine|stabilointiaine|muunneltu tärkkelys|täyteaine)/.test(g)],
  ['makeutusaineet', 'Makeutusaineet', g => g.startsWith('makeutusaine')],
  ['arominvahventeet', 'Arominvahventeet', g => g.startsWith('arominvahvenne')],
  ['paakkuuntumisenestoaineet', 'Paakkuuntumisenestoaineet', g => g.startsWith('paakkuuntumisenesto')],
  ['muut-lisaaineet', 'Muut lisäaineet', () => true],
];
const codeNum = c => [parseInt(c.slice(1), 10), c.slice(1).replace(/^\d+/, '')];
const CODES = Object.keys(EDB).sort((a, b) => { const [x, s] = codeNum(a), [y, t] = codeNum(b); return x - y || s.localeCompare(t) });
const PYSYVAT = new Set(['E330']); // jo julkaistut ja muualta linkitetyt omat sivut pysyvät, vaikka tekstiä jaettaisiin uusiksi
const MIN_CODE_WORDS = 140;   // yksittäissivu vain, jos koodikohtaista tekstiä (huomio, maininnat muissa osioissa, lähteet) on noin 150 sanaa; muut ryhmäsivuille
const srcHtml = c => (ESRC[c] || []).map(k => `<a href="${SRC[k][1]}" target="_blank" rel="noopener">${esc(SRC[k][0])}</a>`).join(' · ');
// Pitkät, koodikohtaiset tekstit omille sivuille: tyokalut/ekoodit-tekstit.mjs
const E = {};
for (const c of CODES) {
  const [name, grp, lv, note] = EDB[c];
  const g = EGROUPS.find(x => x[2](grp));
  const own = words(note) + (ELONG[c] ? words(ELONG[c].html) : 0) + (MENTION[c] || []).reduce((a, t) => a + words(t.html), 0) + (ESRC[c] || []).reduce((a, k) => a + words(SRC[k][0]), 0);
  const lc = c.toLowerCase();
  E[c] = { name, grp, lv, note, group: g, words: own, single: own >= MIN_CODE_WORDS || PYSYVAT.has(c), lc };
  E[c].href = E[c].single ? `${lc}.html` : `${g[0]}.html#${lc}`;
  E[c].url = BASE + 'e-koodit/' + E[c].href;
}
const lvHtml = lv => `<span class="${lv >= 2 ? 'flag' : ''}">${esc(LV[lv][1])}</span>`;
const termLd = c => ({ '@type': 'DefinedTerm', '@id': E[c].url.replace(/\.html#/, '.html#') + (E[c].single ? '#termi' : ''), name: `${c} ${E[c].name}`, termCode: c,
  description: E[c].note || `${E[c].name} on lisäaine (${E[c].grp}).`, inDefinedTermSet: BASE + 'e-koodit.html#hakemisto', url: E[c].url });
function codeEntry(c, hTag = 'h2', linkSelf = false) {
  const e = E[c];
  return `<article class="card ekoodi" id="${e.lc}"><${hTag}>${c} ${esc(e.name)}</${hTag}>
<p><span class="pill">${esc(e.grp)}</span> <b>Taso:</b> ${lvHtml(e.lv)}</p>
${e.note && !(linkSelf && e.single) ? `<p>${esc(e.note)}</p>` : ''}
${ESRC[c] && !(linkSelf && e.single) ? `<p class="muted">Lähde: ${srcHtml(c)}</p>` : ''}
${linkSelf && e.single ? `<p><a href="${e.href}">Lue lisää: ${c} ${esc(e.name)} →</a></p>` : ''}</article>`;
}
const levelCard = (pre, full = true) => full ? `<div class="card" id="tasot"><h2>Tasot</h2><ul>${[3, 2, 1].map(l => `<li><b>${esc(LV[l][1])}:</b> ${esc(LEVEL_TXT[l] || '')}</li>`).join('')}</ul><p class="muted">Tiukka linja: puhtaassa ruoassa ei ole lisäaineita, joten etikettitarkistin liputtaa oletuksena kaikki E-koodit.</p></div>`
  : `<p class="muted">Tasojen selitykset: <a href="${pre}e-koodit.html#tasot">E-koodihakemisto</a> · <a href="${pre}e-koodit.html#tarkistin">Etikettitarkistin →</a></p>`;
const ekoodit = {};
for (const [slug, gname] of EGROUPS) {
  const list = CODES.filter(c => E[c].group[0] === slug);
  if (!list.length) continue;
  const rel = 'e-koodit/' + slug + '.html';
  const range = `${list[0]}–${list[list.length - 1]}`;
  const avoid = list.filter(c => E[c].lv === 3).length, dub = list.filter(c => E[c].lv === 2).length;
  const toc = `<div class="card"><h2>Koodit tällä sivulla</h2><p class="koodit">${list.map(c => `<a href="#${E[c].lc}">${c}</a>`).join(' ')}</p></div>`;
  const body = `${toc}\n${list.map(c => codeEntry(c, 'h2', true)).join('\n')}\n${levelCard('../', false)}`;
  const nosto = [...list].sort((x, y) => E[y].lv - E[x].lv || words(E[y].note) - words(E[x].note)).slice(0, 3).map(c => `${c} ${E[c].name.replace(/^[A-ZÅÄÖ][a-zåäö]/, m => m.toLowerCase())}`);
  const kys = avoid ? 'mitkä kannattaa välttää?' : 'mitkä ovat kyseenalaisia?';
  const dBase = `Mitä ovat ${nosto.slice(0, -1).join(', ')} ja ${nosto[nosto.length - 1]}? ${list.length} lisäainetta riskitasoineen ja lähteineen.`, dPlus = `${dBase} ${avoid ? `Vältettäviä ${avoid}, kyseenalaisia ${dub}.` : `Kyseenalaisia ${dub}.`}`;
  const desc = [dPlus, dPlus + ' Tarkista etiketti.', dBase + ' Tarkista etiketti ilmaisella tarkistimella.', dBase].find(d => d.length >= 140 && d.length <= 160) || dBase;
  const h1 = `${gname}: E-koodit ${range}`;
  page({ rel, type: 'e-koodiryhma', title: fitTitle(`${gname} (${range}): ${kys}`, `${gname}: ${kys}`, `${gname} – E-koodit ja riskit`, `${gname} – E-koodit`), desc, h1,
    label: 'E-koodit · Vitruvius', lead: `${list.length} lisäainetta: nimi, ryhmä, riskitaso, huomiot ja lähteet. Tasot: vältä ${avoid}, kyseenalainen ${dub}, • matala riski ${list.length - avoid - dub}.`,
    topic: slug === 'makeutusaineet' ? 'makeutus' : 'ekoodit', active: 'e-koodit.html',
    crumbs: [['Ruokavaliogeneraattori', ''], ['E-koodit', 'e-koodit.html'], [gname, rel]],
    body, ld: [{ '@type': 'DefinedTermSet', '@id': BASE + rel + '#ryhma', name: `${gname} (E-koodit)`, inLanguage: 'fi', url: BASE + rel, hasDefinedTerm: list.filter(c => !E[c].single).map(termLd) }] });
}
for (const c of CODES.filter(c => E[c].single)) {
  const e = E[c], rel = 'e-koodit/' + e.lc + '.html', g = e.group;
  const same = CODES.filter(x => x !== c && E[x].group === g).slice(0, 12);
  const body = `<div class="card"><table><tr><th>Koodi</th><td>${c}</td></tr><tr><th>Nimi</th><td>${esc(e.name)}</td></tr><tr><th>Ryhmä</th><td>${esc(e.grp)}</td></tr><tr><th>Taso</th><td>${lvHtml(e.lv)} – ${esc(LEVEL_TXT[e.lv] || '')}</td></tr></table></div>
${ELONG[c] ? `<div class="card artikkeli">${ELONG[c].html}</div>` : ''}
${e.note && !ELONG[c] ? `<div class="card"><h2>Huomiot</h2><p>${esc(e.note)}</p></div>` : ''}
${MENTION[c] ? `<div class="card"><h2>${c} ruokavaliogeneraattorissa</h2>${MENTION[c].filter(t => t.src === 'etiketti').map(t => `<p>${t.html}</p>`).join('')}${(() => { const o = [...new Set(MENTION[c].filter(t => t.src !== 'etiketti').map(t => t.src))]; return o.length ? `<p>Mainitaan myös oppaissa: ${o.map(id => `<a href="../${OWN_PAGE[id]}">${esc(OPPAAT.find(x => x[0] === OWN_PAGE[id])?.[1] || OWN_PAGE[id])}</a>`).join(' · ')}</p>` : '' })()}</div>` : ''}
${(() => { const l = [...(ELONG[c]?.src || []), ...(ESRC[c] || []).map(k => SRC[k])].filter((x, i, arr) => arr.findIndex(y => y[1] === x[1]) === i); return l.length ? `<div class="card"><h2>Lähteet</h2><ul>${l.map(([t, u]) => `<li><a href="${u}" target="_blank" rel="noopener">${esc(t)}</a></li>`).join('')}</ul></div>` : '' })()}
<div class="card"><h2>Muut ${esc(g[1].toLowerCase())}</h2><p class="koodit">${same.map(x => `<a href="${E[x].href}">${x} ${esc(E[x].name)}</a>`).join(' · ')}</p><p><a href="${g[0]}.html">Kaikki ${esc(g[1].toLowerCase())} →</a> · <a href="../e-koodit.html">E-koodihakemisto →</a></p></div>`;
  const pn = e.name.charAt(0).toLowerCase() + e.name.slice(1);
  const desc = ELONG[c] ? ELONG[c].desc : fitDesc(`${c} eli ${pn}: mitä se on, miten se valmistetaan ja onko se haitallinen? Riskitaso: ${LV[e.lv][1].replace(/^[^ ]+ /, '').toLowerCase()}. Huomiot ja lähteet mukana.`, []);
  page({ rel, type: 'e-koodi', title: ELONG[c]?.title || fitTitle(`${c} lisäaine (${pn}): onko se haitallinen?`, `${c} ${pn}: onko se haitallinen?`, `${c} ${e.name} – mitä se on?`, `${c} ${e.name}`), desc, h1: `${c} ${e.name}`,
    label: 'E-koodi · ' + e.grp, lead: ELONG[c] ? esc(ELONG[c].lead) : e.note ? esc(e.note.split(/(?<=\.)\s/)[0]) : '', topic: 'ekoodit', active: 'e-koodit.html',
    crumbs: [['Ruokavaliogeneraattori', ''], ['E-koodit', 'e-koodit.html'], [g[1], 'e-koodit/' + g[0] + '.html'], [`${c} ${e.name}`, rel]],
    body, ld: [termLd(c)] });
}
{
  const eti = cleanSection(section('etiketti'), '');
  const linja = (/<div class="card">\s*<h3>Puhtaassa ruoassa[\s\S]*?<\/div>/.exec(eti) || [''])[0].replace(/<p class="muted">Lue lisää:[\s\S]*?<\/p>/, '')
    // omalla sivulla olevan koodin kappale näkyy vain siellä: hakemistoon linkki
    .replace(/<p>((?:(?!<\/p>)[\s\S])*?)<\/p>/g, (all, t) => { const own = CODES.filter(c => E[c].single && new RegExp('\\b' + c + '\\b').test(t));
      return own.length ? `<p>${own.map(c => `<a href="e-koodit/${E[c].href}"><b>${c} ${esc(E[c].name)}</b></a>`).join(', ')}: mistä se tehdään, riskit ja lähteet omalla sivullaan.</p>` : all });
  const myrkyt = (/<div class="card">\s*<h3>Ympäristön myrkyt[\s\S]*?<\/div>/.exec(eti) || [''])[0];
  const groups = EGROUPS.map(([slug, n]) => { const l = CODES.filter(c => E[c].group[0] === slug); return l.length ? `<a href="e-koodit/${slug}.html">${esc(n)} (${l.length})</a>` : '' }).join('');
  const tark = divContaining(eti, 'id="lblIn"').replace('<div class="card">', '<div class="card tyokalu" id="tarkistin"><h2>Etikettitarkistin</h2>');
  const filt = `<div class="row noprint"><div><label for="ekQ">Hae koodilla tai nimellä</label><input id="ekQ" type="search" placeholder="esim. E621, glutamaatti, makeutusaine"></div><div><label for="ekL">Taso</label><select id="ekL"><option value="">Kaikki</option><option value="3">Vältä</option><option value="2">Kyseenalainen</option><option value="1">• Matala riski</option></select></div></div><p class="muted noprint" id="ekN"></p>`;
  const table = `<div class="scroll"><table><tr><th>Koodi</th><th>Nimi</th><th>Ryhmä</th><th>Taso</th></tr>${CODES.map(c => `<tr data-lv="${E[c].lv}"><td><a href="e-koodit/${E[c].href}"><b>${c}</b></a></td><td>${esc(E[c].name)}</td><td class="muted">${esc(E[c].grp)}</td><td style="white-space:nowrap">${lvHtml(E[c].lv)}</td></tr>`).join('')}</table></div>`;
  const body = `${tark}\n<div class="rel">${groups}</div>\n<div class="card" id="hakemisto"><h2>Kaikki E-koodit (${CODES.length})</h2>${filt}${table}</div>\n${linja}\n${levelCard('')}\n${myrkyt}`;
  const desc = fitDesc(`E-koodit hakemistona: ${CODES.length} lisäainetta nimineen, ryhmineen ja riskitasoineen (vältä, kyseenalainen, matala riski) sekä lähteet. Atsovärit, makeutusaineet, nitriitit ja E330.`, FILL);
  page({ rel: 'e-koodit.html', type: 'e-koodihakemisto', title: `E-koodit: ${CODES.length} lisäaineen hakemisto ja riskit`, desc, h1: 'E-koodit ja lisäaineet: hakemisto ja tarkistin', scripts: [JS.etiketti],
    label: 'E-koodit · Vitruvius', lead: `Liitä tuotteen ainesosaluettelo tarkistimeen tai hae ${CODES.length} lisäaineen hakemistosta: mitä ne ovat, mihin niitä käytetään ja mitä niistä tiedetään. Jokaiselle huolta herättävälle lisäaineelle on merkitty lähde.`,
    topic: 'ekoodit', active: 'e-koodit.html', crumbs: [['Ruokavaliogeneraattori', ''], ['E-koodit', 'e-koodit.html']],
    body, ld: [{ '@type': 'DefinedTermSet', '@id': BASE + 'e-koodit.html#hakemisto', name: 'E-koodit ja lisäaineet', inLanguage: 'fi', url: BASE + 'e-koodit.html', publisher: ORG,
      hasDefinedTerm: CODES.map(c => ({ '@type': 'DefinedTerm', name: `${c} ${E[c].name}`, termCode: c, url: E[c].url })) }] });
  CODES.forEach(c => ekoodit[c] = E[c].url);
}

// ---------------------------------------------------------------- vitamiinit ja kivennäisaineet
{
  const ref = (() => { const m = /function microFull\(p\)\{[\s\S]*?\n\s*u\[1\]=Math\.round\(u\[1\]\);return t\.concat\(u\)\}/.exec(APP_JS); return vm.runInNewContext('(' + m[0] + ')') })();
  const F = ref({ a: 35, sex: 'f', w: 65 }), M = ref({ a: 35, sex: 'm', w: 80 });
  const vitFn = APP_JS.slice(APP_JS.indexOf('function renderVit()'));
  const dCard = (/<div class="card"><h3>D-vitamiinista rehellisesti<\/h3>[\s\S]*?<\/p><\/div>/.exec(vitFn) || [''])[0].replace(/\$\{kids\.length\?`[\s\S]*?`:''\}/, '');
  const ulTxt = (/<h3>Turvalliset ylärajat<\/h3>(<p class="muted">[\s\S]*?<\/p><p class="muted">[\s\S]*?<\/p>)/.exec(vitFn) || ['', ''])[1];
  const srcCard = (/<div class="card muted">Viitearvot:[\s\S]*?<\/div>/.exec(vitFn) || [''])[0];
  const tietoaVit = (/<div class="card">\s*<h3>Vitamiinit ja kivennäisaineet<\/h3>[\s\S]*?<\/div>/.exec(cleanSection(section('tietoa'), '')) || [''])[0];
  if (!dCard || !ulTxt || !srcCard || !tietoaVit || dCard.includes('${')) throw new Error('Vitamiinisivun sisältöä ei löytynyt');
  const fmt = v => v >= 100 ? R1(v) : r1(v);
  const rows = MK.map(([k, n, u], j) => {
    const top = [...R].sort((a, b) => NUT[b.id].m[j] - NUT[a.id].m[j]).slice(0, 3);
    return `<tr id="${slugify(k)}"><td><b>${esc(n)}</b><br><span class="muted">${esc(u)}/pv</span></td><td>${fmt(F[j])}</td><td>${fmt(M[j])}</td><td>${esc(TIPS[k] || '')}</td><td>${top.map(r => `<a href="reseptit/${r._href}">${esc(r.n)}</a> <span class="muted">(${fmt(NUT[r.id].m[j])} ${esc(u)})</span>`).join('<br>')}</td></tr>`;
  }).join('');
  const VIT_INTRO = `<div class="card"><h2>Miten taulukon lukuja luetaan</h2>
<h3>Mitä saantisuositus tarkoittaa?</h3>
<p>Ravintoaineiden tarpeesta annetaan useita eri lukuja, ja niiden ero kannattaa tuntea. <b>Keskimääräinen tarve</b> (average requirement, AR) on määrä, joka riittää puolelle terveistä ihmisistä. <b>Saantisuositus</b> asetetaan sen yläpuolelle niin, että se kattaa lähes kaikkien terveiden tarpeen. EFSA (Euroopan elintarviketurvallisuusviranomainen) laskee väestön viitesaannin (population reference intake, PRI) lisäämällä keskimääräiseen tarpeeseen kaksi keskihajontaa, jolloin se riittää noin 97,5 prosentille väestöstä. Pohjoismaisissa ravitsemussuosituksissa (NNR2023) vastaava luku on nimeltään recommended intake (RI).</p>
<p>Kun tutkimustieto ei riitä keskimääräisen tarpeen laskemiseen, annetaan <b>riittävä saanti</b> (adequate intake, AI). Se on määrä, jonka oletetaan riittävän terveille ihmisille, koska puutetta ei sillä saannilla havaita. Esimerkiksi koliinin ja kalan omega-3-rasvojen viitearvot ovat tällaisia arvioita.</p>
<p>Saantisuositus ei siis ole yksittäisen ihmisen minimitarve. Jos saanti jää esimerkiksi 90 prosenttiin suosituksesta, valtaosa ihmisistä saa silti tarpeeksi. Mitä pidempään ja selvemmin saanti jää suosituksen alle, sitä suurempi osa jää vajaaksi.</p><p>Taulukon luvut ovat 35-vuotiaalle naiselle ja miehelle. Lapsilla, nuorilla, ikääntyneillä sekä raskaana olevilla ja imettävillä tarpeet ovat erilaiset, ja sovellus laskee ne jokaiselle perheenjäsenelle erikseen iän, sukupuolen ja painon mukaan.</p>
<h3>Mitä kattavuus tarkoittaa?</h3>
<p>Sovelluksen Ravinto-näkymä näyttää jokaisen ravintoaineen kohdalla <b>kattavuuden</b> eli sen, montako prosenttia henkilön saantisuosituksesta ruokalista tuottaa. Luku on koko ruokalistan keskiarvo päivää kohden, ei yksittäisen päivän tulos.</p><p>Elimistö varastoi esimerkiksi A-, D- ja B12-vitamiinia viikkojen tai kuukausien tarpeeseen, joten yksi kalaton päivä ei tee D-vitamiinin saannista riittämätöntä, kun viikon keskiarvo on kunnossa.</p>
<p>Palkin väri kertoo tilanteen: vihreä tarkoittaa, että suositus täyttyy (vähintään 100 %), keltainen, että saanti on lähellä suositusta (75–99 %), ja punainen, että se jää selvästi alle (alle 75 %).</p><p>Jos jonkun perheenjäsenen kattavuus jää alle 90 prosentin, sovellus listaa ravintoaineen erikseen ja kertoo, mistä ruoista sitä saa lisää. Ruokalistaa valitessaan generaattori vertaa kymmeniä vaihtoehtoja ja valitsee budjettiin mahtuvista sen, jossa perheen kattavuudet ovat parhaat.</p>
<p>Kattavuus on laskennallinen arvio. Pitoisuudet ovat raaka-aineiden keskiarvoja THL:n Fineli-tietokannasta, eikä laskelma tiedä, kuinka paljon ravintoaineesta lopulta imeytyy tai kuinka paljon kypsennyksessä häviää. Näitä käsitellään taulukon jälkeen.</p>
<p><span class="muted"><a href="https://www.efsa.europa.eu/en/topics/topic/dietary-reference-values" target="_blank" rel="noopener">EFSA: Dietary reference values</a> · <a href="https://pub.norden.org/nord2023-003/" target="_blank" rel="noopener">Pohjoismaiset ravitsemussuositukset NNR2023</a></span></p></div>`;
  const VIT_IMEYTYMINEN = `<div class="card"><h2>Imeytyminen: paljonko ruoasta päätyy käyttöön</h2>
<h3>Hemirauta ja ei-hemirauta</h3>
<p>Raudan kohdalla ero ruoan sisältämän ja elimistön saaman määrän välillä on suurin. Ruoan rauta on kahta muotoa. <b>Hemirauta</b> on sitoutunut lihan, kalan ja maksan hemoglobiiniin ja myoglobiiniin. <b>Ei-hemirauta</b> on viljan, palkokasvien, kasvisten ja kananmunan rautaa, ja sitä on myös lihassa.</p><p>Hemirauta imeytyy tehokkaammin, ja aterian muut ruoat vaikuttavat sen imeytymiseen vähemmän. Ei-hemiraudan imeytyminen riippuu paljon siitä, mitä samalla aterialla syödään.</p>
<p>Kokonaisuutena raudasta imeytyy vain pieni osa. Hurrellin ja Eglin katsauksen (2010) mukaan sekaruokavaliosta imeytyy noin 14–18 % ja kasvisruokavaliosta 5–12 % raudasta, kun rautavarastot ovat tyhjät. EFSA käytti viitearvoja laskiessaan miehille 16 prosentin ja naisille 18 prosentin imeytymistä.</p><p>Siksi saantisuositus on moninkertainen siihen nähden, mitä elimistö menettää päivässä. Elimistö myös säätelee imeytymistä: kun rautavarastot ovat vähissä, rautaa imeytyy enemmän, ja kun ne ovat täynnä, vähemmän.</p>
<h3>Mikä tehostaa ja mikä heikentää imeytymistä?</h3>
<p><b>C-vitamiini</b> tehostaa ei-hemiraudan imeytymistä, kun se syödään samalla aterialla. Siksi taulukossa neuvotaan syömään paprikaa, marjoja tai kaalia rautapitoisen ruoan kanssa. Myös liha ja kala samalla aterialla lisäävät kasvikunnan raudan imeytymistä.</p><p>Imeytymistä heikentävät täysjyväviljan ja palkokasvien <b>fytaatti</b>, teen ja kahvin <b>polyfenolit</b> sekä suuri määrä <b>kalsiumia</b>. Jos raudansaanti on niukka, kahvi ja tee kannattaa juoda aterioiden välillä. Tämä koskee erityisesti hedelmällisessä iässä olevia naisia, joiden saantisuositus on kuukautisvuotojen vuoksi selvästi miesten suositusta suurempi.</p>
<p>Sovelluksen Ravinto-näkymä näyttää raudan kohdalla erikseen, paljonko hemirautaa ruokalistasta tulee. Kahden yhtä rautapitoisen ruokalistan todellinen raudansaanti voi erota selvästi, jos toisen rauta tulee lihasta ja kalasta ja toisen viljasta ja palkokasveista.</p>
<h3>Rasvaliukoiset vitamiinit tarvitsevat rasvaa</h3>
<p>A-, D-, E- ja K-vitamiini sekä beetakaroteeni liukenevat rasvaan ja imeytyvät suolistosta rasvan mukana. Porkkana, lehtikaali ja pinaatti kannattaa siksi syödä aterialla, jossa on rasvaa, esimerkiksi oliiviöljyä salaatissa tai kastikkeessa.</p><p>Kypsentäminen pehmentää kasvisten soluseiniä, ja kypsästä porkkanasta vapautuu beetakaroteenia enemmän kuin raa’asta. D-vitamiinia puolestaan tarvitaan kalsiumin imeytymiseen, joten luuston kannalta näiden kahden saanti on katsottava yhdessä.</p>
<h3>Kypsennys ja vesiliukoiset vitamiinit</h3>
<p>C-vitamiini, folaatti ja useimmat B-vitamiinit liukenevat veteen ja ovat herkkiä lämmölle. Kun kasviksia keitetään pitkään runsaassa vedessä, osa vitamiineista siirtyy keitinveteen ja osa tuhoutuu.</p><p>Höyryttäminen, lyhyt kypsennys ja keitinveden käyttäminen keittoon tai kastikkeeseen säilyttävät niitä paremmin. Koska laskelma käyttää raaka-aineiden arvoja, näiden vitamiinien todellinen saanti on jonkin verran laskettua pienempi.</p>
<p><span class="muted"><a href="https://doi.org/10.3945/ajcn.2010.28674F" target="_blank" rel="noopener">Hurrell &amp; Egli 2010: Iron bioavailability and dietary reference values</a> · <a href="https://www.efsa.europa.eu/en/efsajournal/pub/4254" target="_blank" rel="noopener">EFSA 2015: raudan viitearvot</a></span></p></div>`;
  const VIT_RYHMAT = `<div class="card"><h2>Ravintoaineet ryhmittäin</h2>
<h3>Rasvaliukoiset vitamiinit: A, D, E ja K</h3>
<p>Rasvaliukoiset vitamiinit varastoituvat maksaan ja rasvakudokseen. Varasto tasaa päivittäistä vaihtelua, mutta liiallinen saanti voi myös kertyä, ja siksi A- ja D-vitamiinille on asetettu turvallinen yläraja. <b>A-vitamiinia</b> saadaan kahdessa muodossa: valmiina retinolina eläinperäisistä ruoista (maksa, kananmuna, juusto) ja beetakaroteenina kasviksista.</p><p>Elimistö muuttaa beetakaroteenia A-vitamiiniksi tarpeen mukaan, joten porkkanasta ei saa liikaa A-vitamiinia. Retinolista voi saada, ja sitä on eniten maksassa.</p>
<p><b>E-vitamiini</b> suojaa solukalvojen rasvahappoja hapettumiselta. Sitä on oliiviöljyssä, manteleissa, kalassa ja marjoissa. <b>K-vitamiinia</b> tarvitaan veren hyytymiseen ja luuston aineenvaihduntaan, ja sitä saa ennen kaikkea vihreistä lehtivihanneksista ja kaaleista.</p><p>Varfariinia käyttävän kannattaa pitää K-vitamiinin saanti tasaisena, koska äkillinen muutos vaikuttaa lääkkeen tehoon. D-vitamiinia käsitellään omassa osiossaan alempana.</p>
<h3>B-vitamiinit, koliini ja C-vitamiini</h3>
<p>Vesiliukoiset vitamiinit eivät juuri varastoidu, ja ylimäärä poistuu virtsan mukana, joten niitä pitää saada tasaisesti. B-vitamiinit toimivat entsyymien apuaineina energia-aineenvaihdunnassa: <b>tiamiini</b> (B1) hiilihydraattien käytössä, <b>riboflaviini</b> (B2) ja <b>niasiini</b> (B3) solujen energiantuotannossa ja <b>B6</b> aminohappojen aineenvaihdunnassa.</p><p>Niasiinin yksikkö mg NE tarkoittaa niasiiniekvivalenttia: siihen lasketaan myös niasiini, jonka elimistö valmistaa proteiinin aminohaposta tryptofaanista.</p>
<p><b>Folaattia</b> ja <b>B12-vitamiinia</b> tarvitaan solujen jakautumiseen ja punasolujen muodostukseen. B12 on vesiliukoisista vitamiineista poikkeus: maksa varastoi sitä pitkäksi aikaa, ja sitä on luonnostaan vain eläinperäisissä ruoissa. <b>Koliini</b> on vitamiinin kaltainen ravintoaine, jota tarvitaan solukalvoihin, hermoston välittäjäaineisiin ja maksan rasva-aineenvaihduntaan. Sen parhaat lähteet ovat kananmuna ja maksa.</p>
<p><b>C-vitamiinia</b> tarvitaan sidekudoksen kollageenin muodostukseen ja vastustuskykyyn, ja se tehostaa raudan imeytymistä. Suomalaisista ruoista sitä on paljon mustaherukassa, kaalissa ja paprikassa. C-vitamiini tuhoutuu lämmössä ja hapen vaikutuksesta, joten osa siitä kannattaa saada raaoista kasviksista ja marjoista.</p>
<h3>Kalsium, fosfori, magnesium ja kalium</h3>
<p>Näitä kivennäisaineita tarvitaan satoja tai tuhansia milligrammoja päivässä. <b>Kalsium</b> ja <b>fosfori</b> muodostavat luuston ja hampaiden kivennäisosan. Luuston huippumassa saavutetaan nuorena aikuisena, joten lasten ja nuorten kalsiumin ja D-vitamiinin saanti vaikuttaa luustoon pitkälle aikuisuuteen.</p><p>Kalsiumia saadaan tässä ruokavaliossa pääosin maitotuotteista. Fosforia on lähes kaikissa proteiinipitoisissa ruoissa, eikä sen saanti yleensä jää vajaaksi.</p>
<p><b>Magnesium</b> osallistuu satoihin entsyymireaktioihin sekä lihasten ja hermojen toimintaan. Sitä on täysjyvässä, tattarissa, palkokasveissa ja pähkinöissä.</p><p>Viljan jalostus poistaa suuren osan magnesiumista, koska se on jyvän kuoriosissa. <b>Kalium</b> säätelee nestetasapainoa ja verenpainetta yhdessä natriumin kanssa: runsas kaliumin ja vähäinen natriumin saanti laskevat verenpainetta. Siksi seurannassa on kaliumin saantisuositus ja natriumin yläraja. Kaliumia saa perunasta, juureksista ja palkokasveista.</p>
<h3>Hivenaineet: rauta, sinkki, kupari, jodi ja seleeni</h3>
<p>Hivenaineita tarvitaan milligrammoja tai mikrogrammoja päivässä, ja riittävän ja liiallisen saannin väli on niillä kapeampi kuin useimmilla vitamiineilla.</p><p>Siksi sinkille, kuparille ja seleenille on seurannassa myös yläraja. <b>Rauta</b> kuljettaa happea punasolujen hemoglobiinissa. <b>Sinkki</b> on osa satoja entsyymejä, ja sitä tarvitaan kasvuun, haavojen paranemiseen ja vastustuskykyyn. <b>Kupari</b> osallistuu raudan aineenvaihduntaan, ja pitkäaikainen suuri sinkin saanti heikentää sen imeytymistä.</p>
<p><b>Jodia</b> tarvitaan kilpirauhashormonien valmistukseen. Suomessa maito on hyvä jodin lähde, koska lehmien rehuun lisätään jodia. Tässä ruokavaliossa suolaa käytetään vähän, eikä jodioidun suolan jodia lasketa saantiin, joten jodi tulee maidosta, kalasta ja kananmunista. <b>Seleeni</b> on osa elimistön antioksidanttientsyymejä.</p><p>Suomen maaperässä on luonnostaan vähän seleeniä, ja 1970-luvulla suomalaisten saanti oli hyvin pientä. Vuonna 1984 päätettiin lisätä seleeniä lannoitteisiin, minkä jälkeen kotimaisen ruoan seleenipitoisuus ja väestön saanti nousivat.</p>
<h3>Kalan omega-3-rasvahapot</h3>
<p>Kalan pitkäketjuiset omega-3-rasvahapot <b>EPA</b> (eikosapentaeenihappo) ja <b>DHA</b> (dokosaheksaeenihappo) ovat solukalvojen rakennusaineita, ja DHA:ta on erityisen paljon aivoissa ja silmän verkkokalvossa. Viitearvo 250 mg päivässä on EFSA:n aikuisille antama riittävä saanti.</p><p>Kasvikunnan omega-3-rasvahappo alfalinoleenihappo muuttuu elimistössä EPA:ksi ja DHA:ksi vain vähäisessä määrin, joten käytännössä niitä saa kalasta. Lohi- tai muikkuateria sisältää EPA:ta ja DHA:ta usean päivän tarpeen verran, ja siksi riittävä saanti lasketaan viikon keskiarvona.</p>
<p><span class="muted"><a href="https://pubmed.ncbi.nlm.nih.gov/24908353/" target="_blank" rel="noopener">Alfthan ym. 2015: seleenilannoituksen vaikutukset Suomessa</a></span></p></div>`;
  const VIT_D = `<div class="card"><h3>Miksi D-vitamiinia ei saa Suomessa auringosta ympäri vuoden</h3>
<p>Iho valmistaa D-vitamiinia auringon UVB-säteilyn vaikutuksesta. Suomen leveysasteilla aurinko paistaa talvella niin matalalta, että UVB-säteilyä ei juuri pääse maanpinnalle. Ruokaviraston mukaan iho tuottaa D-vitamiinia maaliskuusta lokakuuhun, eniten kesäkuukausina. Kesällä muodostunut varasto riittää vain osaksi talvea, joten loppuvuoden D-vitamiini tulee ruoasta tai valmisteista.</p>
<p>Ruoista D-vitamiinia on luonnostaan merkittävästi vain kalassa ja jonkin verran kananmunassa. Siksi Suomessa on vuodesta 2003 suositeltu D-vitamiinin lisäämistä nestemäisiin maitovalmisteisiin. Valtion ravitsemusneuvottelukunta nosti suositellun määrän vuonna 2010 kaksinkertaiseksi eli yhteen mikrogrammaan sataa millilitraa kohden, joten puoli litraa täydennettyä maitoa antaa noin puolet aikuisen 10 µg:n päivittäisestä saantisuosituksesta.</p><p>Täydentäminen on pakollista vain rasvattomalle homogenoidulle maidolle, myös luomumaidolle; muissa maitovalmisteissa se on vapaaehtoista, eikä voihin lisätä D-vitamiinia. Tarkista siis D-vitamiini pakkauksen ravintoarvoista.</p>
<p>Ruokaviraston mukaan kesällä tavallisesti ulkoilevat tarvitsevat ruoasta tai valmisteista noin 10 µg päivässä. Ikääntyneet ja vähän ulkona liikkuvat tarvitsevat enemmän, enintään 20 µg päivässä. Veren D-vitamiinipitoisuutta pidetään riittävänä, kun se on yli 50 nmol/l. Sovellus laskee D-vitamiinivalmisteen mukaan niille perheenjäsenille, joille sitä suositellaan, ja näyttää ruoan ja valmisteen osuuden erikseen.</p>
<p>D-vitamiini on rasvaliukoinen, ja sitä voi saada liikaa. Liiallinen saanti nostaa veren ja virtsan kalsiumpitoisuutta. EFSA arvioi turvallisen ylärajan uudelleen vuonna 2023: aikuisille ja 11–17-vuotiaille se on 100 µg ja 1–10-vuotiaille 50 µg päivässä. Ruoasta ja tavallisista valmisteista näin suuria määriä ei tule. Rajan ylittyminen edellyttää suuriannoksisten valmisteiden säännöllistä käyttöä.</p>
<p><span class="muted"><a href="https://ruokavirasto.fi/en/foodstuffs/healthy-diet/nutrients/vitamin-d" target="_blank" rel="noopener">Ruokavirasto: D-vitamiini</a> · <a href="https://www.ruokavirasto.fi/globalassets/yritykset/elintarvikeala/valmistus/yhteiset-koostumusvaatimukset/d_vitaminoidut-elintarvikkeet_raportti-21062017_mmm_kirjaamo.pdf" target="_blank" rel="noopener">Evira 2017: D-vitamiinilla täydennetyt elintarvikkeet</a> · <a href="https://www.efsa.europa.eu/en/efsajournal/pub/8145" target="_blank" rel="noopener">EFSA 2023: D-vitamiinin yläraja</a></span></p></div>`;
  const VIT_UL = `<p><b>Turvallinen yläraja</b> (tolerable upper intake level, UL) on EFSA:n määritelmän mukaan suurin määrä, jonka voi saada pitkään päivittäin ilman haittoja. Raja koskee kokonaissaantia: ruokaa, täydennettyjä elintarvikkeita ja ravintolisiä yhteensä.</p><p>Se ei ole tavoite eikä myrkyllisyyden raja. Yläraja lasketaan jakamalla pienin saanti, jolla haittoja on havaittu, epävarmuuskertoimella. Esimerkiksi D-vitamiinin yläraja 100 µg on saatu jakamalla haittoja aiheuttanut 250 µg:n annos kertoimella 2,5.</p>
<p>Sovellus seuraa ylärajaa neljälle ravintoaineelle, joita tavallisesta ruoasta voi saada rajan yli: valmiille A-vitamiinille eli retinolille, kuparille, sinkille ja seleenille. Aikuisten ylärajat ovat retinolille 3 000 µg, kuparille 5 mg, sinkille 25 mg ja seleenille 255 µg päivässä.</p><p>Lapsille on omat, pienemmät rajansa ikäryhmittäin (alle 4-, 4–6-, 7–10-, 11–14- ja 15–17-vuotiaat). Palkki on vihreä, kun saanti on enintään 80 % ylärajasta, keltainen 81–100 prosentissa ja punainen rajan ylittyessä. Natriumille seuranta toimii samoin, mutta siinä raja on tavoite, jonka alle pitäisi jäädä.</p>`;
  const body = `${tietoaVit}
${VIT_INTRO}
<div class="card"><h2>22 ravintoainetta: tarve ja lähteet</h2><p class="muted">Viitearvot päivää kohden 35-vuotiaalle naiselle (65 kg) ja miehelle (80 kg) sovelluksen tarvetaulukoista (NNR2023, EFSA, pyöristetty). Sarake "Eniten resepteissä" näyttää reseptikirjaston kolme reseptiä, joiden perusannoksessa ravintoainetta on eniten.</p>
<div class="scroll"><table><tr><th>Ravintoaine</th><th>Nainen</th><th>Mies</th><th>Mistä saa</th><th>Eniten resepteissä</th></tr>${rows}</table></div></div>
${VIT_IMEYTYMINEN}
${VIT_RYHMAT}
${dCard}
${VIT_D}
<div class="card"><h3>Turvalliset ylärajat</h3>${VIT_UL}${ulTxt}</div>
<div class="card"><p>Sovelluksen Ravinto-näkymä vertaa oman ruokalistasi vitamiineja ja kivennäisaineita jokaisen perheenjäsenen tarpeeseen. <a href="./#vitamiinit">Avaa ravintoainevertailu →</a></p></div>
${srcCard}`;
  const h1 = 'Vitamiinit ja kivennäisaineet ruoasta';
  const desc = fitDesc('Vitamiinit ja kivennäisaineet ruoasta: 22 ravintoaineen päivittäinen tarve, mistä ruoista niitä saa ja mitkä reseptit sisältävät niitä eniten. D-vitamiini ja ylärajat.', FILL);
  page({ rel: 'vitamiinit.html', type: 'info', title: 'Vitamiinit ja kivennäisaineet ruoasta – tarve ja lähteet', desc, h1,
    label: 'Terveellisyys ja ravintoaineet', lead: 'Seurannassa on 22 ravintoainetta sekä natriumin yläraja. Sivu kertoo, mitä saantisuositus ja turvallinen yläraja tarkoittavat, mistä ravintoaineita saa ja miten ne imeytyvät.', topic: 'vitamiinit', active: 'vitamiinit.html',
    crumbs: [['Ruokavaliogeneraattori', ''], ['Vitamiinit ja kivennäisaineet', 'vitamiinit.html']], body, ld: [articleLd('vitamiinit.html', h1, desc)] });
}

// ---------------------------------------------------------------- tyylit, kirjoitus, sitemap
const STYLE = (/<style>([\s\S]*?)<\/style>/.exec(HTML) || [])[1];
if (!STYLE) throw new Error('index.html: <style> puuttuu');
const CSS = `/* Generoitu tiedostosta index.html (tyokalut/rakenna.mjs). Älä muokkaa käsin. */\n${STYLE.trim()}
/* Staattiset sivut */
main.sivu{padding-bottom:1rem}
main.sivu h2{font-size:1.35rem;margin:.4rem 0 .8rem}
main.sivu .card h2{font-size:1.15rem}
main.sivu article.card h3{font-size:1.15rem}
main.sivu h4{margin:0 0 .5rem;font-size:1rem}
main.sivu .row{grid-template-columns:repeat(auto-fit,minmax(min(280px,100%),1fr))}
.lue-lisaa{background:var(--gold-soft);border-color:#e8d6a8}
.lue-lisaa ul{margin:0;padding-left:1.2rem}.lue-lisaa li{margin:.3rem 0}
.cta{border-top:3px solid #111}
.koodit a{display:inline-block;margin:2px 4px 2px 0}
.ekoodi{scroll-margin-top:70px}article.card{scroll-margin-top:70px}
.sarakkeet{columns:2 280px;padding-left:1.2rem}.sarakkeet li{break-inside:avoid;margin:2px 0}
.nav-links a.active{color:#fff;box-shadow:inset 0 -3px 0 var(--gold)}
.tyokalu{border-top:4px solid var(--gold)}
tr[hidden],[hidden]{display:none!important}
`;
const files = new Map([...OUT].map(([rel, html]) => [rel, html]));
files.set('tyyli.css', CSS);
for (const [rel, code] of JSFILES) files.set(rel, code);
// sovelluksen yläpalkki samasta valikosta kuin alasivut
{ const nav = NAV.map(([h, n]) => `<a href="${h || './'}"${h === '' ? ' class="active" aria-current="page"' : ''}>${n}</a>`).join('');
  const nx = HTML.replace(/<div class="nav-links">[\s\S]*?<\/div>/, `<div class="nav-links">${nav}</div>`);
  if (nx === HTML && !HTML.includes(nav)) throw new Error('index.html: nav-links puuttuu');
  files.set('index.html', nx); }
PAGES.sort((a, b) => a.url.localeCompare(b.url));
const sitemapUrls = [BASE, ...PAGES.map(p => p.url)];
files.set('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sitemapUrls.map(u => `  <url><loc>${u}</loc><lastmod>${LASTMOD}</lastmod></url>`).join('\n')}\n</urlset>\n`);
files.set('robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${BASE}sitemap.xml\n`);
files.set('tyokalut/sivut.json', JSON.stringify(PAGES.map(p => ({ url: '/' + p.url.slice(BASE.length), title: p.title, type: p.type, kind: p.kind })), null, 1) + '\n');
files.set('tyokalut/jakokuvat.json', JSON.stringify([{ out: 'kuvat/og/vitruvius.jpg', title: 'Ruokavaliogeneraattori perheelle', kicker: 'Ilmainen työkalu', src: 'kuvat/koti.webp', koti: true, stats: [[R.length, 'reseptiä'], ['1–28', 'päivän lista'], [CODES.length, 'E-koodia'], ['0 €', 'ilmainen']] }, ...JAKO], null, 0) + '\n');
// llms.txt: tiivis sisällysluettelo tekoälyhauille ja -avustajille (llmstxt.org)
{
  const t = (p) => p.title.replace(/ \| (Vitruvius|E-koodit)$/, '');
  const rivi = (p) => `- [${t(p)}](${p.url})`;
  const ryhma = (...ty) => PAGES.filter((p) => ty.includes(p.type)).map(rivi).join('\n');
  files.set('llms.txt', `# Vitruvius – ruokavaliogeneraattori perheelle

> Ilmainen suomalainen ruokavaliogeneraattori: ravinnetiheä ruokalista koko perheelle 1–28 päiväksi suomalaisesta kotiruoasta, annokset jokaiselle erikseen painon, iän ja liikunnan mukaan, ostoslista viikkobudjetissa sekä ${CODES.length} E-koodin hakemisto. Ei lisäaineita, sokeria, margariinia eikä siemenöljyjä. Ei kirjautumista; tiedot pysyvät käyttäjän selaimessa.

Sivuston tiedot ovat yleistä ravitsemustietoa, eivät henkilökohtaista lääketieteellistä neuvontaa. Ravintoarvot perustuvat Fineli-tietokantaan ja suositukset Ruokaviraston ja EFSA:n arvoihin. Sivuston tekee sama kirjoittaja kuin Suorapuhe (https://suorapuhe.fi/).

## Työkalu

- [Ruokavaliogeneraattori](${BASE}): perhe → ruokalista → ostoslista ja kokkausohjeet

## Oppaat ja laskurit

${ryhma('info')}

## Reseptit

${ryhma('reseptihakemisto', 'reseptikategoria')}

## E-koodit ja lisäaineet

${ryhma('e-koodihakemisto', 'e-koodiryhma', 'e-koodi')}

## Optional

${ryhma('resepti')}
`);
}
files.set('tyokalut/ekoodit.json', JSON.stringify(ekoodit, null, 1) + '\n');

// poista aiemmin generoidut sivut, joita ei enää synny (esim. poistettu resepti tai vanha kansiomuotoinen URL), ja tyhjät kansiot
const GEN_DIRS = ['js', 'reseptit', 'e-koodit', 'juomat', 'ravitsemuksen-laatu', 'liikunta', 'mihin-tama-perustuu', 'kokkausopas', 'vitamiinit'];
let removed = 0;
for (const d of GEN_DIRS) {
  const dir = path.join(ROOT, d); if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) continue;
  for (const f of fs.readdirSync(dir)) { const rel = d + '/' + f; if (/.(html|js)$/.test(f) && !files.has(rel)) { fs.unlinkSync(path.join(dir, f)); removed++ } }
  if (!fs.readdirSync(dir).length) fs.rmdirSync(dir);
}
let written = 0;
for (const [rel, content] of files) {
  const p = path.join(ROOT, rel);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  if (fs.existsSync(p) && fs.readFileSync(p, 'utf8') === content) continue;
  fs.writeFileSync(p, content); written++;
}
const count = {}; PAGES.forEach(p => count[p.type] = (count[p.type] || 0) + 1);
console.log(`Sivuja ${PAGES.length}:`, count);
console.log(`E-koodeja ${CODES.length}: oma sivu ${CODES.filter(c => E[c].single).length} (${CODES.filter(c => E[c].single).join(', ')}), ryhmäsivuilla ${CODES.filter(c => !E[c].single).length}`);
console.log(`Reseptejä ${R.length}: oma sivu ${R.filter(r => r._own).length}, kategoriasivuilla ${R.filter(r => !r._own).length}`);
console.log(`Kirjoitettu ${written} tiedostoa, poistettu ${removed} vanhentunutta, lastmod ${LASTMOD}`);
