// Reseptisivun "Taloutesi mukaan" -laskuri. Lukee Perhe-välilehdellä tallennetut tiedot tämän selaimen localStoragesta
// (avain KEY). Mitään ei lähetetä minnekään. Annos skaalataan kuten generaattorissa: henkilön koko päivän energiantarve
// × aterian osuus päivästä / perusannoksen energia, rajattuna välille 0,35–2,6.
var S=null;   // mealKeys(), slots() ja share() lukevat tätä kuten generaattorissa
(function(){
  const box=document.getElementById('talous');if(!box)return;
  const R=JSON.parse(box.dataset.r);
  try{S=JSON.parse(localStorage.getItem(KEY))}catch(e){S=null}
  const fam=S&&Array.isArray(S.fam)?S.fam.filter(p=>+p.w>0&&+p.h>0&&p.a!==''):[];
  const eur=x=>x.toFixed(2).replace('.',',')+' €';
  const g1=x=>x>=1000?(Math.round(x/100)/10).toString().replace('.',',')+' kg':R1(x)+' g';
  if(!fam.length){
    box.innerHTML=`<h2>Laske taloutesi mukaan</h2><p>Lisää taloutesi <a href="../#perhe">Perhe-välilehdellä</a>, niin näet tämän reseptin määrät ja hinnan juuri teidän perheellenne: annos lasketaan jokaiselle erikseen iän, painon, pituuden, työn ja liikunnan mukaan.</p><p class="muted">Tietoja ei tallenneta minnekään muualle kuin sinun selaimeesi.</p><p><a class="btn" href="../#perhe">Lisää taloutesi →</a></p>`;
    return}
  // Aterian osuus päivästä käyttäjän valitsemilla aterioilla (sama taulukko kuin generaattorissa)
  S.opt=S.opt||{};const keys=mealKeys();
  const pick=R.t==='aamu'?['aamupala','valipala','lounas']:R.t==='vali'?['valipala','iltapala','aamupala']:['paivallinen','lounas'];
  const key=pick.find(k=>keys.includes(k))||keys[0],sh=share(key);
  // Lounas muualla (koulu, päiväkoti, työ): kotiaterioiden kuuluu kattaa vain loput päivästä, kuten generaattorissa
  const out=S.opt.muualla!==false&&!keys.includes('lounas'),hf=out?1-0.29:1;
  const cap=(id,g)=>PCAP[id]||GCAP[g]||0;
  const own=id=>S.prices&&S.prices[id]>0?+S.prices[id]:null;
  // Henkilön annos: energian mukaan skaalattu, ja jokainen raaka-aine rajattu järkevään enimmäismäärään (sama raja kuin ruokalistassa)
  const rows=fam.map(p=>{const t=targets(p,1),f=clamp(t.k*hf*sh/R.k,0.35,2.6),cs=clamp(t.k/2400,0.5,1.15)*Math.max(1,sh*hf/0.35);
    const g=R.i.map(([id,,g0,,,gr])=>{const c=cap(id,gr)*cs;return c?Math.min(g0*f,c):g0*f});
    // liha ja kala lämpimällä aterialla enintään aterian proteiinitavoitteen verran (sama raja kuin ruokalistassa)
    if(R.t==='paa'){const m=R.i.map(x=>x[5]==='liha'||x[5]==='kala'),pm=g.reduce((a,x,j)=>a+(m[j]?x*R.i[j][7]/100:0),0),ap=Math.max(targets(p).prot*hf*sh,14*cs);if(pm>ap)g.forEach((x,j)=>{if(m[j])g[j]=x*ap/pm})}
    return {p,g,k:g.reduce((a,x,j)=>a+x*R.i[j][6]/100,0)}});
  let cost=0;const items=R.i.map(([id,n,,e,b],j)=>{const gg=rows.reduce((a,x)=>a+x.g[j],0),pe=own(id)!=null?own(id):e;cost+=gg*pe*b/1000;return [n,gg,gg*b,b>1]});
  box.innerHTML=`<h2>Taloutesi mukaan: ${fam.length} ${fam.length===1?'henkilö':'henkilöä'}</h2>
  <p class="muted">Laskettu Perhe-välilehden tietojen mukaan ${({aamupala:'aamupalaksi',lounas:'lounaaksi',valipala:'välipalaksi',paivallinen:'päivälliseksi',iltapala:'iltapalaksi'})[key]}.${out?' Lounas syödään muualla, joten kotiaterioilla katetaan loput päivästä.':''} Tiedot ovat vain tässä selaimessa.</p>
  <div class="row" style="align-items:start"><div><h3>Annokset</h3><ul class="plist">${rows.map(x=>`<li><span>${esc(x.p.name||'Henkilö')}</span><b>${R1(x.k)} kcal</b></li>`).join('')}</ul></div>
  <div><h3>Kokkaa koko taloudelle</h3><ul class="plist">${items.map(([n,g,gb,w])=>`<li><span>${esc(n)}</span><b>${g1(g)}${w?` <span class="muted">(osta ${g1(gb)})</span>`:''}</b></li>`).join('')}</ul></div></div>
  <div class="psum"><span><b>Hinta koko taloudelle noin ${eur(cost)}</b></span><span>noin ${eur(cost/fam.length)} / henkilö</span>${S.prices&&Object.keys(S.prices).length?'<span>omat kilohintasi mukana</span>':''}</div>
  <p class="muted">Ruokalistassa annokseen voidaan vielä lisätä leipää tai perunaa ja proteiinilisä, ja hinnassa on mukana sesongin vaihtelu, joten luvut voivat poiketa hieman. <a href="../#perhe">Muokkaa taloutta →</a></p>`;
})();
