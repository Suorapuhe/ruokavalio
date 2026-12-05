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
const SLOTS=[['aamupala','Aamupala','aamu',.21],['lounas','Lounas','paa',.29],['valipala','Välipala','vali',.13],['paivallinen','Päivällinen','paa',.30],['iltapala','Iltapala','vali',.07]];
const MEAL_PRESETS={'3':'aamupala,lounas,paivallinen','4':'aamupala,lounas,valipala,paivallinen','5':'aamupala,lounas,valipala,paivallinen,iltapala'};
const isMain=k=>k==='lounas'||k==='paivallinen';
function mealKeys(){let m=String(S.opt.meals||'5');if(MEAL_PRESETS[m])m=MEAL_PRESETS[m];
  let k=SLOTS.map(s=>s[0]).filter(x=>m.split(',').includes(x));
  if(!k.some(isMain))k=SLOTS.map(s=>s[0]).filter(x=>k.includes(x)||x==='paivallinen');   // vähintään yksi lämmin ruoka
  if(k.length<2)k=MEAL_PRESETS['3'].split(',');
  return k};
const slots=()=>{const k=mealKeys(),one=k.filter(isMain).length===1;
  return SLOTS.filter(s=>k.includes(s[0])).map(s=>{s=[...s];if(one&&s[2]==='paa')s[1]='Lämmin ruoka';if(s[0]==='iltapala'&&!k.includes('valipala'))s[3]=.13;return s})};
const skipLunch=(p,key)=>key==='lounas'&&!!(p&&p.lm)&&mealKeys().includes('lounas');
function share(key,p){const L=slots().filter(s=>!skipLunch(p,s[0])),tot=L.reduce((a,s)=>a+s[3],0);if(skipLunch(p,key))return 0;const s=L.find(s=>s[0]===key)||SLOTS.find(s=>s[0]===key);return s[3]/tot};
const PCAP={piima:300,maito:300,jogurtti:300,viili:300,kerma:60,rahka:200,raejuusto:200,ruisleipa:70,kaura:100,ohra:100,
  omena:300,paaryna:340,banaani:240,appelsiini:260,mustikka:200,puolukka:150,mansikka:250,herukka:150,vadelma:200,voi:25,juusto:60,muna:180,
  peruna:250,porkkana:150,lanttu:150,punajuuri:150,sipuli:80,valkosipuli:10,kaali:200,punakaali:150,hapankaali:150,ruusukaali:150,parsakaali:200,kukkakaali:200,lehtikaali:100,
  tomaatti:200,tomaattimurska:200,kurkku:150,suolakurkku:60,paprika:150,kesakurpitsa:200,myskikurpitsa:200,pakvih:200,pinaatti:150,nokkonen:100,herkkusieni:150,kanttarelli:150,tilli:10,purjo:100,retiisi:80,salaatti:100,
  makkara:150,maksa:150,kylki:120,savulohi:120,tonnikala:120,
  riisi:90,pasta:110,ohraryyni:90,tattari:90,kvinoa:90,hirssi:80,speltti:90,manna:60,neljavilja:80,ruisjauho:40,spelttijauho:60,perunajauho:10,
  pakherne:100,kidney:150,mustapapu:150,kikherne:150,luumu:150,viinirypale:150,vesimeloni:300,kiivi:200};
const GCAP={kasvis:200,liha:200,kala:200,hedelma:200,vilja:90,palko:90,maito:300,muna:180,rasva:25,siemen:60};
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
