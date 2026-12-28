/* Generoitu (tyokalut/rakenna.mjs). Älä muokkaa käsin. */
const $=s=>document.querySelector(s);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const R1=x=>Math.round(x);
const r1=x=>(Math.round(x*10)/10).toString().replace('.',',');
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const KEY='vitruvius-v1';
function bmr(p){const W=+p.w,H=+p.h,A=+p.a,m=p.sex==='m';
  if(A<18){const T=m?[[3,59.512,-30.4],[10,22.706,504.3],[18,17.686,658.2]]:[[3,58.317,-31.1],[10,20.315,485.9],[18,13.384,692.6]];const row=T.find(t=>A<t[0]);return row[1]*W+row[2]}
  return 10*W+6.25*H-5*A+(m?5:-161)};
const FREE_PAL=1.4;
const WORK=[
 ['ei','Ei työssä: eläkkeellä, opiskelija, kotona tai työtön','lasketaan arjen mukaan; liikunta ja askeleet lisätään vapaa-ajan kohdassa',FREE_PAL,0],
 ['tkevyt','Tosi kevyt: istumatyö, lähes ei liikettä','toimisto- ja etätyö, kuljettaja, valvomo, puhelin- tai asiakaspalvelu istuen',1.4,1500],
 ['kevyt','Kevyt: istumatyö, jonkin verran kävelyä tai seisomista','opettaja, laboratorio, toimisto, jossa liikutaan paljon, kevyt huolto- tai korjaustyö',1.6,4000],
 ['raskas','Raskas: seisova ja liikkuva työ, nostelua','hoitotyö, kauppa, varasto, siivous, keittiö ja ravintola, posti, kampaaja',1.85,9000],
 ['traskas','Tosi raskas: jatkuvaa raskasta ruumiillista työtä','rakennus, raudoitus, muuraus, metsätyö, maatalous, kantaminen ja kaivaminen',2.2,10000]];
const WORKOLD={istuva:'tkevyt',seisova:'raskas',fyysinen:'traskas'};
const workOf=a=>{const k=a&&a.work;return WORK.find(w=>w[0]===(WORKOLD[k]||k))||WORK[1]};
function workCalc(p){const a=p.act||{};
  if(+p.a<18)return {kid:true,L:null,days:0,hrs:0,dayPal:FREE_PAL+0.1,base:FREE_PAL+0.1,steps:0};   // koululaisilla välitunnit ja koulumatkat
  const L=workOf(a),days=L[0]==='ei'?0:clamp(a.days==null||a.days===''?5:+a.days||0,0,7),hrs=clamp(a.hrs==null||a.hrs===''?8:+a.hrs||0,0,16),f=hrs/8;
  const dayPal=FREE_PAL+(L[3]-FREE_PAL)*f;                 // pidempi tai lyhyempi vuoro skaalaa työn osuuden
  return {kid:false,L,days,hrs,dayPal,base:(days*dayPal+(7-days)*FREE_PAL)/7,steps:L[4]*f*days/7}};
