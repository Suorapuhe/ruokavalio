/* Vitruvius – ilme: suomen tavutus tasatulle palstalle.
   Selain ei tavuta suomea itse, joten pitkät sanat saavat pehmeät tavuviivat
   konsonanttisäännöllä (tavuraja ennen konsonantti+vokaali-paria). */
(function () {
  'use strict';
  var d = document, V = 'aeiouyäöåAEIOUYÄÖÅ', SANA = /[A-Za-zÅÄÖåäöéü]{7,}/g;
  function tavu(w) {
    if (/[A-Z]{2}/.test(w)) return w;
    var o = '', vok = false;
    for (var i = 0; i < w.length; i++) {
      var ch = w[i];
      if (vok && i >= 2 && i <= w.length - 2 && V.indexOf(ch) < 0 && V.indexOf(w[i + 1]) >= 0) o += '\u00AD';
      if (V.indexOf(ch) >= 0) vok = true;
      o += ch;
    }
    return o;
  }
  d.querySelectorAll('.sivu-paa p, .sivu-paa li, .cat-desc, .card > p').forEach(function (el) {
    var tw = d.createTreeWalker(el, NodeFilter.SHOW_TEXT), n;
    while ((n = tw.nextNode())) if (n.nodeValue.length > 6) n.nodeValue = n.nodeValue.replace(SANA, tavu);
  });
})();

/* Saavutettavuus: kytkee lomakkeiden otsikot kenttiinsä ruudunlukijoita varten.
   Monessa kohdassa otsikko on <label> ilman for-attribuuttia kentän vieressä, ja
   perhetaulukon kentillä otsikko on sarakkeen <th>. Ajetaan myös, kun sovellus
   piirtää näkymän uudelleen. */
(function () {
  'use strict';
  var d = document, n = 0;
  function kentta(el) { return el && /^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName) && el.type !== 'hidden' ? el : null; }
  function korjaa(juuri) {
    juuri.querySelectorAll('label:not([for])').forEach(function (l) {
      if (l.querySelector('input,select,textarea')) return;
      var k = kentta(l.nextElementSibling);
      if (!k) return;
      if (!k.id) k.id = 'vk-' + (++n);
      l.htmlFor = k.id;
    });
    juuri.querySelectorAll('table input:not([type=hidden]), table select').forEach(function (k) {
      if (k.labels && k.labels.length || k.getAttribute('aria-label')) return;
      var td = k.closest('td,th'), tr = td && td.parentElement, t = k.closest('table');
      if (!td || !t) return;
      var i = Array.prototype.indexOf.call(tr.children, td), th = t.querySelector('thead tr, tr');
      var o = th && th.children[i] && th.children[i].textContent.trim();
      var rivi = tr.querySelector('input[type=text], input:not([type])');
      if (o) k.setAttribute('aria-label', o + (rivi && rivi !== k && rivi.value ? ', ' + rivi.value : ''));
    });
  }
  function aja() { korjaa(d); }
  if (d.readyState !== 'loading') aja(); else d.addEventListener('DOMContentLoaded', aja);
  var ajastus;
  new MutationObserver(function () { clearTimeout(ajastus); ajastus = setTimeout(aja, 60); }).observe(d.documentElement, { childList: true, subtree: true });
})();

/* MITTAPIIRROS: reunan viivain ja etusivun elämänkaari. Ihminen piirretään Vitruviuksen
   ympyrän ja neliön sisään; vieritys kasvattaa hänet 3-vuotiaasta 80-vuotiaaksi, ja
   energian, proteiinin ja kuidun tarve lasketaan generaattorin omilla kaavoilla. */
