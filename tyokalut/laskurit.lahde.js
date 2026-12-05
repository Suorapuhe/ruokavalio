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
