/* Etikettitarkistin ja E-koodihakemiston suodatin (e-koodit.html).
   Rakennusvaihe lisää eteen datan (EDB, SRC, ESRC, ENAMES) ja apufunktiot index.html:stä. */
/* ---------- etikettitarkistin ---------- */
const BAD=[[/rypsi|rapsi/i,'Rypsi- tai rapsiöljy (omalla listallasi vältettävä)'],[/\bvoi(ta|rasva)?\b(?!\s+sisältää)/i,'Voi'],[/margariini|levite|kasvirasva/i,'Margariini tai kasvirasvalevite'],
  [/kookos/i,'Kookosrasva'],[/palmu/i,'Palmuöljy'],[/makkara|nakki|leikkele/i,'Makkara tai leikkele (prosessoitu liha, nitriitti)'],[/nitriitti|nitraatti/i,'Nitriitti tai nitraatti'],
  [/sokeri|siirappi|glukoosi|fruktoosi|dekstroosi|maltodekstriini|invertti/i,'Lisätty sokeri'],[/aromi/i,'Aromi (koostumus ei näy pakkauksessa)'],[/hiivauute/i,'Hiivauute (piilotettu glutamaatti)'],[/kasviproteiini.*hydrolys|hydrolysoitu/i,'Hydrolysoitu proteiini (piilotettu glutamaatti)'],
  [/vegaaninen juusto|juustokorvike/i,'Juustokorvike'],[/säilöntäaine|väriaine|emulgointiaine|stabilointiaine|sakeuttamisaine|paakkuuntumisenestoaine|arominvahvenne|happamuudensäätöaine|kiilloite|makeutusaine|hapettumisenestoaine|antioksidantti/i,'Lisäaineryhmän nimi mainittu']];
const LV={3:['flag','Vältä'],2:['flag','Kyseenalainen'],1:['','• Matala riski, mutta lisäaine']};
function checkLabel(){const t=$('#lblIn').value,strict=$('#lblStrict').checked;if(!t.trim()){$('#lblOut').innerHTML='';return}
  const out=[];let red=0,yel=0;
  BAD.forEach(([re,lab])=>{if(re.test(t)){out.push(`<li class="flag">${lab}</li>`);red++}});
  const codes=new Set([...t.matchAll(/\bE\s?-?(\d{3,4}\s?[a-e]?)\b/gi)].map(m=>'E'+m[1].replace(/\s/g,'').toUpperCase()));
  ENAMES.forEach(([re,c])=>{if(re.test(t))codes.add(c)});
  [...codes].sort((x,y)=>((EDB[y]||[0,0,2])[2])-((EDB[x]||[0,0,2])[2])).forEach(c=>{const e=EDB[c];
    if(!e){out.push(`<li class="flag"><b>${c}</b> – ei tietokannassa. Tarkista Ruokaviraston lisäaineluettelosta.</li>`);red++;return}
    const [cls,lab]=LV[e[2]];if(e[2]>=2||strict)red++;
    out.push(`<li class="${strict&&e[2]===1?'flag':cls}"><b>${c} ${esc(e[0])}</b> <span class="muted">(${esc(e[1])})</span> – ${lab}${e[3]?`<br><span class="muted">${esc(e[3])}</span>`:''}${ESRC[c]?`<br><span class="muted">Lähde: ${srcLinks(c)}</span>`:''}</li>`)});
  const n=t.split(/[,;]/).filter(x=>x.trim()).length;
  if(n>8){out.push(`<li>• Ainesosaluettelossa on ${n} ainesosaa, mikä viittaa ultraprosessoituun tuotteeseen</li>`);yel++}
  const v=red?['flag','Vältä – valitse puhdas tuote ilman näitä']:yel?['','Kohtuudella, tarkista merkityt kohdat']:['good','Puhdas valinta'];
  $('#lblOut').innerHTML=`<p class="${v[0]}" style="font-size:1.1rem">${v[1]}</p><ul>${out.join('')||'<li class="good">Ei lisäaineita eikä vältettäviä ainesosia.</li>'}</ul>`}
$('#lblBtn').onclick=checkLabel;$('#lblStrict').onchange=checkLabel;$('#lblIn').addEventListener('keydown',e=>{if(e.key==='Enter'&&(e.ctrlKey||e.metaKey))checkLabel()});
/* hakemiston suodatin: taulukko on sivulla valmiina (hakukoneet näkevät kaiken), skripti vain piilottaa rivejä */
(()=>{const q=$('#ekQ'),l=$('#ekL'),n=$('#ekN');if(!q)return;const rows=[...document.querySelectorAll('#hakemisto tr[data-lv]')];
  const f=()=>{const s=q.value.trim().toLowerCase().replace(/^e\s?-?/,'e'),lv=l.value;let c=0;
    rows.forEach(r=>{const ok=(!lv||r.dataset.lv===lv)&&(!s||r.textContent.toLowerCase().includes(s));r.hidden=!ok;if(ok)c++});
    n.textContent=c===rows.length?rows.length+' lisäainetta':c+' / '+rows.length+' lisäainetta'};
  q.addEventListener('input',f);l.addEventListener('change',f);f()})();