const LAJIT=[
 ['kavely','Reipas kävely',4.3,'kest',110],['kavely_k','Rauhallinen kävely, koiran ulkoilutus',3.0,'arki',100],['metsa','Marjastus, sienestys, metsässä liikkuminen',3.8,'arki',70],
 ['holkka','Hölkkä (noin 8 km/h)',8.3,'kest',155],['juoksu','Juoksu (noin 10 km/h)',9.3,'kest',165],['juoksu_k','Kova juoksu tai juoksuintervallit (12+ km/h)',11.8,'kest',175],
 ['pyora','Pyöräily, rauhallinen tai työmatka',5.8,'kest',0],['pyora_r','Pyöräily reipas, maastopyöräily tai spinning',9.0,'kest',0],
 ['uinti','Uinti, rauhallinen',5.8,'kest',0],['uinti_r','Uinti, reipas',9.8,'kest',0],['hiihto','Hiihto, rauhallinen',6.8,'kest',0],['hiihto_r','Hiihto, reipas',9.0,'kest',0],
 ['sali','Kuntosali, perinteinen (8–15 toistoa, palautukset)',3.5,'voima',0],['sali_r','Kuntosali, raskaat perusliikkeet (kyykky, maastaveto, penkki)',5.0,'voima',0],
 ['sali_piiri','Kuntosali, kiertoharjoittelu tai supersarjat',5.8,'molemmat',0],['kehonpaino','Kehonpainoharjoittelu (punnerrukset, kyykyt, leuanveto)',3.0,'voima',0],
 ['kehonpaino_r','Kehonpainotreeni kuntopiirinä, ilman taukoja',6.0,'molemmat',0],['hiit','HIIT, crossfit tai kova kuntopiiri',8.0,'molemmat',60],
 ['futis','Jalkapallo, harjoitus tai harrastusmatsi',7.0,'kest',90],['futis_p','Jalkapallo, kilpaottelu',9.5,'kest',100],
 ['sahly','Salibandy tai sähly',8.0,'kest',90],['kiekko','Jääkiekko tai luistelu',8.0,'kest',0],['kori','Koripallo',6.5,'kest',90],['lentis','Lentopallo',4.0,'kest',50],
 ['maila','Tennis, sulkapallo tai padel',6.5,'kest',70],['tanssi','Tanssi tai aerobic',5.5,'kest',100],['kamppailu','Kamppailulajit tai nyrkkeily',7.5,'molemmat',40],
 ['jooga','Jooga, pilates tai venyttely',2.5,'liikk',0],['piha','Piha-, metsä- tai lumityöt',4.5,'arki',40]];
const LAJI=Object.fromEntries(LAJIT.map(x=>[x[0],x]));
function actList(a){if(!a)return [];if(a.list)return a.list.filter(x=>LAJI[x.id]);const l=[];   // vanha muoto: voima/kevyt/raskas minuutit
  if(+a.str)l.push({id:'sali',n:1,min:+a.str});if(+a.easy)l.push({id:'kavely',n:1,min:+a.easy});if(+a.hard)l.push({id:'juoksu',n:1,min:+a.hard});return l};
function actCalc(p){const a=p.act,B=bmr(p),W=+p.w,rmrH=B/24,list=actList(a);let wk=0,stW=0,str=0,mod=0,vig=0;
  const rows=list.map(x=>{const L=LAJI[x.id],mins=(+x.n||0)*(+x.min||0),kcal=(L[2]-1)*rmrH*mins/60;wk+=kcal;stW+=mins*L[4];
    if(L[3]==='voima'||L[3]==='molemmat')str+=mins;if(L[3]==='kest'||L[3]==='molemmat'){if(L[2]>=6)vig+=mins;else mod+=mins}
    return {L,mins,kcal}});
  // Ei kaksinkertaista laskentaa: älykellon askelista vähennetään treenien askeleet (lasketaan lajina) ja koko päivän askelista
  // työvuoron arvioidut askeleet (sisältyvät työn tasoon). Jos askeleet on kirjattu ilman työaikaa (wst=false), työn askeleita ei vähennetä.
  const w=workCalc(p),wSt=a.wst===false?0:w.steps,stepsIn=+a.steps||0,stepsWalk=Math.max(0,(a.incl?stepsIn-stW/7:stepsIn)-wSt);
  const stepK=Math.max(0,stepsWalk-5000)/1000*0.38*W;                               // kävely ≈ 0,5 kcal/kg/km, ≈ 1300 askelta/km, 5 000 askelta sisältyy perustasoon
  const pal=Math.round(clamp(w.base+(stepK+wk/7)/B,1.3,2.5)*100)/100;
  return {pal,rows,wk:Math.round(wk),day:Math.round(wk/7),stepK:Math.round(stepK),stepsWalk:Math.round(stepsWalk),
    stepsAll:Math.round((a.incl?stepsIn:stepsIn+stW/7)+(a.wst===false?w.steps:0)),str,mod,vig,B,w,
    // erittely kcal/vrk: lepokulutus + kevyt arki (ruoansulatus ja noin 5 000 askelta) + työ (tai koulu) + vapaa-ajan liikunta
    arkiK:Math.round(B*(FREE_PAL-1)),workK:Math.round(B*(w.base-FREE_PAL)),freeK:Math.round(stepK+wk/7),tot:Math.round(B*pal)}};
