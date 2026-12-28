// Vitruvius – E-koodien omat sivut. Koodi saa oman sivun vain, kun sille on kirjoitettu tähän
// oikeaa, lähteistettyä sisältöä (ei ohuita sivuja). Etikettitarkistimen lyhyt huomio pysyy index.html:n datassa.
// Kentät: title (hakutulosotsikko, enintään 60 merkkiä), desc (140–160 merkkiä), lead (ingressi),
// html (sivun teksti), src (lähteet: [nimi, url]). Jokainen väite on tarkistettu lähteestä.

const a = (url, txt) => `<a href="${url}" target="_blank" rel="noopener">${txt}</a>`;
const EFSA_FOS = 'https://www.efsa.europa.eu/en/press/news/190612';
const EFSA_GLU = 'https://www.efsa.europa.eu/en/press/news/170712';
const EFSA_NIT = 'https://www.efsa.europa.eu/en/press/news/170615';
const EFSA_KAR = 'https://doi.org/10.2903/j.efsa.2018.5238';
const WHO_ASP = 'https://www.who.int/news/item/14-07-2023-aspartame-hazard-and-risk-assessment-results-released';
const WHO_NSS = 'https://www.who.int/news/item/15-05-2023-who-advises-not-to-use-non-sugar-sweeteners-for-weight-control-in-newly-released-guideline';
const IARC_LIHA = 'https://www.iarc.who.int/wp-content/uploads/2018/07/pr240_E.pdf';
const RV_TKO = 'https://ruokavirasto.fi/globalassets/elintarvikkeet/ohjeita-kuluttajille/turvallisen-kayton-ohjeet/turvallisenkaytonohjeet_2025.pdf';
const BMJ_EMUL = 'https://pmc.ncbi.nlm.nih.gov/articles/PMC10480690/';
const HIIRI_KAR = 'https://doi.org/10.1016/j.toxlet.2017.07.904';

