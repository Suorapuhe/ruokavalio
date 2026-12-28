// Piirtää sivujen jakokuvat (1200×630) tiedostoon kuvat/og/. Tilaukset tulevat
// tyokalut/jakokuvat.json-tiedostosta, jonka rakenna.mjs kirjoittaa. Piirtää vain
// uudet ja muuttuneet kuvat; --uudelleen piirtää kaikki. Vaatii Edgen tai Chromen.
// Järjestys: node tyokalut/rakenna.mjs → node tyokalut/jakokuvat.mjs → node tyokalut/rakenna.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FORCE = process.argv.includes('--uudelleen');
const BROWSERS = [process.env.CHROME, '/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/microsoft-edge', '/snap/bin/chromium', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe'];
const BROWSER = BROWSERS.find((b) => b && fs.existsSync(b));
if (!BROWSER) { console.error('Edgeä tai Chromea ei löytynyt.'); process.exit(1); }
const fileUrl = (p) => pathToFileURL(path.join(ROOT, p)).href;
const VERSIO = '4'; // nosta, kun piirtotapa muuttuu
const TILA = path.join(ROOT, 'tyokalut/jakokuvat-tilat.json');

const tilaukset = JSON.parse(fs.readFileSync(path.join(ROOT, 'tyokalut/jakokuvat.json'), 'utf8'));
const tila = fs.existsSync(TILA) ? JSON.parse(fs.readFileSync(TILA, 'utf8')) : {};
const tunniste = (j) => crypto.createHash('sha1').update(VERSIO + JSON.stringify(j)).digest('hex').slice(0, 12);
const jobs = tilaukset.filter((j) => FORCE || tila[j.out] !== tunniste(j) || !fs.existsSync(path.join(ROOT, j.out)))
  .map((j) => ({ ...j, src: j.src ? fileUrl(j.src) : '', _t: tunniste(j) }));
const FONTS = { s: fileUrl('fonts/instrument-serif-normal.woff2'), i: fileUrl('fonts/instrument-serif-italic.woff2'), u: fileUrl('fonts/instrument-sans-normal.woff2') };

const DRAW = `
function loadImg(src){return new Promise(function(res,rej){var i=new Image();i.onload=function(){res(i)};i.onerror=function(){rej(src)};i.src=src;});}
function wrap(g,t,max){var w=t.split(/\\s+/),l=[],c='';w.forEach(function(x){var s=c?c+' '+x:x;if(g.measureText(s).width>max&&c){l.push(c);c=x}else c=s});if(c)l.push(c);return l;}
async function fontit(){if(window.__f)return;window.__f=1;
 var a=new FontFace('IS','url('+FONTS.s+')'),b=new FontFace('IS','url('+FONTS.i+')',{style:'italic'}),c=new FontFace('IU','url('+FONTS.u+')',{weight:'400 700',stretch:'75% 100%'});
 document.fonts.add(await a.load());document.fonts.add(await b.load());document.fonts.add(await c.load());}
var ST='#f6f7f9',GR='#0a1433',G3='#4d5876',OC='#1e3fd8';
function geometria(g,cx,cy,s,vari,lw){g.save();g.strokeStyle=vari;g.lineWidth=lw;var h=s*0.7;
 g.strokeRect(cx-h,cy-h+s*.08,2*h,2*h);g.beginPath();g.arc(cx,cy,s*.82,0,Math.PI*2);g.stroke();
 g.beginPath();g.moveTo(cx,cy-s*.82);g.lineTo(cx,cy+s*.82);g.moveTo(cx-s*.82,cy);g.lineTo(cx+s*.82,cy);g.stroke();g.restore();}
async function og(j){await fontit();var c=document.createElement('canvas');c.width=1200;c.height=630;var g=c.getContext('2d');
 g.fillStyle=ST;g.fillRect(0,0,1200,630);for(var gx=0;gx<=1200;gx+=24){g.fillStyle=gx%120?'rgba(30,63,216,.035)':'rgba(30,63,216,.07)';g.fillRect(gx,0,1,630);}for(var gy=0;gy<=630;gy+=24){g.fillStyle=gy%120?'rgba(30,63,216,.035)':'rgba(30,63,216,.07)';g.fillRect(0,gy,1200,1);}
 var kuva=!!j.src,L=64,tw=kuva?(j.koti?560:600):1072;
 if(kuva){try{var im=await loadImg(j.src);var x0=tw+40,w0=1200-x0;var s=Math.max(w0/im.naturalWidth,630/im.naturalHeight);var w=im.naturalWidth*s,h=im.naturalHeight*s;
  g.save();g.beginPath();g.rect(x0,0,w0,630);g.clip();g.filter='saturate(.82) contrast(1.03)';g.drawImage(im,x0+(w0-w)/2,(630-h)/2,w,h);g.filter='none';
  geometria(g,x0+w0/2,315,250,'rgba(247,246,241,.55)',1.5);g.restore();}catch(e){kuva=false;tw=1072;}}
 if(!kuva)geometria(g,960,315,250,'rgba(30,63,216,.22)',1.5);
 g.fillStyle=OC;g.fillRect(L,78,40,3);g.font='600 20px IU';g.letterSpacing='3.5px';g.fillStyle=OC;g.fillText((j.kicker||'').toUpperCase(),L+56,86);g.letterSpacing='0px';
 var max=kuva?tw-L-24:660,size=j.koti?92:(j.sub?80:84),lines,maxL=j.koti?2:(j.sub?2:4),ala=j.koti?300:(j.sub?190:390);
 for(;size>=40;size-=4){g.font='400 '+size+'px IS';lines=wrap(g,j.title,max);if(lines.every(function(l){return g.measureText(l).width<=max})&&lines.length<=maxL&&lines.length*size*1.02<ala)break;}
 g.fillStyle=GR;var y=128+size*.92;lines.forEach(function(l){g.fillText(l,L,y);y+=size*1.02;});
 if(j.sub){var su=j.sub;if(su.indexOf(j.title)===0&&su.indexOf(': ')>0){su=su.slice(su.indexOf(': ')+2);su=su.charAt(0).toUpperCase()+su.slice(1);}
  g.font='400 25px IU';g.fillStyle=G3;var sl=wrap(g,su,max);if(sl.length>3){sl=sl.slice(0,3);while(g.measureText(sl[2]+'…').width>max)sl[2]=sl[2].replace(/\\s*\\S+$/,'');sl[2]=sl[2].replace(/[,.;:–\\s]+$/,'')+'…';}var sy2=y+14;sl.forEach(function(l){g.fillText(l,L,sy2);sy2+=36;});}
 if(j.stats){var sx=L,sy=y+22;j.stats.forEach(function(t){g.font='400 52px IS';g.fillStyle=GR;g.fillText(String(t[0]),sx,sy+40);var w=g.measureText(String(t[0])).width;g.font='500 17px IU';g.fillStyle=G3;g.fillText(t[1],sx,sy+68);sx+=Math.max(w,g.measureText(t[1]).width)+36;});}
 g.fillStyle='rgba(10,20,51,.85)';g.fillRect(L,522,tw-L,1.5);
 g.font='400 44px IS';g.fillStyle=GR;g.fillText('Vitruvius',L,580);var ww=g.measureText('Vitruvius').width;g.fillStyle=OC;g.fillText('.',L+ww,580);
 g.font='italic 400 22px IS';g.fillStyle=G3;g.textAlign='right';g.fillText(kuva?'vitruvius.fi':'Puhdas ruoka koko perheelle · vitruvius.fi',tw,576);g.textAlign='left';
 return c;}
(async function(){var out=[];for(var n=0;n<JOBS.length;n++){try{out.push((await og(JOBS[n])).toDataURL('image/jpeg',0.8));}catch(e){out.push('VIRHE '+e);}}
 var p=document.createElement('pre');p.id='out';p.textContent=JSON.stringify(out);document.body.appendChild(p);})();`;

// Väliaikaiskansio repon sisällä: Ubuntun snap-Chromium ei näe järjestelmän /tmp-kansiota
fs.mkdirSync(path.join(ROOT, '.tmp'), { recursive: true });
const tmp = fs.mkdtempSync(path.join(ROOT, '.tmp', 'vit-og-'));
let made = 0;
for (let i = 0; i < jobs.length; i += 20) {
  const batch = jobs.slice(i, i + 20);
  const htmlFile = path.join(tmp, `b${i}.html`);
  fs.writeFileSync(htmlFile, `<!doctype html><meta charset="utf-8"><body><script>var JOBS=${JSON.stringify(batch)},FONTS=${JSON.stringify(FONTS)};${DRAW}</script></body>`);
  const dom = execFileSync(BROWSER, ['--headless=new', '--disable-gpu', '--allow-file-access-from-files', '--virtual-time-budget=30000', `--user-data-dir=${path.join(tmp, 'profiili')}`, '--dump-dom', pathToFileURL(htmlFile).href], { maxBuffer: 512 * 1024 * 1024 }).toString();
  const m = dom.match(/<pre id="out">([\s\S]*?)<\/pre>/);
  if (!m) { console.error('Selain ei palauttanut kuvia erässä', i); continue; }
  JSON.parse(m[1].replace(/&quot;/g, '"').replace(/&amp;/g, '&')).forEach((d, k) => {
    const job = tilaukset.find((t) => t.out === batch[k].out);
    if (!d.startsWith('data:')) { console.error(job.out, d); return; }
    const p = path.join(ROOT, job.out);
    fs.mkdirSync(path.dirname(p), { recursive: true });
    fs.writeFileSync(p, Buffer.from(d.split(',')[1], 'base64'));
    tila[job.out] = job._t; made++;
  });
}
fs.rmSync(tmp, { recursive: true, force: true });
// poista kuvat, joita mikään sivu ei enää tilaa
const tilatut = new Set(tilaukset.map((j) => j.out));
for (const f of fs.existsSync(path.join(ROOT, 'kuvat/og')) ? fs.readdirSync(path.join(ROOT, 'kuvat/og')) : []) {
  const rel = 'kuvat/og/' + f;
  if (f.endsWith('.jpg') && !tilatut.has(rel)) { fs.unlinkSync(path.join(ROOT, rel)); delete tila[rel]; }
}
fs.writeFileSync(TILA, JSON.stringify(Object.fromEntries(Object.entries(tila).sort()), null, 0) + '\n');
console.log(`Jakokuvia piirretty: ${made}/${jobs.length} (tilattu ${tilaukset.length})`);