function palFrom(p){return p.act?actCalc(p).pal:+p.pal};
const palOf=p=>p.act?palFrom(p):+p.pal;
function protK(A,str,pal,goal){return A>=18?(str>=60?(goal==='recomp'?2.0:goal==='lose'||goal==='gain'?1.8:1.6):(pal>=1.75||goal==='lose'||goal==='gain'||goal==='recomp')?1.4:A>=65?1.2:1.1):(A>=14&&str>=60?1.4:1.0)};
const GOALS=[['keep','Terveellinen ylläpito','Paino pysyy ennallaan. Ruoka on puhdasta, ravinteikasta ja ilman ultraprosessoituja tuotteita.'],
 ['lose','Laihdutus','Rasva vähenee valitsemallasi tahdilla. Runsas proteiini auttaa säilyttämään lihakset.'],
 ['gain','Lihasmassan kasvatus','Pieni energiaylijäämä ja runsaasti proteiinia. Vaatii voimaharjoittelua, muuten ylijäämä menee rasvaksi.'],
 ['recomp','Kehonkoostumus','Rasvaa pois ja lihasta tilalle: pieni vaje, paljon proteiinia ja voimaharjoittelua. Paino muuttuu hitaasti, joten seuraa tulosta vyötärönympäryksestä.']];
function goalCalc(p,k,B){const A=+p.a,g=A>=18&&!p.preg?(p.goal||'keep'):'keep',bmi=+p.w/((+p.h/100)**2),floor=Math.max(B,p.sex==='m'?1500:1200);
  if(g==='lose'){let pc=+p.pace||0.5;if(pc>0.75&&!(bmi>=30))pc=0.75;if(A>=70)pc=Math.min(pc,0.5);
    const want=pc*7700/7,kk=Math.max(k-Math.min(want,k*0.3),Math.min(k,floor));return {g,k:kk,want:pc,pace:(k-kk)*7/7700,lim:kk>k-want+5}}
  if(g==='gain')return {g,k:k+clamp(k*0.1,200,400),pace:0};
  if(g==='recomp'){const kk=k-Math.min(k*(bmi>=25?0.1:0.05),400);return {g,k:kk,pace:(k-kk)*7/7700}}
  return {g,k,pace:0}};
function targets0(p,full){const A=+p.a,adult=A>=18,B=bmr(p),tot=Math.round(B*palOf(p)/10)*10,G=adult?goalCalc(p,B*palOf(p),B):null;let k=G?G.k:B*palOf(p);k=Math.round(k/10)*10;
  const h=full||typeof homeFrac!=='function'?1:homeFrac(p);   // laskurit-sivulla ei ole ruokalistaa: aina koko päivä
  const str=p.act?actCalc(p).str:0,pal=palOf(p);
  // Proteiini: voimaharjoittelu 1,6 g/kg (laihduttaessa 1,8 g/kg lihasmassan säilyttämiseksi, ks. Morton ym. 2018, Helms ym. 2014), aktiiviset ja laihduttajat 1,4, yli 65-vuotiaat vähintään 1,2 (lihasmassan säilyminen)
  const pk=protK(A,str,pal,G?G.g:'keep');
  // Proteiinia enintään 30 % energiasta: pienellä energiamäärällä g/kg-tavoite veisi muuten tilan hiilihydraateilta ja nostaisi rasvan
  // yli 40 E%:n (pohjoismaiset ravitsemussuositukset 2023: proteiinia 10–20 E%, laihdutusruokavalioissa tutkittu enintään noin 30 E%).
  const pg=Math.min(pk*p.w,0.30*k/4);
  const base=p.sex==='m'?35:25;
  return {tot,gc:G,pk,k:Math.round(k*h/10)*10,prot:Math.round(pg*h),fib:Math.round((adult?base:Math.min(base,Math.round(k*4.184/1000*3)))*h),bmi:adult?p.w/((p.h/100)**2):null}};
function targets(p,full){const M=typeof MEMO!=='undefined'&&MEMO;if(M){const c=M.tg.get(p);if(c&&c[full?1:0])return c[full?1:0]}
  const r=targets0(p,full);if(M){const c=M.tg.get(p)||[];c[full?1:0]=r;M.tg.set(p,c)}return r};