export const ELONG = {
  E450: {
    title: 'E450 lisäaine (difosfaatit): onko se haitallinen?',
    lead: 'Fosfaattilisäaine, jota on leivinjauheessa, lihavalmisteissa, sulatejuustossa ja pakasteperunoissa.',
    desc: 'E450 eli difosfaatit: leivinjauheessa, makkarassa ja sulatejuustossa. EFSA:n mukaan lasten fosfaattien saanti voi ylittää turvallisen rajan.',
    src: [['EFSA 2019: fosfaattien uudelleenarviointi', EFSA_FOS]],
    html: `<h2>Mitä E450 on?</h2>
<p>E450 eli difosfaatit (pyrofosfaatit) ovat fosforihaposta valmistettuja suoloja, kuten dinatriumdifosfaatti ja tetranatriumdifosfaatti. Ne ovat synteettisiä lisäaineita, joita ruokateollisuus käyttää moneen tekniseen tehtävään.</p>
<h2>Missä E450:tä on?</h2>
<ul><li><b>Leivinjauhe ja valmiit leivonnaiset:</b> dinatriumdifosfaatti on leivinjauheen hapan osa, joka vapauttaa hiilidioksidia.</li>
<li><b>Makkarat, leikkeleet ja kinkku:</b> sitoo vettä ja parantaa lihamassan sidosta.</li>
<li><b>Sulatejuustot ja juustolevitteet:</b> sulatesuolana pitää rasvan ja veden yhdessä.</li>
<li><b>Pakasteperunatuotteet:</b> estää perunan tummumista.</li>
<li><b>Kala-, katkarapu- ja kanatuotteet:</b> pitää kosteuden ja painon.</li></ul>
<h2>Onko E450 haitallinen?</h2>
<p>EFSA arvioi fosfaattilisäaineet (E338–E341, E343 ja E450–E452) uudelleen ja asetti niille yhteisen hyväksyttävän päiväsaannin: 40 mg fosforia painokiloa kohden päivässä. Aikuiselle se on noin 2,8 grammaa. EFSA:n mukaan imeväisten, taaperoiden ja lasten fosfaattien saanti voi ylittää rajan jo tavallisella ruokavaliolla, samoin nuorten, jotka syövät paljon fosfaatteja sisältävää ruokaa. Lisäaineiden osuus kokonaissaannista on arviolta 6–30 % (${a(EFSA_FOS, 'EFSA 2019')}).</p>
<p>Raja ei koske ihmisiä, joiden munuaisten toiminta on heikentynyt kohtalaisesti tai vaikeasti. Heille runsas fosfaatin saanti on tunnettu riski.</p>
<h2>Kannattaako E450:tä välttää?</h2>
<p>Yksi E450 leivonnaisessa ei ole myrkky. Ongelma on kertymä: fosfaattia tulee samana päivänä makkarasta, sulatejuustosta, kolajuomasta (E338) ja pakasteperunoista. Mitä enemmän ultraprosessoitua ruokaa, sitä enemmän lisäfosfaattia. Siksi E450 on tässä hakemistossa kyseenalainen. Lapsiperheessä ja munuaissairaan ruokavaliossa etiketti kannattaa lukea tarkasti.</p>
<h2>Miten tunnistat E450:n etiketistä?</h2>
<p>Ainesosaluettelossa lukee "E450", "difosfaatit" tai yksittäisen suolan nimi, esimerkiksi "dinatriumdifosfaatti". Usein sen edessä on tehtävä: "nostatusaine (E450)" tai "stabilointiaine (difosfaatit)".</p>`,
  },

  E621: {
    title: 'E621 natriumglutamaatti (MSG): onko se haitallinen?',
    lead: 'Arominvahvenne, jota on liemissä, keitoissa, kastikkeissa, maustesekoituksissa ja lihavalmisteissa.',
    desc: 'E621 eli natriumglutamaatti (MSG) tekee ruoasta voimakkaamman makuista. EFSA asetti glutamaateille päiväsaannin rajan, ja osa ihmisistä ylittää sen.',
    src: [['EFSA 2017: glutamaattien uudelleenarviointi', EFSA_GLU]],
    html: `<h2>Mitä E621 on?</h2>
<p>E621 eli natriumglutamaatti (MSG) on glutamiinihapon natriumsuola. Se antaa ruoalle umamin eli lihaisen, täyteläisen maun ja saa suolaisen ruoan maistumaan voimakkaammalta. Lisäaineena käytettävä glutamaatti valmistetaan teollisesti käymällä.</p>
<h2>Missä E621:tä on?</h2>
<p>EFSA nimesi tarkistettaviksi erityisesti nämä ryhmät: liemet ja keitot, kastikkeet, mausteet ja maustesekoitukset, liha ja lihavalmisteet, leivonnaiset sekä ravintolisät. EU:n yleinen enimmäismäärä on 10 grammaa kilossa ruokaa, mutta mausteille ja suolankorvikkeille numeerista rajaa ei ole (${a(EFSA_GLU, 'EFSA 2017')}).</p>
<h2>Onko E621 haitallinen?</h2>
<p>EFSA arvioi glutamaatit (E620–E625) uudelleen vuonna 2017. Ennen sitä niille ei ollut EU:ssa numeerista päiväsaannin rajaa. EFSA asetti ryhmälle hyväksyttävän päiväsaannin: 30 mg painokiloa kohden päivässä. 70-kiloiselle aikuiselle se on 2,1 grammaa.</p>
<p>EFSA:n mukaan raja voi ylittyä kaikissa ikäryhmissä niillä, jotka syövät paljon glutamaattia sisältäviä ruokia, sekä taaperoilla ja lapsilla jo keskimääräisellä saannilla. Runsaasti altistuvilla vauvoilla, lapsilla ja nuorilla saanti voi ylittää myös määrät, joihin ihmisillä on liitetty haittoja. EFSA mainitsee esimerkkeinä päänsäryn, kohonneen verenpaineen ja kohonneen insuliinitason.</p>
<h2>Kannattaako E621:tä välttää?</h2>
<p>Yksi ateria ei ole vaarallinen. E621 on silti kyseenalainen, koska sen tehtävä on saada teollinen ruoka maistumaan paremmalta kuin sen raaka-aineet. Kun etiketissä on E621, edessäsi on lähes aina pitkälle prosessoitu tuote: liemikuutio, pussikeitto, maustesekoitus tai valmisruoka. Kotiruoassa umamin saa lihasta, tomaatista, sienistä ja juustosta ilman lisäainetta.</p>
<h2>Miten tunnistat E621:n etiketistä?</h2>
<p>Ainesosaluettelossa lukee "E621", "natriumglutamaatti", "mononatriumglutamaatti" tai "arominvahvenne (E621)". Samaan ryhmään kuuluvat myös E620 ja E622–E625.</p>`,
  },

  E951: {
    title: 'E951 aspartaami: aiheuttaako se syöpää?',
    lead: 'Keinotekoinen makeutusaine, jota on light- ja zero-juomissa, purukumeissa ja sokerittomissa tuotteissa.',
    desc: 'E951 eli aspartaami: WHO:n syöväntutkimuslaitos IARC luokitteli sen mahdollisesti syöpää aiheuttavaksi. Mitä se tarkoittaa, ja paljonko on liikaa?',
    src: [['WHO 2023: aspartaamin vaara- ja riskiarvio (IARC ja JECFA)', WHO_ASP], ['WHO 2023: ohje makeutusaineista', WHO_NSS]],
    html: `<h2>Mitä E951 on?</h2>
<p>E951 eli aspartaami on keinotekoinen makeutusaine, joka on noin 200 kertaa sokeria makeampaa. Sitä käytetään light- ja zero-juomissa, purukumeissa, makeisissa, jogurteissa ja muissa sokerittomiksi markkinoiduissa tuotteissa.</p>
<h2>Aiheuttaako aspartaami syöpää?</h2>
<p>WHO:n syöväntutkimuslaitos IARC luokitteli aspartaamin vuonna 2023 ryhmään 2B: mahdollisesti syöpää aiheuttava. Luokitus perustui rajalliseen näyttöön maksasyövästä (hepatosellulaarinen karsinooma) ihmisillä sekä rajalliseen näyttöön koe-eläimistä ja mahdollisista mekanismeista.</p>
<p>Samaan aikaan WHO:n ja FAO:n asiantuntijakomitea JECFA arvioi riskin. Sen mukaan yhteys syöpään ei ole vakuuttava, eikä hyväksyttävää päiväsaantia ollut syytä muuttaa: 0–40 mg painokiloa kohden. 70-kiloisen aikuisen pitäisi juoda yli 9–14 tölkkiä light-limsaa päivässä, jotta raja ylittyisi, jos aspartaamia ei tule muualta (${a(WHO_ASP, 'WHO 2023')}).</p>
<p>Luokka 2B kertoo, että näyttöä on, mutta se on rajallista. Se ei kerro, kuinka suuri riski on. WHO:n mukaan mahdollisia vaikutuksia pitää tutkia lisää ja paremmin.</p>
<h2>Auttavatko makeutusaineet laihtumaan?</h2>
<p>Eivät. WHO suosittelee, ettei makeutusaineita käytetä painonhallintaan eikä kansantautien ehkäisyyn. Sen katsauksen mukaan niistä ei ole pitkän aikavälin hyötyä kehon rasvan vähentämisessä. Pitkäaikainen käyttö voi lisäksi olla yhteydessä aikuisten suurempaan tyypin 2 diabeteksen, sydän- ja verisuonitautien ja kuoleman riskiin. Suositus ei koske ihmisiä, joilla on jo diabetes (${a(WHO_NSS, 'WHO 2023')}).</p>
<h2>Kannattaako E951:tä välttää?</h2>
<p>Tässä hakemistossa aspartaami on vältettävä. Syy ei ole se, että yksi tölkki olisi vaarallinen, vaan se, ettei siitä ole hyötyä: se ei laihduta, ja pitkäaikaisen käytön mahdolliset haitat ovat yhä selvittämättä. Vesi, kivennäisvesi ja maustamaton tee ratkaisevat saman ongelman ilman epävarmuutta. Fenyyliketonuriaa sairastavat eivät voi käyttää aspartaamia lainkaan.</p>
<h2>Miten tunnistat E951:n etiketistä?</h2>
<p>Ainesosaluettelossa lukee "E951" tai "aspartaami", usein muodossa "makeutusaine (aspartaami)". Aspartaamia sisältävässä tuotteessa on lisäksi merkintä "sisältää fenyylialaniinin lähteen". Sama tuote sisältää usein myös asesulfaami K:ta (E950).</p>`,
  },

  E250: {
    title: 'E250 nitriitti makkarassa: onko se haitallinen?',
    lead: 'Säilöntäaine, jota on makkaroissa, nakeissa, leikkeleissä, kinkussa ja pekonissa.',
    desc: 'E250 eli natriumnitriitti pitää makkaran punaisena ja estää botulismin. Paljonko lapsi saa syödä makkaraa ja mitä IARC sanoo prosessoidusta lihasta?',
    src: [['EFSA 2017: nitriitit ja nitraatit', EFSA_NIT], ['IARC 2015: punainen ja prosessoitu liha', IARC_LIHA], ['Ruokavirasto: turvallisen käytön ohjeet', RV_TKO]],
    html: `<h2>Mitä E250 on?</h2>
<p>E250 eli natriumnitriitti on säilöntäaine. Lihavalmisteissa se estää mikrobien kasvua, suojaa botulismia vastaan ja pitää lihan punaisena. Samaan ryhmään kuuluvat kaliumnitriitti (E249) sekä nitraatit E251 ja E252, jotka muuttuvat nitriitiksi.</p>
<h2>Missä E250:tä on?</h2>
<p>Makkaroissa, nakeissa, leikkeleissä, kinkussa, pekonissa ja muissa suolatuissa ja palvatuissa lihavalmisteissa. Nitriittiä käytetään myös joissakin kala- ja juustotuotteissa (${a(EFSA_NIT, 'EFSA 2017')}).</p>
<h2>Onko E250 haitallinen?</h2>
<p><b>Prosessoitu liha:</b> IARC luokitteli prosessoidun lihan syöpää aiheuttavaksi (ryhmä 1). Näyttö koskee paksu- ja peräsuolen syöpää: jokainen päivittäinen 50 gramman annos prosessoitua lihaa lisää riskiä 18 % (${a(IARC_LIHA, 'IARC 2015')}). Luokitus koskee prosessoitua lihaa kokonaisuutena, ei pelkkää nitriittiä.</p>
<p><b>Nitriitti itse:</b> EFSA vahvisti nitriitin hyväksyttäväksi päiväsaanniksi 0,07 mg painokiloa kohden. Lisäaineista tuleva nitriitti pysyy rajan alla muilla paitsi lapsilla, joiden ruokavaliossa on paljon lisäaineita: he voivat ylittää rajan hieman. Kun mukaan lasketaan kaikki lähteet, raja voi ylittyä vauvoilla, taaperoilla ja lapsilla jo keskimääräisellä saannilla. EFSA:n mukaan sallituilla määrillä lisätyn nitriitin osuus nitrosamiinialtistuksesta on vähäinen huoli (${a(EFSA_NIT, 'EFSA 2017')}).</p>
<h2>Paljonko lapsi saa syödä makkaraa?</h2>
<p>Ruokaviraston ohje perustuu juuri nitriittiin: suuret nitriittimäärät voivat haitata hapenkuljetusta pienen lapsen elimistössä. Ohjeessa on huomioitu myös makkaroiden kova rasva ja suola (${a(RV_TKO, 'Ruokavirasto')}).</p>
<ul><li><b>Alle 1-vuotiaat:</b> ei makkaroita, nakkeja eikä leikkeleitä.</li>
<li><b>1–2-vuotiaat:</b> enintään yksi makkara-ateria viikossa ja 3–4 leikkelesiivua viikossa.</li>
<li><b>Yli 2-vuotiaat:</b> makkaraa, nakkeja ja leikkeleitä yhteensä enintään 150 grammaa viikossa, esimerkiksi yksi makkara-ateria viikossa ja yksi leikkelesiivu päivässä.</li></ul>
<h2>Kannattaako E250:tä välttää?</h2>
<p>Kyllä. Tässä hakemistossa E250 on vältettävä, koska se on käytännössä aina prosessoidussa lihassa, jonka IARC on luokitellut syöpää aiheuttavaksi. Paras korvaaja on maustamaton liha: broileri, jauheliha, kala tai itse paistettu paisti leikkeleen tilalle.</p>
<h2>Miten tunnistat E250:n etiketistä?</h2>
<p>Ainesosaluettelossa lukee "E250", "natriumnitriitti" tai "säilöntäaine (E250)". Samaa tarkoittavat E249 (kaliumnitriitti) sekä nitraatit E251 ja E252.</p>`,
  },

  E471: {
    title: 'E471 lisäaine: mitä mono- ja diglyseridit ovat?',
    lead: 'Yleinen emulgointiaine, jota on leivässä, leivonnaisissa, margariinissa, jäätelössä ja valmisruoissa.',
    desc: 'E471 eli rasvahappojen mono- ja diglyseridit on yleisimpiä emulgointiaineita. Mitä se on, missä sitä on ja mitä 95 000 aikuisen seurantatutkimus löysi?',
    src: [['Sellem ym., BMJ 2023: emulgointiaineet ja sydän- ja verisuonitaudit', BMJ_EMUL]],
    html: `<h2>Mitä E471 on?</h2>
<p>E471 eli rasvahappojen mono- ja diglyseridit on emulgointiaine. Se sitoo rasvan ja veden toisiinsa, pehmentää leivän rakennetta, pidentää säilyvyyttä ja tekee jäätelöstä tasaisempaa. Ranskalaisessa seurantatutkimuksessa se oli viidenneksi suurin emulgointiaineiden saannin lähde (${a(BMJ_EMUL, 'BMJ 2023')}).</p>
<h2>Missä E471:tä on?</h2>
<p>Teollisessa leivässä ja leivonnaisissa, keksissä, margariineissa ja levitteissä, jäätelössä, kermankorvikkeissa, valmisruoissa ja monissa makeisissa. Ranskalaisen tuotetietokannan mukaan yli puolessa teollisista elintarvikkeista on vähintään yksi emulgointiaine (${a(BMJ_EMUL, 'BMJ 2023')}).</p>
<h2>Onko E471 haitallinen?</h2>
<p>Suurin tutkimus aiheesta on ranskalainen NutriNet-Santé-seuranta. Siinä seurattiin 95 442 aikuista keskimäärin 7,4 vuotta. Mono- ja diglyseridien (E471 ja E472) suurempi saanti oli yhteydessä suurempaan riskiin kaikissa tutkituissa sairauksissa: sydän- ja verisuonitaudeissa, sepelvaltimotaudissa ja aivoverisuonitaudeissa. Tutkimuksessa huomioitiin ultraprosessoidun ruoan osuus sekä sokerin, suolan, tyydyttyneen rasvan ja kuidun saanti.</p>
<p>Kyse on havainnointitutkimuksesta. Tutkijat toteavat itse, etteivät he pysty vahvistamaan syy-yhteyttä (${a(BMJ_EMUL, 'Sellem ym. 2023')}). Yhteys on siis havaittu, mutta sitä ei ole todistettu.</p>
<h2>Kannattaako E471:tä välttää?</h2>
<p>Tässä hakemistossa E471 on kyseenalainen. Se ei ole todistetusti vaarallinen, mutta se on luotettava merkki teollisesta tuotteesta. Kun valitset leivän, jossa on vain jauhoja, vettä, suolaa ja hiivaa tai juurta, E471 jää pois ilman erillistä vaivaa.</p>
<h2>Miten tunnistat E471:n etiketistä?</h2>
<p>Ainesosaluettelossa lukee "E471", "rasvahappojen mono- ja diglyseridit" tai "emulgointiaine (E471)". Lähisukulaisia ovat E472a–E472f, jotka ovat samojen yhdisteiden estereitä.</p>`,
  },

  E407: {
    title: 'E407 karrageeni: onko se haitallinen?',
    lead: 'Punalevästä valmistettu sakeuttamisaine, jota on maitojälkiruoissa, kermoissa, kasvijuomissa ja lihavalmisteissa.',
    desc: 'E407 eli karrageeni on punalevästä tehty sakeuttamisaine. EFSA piti sen päiväsaannin rajaa vain väliaikaisena. Tässä on, mitä tutkimukset oikeasti sanovat.',
    src: [['EFSA 2018: karrageenin uudelleenarviointi', EFSA_KAR], ['Sellem ym., BMJ 2023: emulgointiaineet ja sydän- ja verisuonitaudit', BMJ_EMUL], ['Shang ym. 2017: karrageeni ja suolistotulehdus hiirillä', HIIRI_KAR]],
    html: `<h2>Mitä E407 on?</h2>
<p>E407 eli karrageeni on punalevästä uutettu sakeuttamis- ja stabilointiaine. Se tekee nesteestä hyytelömäistä ja estää ainesosia erottumasta. Lähes sama aine on E407a, käsitelty Eucheuma-levä.</p>
<h2>Missä E407:ää on?</h2>
<p>Vanukkaissa ja muissa maitojälkiruoissa, kermoissa ja kermankorvikkeissa, kasvijuomissa, jäätelössä sekä leikkeleissä ja muissa lihavalmisteissa.</p>
<h2>Onko E407 haitallinen?</h2>
<p>EFSA arvioi karrageenin uudelleen vuonna 2018. Se ei imeydy elimistöön sellaisenaan, eikä eläinkokeissa havaittu syöpä- tai perimävaaraa. EFSA kuitenkin totesi epävarmuuksia aineen kemiassa, altistuksen arvioinnissa ja biologisissa tiedoissa. Siksi se piti voimassa olevaa päiväsaannin rajaa, 75 mg painokiloa kohden, vain <b>väliaikaisena</b> ja vaati parempaa tutkimustietoa viiden vuoden kuluessa (${a(EFSA_KAR, 'EFSA 2018')}).</p>
<p>Hiirikokeissa karrageenin on liitetty suolistotulehdukseen ja suoliston bakteerikannan muutoksiin (${a(HIIRI_KAR, 'Shang ym. 2017')}). Eläinkokeen tulos ei suoraan kerro, mitä ihmiselle tapahtuu.</p>
<p>Ihmisistä on tehty suuri havainnointitutkimus: 95 442 ranskalaisen aikuisen seurannassa karrageenin saanti <b>ei</b> ollut yhteydessä sydän- ja verisuonitauteihin (${a(BMJ_EMUL, 'BMJ 2023')}).</p>
<h2>Kannattaako E407:ää välttää?</h2>
<p>Tässä hakemistossa karrageeni on kyseenalainen. Kovaa näyttöä haitasta ihmisillä ei ole, mutta EFSA:n väliaikainen raja ja eläinkokeiden suolistolöydökset ovat riittävä syy valita tuote ilman sitä, kun vaihtoehto on helposti saatavilla. Se on usein: monista kermoista ja kasvijuomista on versio ilman sakeuttamisaineita.</p>
<h2>Miten tunnistat E407:n etiketistä?</h2>
<p>Ainesosaluettelossa lukee "E407", "karrageeni" tai "sakeuttamisaine (karrageeni)". E407a voi näkyä muodossa "käsitelty Eucheuma-levä".</p>`,
  },
};
