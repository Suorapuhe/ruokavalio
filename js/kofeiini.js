/* Generoitu (tyokalut/rakenna.mjs). Älä muokkaa käsin. */
/* Kofeiinilaskuri (juomat.html). Ei tallenna mitään. */
(()=>{const $=s=>document.querySelector(s),R1=Math.round;
// Suodatinkahvi noin 75 mg kofeiinia desilitrassa (Ruokavirasto: 1,25 dl:n kuppi 60–135 mg, keskimäärin noin 95 mg)
const KF={kfKahvi:[95,'kahvi'],kfEnergia:[160,'energiajuoma'],kfTee:[40,'tee'],kfKola:[50,'kola']};
function renderKf(){const who=$('#kfWho').value,kid=who==='l',preg=who==='r';$('#kfPainoBox').hidden=!kid;
  const w=+$('#kfPaino').value||40;
  const dl=+(($('#kfKuppi')||{}).value)||2;KF.kfKahvi[0]=R1(76*dl);
  const mg=Object.entries(KF).reduce((a,[id,[v]])=>a+(+$('#'+id).value||0)*v,0);
  const adult=!kid,lim=preg?200:adult?400:Math.round(3*w),single=adult&&!preg?200:lim;
  const en=+$('#kfEnergia').value||0,pct=mg/lim*100;
  const [h,m]=($('#kfBed').value||'22:30').split(':').map(Number);const cut=(h*60+m-8*60+1440)%1440,cut6=(h*60+m-6*60+1440)%1440;
  const tm=x=>String(Math.floor(x/60)).padStart(2,'0')+'.'+String(x%60).padStart(2,'0');
  const msg=[];
  if(pct>100)msg.push(`<span class="flag">Raja ylittyy: ${R1(mg)} mg, kun suositeltu enimmäismäärä on ${lim} mg/pv${preg?' (raskaus tai imetys)':adult?'':' (3 mg/kg)'}.</span>`);
  else if(pct>75)msg.push(`<span style="color:var(--gold-ink);font-weight:650">Lähellä rajaa: ${R1(mg)} / ${lim} mg/pv.</span>`);
  else msg.push(`<span class="good">✓ ${R1(mg)} / ${lim} mg/pv – rajan sisällä.</span>`);
  if(en&&kid)msg.push('<span class="flag">Energiajuomia ei suositella lapsille eikä nuorille.</span>');
  if(en&&preg)msg.push('<span class="flag">Energiajuomia ei suositella raskaana oleville eikä imettäville.</span>');
  if(en*160>single)msg.push(`<span class="flag">Kerta-annos ylittää ${single} mg, jos juot tölkit kerralla.</span>`);
  {const k=+$('#kfKahvi').value||0;if(k)msg.push(`${k} × ${String(dl).replace('.',',')} dl = ${String(Math.round(k*dl*100)/100).replace('.',',')} dl kahvia, noin ${R1(k*KF.kfKahvi[0])} mg kofeiinia.`)}
  msg.push(`Viimeinen kofeiini viimeistään <b>klo ${tm(cut6)}</b>, mieluiten jo <b>klo ${tm(cut)}</b>, jos nukkumaan mennään klo ${$('#kfBed').value.replace(':','.')}.`);
  $('#kfOut').innerHTML=`<div class="bar" style="height:10px"><i style="width:${Math.min(100,pct)}%;background:${pct>100?'var(--warn)':pct>75?'var(--gold)':'var(--ok)'}"></i></div>${msg.map(x=>`<p style="margin:6px 0">${x}</p>`).join('')}`}
['#kfWho','#kfPaino','#kfKahvi','#kfKuppi','#kfEnergia','#kfTee','#kfKola','#kfBed'].forEach(id=>{const e=$(id);if(e){e.addEventListener('input',renderKf);e.addEventListener('change',renderKf)}});
renderKf()})();