const OW_SRC='<a href="https://www.julkari.fi/handle/10024/136223" target="_blank" rel="noopener">THL: FinTerveys 2017</a> · <a href="https://repo.thl.fi/sites/tervesuomi/ilmioraportit_2023/lihavuus.html" target="_blank" rel="noopener">THL: Terve Suomi 2023, lihavuus</a> · <a href="https://www.kaypahoito.fi/hoi50124" target="_blank" rel="noopener">Käypä hoito: Lihavuus (aikuiset)</a>';
const SLOTS=[['aamupala','Aamupala','aamu',.21],['lounas','Lounas','paa',.29],['valipala','Välipala','vali',.13],['paivallinen','Päivällinen','paa',.30],['iltapala','Iltapala','vali',.07]];
const ING={"broileri":{"n":"Broilerin rintafilee (maustamaton)","p":22.4},"jauheliha":{"n":"Naudan jauheliha 10 %","p":20.8},"lohi":{"n":"Lohi (tarjous / pakaste)","p":18.7},"muna":{"n":"Kananmuna","p":12.6},"raejuusto":{"n":"Raejuusto (ilman säilöntäainetta)","p":15.8},"maito":{"n":"Rasvaton maito (D-vitaminoitu)","p":3.06}};
/* Laskurit (laskurit.html): BMI, vyötärö–pituussuhde, energia ja proteiini.
   Rakennusvaihe lisää eteen generaattorin kaavat (bmr, workCalc, actCalc, protK, targets…) index.html:stä, joten luvut ovat samat kuin ruokalistassa. */
const S={fam:[]};try{const x=JSON.parse(localStorage.getItem(KEY));if(x&&Array.isArray(x.fam))S.fam=x.fam}catch(e){}
/* ---------- laskurit: BMI, vyötärö–pituussuhde, energia ja proteiini (samat kaavat kuin generaattorissa) ---------- */
function renderCalc(){const sel=$('#lFam');if(!sel)return;const v=sel.value;
  sel.innerHTML='<option value="">– syötä itse –</option>'+S.fam.map((p,i)=>`<option value="${i}">${esc(p.name)}</option>`).join('');sel.value=v;calc()}
function calcFill(){const p=S.fam[$('#lFam').value];if(!p)return;
  $('#lSex').value=p.sex;$('#lWa').value='';$('#lA').value=p.a;$('#lW').value=p.w;$('#lH').value=p.h;$('#lGoal').value=p.goal||'keep';$('#lPace').value=String(+p.pace||0.5);
  // työ ja vapaa-aika jäsenen tiedoista; vapaa-ajan liikunta valitaan lähimmäksi lasketun PAL-lisän mukaan
  let fr;if(p.act){const c=actCalc(p),w=c.w;$('#lWork').value=w.kid?'tkevyt':w.L[0];$('#lDays').value=w.kid?5:w.days;$('#lHrs').value=w.kid?8:w.hrs;fr=c.pal-w.base}
  else{$('#lWork').value='tkevyt';$('#lDays').value=5;$('#lHrs').value=8;fr=+p.pal-FREE_PAL}
  const o=[...$('#lFree').options].map(x=>+x.value);$('#lFree').value=String(o.reduce((b,x)=>Math.abs(x-fr)<Math.abs(b-fr)?x:b,o[0]));
  $('#lStr').checked=!!(p.act&&actCalc(p).str>=60);calc()}