(function () {
  'use strict';
  var d = document, w = window;
  var vahenna = w.matchMedia && w.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var NS = 'http://www.w3.org/2000/svg';
  // viivain
  var vv = d.createElement('div'); vv.className = 'eh-viivain'; vv.setAttribute('aria-hidden', 'true');
  var mk = d.createElement('i'); vv.appendChild(mk); d.body.appendChild(vv);
  function viivain() {
    var mx = Math.max(1, d.documentElement.scrollHeight - w.innerHeight), p = Math.min(1, w.scrollY / mx);
    vv.style.setProperty('--p', p.toFixed(4)); mk.setAttribute('data-v', String(Math.round(p * 1000)).padStart(4, '0') + ' MM');
  }
  viivain(); w.addEventListener('scroll', function () { w.requestAnimationFrame(viivain); }, { passive: true });

  var head = d.querySelector('.cat-header.rh');
  var vanha = head && head.querySelector('svg.vg');
  if (!head || !vanha) return;
  // kasvukäyrä (pojat/miehet, suomalaiset mediaanit): ikä, pituus cm, paino kg
  var K = [[3, 97, 15], [6, 118, 21], [10, 140, 33], [14, 165, 52], [18, 178, 70], [30, 180, 80], [50, 179, 83], [70, 176, 80], [80, 173, 76]];
  function arvo(ika) {
    for (var i = 1; i < K.length; i++) if (ika <= K[i][0]) { var a = K[i - 1], b = K[i], t = (ika - a[0]) / (b[0] - a[0]); return { h: a[1] + (b[1] - a[1]) * t, w: a[2] + (b[2] - a[2]) * t }; }
    return { h: 173, w: 76 };
  }
  function tarve(ika, m) {
    try { if (typeof targets0 === 'function') { var r = targets0({ name: 'x', sex: 'm', a: Math.round(ika), w: Math.round(m.w), h: Math.round(m.h), pal: 1.6, goal: 'keep', al: [], ink: [], hist: [] }, true); return { k: r.k, p: r.prot, f: r.fib }; } } catch (e) {}
    return null;
  }
  // rakenne: teksti vasemmalle, piirros oikealle, tarttuva näkymä
  var tarra = d.createElement('div'); tarra.className = 'eh-tarra';
  var teksti = d.createElement('div'); teksti.className = 'eh-teksti';
  var piirros = d.createElement('div'); piirros.className = 'eh-piirros';
  Array.prototype.slice.call(head.childNodes).forEach(function (n) { if (n !== vanha) teksti.appendChild(n); });
  vanha.remove();
  tarra.appendChild(teksti); tarra.appendChild(piirros); head.appendChild(tarra); head.classList.add('eh-kohtaus');
  var S = 400, SQ = 280, X0 = (S - SQ) / 2, POHJA = 360; // neliön alareuna = maanpinta
  piirros.innerHTML = '<svg viewBox="-30 0 460 410" role="img" aria-label="Vitruviuksen ihminen: mittasuhteet ja ravinnontarve iän mukaan"><g class="apu"></g><g class="ihminen"></g><g class="mitat"></g></svg>' +
    '<div class="eh-lukemat"><div><b class="l-ika">3</b><span>ikä, v</span></div><div><b class="l-k">–</b><span>energia, kcal/pv</span></div><div><b class="l-p">–</b><span>proteiini, g/pv</span></div><div><b class="l-f">–</b><span>kuitu, g/pv</span></div></div>' +
    '<p class="eh-huom">Esimerkki: mies, kevyt liikunta. Laskettu generaattorin kaavoilla.</p>';
  var ohje = d.createElement('span'); ohje.className = 'eh-ohje'; ohje.setAttribute('aria-hidden', 'true'); ohje.textContent = 'Vieritä – ihminen kasvaa'; tarra.appendChild(ohje);
  var svg = piirros.querySelector('svg'), gA = svg.querySelector('.apu'), gH = svg.querySelector('.ihminen'), gM = svg.querySelector('.mitat');
  function el(g, t, at, cls) { var e = d.createElementNS(NS, t); for (var k in at) e.setAttribute(k, at[k]); if (cls) e.setAttribute('class', cls); g.appendChild(e); return e; }
  // apuviivat: aikuisen neliö ja ympyrä (Vitruvius: napa ympyrän keskipisteenä)
  el(gA, 'rect', { x: X0, y: POHJA - SQ, width: SQ, height: SQ }, 'ap');
  var ymp = el(gA, 'circle', { cx: S / 2, cy: POHJA - SQ * .615, r: SQ * .615 }, 'ak');
  for (var i = 0; i <= 8; i++) el(gA, 'line', { x1: X0 + i * SQ / 8, y1: POHJA + 4, x2: X0 + i * SQ / 8, y2: POHJA + (i % 4 ? 8 : 12) }, 'ap');
  var L = {};
  ['paa', 'vartalo', 'k1', 'k2', 'j1', 'j2'].forEach(function (k) { L[k] = el(gH, k === 'paa' ? 'circle' : 'polyline', {}, 'hm'); });
  L.k3 = el(gH, 'polyline', {}, 'hm2'); L.j3 = el(gH, 'polyline', {}, 'hm2');
  var mv = el(gM, 'line', {}, 'mv'), mv1 = el(gM, 'line', {}, 'mv'), mv2 = el(gM, 'line', {}, 'mv'), mt = el(gM, 'text', { 'text-anchor': 'end' });
  var lIka = piirros.querySelector('.l-ika'), lK = piirros.querySelector('.l-k'), lP = piirros.querySelector('.l-p'), lF = piirros.querySelector('.l-f');
  function pts(a) { return a.map(function (p) { return p[0].toFixed(1) + ',' + p[1].toFixed(1); }).join(' '); }
  var edIka = -1;
  function piirra(p) {
    var ika = 3 + (80 - 3) * p, m = arvo(ika);
    var H = SQ * m.h / 180;                      // pituus piirroksessa
    var paat = 4.6 + 2.9 * Math.min(1, (ika - 3) / 15);   // pään korkeus: lapsi ~4,6, aikuinen 7,5 päätä
    var ph = H / paat, kumara = ika > 60 ? (ika - 60) / 20 * 0.09 : 0;   // ikääntyessä hieman kumarassa
    var cx = S / 2, maa = POHJA, lantio = maa - H * .48, harteet = maa - H + ph * 1.35, kaula = maa - H + ph;
    var kx = cx + (maa - H) * 0 + H * kumara * .5;   // ylävartalon kallistus eteenpäin
    var hX = cx + H * kumara * .55;
    L.paa.setAttribute('cx', hX.toFixed(1)); L.paa.setAttribute('cy', (maa - H + ph / 2).toFixed(1)); L.paa.setAttribute('r', (ph * .45).toFixed(1));
    L.vartalo.setAttribute('points', pts([[hX, kaula], [cx + H * kumara * .3, harteet], [cx, lantio]]));
    var sx = cx + H * kumara * .3, kv = H * .5;  // käsien kärkiväli = pituus (Vitruvius)
    L.k1.setAttribute('points', pts([[sx - kv * .93, harteet + ph * .05], [sx - kv * .45, harteet], [sx, harteet], [sx + kv * .45, harteet], [sx + kv * .93, harteet + ph * .05]]));
    L.k3.setAttribute('points', pts([[sx - kv * .82, harteet - kv * .42], [sx, harteet], [sx + kv * .82, harteet - kv * .42]]));
    var jl = maa - lantio;
    L.j1.setAttribute('points', pts([[cx - H * .05, maa], [cx - H * .035, lantio + jl * .5], [cx, lantio], [cx + H * .035, lantio + jl * .5], [cx + H * .05, maa]]));
    L.j3.setAttribute('points', pts([[cx - H * .2, maa - 2], [cx, lantio], [cx + H * .2, maa - 2]]));
    L.k2.setAttribute('points', ''); L.j2.setAttribute('points', '');
    // mittaviiva pituudelle
    var mx = X0 - 18;
    mv.setAttribute('x1', mx); mv.setAttribute('x2', mx); mv.setAttribute('y1', maa - H); mv.setAttribute('y2', maa);
    mv1.setAttribute('x1', mx - 5); mv1.setAttribute('x2', mx + 5); mv1.setAttribute('y1', maa - H); mv1.setAttribute('y2', maa - H);
    mv2.setAttribute('x1', mx - 5); mv2.setAttribute('x2', mx + 5); mv2.setAttribute('y1', maa); mv2.setAttribute('y2', maa);
    mt.setAttribute('x', mx - 8); mt.setAttribute('y', (maa - H / 2 + 4).toFixed(1)); mt.textContent = Math.round(m.h) + ' CM';
    ymp.style.opacity = (0.35 + 0.65 * Math.min(1, (ika - 3) / 15)).toFixed(2);
    var ik = Math.round(ika);
    if (ik !== edIka) {
      edIka = ik; lIka.textContent = ik;
      var t = tarve(ik, m);
      if (t) { lK.textContent = t.k.toLocaleString('fi-FI'); lP.textContent = t.p; lF.textContent = t.f; }
    }
  }
  function pos() { var r = head.getBoundingClientRect(), mx = Math.max(1, Math.min(head.offsetHeight, w.innerHeight) * .75); return Math.min(1, Math.max(0, -r.top / mx)); } // kasvaa, kun kansi vierii pois – ei tarttuvaa tyhjää näkymää
  function aseta() { var p = vahenna ? 0.35 : pos(); piirra(p); head.classList.toggle('eh-loppu', p > .98); }
  if (d.readyState === 'complete') aseta(); else w.addEventListener('load', aseta);
  aseta();
  if (!vahenna) w.addEventListener('scroll', function () { w.requestAnimationFrame(aseta); }, { passive: true });
})();
/* Tällä sivulla: luettelo näyttää, mitä osiota luet */
(function () {
  'use strict';
  var nav = document.querySelector('.as-sivulla'); if (!nav || !('IntersectionObserver' in window)) return;
  var linkit = {}, nyt = null;
  nav.querySelectorAll('a[href^="#"]').forEach(function (a) { linkit[a.getAttribute('href').slice(1)] = a; });
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      if (!e.isIntersecting) return;
      var a = linkit[e.target.id]; if (!a || a === nyt) return;
      if (nyt) nyt.classList.remove('nyt');
      a.classList.add('nyt'); nyt = a;
      var ol = a.closest('ol'); if (ol) { var y = a.offsetTop - ol.offsetTop; if (y < ol.scrollTop || y > ol.scrollTop + ol.clientHeight - 30) ol.scrollTop = y - 40; }
    });
  }, { rootMargin: '-90px 0px -70% 0px' });
  Object.keys(linkit).forEach(function (id) { var h = document.getElementById(id); if (h) io.observe(h); });
})();