function calc(){const box=$('#lRes');if(!box)return;
  const sex=$('#lSex').value,A=+$('#lA').value,W=+$('#lW').value,H=+$('#lH').value,Wa=+$('#lWa').value,goal=$('#lGoal').value,str=$('#lStr').checked?60:0;
  // PAL: työ (alle 18-v. koulu) painotettuna työ- ja vapaapäivillä + vapaa-ajan liikunta (1 h/vk noin 6 MET:n liikuntaa ≈ +0,03)
  const kidL=A<18,ei=$('#lWork').value==='ei';$('#lWork').disabled=kidL;$('#lDays').disabled=kidL||ei;$('#lHrs').disabled=kidL||ei;
  const wc=workCalc({a:A,act:{work:$('#lWork').value,days:$('#lDays').value,hrs:$('#lHrs').value}}),frP=+$('#lFree').value,pal=Math.round(clamp(wc.base+frP,1.3,2.5)*100)/100;
  if(A>0&&A<3){box.innerHTML='<div class="lcard"><p class="muted">Laskurit on tarkoitettu 3 vuotta täyttäneille. Alle 3-vuotiaan ruokailusta: neuvolan suositukset ja <a href="vauvan-soseet.html">itse tehdyt vauvansoseet</a>.</p></div>';return}
  if(!(A>=3&&W>=8&&H>=70)){box.innerHTML='<div class="lcard"><p class="muted">Täytä ikä, paino ja pituus.</p></div>';return}
  {const pw=$('#lPaceW');if(pw)pw.hidden=!(A>=18&&goal==='lose')}
  const adult=A>=18,p={sex,a:A,w:W,h:H,pal,goal:adult?goal:'keep',pace:+$('#lPace').value||0.5},B=bmr(p),T=targets(p),tot=Math.round(B*pal/10)*10,pk=protK(A,str,pal,p.goal),prot=Math.round(pk*W),m=(H/100)**2,bmi=W/m;
  // 1. BMI
  let c1;if(adult){const cat=bmi<18.5?['Alipaino','w']:bmi<25?['Normaali','']:bmi<30?['Lievä ylipaino','w']:bmi<35?['Merkittävä ylipaino','b']:['Vaikea ylipaino','b'];
    const x=Math.max(0,Math.min(100,(bmi-15)/25*100));
    c1=`<div class="lcard"><h3>Painoindeksi (BMI)</h3><div class="big">${r1(bmi)}</div><span class="tag ${cat[1]}">${cat[0]}</span><div class="scale"><i style="left:${x}%"></i></div>
      <p class="muted" style="font-size:.85rem">18,5 · 25 · 30</p><p>Pituudellesi normaalipainon alue on <b>${R1(18.5*m)}–${R1(24.9*m)} kg</b>.</p><p class="muted">BMI ei erota lihasta rasvasta. Lihaksikkaalla se voi näyttää ylipainoa, vaikka rasvaa ei olisi liikaa. Vyötärö kertoo enemmän.</p>${bmi>=25?`<p style="font-size:.9rem">${bmi>=30?'Lihavuutta (BMI vähintään 30) on THL:n Terve Suomi 2023 -tutkimuksessa 27 %:lla miehistä ja 30 %:lla naisista.':'Vähintään ylipainoisia (BMI vähintään 25) on THL:n FinTerveys 2017 -tutkimuksessa 72 % yli 30-vuotiaista miehistä ja 63 % naisista.'} Liikapaino lisää tyypin 2 diabeteksen, kohonneen verenpaineen, sydän- ja verisuonitautien ja nivelrikon riskiä.${goal==='keep'?' Jos vyötärökin on koholla, valitse tavoitteeksi <b>Laihdutus</b>.':''}${bmi>=30?' <b>Suositus:</b> keskustele terveyskeskuksessa tai työterveydessä.':''}</p><p class="muted" style="font-size:.8rem">${OW_SRC}</p>`:''}</div>`}
  else c1=`<div class="lcard"><h3>Painoindeksi (BMI)</h3><div class="big">${r1(bmi)}</div><span class="tag w">Lapsi tai nuori</span><p>Aikuisten BMI-rajat eivät sovi alle 18-vuotiaille, koska kehon mittasuhteet muuttuvat kasvaessa. Lapsen painoa arvioidaan iän ja sukupuolen mukaisella kasvukäyrällä (ISO-BMI), jonka saat neuvolasta tai kouluterveydenhoitajalta.</p></div>`;
  // 2. Vyötärö–pituussuhde
  let c2;if(Wa>0){const q=Wa/H,cat=q<0.5?['Hyvä','']:q<0.6?['Kohonnut','w']:['Korkea','b'];
    c2=`<div class="lcard"><h3>Vyötärö–pituussuhde</h3><div class="big">${String(Math.round(q*100)/100).replace('.',',')}</div><span class="tag ${cat[1]}">${cat[0]}</span>
      <p>Nyrkkisääntö: <b>vyötärö alle puolet pituudesta</b>, eli sinulla alle ${R1(H/2)} cm.</p><p class="muted">Suhde kertoo vatsaontelon rasvasta, joka on yhteydessä tyypin 2 diabetekseen ja sydänsairauksiin. Se on parempi mittari kuin BMI, ja sama raja sopii aikuisille ja yli 5-vuotiaille lapsille.</p></div>`}
  else c2=`<div class="lcard"><h3>Vyötärö–pituussuhde</h3><div class="big">–</div><p>Mittaa vyötärö mittanauhalla napan kohdalta rennosti uloshengityksen jälkeen ja kirjoita se yllä olevaan kenttään.</p><p>Nyrkkisääntö: <b>vyötärö alle puolet pituudesta</b>, eli sinulla alle ${R1(H/2)} cm.</p></div>`;
  // 3. Energia
  const meals=SLOTS.map(([k,n,,sh])=>`<tr><td>${n}</td><td>${R1(T.k*sh/10)*10} kcal</td></tr>`).join('');
  const c3=`<div class="lcard"><h3>Energiantarve</h3><div class="big">${T.k}<small>kcal / pv</small></div>
    <table><tr><td>Lepokulutus (perusaineenvaihdunta)</td><td>${R1(B/10)*10} kcal</td></tr><tr><td>Kevyt arki</td><td>${R1(B*(FREE_PAL-1)/10)*10} kcal</td></tr><tr><td>${kidL?'Koulupäivä':'Työ'+(ei?' (ei työssä)':` (${r1(wc.days)} pv/vk × ${r1(wc.hrs)} h)`)}</td><td>${wc.base>FREE_PAL?'+':''}${R1(B*(wc.base-FREE_PAL)/10)*10} kcal</td></tr><tr><td>Vapaa-ajan liikunta</td><td>+${R1(B*frP/10)*10} kcal</td></tr><tr><td><b>Kokonaiskulutus</b> · PAL ${String(pal).replace('.',',')}</td><td><b>${tot} kcal</b></td></tr>${adult&&goal!=='keep'?`<tr><td>${GOALS.find(g=>g[0]===goal)[1]}${T.gc&&T.gc.g==='lose'?` (noin ${r1(T.gc.pace)} kg viikossa)`:''}</td><td>${T.k} kcal</td></tr>`:''}<tr><td>Kuitua vähintään</td><td>${T.fib} g</td></tr></table>
    <p class="muted" style="margin-top:.6rem">Jaettuna viidelle aterialle:</p><table>${meals}</table></div>`;
  // 4. Proteiini
  const why=adult?(str>=60?'voimaharjoittelu':pal>=1.75?'aktiivinen liikkuja':goal==='lose'||goal==='recomp'||goal==='gain'?({lose:'laihdutus (lihakset säilyvät)',recomp:'kehonkoostumus',gain:'lihasmassan kasvatus'})[goal]:A>=65?'yli 65-vuotias (lihasmassa)':'perustarve varmuusmarginaalilla'):(A>=14&&str>=60?'nuori, voimaharjoittelu':'lapsi tai nuori');
  const ex=[['broileri',100,'Broilerifilee 100 g'],['jauheliha',100,'Jauheliha 100 g'],['lohi',100,'Lohi 100 g'],['muna',120,'2 kananmunaa'],['raejuusto',100,'Raejuusto 100 g'],['maito',200,'Maito 2 dl']];
  const c4=`<div class="lcard"><h3>Proteiinin tarve</h3><div class="big">${prot}<small>g / pv</small></div><span class="tag">${r1(pk)} g / kg · ${why}</span>
    <p>Pääaterioille noin <b>${R1(prot*0.3)} g</b> kumpaankin, aamupalaan noin ${R1(prot*0.21)} g ja loput väli- ja iltapaloihin.</p>
    <table>${ex.map(([id,g,n])=>`<tr><td>${n}</td><td>${r1(ING[id].p*g/100)} g</td></tr>`).join('')}</table></div>`;
  box.innerHTML=c1+c2+c3+c4}
['lSex','lA','lW','lH','lWa','lWork','lDays','lHrs','lFree','lGoal','lPace','lStr'].forEach(id=>{const e=document.getElementById(id);if(e)e.addEventListener('input',calc)});
{const e=document.getElementById('lFam');if(e)e.addEventListener('change',calcFill)}
renderCalc();
