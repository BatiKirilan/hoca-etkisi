/* Arayüz metinleri: Türkçe (asıl), İngilizce, İtalyanca.
   Değer düz metin ya da argüman alan bir fonksiyon (JSX dönebilir). Eksik anahtar Türkçeye düşer. */
import { createContext, useContext, useMemo } from "react";

const enOrd = (n) => {
  const s = ["th", "st", "nd", "rd"], v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
};

const tr = {
  "meta.title": "Hoca değiştirmek işe yarıyor mu? · Süper Lig ve Avrupa'nın 6 ligi",
  "app.brand": "Hoca Etkisi",
  "app.loading": "Yükleniyor…",
  "app.error": "Veri yüklenemedi:",
  "app.tabAnalysis": "Analiz", "app.tabAnalysisExtra": "2012–26",
  "app.tabSeason": "Bu sezon", "app.tabSeasonExtra": "26/27",
  "app.ariaView": "Bölüm", "app.ariaLeague": "Lig", "app.ariaLang": "Dil",
  "app.elo": "Rakip gücüne göre düzelt",
  "app.eloNote": "Rakip gücüne göre beklenen puanın üstünde/altında toplanan puan. 0 = tam beklendiği kadar.",
  "app.footer": "Veri: Transfermarkt (transfermarkt-datasets, CC0) · Analiz: Python · Arayüz: React + D3 ·",
  "app.exploreKicker": "Kendin keşfet",
  "app.exploreTitle": "Simülatör, isimler ve kulüpler",
  "unit.pts": "puan",

  "hero.eyebrow": (lg, d) => `${lg} · 2012/13–2025/26 sezonları · veri ${d} tarihine kadar`,
  "hero.title": "Hocayı göndermek işe yarıyor mu?",
  "hero.lede1": (lg, x, rank) => (
    <>
      <b>{lg}</b> her sezon ortalama <b>{x}</b> hocasını sezon ortasında gönderiyor
      {rank === 1 ? ", incelenen 7 lig arasında açık ara en çok" : ` (7 lig arasında ${rank}.)`}. Kararın arkasındaki varsayım hep aynı:{" "}
      <i>yeni hoca gelir, takım toparlanır.</i>
    </>
  ),
  "hero.lede2": (n) => `Bu varsayımı 14 sezonun ve ${n} hoca değişikliğinin verisiyle test ettim.`,
  "hero.barsTitle": "Sezon başına sezon içi hoca değişikliği",
  "hero.barsNote": "Bir lige tıkla, sayfa o lige geçsin.",
  "hero.kicker": "Kısa cevap",
  "ans.noShort": "Ortalamada hayır.",
  "ans.noLong": (d, elo) => `Hocasını gönderen takımlar, aynı kötü seride hocasını tutanlardan sonraki 10 maçta anlamlı bir fark yaratmıyor (${d} puan${elo ? ", rakip gücüne göre düzeltilmiş" : ""}).`,
  "ans.posShort": "Evet, ama az.",
  "ans.posLong": (d) => `Hocasını gönderenler sonraki 10 maçta ortalama ${d} puan daha fazla topluyor.`,
  "ans.negShort": "Hayır, tersine.",
  "ans.negLong": (d) => `Hocasını gönderenler sonraki 10 maçta ortalama ${d} puan daha az topluyor.`,
  "hero.sacked": <>Kötü seride <b>hocasını gönderenler</b></>,
  "hero.kept": <>Aynı seride <b>hocasını tutanlar</b></>,
  "hero.note": (elo, n, what) => `puan · sonraki 10 maçta${elo ? ", beklentiye göre" : ""} · ${n} ${what === "c" ? "değişiklik" : "kontrol"}`,
  "hero.cue": "Bu cevaba nasıl ulaştım ↓",

  "story.title": "Bu cevaba nasıl ulaştım?",
  "s1.title": "İlk bakış: hoca gidince puanlar gerçekten yükseliyor",
  "s1.text": (L, dip, first, elo) =>
    `${L} hoca gönderilmeden önceki son maçta takımlar maç başına ortalama ${dip} puan alıyor${elo ? " (beklentiye göre)" : ""}. Yeni hocanın ilk maçında bu sayı ${first} oluyor. "Yeni hoca etkisi" bu.`,
  "s1.read": "Nasıl okunur: her nokta, o maçtaki tüm takımların maç başı puan ortalaması. Gölge %95 güven aralığı.",
  "s2.title": "Adil karşılaştırma: hocasını tutanlar da aynı hızla toparlanıyor",
  "s2.text": (
    <>
      Kötü seri büyük ölçüde şanstır; seri bitince takım zaten normal seviyesine döner. Bunu ayırmak için her hoca değişikliğini,{" "}
      <b>aynı durumda olup hocasını tutan 5 takımla</b> karşılaştırdım:
    </>
  ),
  "s2.chips": ["aynı lig", "son 4 maçta aynı puan", "benzer takım seviyesi", "sezonun benzer haftası"],
  "s2.after": "İki çizgi değişiklikten sonra üst üste biniyor ve ikisi de kesikli çizgiyle gösterilen eski seviyelerine dönüyor. Puanlardaki yükselişi hoca değil, ortalamaya dönüş getiriyor.",
  "s3.title": "7 ligde de sonuç aynı mı?",
  "s3.text": (sig) => (
    <>
      Her ligde, hocasını gönderenlerin sonraki 10 maçta tutanlardan kaç puan fazla topladığı. Çizgi %95 güven aralığı; sıfırı kesiyorsa fark
      şanstan ayırt edilemiyor.{" "}
      {sig.length ? <>Anlamlı bir olumlu etki görülen {sig.length === 1 ? "tek lig" : "ligler"}: <b>{sig.join(", ")}</b>.</> : "Hiçbir ligde anlamlı bir fark yok."}
    </>
  ),
  "s4.title": "Rakip gücü hesaba katılınca da değişmiyor",
  "s4.text":
    'Yeni hoca kolay bir fikstüre denk gelmiş olabilir. 88 bin maçtan kurduğum Elo modeliyle her maçın beklenen puanını hesapladım ve rakip gücünü düzelttim (üstteki "Rakip gücüne göre düzelt" anahtarı).',
  "s4.raw": "ham puan",
  "s4.elo": "rakip gücü düzeltilmiş",
  "s4.read": "İki yöntem de aynı yere işaret ediyor: noktalar sıfıra yakın.",
  "s5.title": "Peki hiç mi işe yaramıyor? Ne zaman biraz daha iyi?",
  "s5.text": (
    <>
      7 ligin tamamına bakınca zayıf ama tutarlı iki işaret var: değişiklik <b>deneyimli bir hocayla</b> ve <b>geçici hoca olmadan, doğrudan</b>{" "}
      yapıldığında biraz daha iyi sonuç veriyor. Fark küçük (10 maçta yarım puan civarı).
    </>
  ),
  "s5.exp": "Deneyimli hoca geldi", "s5.first": "Bu liglerde ilk görevi", "s5.direct": "Doğrudan kalıcı hoca", "s5.interim": "Önce geçici hoca",
  "concl.title": "Özetle",
  "concl.items": [
    'Sezon ortasında hoca değiştirmek, ortalamada sonraki 10 maçta fark yaratmıyor. "Yeni hoca etkisi" büyük ölçüde ortalamaya dönüş.',
    "Süper Lig incelenen 7 lig arasında en çok hoca değiştiren lig, ama bundan bir kazanç sağlamıyor.",
    "Değişiklik yapılacaksa: deneyimli bir hoca, geçici hoca dönemi olmadan.",
  ],

  "sim.title": "Başkan sen olsan? Hocayı gönder mi, tut mu?",
  "sim.lede": "Takımının durumunu seç. Geçmişte aynı durumdaki gerçek takımların ne yaptığını ve sonrasında ne olduğunu gör.",
  "sim.last4": "Son 4 maç (tıklayarak değiştir)",
  "sim.res": { G: "G", B: "B", M: "M" },
  "sim.resName": { G: "galibiyet", B: "beraberlik", M: "mağlubiyet" },
  "sim.resAria": (i, r) => `${i}. maç: ${r}`,
  "sim.p4": (p) => `${p} puan`,
  "sim.level": "Takımın normal seviyesi (bu seriden önce)",
  "sim.levels": ["Alt sıralar", "Orta sıralar", "Üst sıralar"],
  "sim.phase": "Sezonun hangi dönemi?",
  "sim.any": "Fark etmez",
  "sim.phases": ["İlk 1/3", "Orta", "Son 1/3"],
  "sim.coach": "Gelecek hoca",
  "sim.exp": "Deneyimli", "sim.first": "İlk kez", "sim.direct": "Doğrudan", "sim.interim": "Önce geçici",
  "sim.scope": "Hangi liglerden örnek?",
  "sim.tooGood": (p) => `Son 4 maçta ${p} puan almış bir takım hocasını pek göndermez 🙂 Birkaç maçı mağlubiyete çevir.`,
  "sim.sacked": "Gönderenler", "sim.kept": "Tutanlar",
  "sim.nTeams": (n) => `puan · ${n} takım`, "sim.nCases": (n) => `puan · ${n} durum`,
  "sim.warn": (n) => `Az vaka var (${n}); sonucu temkinli oku ya da "7 lig"i seç.`,
  "sim.fine": (a, b, ph) => `Benzer durum: son 4 maçta ${a}–${b} puan, aynı seviye${ph ? ", aynı sezon dönemi" : ""}. "Tuttu" grubunda bir kısmı gösteriliyor; ortalama hepsinden. Noktaların üstüne gel.`,
  "sim.gSacked": "Gönderdi", "sim.gKept": "Tuttu",
  "sim.ttOutIn": "Giden → gelen", "sim.ttDate": "Tarih", "sim.ttNext": "Sonraki 10 maç", "sim.ttKeptCoach": "Hoca (tuttu)",
  "verdict.few": "Yeterli vaka yok",
  "verdict.more": (x, elo) => `Hocayı gönderenler ${elo ? "beklentiye göre " : ""}${x} puan daha fazla topladı`,
  "verdict.less": (x, elo) => `Hocayı gönderenler ${elo ? "beklentiye göre " : ""}${x} puan daha az topladı`,
  "verdict.same": "Fark yok: hocayı göndermek de tutmak da aynı sonucu verdi",

  "bw.title": (lg) => `${lg}: en iyi ve en kötü hoca değişiklikleri`,
  "bw.lede": "Sayı: yeni hocayla ilk 10 maçta, aynı kötü seride hocasını tutan takımlara göre kaç puan fazla/az toplandı. Satıra tıkla, kulübün grafiğinde gör.",
  "bw.best": "👍 En çok işe yarayanlar", "bw.worst": "👎 Ters tepenler",
  "bw.fine": "Tek bir değişikliğin sonucu şansa çok açıktır (10 maç az). Bu liste hikâye için; genel sonuç için en üstteki ortalamaya bak.",

  "co.title": "İtfaiyeci hocalar",
  "co.lede": 'Sezon ortasında yangına en az iki kez çağrılan hocalar. "Fark": benzer durumda hocasını tutan takımlara göre, 10 maçta ortalama kaç puan fazla/az.',
  "co.sorts": ["En çok çağrılan", "En başarılı", "En başarısız"],
  "co.th": ["Hoca", "Kaç kez", "Kulüpler", "İlk 10 maç", "Fark"],
  "co.empty": "Bu ligde iki kez sezon ortasında göreve gelen hoca yok.",

  "cl.title": "Kulüp karnesi",
  "cl.lede": (L) => `${L} en az 3 sezon oynamış kulüpler. Bir kulübe tıkla, 14 yılın hoca dönemlerini gör.`,
  "cl.sorts": ["En sık hoca değiştiren", "Değişiklikten en çok kazanan", "En çok kaybeden"],
  "cl.legend": ["Kulüp", "değişiklik/sezon", "ort. fark"],
  "cl.sub": (s, c, a) => `${s} sezon · ${c} sezon içi hoca değişikliği (${a} tanesi analizde)`,
  "cl.read": (elo) =>
    `Gri bantlar hoca dönemleri. Mavi çizgi: son 10 maçın maç başı ${elo ? "beklentiye göre puanı" : "puanı"}. Kesikli çizgi: kulübün 14 yıllık ortalaması. Alttaki üçgenler sezon içi hoca değişiklikleri (mavi: işe yaradı, kırmızı: ters tepti, gri: analiz dışı); üstüne gel.`,
  "cl.miniHead": (n) => `Tüm sezon içi hoca değişiklikleri (${n}) · fark: sonraki 10 maçta, hocasını tutan benzer takımlara göre`,
  "cl.notAnalyzed": "analiz dışı:",

  "me.title": "Yöntem, alt gruplar ve sınırlamalar",
  "me.items": (total, analyzed) => [
    <><b>Veri:</b> Transfermarkt maç verisi (transfermarkt-datasets, CC0), 2012–2026, 7 lig. Her maçta iki takımın hocası var.</>,
    <><b>Değişiklik:</b> Sezon ortasında kalıcı bir hocanın gidişi. 3 maç veya daha kısa süren hocalar geçici sayıldı. {total} değişikliğin {analyzed}'i analizde (öncesi ve sonrası yeterli maç olanlar).</>,
    <><b>Kontrol grubu:</b> Her değişiklik için aynı ligde, son 4 maçta aynı puanı almış, normal seviyesi ve sezon haftası benzer, hocasını <i>tutmuş</i> 5 takım.</>,
    <><b>Etki:</b> Sonraki 10 maçta gönderenler − tutanlar. %95 aralıklar bootstrap ile.</>,
    <><b>Rakip gücü:</b> Bahis oranları Türkiye'den erişilemediği için 88 bin maçtan kendi Elo modelim; her maç için beklenen puan. Farklı Elo ayarlarında sonuç değişmiyor.</>,
    <><b>Yakalanan hata:</b> İlk sürümde kontrol takımları "sonradan da hocasını tutanlar" arasından seçiliyordu; bu geleceğe bakmaktır ve Süper Lig sonucunu yapay olarak −1,7 puana çekiyordu. Düzeltildi.</>,
  ],
  "me.limits": "Sınırlamalar",
  "me.limitItems": [
    "Tek bir değişikliğin sonucu çok gürültülü; ortalamalar anlamlı.",
    "Eşleştirme formu dengeler, gözlenmeyen nedenleri (soyunma odası, sakatlık) dengeleyemez.",
    "Elo, bahis oranlarındaki kadro/sakatlık bilgisini içermez.",
    "Çok sayıda alt grup test edildi; sınırda sonuçlar şans olabilir.",
  ],

  /* grafikler */
  "ch.ppg": "Maç başı puan",
  "ch.ppgElo": "Maç başı puan, beklentiye göre",
  "ch.sacked": "Hocasını gönderenler", "ch.kept": "Hocasını tutanlar",
  "ch.post10": (v) => `ilk 10 maç ort. ${v}`,
  "ch.slump": "kötü seri", "ch.changed": "hoca değişti", "ch.dip": "dip",
  "ch.bounce": '"yeni hoca etkisi"?', "ch.same": "ikisi de aynı seviyeye dönüyor",
  "ch.baseline": (v) => `seri öncesi seviye ${v}`,
  "ch.before": "← değişiklikten önceki maçlar", "ch.after": "yeni hocayla maçlar →",
  "ch.beforeS": "← önce", "ch.afterS": "sonra →",
  "ch.ttBefore": (n) => `Değişiklikten ${n} maç önce`, "ch.ttAfter": (n) => `Yeni hocayla ${n}. maç`,
  "ch.ttUnit": "maç başı puan", "ch.ttUnitElo": "maç başı, beklentiye göre",
  "ch.esAria": "Hoca değişikliği öncesi ve sonrası maç başı puan",
  "ch.fDiff": "10 maçta fark", "ch.fCI": "%95 aralık", "ch.fN": "Değişiklik sayısı",
  "ch.fSig": "İstatistiksel olarak anlamlı", "ch.fNs": "Sıfırdan ayırt edilemiyor",
  "ch.fLeft": "← tutmak daha iyi", "ch.fRight": "göndermek daha iyi →",
  "ch.fAxis": "10 maçta puan farkı",
  "ch.fLegSig": "anlamlı fark", "ch.fLegNs": "şans payı içinde",
  "ch.stripAxis": (elo) => `${elo ? "10 maçta beklentiye göre puan" : "Sonraki 10 maçta puan"} · her nokta bir takım`,
  "ch.stripAria": "Benzer durumdaki gerçek takımların sonraki 10 maçta topladığı puan",
  "ch.cases": (n) => `${n} vaka`, "ch.avg": "ort.", "ch.diff": "fark",
  "ch.barsAria": "Lig başına sezonluk ortalama hoca değişikliği",
  "ch.tlAria": (c) => `${c} hoca dönemleri ve form`,
  "ch.tlY": "Son 10 maç, maç başı puan", "ch.tlYElo": "Son 10 maç, beklentiye göre",
  "ch.tlCoach": "Hoca", "ch.tlRoll": "Son 10 maç, maç başı", "ch.tlSeason": "Sezon",
  "ch.tlAvg": "kulüp ortalaması",
  "ch.tlChange": "Hoca değişikliği", "ch.tlDiff": "Fark (10 maç)", "ch.tlNA": "analiz dışı",

  /* bu sezon */
  "se.legendNow": "Bu sezon (şu ana kadar)", "se.legendHist": "Son 14 sezonda aynı tarihe kadar ortalama",
  "se.histNone": "Bu 7 ligde daha önce sezon ortasında göreve gelmemiş",
  "se.hist": (n, clubs, v, cls) => (
    <>
      Geçmiş karnesi: 2012–2026 arası bu liglerde <b>{n} kez</b> sezon ortasında göreve geldi ({clubs}). Benzer durumda hocasını tutan takımlara göre ilk
      10 maçta ortalama <b className={cls}>{v} puan</b>.
    </>
  ),
  "se.noDate": "tarih yok", "se.pos": (p) => `${p}. sıradayken`, "se.interim": "geçici", "se.tbd": "henüz belli değil",
  "se.eyebrow": (lg, s, d) => `${lg} · ${s} sezonu · ${d} itibarıyla`,
  "se.title": "Bu sezon: kim gitti, kim geldi?",
  "se.lede": "Ana analizin verisi 2025/26 sezonunda bitiyor. Bu sekmede 2026/27'nin hoca değişikliklerini, geçmiş 14 sezonun verisiyle karşılaştırıyorum. Bu sezonun sonuçları henüz veride olmadığı için etki hesaplanmıyor.",
  "se.kicker": "Tempo",
  "se.fast": "Normalden hızlı", "se.slow": "Normalden yavaş", "se.normal": "Normal hızda",
  "se.long": (L, now, h, proj, full) => (
    <>
      {L} bu sezon şu ana kadar <b>{now}</b> sezon içi hoca değişikliği oldu. Son 14 sezonda aynı tarihe kadar ortalama <b>{h}</b>.
      {proj != null && <> Bu hızla sezon sonunda yaklaşık <b>{proj}</b> değişiklik olur (ortalama {full}).</>}
    </>
  ),
  "se.paceTitle": "7 lig: bu sezonun hızı",
  "se.listTitle": (lg, n) => `${lg}: sezon içi değişiklikler (${n})`,
  "se.listLede": "En yeniden eskiye. Her yeni hoca için ana analizden geçmiş karnesi: daha önce sezon ortasında göreve geldiğinde, benzer durumda hocasını tutan takımlara göre ne yaptı?",
  "se.listLede2": (k, w, f) => ` Bu sezon gelen ${k} hocanın ${w}'inin geçmiş karnesi var, ${f}'i bu liglerde ilk kez sezon ortasında göreve geliyor.`,
  "se.empty": "Bu ligde henüz sezon içi hoca değişikliği yok.",
  "se.takeaway": (
    <>
      <b>Ana analiz ne diyor?</b> Ortalamada hoca değişikliği sonraki 10 maçta fark yaratmıyor. Biraz daha iyi sonuç veren durum: deneyimli bir hocanın,
      geçici hoca dönemi olmadan doğrudan gelmesi. Bu sezonun değişikliklerinin etkisini, veri güncellenince aynı yöntemle ölçebiliriz.
    </>
  ),
  "se.carTitle": "Hoca karuseli",
  "se.carLede": "Bu sezon (yaz dahil) birden fazla değişiklikte adı geçen hocalar. Bir kulüpten ayrılıp başka birine gidenler zincir yaratıyor.",
  "se.left": "ayrıldı:", "se.joined": "geldi:",
  "se.summer": (n) => `Yaz arası değişiklikler (${n})`,
  "se.th": ["Kulüp", "Giden", "Gelen", "Ayrılış"],
  "se.source": (d) =>
    `Kaynak: Wikipedia 2026–27 lig sayfalarının hoca değişiklikleri tabloları (Süper Lig için Türkçe sayfa), ${d} itibarıyla, CC BY-SA 4.0. Eksik veya gecikmeli olabilir. Geçmiş karşılaştırmada tarih olarak yeni hocanın ilk maçı kullanıldığı için bu sezonun hızı hafifçe yüksek görünebilir.`,
};

const en = {
  "meta.title": "Does sacking the manager work? · Süper Lig and 6 European leagues",
  "app.brand": "The Manager Effect",
  "app.loading": "Loading…",
  "app.error": "Could not load data:",
  "app.tabAnalysis": "Analysis", "app.tabAnalysisExtra": "2012–26",
  "app.tabSeason": "This season", "app.tabSeasonExtra": "26/27",
  "app.ariaView": "Section", "app.ariaLeague": "League", "app.ariaLang": "Language",
  "app.elo": "Adjust for opponent strength",
  "app.eloNote": "Points above/below what was expected given the opponents. 0 = exactly as expected.",
  "app.footer": "Data: Transfermarkt (transfermarkt-datasets, CC0) · Analysis: Python · Interface: React + D3 ·",
  "app.exploreKicker": "Explore it yourself",
  "app.exploreTitle": "Simulator, names and clubs",
  "unit.pts": "pts",

  "hero.eyebrow": (lg, d) => `${lg} · seasons 2012/13–2025/26 · data up to ${d}`,
  "hero.title": "Does sacking the manager work?",
  "hero.lede1": (lg, x, rank) => (
    <>
      The <b>{lg}</b> sees an average of <b>{x}</b> managers sacked mid-season every year
      {rank === 1 ? ", by far the most of the 7 leagues studied" : ` (${enOrd(rank)} of the 7 leagues)`}. The assumption behind the decision is always the same:{" "}
      <i>a new manager comes in and the team recovers.</i>
    </>
  ),
  "hero.lede2": (n) => `I tested that assumption with 14 seasons of data and ${n} manager changes.`,
  "hero.barsTitle": "Mid-season manager changes per season",
  "hero.barsNote": "Click a league to switch the page to it.",
  "hero.kicker": "Short answer",
  "ans.noShort": "On average, no.",
  "ans.noLong": (d, elo) => `Teams that sacked their manager did no better over the next 10 matches than teams that kept theirs through the same bad run (${d} points${elo ? ", adjusted for opponent strength" : ""}).`,
  "ans.posShort": "Yes, but only slightly.",
  "ans.posLong": (d) => `Teams that sacked their manager collected on average ${d} more points over the next 10 matches.`,
  "ans.negShort": "No, the opposite.",
  "ans.negLong": (d) => `Teams that sacked their manager collected on average ${d} fewer points over the next 10 matches.`,
  "hero.sacked": <>After a bad run, <b>sacked the manager</b></>,
  "hero.kept": <>Same bad run, <b>kept the manager</b></>,
  "hero.note": (elo, n, what) => `points · next 10 matches${elo ? ", vs expectation" : ""} · ${n} ${what === "c" ? "changes" : "controls"}`,
  "hero.cue": "How I got to this answer ↓",

  "story.title": "How did I get to this answer?",
  "s1.title": "First look: points really do rise once the manager goes",
  "s1.text": (L, dip, first, elo) =>
    `${L}, teams average ${dip} points per match${elo ? " (vs expectation)" : ""} in the last match before the sacking. In the new manager's first match that becomes ${first}. That is the "new manager bounce".`,
  "s1.read": "How to read it: each dot is the average points per match of all teams in that match. The shading is the 95% confidence interval.",
  "s2.title": "A fair comparison: teams that kept their manager recover just as fast",
  "s2.text": (
    <>
      A bad run is largely bad luck; once it ends, a team drifts back to its normal level anyway. To separate the two, I compared every manager change with{" "}
      <b>5 teams in the same situation that kept their manager</b>:
    </>
  ),
  "s2.chips": ["same league", "same points in the last 4 matches", "similar team level", "similar week of the season"],
  "s2.after": "After the change the two lines sit on top of each other, and both return to their old level (dashed line). The rise in points comes from regression to the mean, not from the manager.",
  "s3.title": "Is it the same in all 7 leagues?",
  "s3.text": (sig) => (
    <>
      For each league: how many more points teams that sacked their manager collected over the next 10 matches than teams that kept theirs. The line is the
      95% confidence interval; if it crosses zero, the difference can't be told apart from luck.{" "}
      {sig.length ? <>{sig.length === 1 ? "The only league" : "Leagues"} with a significant positive effect: <b>{sig.join(", ")}</b>.</> : "No league shows a significant difference."}
    </>
  ),
  "s4.title": "Accounting for opponent strength doesn't change it",
  "s4.text":
    'The new manager may simply have hit an easy run of fixtures. With an Elo model I built from 88,000 matches, I calculated the expected points of every match and corrected for opponent strength (the "Adjust for opponent strength" switch at the top).',
  "s4.raw": "raw points",
  "s4.elo": "opponent-adjusted",
  "s4.read": "Both methods point the same way: the dots sit close to zero.",
  "s5.title": "So does it never work? When is it slightly better?",
  "s5.text": (
    <>
      Across all 7 leagues there are two weak but consistent signals: a change works slightly better when it brings in <b>an experienced manager</b> and happens{" "}
      <b>directly, without a caretaker spell</b>. The difference is small (about half a point over 10 matches).
    </>
  ),
  "s5.exp": "Experienced manager", "s5.first": "First job in these leagues", "s5.direct": "Permanent manager straight away", "s5.interim": "Caretaker first",
  "concl.title": "In short",
  "concl.items": [
    'Changing manager mid-season, on average, makes no difference over the next 10 matches. The "new manager bounce" is mostly regression to the mean.',
    "The Süper Lig changes managers more often than any other league studied, but gains nothing from it.",
    "If you do make a change: an experienced manager, with no caretaker spell.",
  ],

  "sim.title": "If you were the chairman: sack or keep?",
  "sim.lede": "Pick your team's situation. See what real teams in the same spot did, and what happened next.",
  "sim.last4": "Last 4 matches (click to change)",
  "sim.res": { G: "W", B: "D", M: "L" },
  "sim.resName": { G: "win", B: "draw", M: "loss" },
  "sim.resAria": (i, r) => `Match ${i}: ${r}`,
  "sim.p4": (p) => `${p} pts`,
  "sim.level": "Team's usual level (before this run)",
  "sim.levels": ["Bottom", "Mid-table", "Top"],
  "sim.phase": "Which part of the season?",
  "sim.any": "Any",
  "sim.phases": ["First third", "Middle", "Last third"],
  "sim.coach": "Incoming manager",
  "sim.exp": "Experienced", "sim.first": "First-timer", "sim.direct": "Directly", "sim.interim": "Caretaker first",
  "sim.scope": "Examples from which leagues?",
  "sim.tooGood": (p) => `A team with ${p} points from its last 4 matches rarely sacks its manager 🙂 Turn a few results into defeats.`,
  "sim.sacked": "Sacked", "sim.kept": "Kept",
  "sim.nTeams": (n) => `points · ${n} teams`, "sim.nCases": (n) => `points · ${n} cases`,
  "sim.warn": (n) => `Few cases (${n}); read with caution or choose "7 leagues".`,
  "sim.fine": (a, b, ph) => `Similar situation: ${a}–${b} points in the last 4 matches, same level${ph ? ", same part of the season" : ""}. Only some "Kept" cases are shown; the average uses all of them. Hover over the dots.`,
  "sim.gSacked": "Sacked", "sim.gKept": "Kept",
  "sim.ttOutIn": "Out → in", "sim.ttDate": "Date", "sim.ttNext": "Next 10 matches", "sim.ttKeptCoach": "Manager (kept)",
  "verdict.few": "Not enough cases",
  "verdict.more": (x, elo) => `Teams that sacked collected ${x} more points${elo ? " vs expectation" : ""}`,
  "verdict.less": (x, elo) => `Teams that sacked collected ${x} fewer points${elo ? " vs expectation" : ""}`,
  "verdict.same": "No difference: sacking and keeping led to the same outcome",

  "bw.title": (lg) => `${lg}: the best and worst manager changes`,
  "bw.lede": "The number: points gained or lost in the new manager's first 10 matches, compared with teams that kept their manager through the same bad run. Click a row to see it on the club's chart.",
  "bw.best": "👍 Worked best", "bw.worst": "👎 Backfired",
  "bw.fine": "A single change's result is very much down to luck (10 matches is not many). This list is for the stories; for the overall result, see the average at the top.",

  "co.title": "Firefighter managers",
  "co.lede": 'Managers called in mid-season to put out a fire at least twice. "Difference": average points gained or lost over 10 matches compared with similar teams that kept their manager.',
  "co.sorts": ["Most called", "Most successful", "Least successful"],
  "co.th": ["Manager", "Times", "Clubs", "First 10 matches", "Difference"],
  "co.empty": "No manager in this league has taken over mid-season twice.",

  "cl.title": "Club report cards",
  "cl.lede": (L) => `Clubs with at least 3 seasons ${L}. Click a club to see 14 years of managerial spells.`,
  "cl.sorts": ["Most frequent changes", "Gained most from changes", "Lost most"],
  "cl.legend": ["Club", "changes/season", "avg diff"],
  "cl.sub": (s, c, a) => `${s} seasons · ${c} mid-season manager changes (${a} analysed)`,
  "cl.read": (elo) =>
    `Grey bands are managerial spells. Blue line: points per match ${elo ? "vs expectation " : ""}over the last 10 matches. Dashed line: the club's 14-year average. Triangles at the bottom are mid-season changes (blue: worked, red: backfired, grey: not analysed); hover over them.`,
  "cl.miniHead": (n) => `All mid-season manager changes (${n}) · difference: next 10 matches vs similar teams that kept their manager`,
  "cl.notAnalyzed": "not analysed:",

  "me.title": "Method, subgroups and limitations",
  "me.items": (total, analyzed) => [
    <><b>Data:</b> Transfermarkt match data (transfermarkt-datasets, CC0), 2012–2026, 7 leagues. Every match lists both teams' managers.</>,
    <><b>Change:</b> a permanent manager leaving mid-season. Managers lasting 3 matches or fewer count as caretakers. {analyzed} of {total} changes are analysed (those with enough matches before and after).</>,
    <><b>Control group:</b> for each change, 5 teams from the same league with the same points in the last 4 matches, a similar usual level and week of the season, that <i>kept</i> their manager.</>,
    <><b>Effect:</b> sacked minus kept over the next 10 matches. 95% intervals by bootstrap.</>,
    <><b>Opponent strength:</b> betting odds aren't accessible from Türkiye, so I built my own Elo model from 88,000 matches, giving expected points for every match. The result holds across different Elo settings.</>,
    <><b>Bug caught:</b> the first version picked control teams among those that "also kept their manager afterwards". That is looking into the future, and it artificially pulled the Süper Lig result to −1.7 points. Fixed.</>,
  ],
  "me.limits": "Limitations",
  "me.limitItems": [
    "A single change's outcome is very noisy; the averages are what matter.",
    "Matching balances form, but not unobserved causes (dressing room, injuries).",
    "Elo doesn't include the squad/injury information that betting odds carry.",
    "Many subgroups were tested; borderline results may be luck.",
  ],

  "ch.ppg": "Points per match",
  "ch.ppgElo": "Points per match vs expectation",
  "ch.sacked": "Sacked the manager", "ch.kept": "Kept the manager",
  "ch.post10": (v) => `first-10 avg ${v}`,
  "ch.slump": "bad run", "ch.changed": "manager changed", "ch.dip": "low point",
  "ch.bounce": '"new manager bounce"?', "ch.same": "both return to the same level",
  "ch.baseline": (v) => `level before the run ${v}`,
  "ch.before": "← matches before the change", "ch.after": "matches under the new manager →",
  "ch.beforeS": "← before", "ch.afterS": "after →",
  "ch.ttBefore": (n) => `${n} ${n === 1 ? "match" : "matches"} before the change`, "ch.ttAfter": (n) => `Match ${n} under the new manager`,
  "ch.ttUnit": "points per match", "ch.ttUnitElo": "per match, vs expectation",
  "ch.esAria": "Points per match before and after a manager change",
  "ch.fDiff": "Difference over 10 matches", "ch.fCI": "95% interval", "ch.fN": "Number of changes",
  "ch.fSig": "Statistically significant", "ch.fNs": "Not distinguishable from zero",
  "ch.fLeft": "← keeping was better", "ch.fRight": "sacking was better →",
  "ch.fAxis": "points difference over 10 matches",
  "ch.fLegSig": "significant difference", "ch.fLegNs": "within the margin of luck",
  "ch.stripAxis": (elo) => `${elo ? "Points vs expectation over 10 matches" : "Points in the next 10 matches"} · each dot is a team`,
  "ch.stripAria": "Points collected over the next 10 matches by real teams in a similar situation",
  "ch.cases": (n) => `${n} cases`, "ch.avg": "avg", "ch.diff": "difference",
  "ch.barsAria": "Average mid-season manager changes per season, by league",
  "ch.tlAria": (c) => `${c}: managerial spells and form`,
  "ch.tlY": "Last 10 matches, points per match", "ch.tlYElo": "Last 10 matches, vs expectation",
  "ch.tlCoach": "Manager", "ch.tlRoll": "Last 10, per match", "ch.tlSeason": "Season",
  "ch.tlAvg": "club average",
  "ch.tlChange": "Manager change", "ch.tlDiff": "Difference (10 matches)", "ch.tlNA": "not analysed",

  "se.legendNow": "This season (so far)", "se.legendHist": "Average by the same date, last 14 seasons",
  "se.histNone": "Has never taken over mid-season in these 7 leagues",
  "se.hist": (n, clubs, v, cls) => (
    <>
      Track record: took over mid-season <b>{n} times</b> in these leagues between 2012 and 2026 ({clubs}). Compared with teams in a similar spot that kept
      their manager, an average of <b className={cls}>{v} points</b> over the first 10 matches.
    </>
  ),
  "se.noDate": "no date", "se.pos": (p) => `in ${enOrd(p)} place`, "se.interim": "caretaker", "se.tbd": "not yet decided",
  "se.eyebrow": (lg, s, d) => `${lg} · ${s} season · as of ${d}`,
  "se.title": "This season: who left, who came in?",
  "se.lede": "The main analysis data ends with the 2025/26 season. This tab compares 2026/27's manager changes with the previous 14 seasons. This season's results aren't in the data yet, so no effect is calculated.",
  "se.kicker": "Pace",
  "se.fast": "Faster than usual", "se.slow": "Slower than usual", "se.normal": "About normal",
  "se.long": (L, now, h, proj, full) => (
    <>
      {L} there have been <b>{now}</b> mid-season manager changes so far this season. Over the last 14 seasons the average by this date was <b>{h}</b>.
      {proj != null && <> At this pace the season will end with about <b>{proj}</b> changes (average {full}).</>}
    </>
  ),
  "se.paceTitle": "7 leagues: this season's pace",
  "se.listTitle": (lg, n) => `${lg}: mid-season changes (${n})`,
  "se.listLede": "Newest first. For each new manager, a track record from the main analysis: when they took over mid-season before, how did they do compared with similar teams that kept their manager?",
  "se.listLede2": (k, w, f) => ` Of the ${k} managers appointed this season, ${w} have a track record and ${f} are taking over mid-season in these leagues for the first time.`,
  "se.empty": "No mid-season manager changes in this league yet.",
  "se.takeaway": (
    <>
      <b>What does the main analysis say?</b> On average, changing manager makes no difference over the next 10 matches. The situation that works slightly
      better: an experienced manager arriving directly, without a caretaker spell. Once the data is updated, the effect of this season's changes can be measured
      with the same method.
    </>
  ),
  "se.carTitle": "The managerial merry-go-round",
  "se.carLede": "Managers named in more than one change this season (summer included). Leaving one club for another sets off a chain.",
  "se.left": "left:", "se.joined": "joined:",
  "se.summer": (n) => `Summer changes (${n})`,
  "se.th": ["Club", "Out", "In", "Left on"],
  "se.source": (d) =>
    `Source: manager-change tables on the Wikipedia 2026–27 league pages (Turkish page for the Süper Lig), as of ${d}, CC BY-SA 4.0. May be incomplete or delayed. The historical comparison dates each change by the new manager's first match, so this season's pace may look slightly high.`,
};

const it = {
  "meta.title": "Esonerare l'allenatore serve davvero? · Süper Lig e 6 campionati europei",
  "app.brand": "L'effetto allenatore",
  "app.loading": "Caricamento…",
  "app.error": "Impossibile caricare i dati:",
  "app.tabAnalysis": "Analisi", "app.tabAnalysisExtra": "2012–26",
  "app.tabSeason": "Stagione", "app.tabSeasonExtra": "26/27",
  "app.ariaView": "Sezione", "app.ariaLeague": "Campionato", "app.ariaLang": "Lingua",
  "app.elo": "Correggi per la forza degli avversari",
  "app.eloNote": "Punti sopra/sotto quelli attesi in base agli avversari. 0 = esattamente come previsto.",
  "app.footer": "Dati: Transfermarkt (transfermarkt-datasets, CC0) · Analisi: Python · Interfaccia: React + D3 ·",
  "app.exploreKicker": "Esplora tu stesso",
  "app.exploreTitle": "Simulatore, nomi e club",
  "unit.pts": "punti",

  "hero.eyebrow": (lg, d) => `${lg} · stagioni 2012/13–2025/26 · dati fino al ${d}`,
  "hero.title": "Esonerare l'allenatore serve davvero?",
  "hero.lede1": (lg, x, rank) => (
    <>
      In <b>{lg}</b> vengono esonerati in media <b>{x}</b> allenatori a stagione in corso ogni anno
      {rank === 1 ? ", di gran lunga il dato più alto tra i 7 campionati analizzati" : ` (${rank}° su 7 campionati)`}. L'idea dietro la decisione è sempre la
      stessa: <i>arriva un nuovo allenatore e la squadra si riprende.</i>
    </>
  ),
  "hero.lede2": (n) => `Ho messo alla prova quest'idea con i dati di 14 stagioni e ${n} cambi di allenatore.`,
  "hero.barsTitle": "Esoneri a stagione in corso, media per stagione",
  "hero.barsNote": "Clicca su un campionato per passare a quello.",
  "hero.kicker": "In breve",
  "ans.noShort": "In media, no.",
  "ans.noLong": (d, elo) => `Le squadre che hanno esonerato l'allenatore non hanno fatto meglio, nelle 10 partite successive, di quelle che lo hanno confermato dopo la stessa serie negativa (${d} punti${elo ? ", corretto per la forza degli avversari" : ""}).`,
  "ans.posShort": "Sì, ma di poco.",
  "ans.posLong": (d) => `Chi ha esonerato l'allenatore ha raccolto in media ${d} punti in più nelle 10 partite successive.`,
  "ans.negShort": "No, anzi il contrario.",
  "ans.negLong": (d) => `Chi ha esonerato l'allenatore ha raccolto in media ${d} punti in meno nelle 10 partite successive.`,
  "hero.sacked": <>Dopo una serie negativa, <b>hanno esonerato</b></>,
  "hero.kept": <>Stessa serie, <b>hanno confermato</b></>,
  "hero.note": (elo, n, what) => `punti · nelle 10 partite successive${elo ? ", rispetto alle attese" : ""} · ${n} ${what === "c" ? "cambi" : "controlli"}`,
  "hero.cue": "Come sono arrivato a questa risposta ↓",

  "story.title": "Come sono arrivato a questa risposta?",
  "s1.title": "Primo sguardo: dopo l'esonero i punti salgono davvero",
  "s1.text": (L, dip, first, elo) =>
    `${L}, nell'ultima partita prima dell'esonero le squadre fanno in media ${dip} punti a partita${elo ? " (rispetto alle attese)" : ""}. Alla prima partita del nuovo allenatore si arriva a ${first}. È il cosiddetto "effetto nuovo allenatore".`,
  "s1.read": "Come si legge: ogni punto è la media dei punti a partita di tutte le squadre in quella gara. L'area ombreggiata è l'intervallo di confidenza al 95%.",
  "s2.title": "Un confronto equo: chi conferma l'allenatore si riprende alla stessa velocità",
  "s2.text": (
    <>
      Una serie negativa è in gran parte sfortuna: quando finisce, la squadra torna comunque al suo livello normale. Per separare le due cose ho confrontato
      ogni cambio con <b>5 squadre nella stessa situazione che hanno confermato l'allenatore</b>:
    </>
  ),
  "s2.chips": ["stesso campionato", "stessi punti nelle ultime 4", "livello simile", "stessa fase della stagione"],
  "s2.after": "Dopo il cambio le due linee si sovrappongono ed entrambe tornano al livello di prima (linea tratteggiata). La risalita dei punti è dovuta alla regressione verso la media, non all'allenatore.",
  "s3.title": "Vale per tutti e 7 i campionati?",
  "s3.text": (sig) => (
    <>
      Per ogni campionato: quanti punti in più hanno raccolto nelle 10 partite successive le squadre che hanno esonerato l'allenatore rispetto a quelle che
      lo hanno confermato. La linea è l'intervallo di confidenza al 95%: se attraversa lo zero, la differenza non si distingue dal caso.{" "}
      {sig.length ? <>{sig.length === 1 ? "L'unico campionato" : "Campionati"} con un effetto positivo significativo: <b>{sig.join(", ")}</b>.</> : "Nessun campionato mostra una differenza significativa."}
    </>
  ),
  "s4.title": "Tenendo conto della forza degli avversari non cambia nulla",
  "s4.text":
    'Il nuovo allenatore potrebbe aver trovato un calendario facile. Con un modello Elo costruito su 88.000 partite ho calcolato i punti attesi di ogni gara e corretto per la forza degli avversari (l\'interruttore "Correggi per la forza degli avversari" in alto).',
  "s4.raw": "punti grezzi",
  "s4.elo": "corretto per avversari",
  "s4.read": "I due metodi vanno nella stessa direzione: i punti restano vicini allo zero.",
  "s5.title": "Quindi non funziona mai? Quando va un po' meglio?",
  "s5.text": (
    <>
      Sui 7 campionati emergono due segnali deboli ma coerenti: il cambio funziona un po' meglio quando arriva <b>un allenatore esperto</b> e avviene{" "}
      <b>direttamente, senza un traghettatore</b>. La differenza è piccola (circa mezzo punto in 10 partite).
    </>
  ),
  "s5.exp": "Allenatore esperto", "s5.first": "Prima panchina in questi campionati", "s5.direct": "Subito un allenatore fisso", "s5.interim": "Prima un traghettatore",
  "concl.title": "In sintesi",
  "concl.items": [
    'Cambiare allenatore a stagione in corso, in media, non fa differenza nelle 10 partite successive. L\'"effetto nuovo allenatore" è soprattutto regressione verso la media.',
    "La Süper Lig è il campionato che cambia più allenatori tra quelli analizzati, ma non ne trae alcun vantaggio.",
    "Se proprio si cambia: un allenatore esperto, senza traghettatore.",
  ],

  "sim.title": "Se fossi tu il presidente: esoneri o confermi?",
  "sim.lede": "Scegli la situazione della tua squadra. Guarda cosa hanno fatto le squadre reali nella stessa situazione e cosa è successo dopo.",
  "sim.last4": "Ultime 4 partite (clicca per cambiare)",
  "sim.res": { G: "V", B: "N", M: "P" },
  "sim.resName": { G: "vittoria", B: "pareggio", M: "sconfitta" },
  "sim.resAria": (i, r) => `Partita ${i}: ${r}`,
  "sim.p4": (p) => `${p} punti`,
  "sim.level": "Livello abituale della squadra (prima di questa serie)",
  "sim.levels": ["Bassa classifica", "Metà classifica", "Alta classifica"],
  "sim.phase": "In che fase della stagione?",
  "sim.any": "Qualsiasi",
  "sim.phases": ["Primo terzo", "Metà", "Ultimo terzo"],
  "sim.coach": "Nuovo allenatore",
  "sim.exp": "Esperto", "sim.first": "Esordiente", "sim.direct": "Diretto", "sim.interim": "Prima un traghettatore",
  "sim.scope": "Esempi da quali campionati?",
  "sim.tooGood": (p) => `Una squadra con ${p} punti nelle ultime 4 difficilmente esonera l'allenatore 🙂 Trasforma qualche risultato in sconfitta.`,
  "sim.sacked": "Esonerato", "sim.kept": "Confermato",
  "sim.nTeams": (n) => `punti · ${n} squadre`, "sim.nCases": (n) => `punti · ${n} casi`,
  "sim.warn": (n) => `Pochi casi (${n}); leggi con cautela o scegli "7 campionati".`,
  "sim.fine": (a, b, ph) => `Situazione simile: ${a}–${b} punti nelle ultime 4, stesso livello${ph ? ", stessa fase della stagione" : ""}. Del gruppo "Confermato" è mostrata solo una parte; la media usa tutti i casi. Passa sopra i punti.`,
  "sim.gSacked": "Esonerato", "sim.gKept": "Confermato",
  "sim.ttOutIn": "Uscente → entrante", "sim.ttDate": "Data", "sim.ttNext": "10 partite successive", "sim.ttKeptCoach": "Allenatore (confermato)",
  "verdict.few": "Casi insufficienti",
  "verdict.more": (x, elo) => `Chi ha esonerato ha raccolto ${x} punti in più${elo ? " rispetto alle attese" : ""}`,
  "verdict.less": (x, elo) => `Chi ha esonerato ha raccolto ${x} punti in meno${elo ? " rispetto alle attese" : ""}`,
  "verdict.same": "Nessuna differenza: esonerare o confermare ha dato lo stesso risultato",

  "bw.title": (lg) => `${lg}: i cambi di allenatore migliori e peggiori`,
  "bw.lede": "Il numero: punti in più o in meno nelle prime 10 partite del nuovo allenatore, rispetto alle squadre che hanno confermato l'allenatore dopo la stessa serie negativa. Clicca una riga per vederla nel grafico del club.",
  "bw.best": "👍 Hanno funzionato meglio", "bw.worst": "👎 Si sono ritorti contro",
  "bw.fine": "Il risultato di un singolo cambio dipende molto dal caso (10 partite sono poche). Questa lista serve per le storie; per il risultato generale guarda la media in alto.",

  "co.title": "Gli allenatori pompiere",
  "co.lede": 'Allenatori chiamati almeno due volte a stagione in corso per spegnere un incendio. "Differenza": punti in più o in meno in 10 partite, in media, rispetto a squadre simili che hanno confermato l\'allenatore.',
  "co.sorts": ["Più chiamati", "Più efficaci", "Meno efficaci"],
  "co.th": ["Allenatore", "Volte", "Club", "Prime 10 partite", "Differenza"],
  "co.empty": "In questo campionato nessun allenatore è subentrato due volte a stagione in corso.",

  "cl.title": "La pagella dei club",
  "cl.lede": (L) => `Club con almeno 3 stagioni ${L}. Clicca su un club per vedere 14 anni di panchine.`,
  "cl.sorts": ["Cambiano più spesso", "Ci hanno guadagnato di più", "Ci hanno perso di più"],
  "cl.legend": ["Club", "cambi/stag.", "diff. media"],
  "cl.sub": (s, c, a) => `${s} stagioni · ${c} cambi di allenatore a stagione in corso (${a} analizzati)`,
  "cl.read": (elo) =>
    `Le bande grigie sono le gestioni tecniche. Linea blu: punti a partita ${elo ? "rispetto alle attese " : ""}nelle ultime 10. Linea tratteggiata: media del club in 14 anni. I triangoli in basso sono i cambi a stagione in corso (blu: ha funzionato, rosso: si è ritorto contro, grigio: non analizzato); passaci sopra.`,
  "cl.miniHead": (n) => `Tutti i cambi a stagione in corso (${n}) · differenza: 10 partite successive rispetto a squadre simili che hanno confermato l'allenatore`,
  "cl.notAnalyzed": "non analizzato:",

  "me.title": "Metodo, sottogruppi e limiti",
  "me.items": (total, analyzed) => [
    <><b>Dati:</b> dati delle partite di Transfermarkt (transfermarkt-datasets, CC0), 2012–2026, 7 campionati. Ogni partita riporta gli allenatori di entrambe le squadre.</>,
    <><b>Cambio:</b> l'uscita di un allenatore titolare a stagione in corso. Chi è rimasto 3 partite o meno conta come traghettatore. Sono analizzati {analyzed} cambi su {total} (quelli con abbastanza partite prima e dopo).</>,
    <><b>Gruppo di controllo:</b> per ogni cambio, 5 squadre dello stesso campionato con gli stessi punti nelle ultime 4, livello abituale e settimana della stagione simili, che hanno <i>confermato</i> l'allenatore.</>,
    <><b>Effetto:</b> esonerato meno confermato nelle 10 partite successive. Intervalli al 95% tramite bootstrap.</>,
    <><b>Forza degli avversari:</b> le quote delle scommesse non sono accessibili dalla Turchia, quindi ho costruito un mio modello Elo su 88.000 partite, con i punti attesi di ogni gara. Il risultato regge con diverse impostazioni Elo.</>,
    <><b>Errore individuato:</b> la prima versione sceglieva le squadre di controllo tra quelle che "hanno confermato l'allenatore anche dopo". Significa guardare al futuro, e portava artificialmente il risultato della Süper Lig a −1,7 punti. Corretto.</>,
  ],
  "me.limits": "Limiti",
  "me.limitItems": [
    "L'esito di un singolo cambio è molto rumoroso; contano le medie.",
    "L'abbinamento bilancia la forma, non le cause non osservate (spogliatoio, infortuni).",
    "L'Elo non contiene le informazioni su rosa e infortuni presenti nelle quote.",
    "Sono stati testati molti sottogruppi; i risultati al limite potrebbero essere dovuti al caso.",
  ],

  "ch.ppg": "Punti a partita",
  "ch.ppgElo": "Punti a partita rispetto alle attese",
  "ch.sacked": "Hanno esonerato", "ch.kept": "Hanno confermato",
  "ch.post10": (v) => `media prime 10: ${v}`,
  "ch.slump": "serie negativa", "ch.changed": "cambio allenatore", "ch.dip": "minimo",
  "ch.bounce": '"effetto nuovo allenatore"?', "ch.same": "entrambe tornano allo stesso livello",
  "ch.baseline": (v) => `livello prima della serie ${v}`,
  "ch.before": "← partite prima del cambio", "ch.after": "partite con il nuovo allenatore →",
  "ch.beforeS": "← prima", "ch.afterS": "dopo →",
  "ch.ttBefore": (n) => (n === 1 ? "1 partita prima del cambio" : `${n} partite prima del cambio`), "ch.ttAfter": (n) => `${n}ª partita del nuovo allenatore`,
  "ch.ttUnit": "punti a partita", "ch.ttUnitElo": "a partita, rispetto alle attese",
  "ch.esAria": "Punti a partita prima e dopo un cambio di allenatore",
  "ch.fDiff": "Differenza in 10 partite", "ch.fCI": "Intervallo 95%", "ch.fN": "Numero di cambi",
  "ch.fSig": "Statisticamente significativo", "ch.fNs": "Non distinguibile da zero",
  "ch.fLeft": "← meglio confermare", "ch.fRight": "meglio esonerare →",
  "ch.fAxis": "differenza di punti in 10 partite",
  "ch.fLegSig": "differenza significativa", "ch.fLegNs": "entro il margine del caso",
  "ch.stripAxis": (elo) => `${elo ? "Punti rispetto alle attese in 10 partite" : "Punti nelle 10 partite successive"} · ogni punto è una squadra`,
  "ch.stripAria": "Punti raccolti nelle 10 partite successive da squadre reali in situazione simile",
  "ch.cases": (n) => `${n} casi`, "ch.avg": "media", "ch.diff": "differenza",
  "ch.barsAria": "Media di cambi di allenatore a stagione in corso, per campionato",
  "ch.tlAria": (c) => `${c}: gestioni tecniche e forma`,
  "ch.tlY": "Ultime 10, punti a partita", "ch.tlYElo": "Ultime 10, rispetto alle attese",
  "ch.tlCoach": "Allenatore", "ch.tlRoll": "Ultime 10, a partita", "ch.tlSeason": "Stagione",
  "ch.tlAvg": "media del club",
  "ch.tlChange": "Cambio di allenatore", "ch.tlDiff": "Differenza (10 partite)", "ch.tlNA": "non analizzato",

  "se.legendNow": "Questa stagione (finora)", "se.legendHist": "Media alla stessa data, ultime 14 stagioni",
  "se.histNone": "Mai subentrato a stagione in corso in questi 7 campionati",
  "se.hist": (n, clubs, v, cls) => (
    <>
      Precedenti: è subentrato a stagione in corso <b>{n} volte</b> in questi campionati tra il 2012 e il 2026 ({clubs}). Rispetto alle squadre in situazione
      simile che hanno confermato l'allenatore, in media <b className={cls}>{v} punti</b> nelle prime 10 partite.
    </>
  ),
  "se.noDate": "data mancante", "se.pos": (p) => `al ${p}° posto`, "se.interim": "ad interim", "se.tbd": "ancora da decidere",
  "se.eyebrow": (lg, s, d) => `${lg} · stagione ${s} · al ${d}`,
  "se.title": "Questa stagione: chi è partito, chi è arrivato?",
  "se.lede": "I dati dell'analisi principale si fermano alla stagione 2025/26. Questa scheda confronta i cambi di allenatore del 2026/27 con le 14 stagioni precedenti. I risultati di questa stagione non sono ancora nei dati, quindi l'effetto non viene calcolato.",
  "se.kicker": "Ritmo",
  "se.fast": "Più veloce del solito", "se.slow": "Più lento del solito", "se.normal": "Nella norma",
  "se.long": (L, now, h, proj, full) => (
    <>
      {L} finora ci sono stati <b>{now}</b> cambi di allenatore a stagione in corso. Nelle ultime 14 stagioni la media a questa data era <b>{h}</b>.
      {proj != null && <> A questo ritmo la stagione si chiuderà con circa <b>{proj}</b> cambi (media {full}).</>}
    </>
  ),
  "se.paceTitle": "7 campionati: il ritmo di questa stagione",
  "se.listTitle": (lg, n) => `${lg}: cambi a stagione in corso (${n})`,
  "se.listLede": "Dal più recente. Per ogni nuovo allenatore, i precedenti dall'analisi principale: quando è subentrato a stagione in corso, come è andata rispetto a squadre simili che hanno confermato l'allenatore?",
  "se.listLede2": (k, w, f) => ` Dei ${k} allenatori arrivati in questa stagione, ${w} hanno precedenti e ${f} subentrano per la prima volta a stagione in corso in questi campionati.`,
  "se.empty": "Ancora nessun cambio a stagione in corso in questo campionato.",
  "se.takeaway": (
    <>
      <b>Cosa dice l'analisi principale?</b> In media cambiare allenatore non fa differenza nelle 10 partite successive. La situazione che funziona un po'
      meglio: un allenatore esperto che arriva direttamente, senza traghettatore. Quando i dati saranno aggiornati, l'effetto dei cambi di questa stagione si
      potrà misurare con lo stesso metodo.
    </>
  ),
  "se.carTitle": "La giostra delle panchine",
  "se.carLede": "Allenatori coinvolti in più di un cambio in questa stagione (estate compresa). Chi lascia un club per un altro innesca una catena.",
  "se.left": "lascia:", "se.joined": "arriva:",
  "se.summer": (n) => `Cambi estivi (${n})`,
  "se.th": ["Club", "Uscente", "Entrante", "Uscita"],
  "se.source": (d) =>
    `Fonte: tabelle dei cambi di allenatore nelle pagine Wikipedia dei campionati 2026–27 (pagina turca per la Süper Lig), al ${d}, CC BY-SA 4.0. Potrebbero essere incomplete o in ritardo. Il confronto storico data ogni cambio con la prima partita del nuovo allenatore, quindi il ritmo di questa stagione può sembrare leggermente più alto.`,
};

/* ---------- veri içindeki Türkçe metinler ---------- */
const DATA = {
  en: {
    "Geçici hoca var mı?": "Caretaker in between?",
    "Serinin kötülüğü": "How bad was the run?",
    "Sezonun hangi döneminde?": "When in the season?",
    "Takımın normal seviyesi": "Team's usual level",
    "Yeni hocanın deneyimi": "New manager's experience",
    "doğrudan yeni hoca": "new manager directly",
    "geçici hoca ile": "with a caretaker",
    "kötü (2–3)": "bad (2–3)",
    "vasat (4+)": "mediocre (4+)",
    "çok kötü seri (0–1 puan / 4 maç)": "very bad run (0–1 pts / 4 matches)",
    "erken (ilk 1/3)": "early (first third)",
    "geç (son 1/3)": "late (last third)",
    orta: "middle",
    "güçlü (>1.5)": "strong (>1.5)",
    "orta (1.0–1.5)": "average (1.0–1.5)",
    "zayıf takım (<1.0 PPG)": "weak team (<1.0 PPG)",
    "deneyimli (7 ligde önceki görevi var)": "experienced (previous job in the 7 leagues)",
    "ilk kez (7 ligde ilk görevi)": "first-timer (first job in the 7 leagues)",
    "sezonun ilk haftaları: öncesinde yeterli maç yok": "early in the season: not enough matches before",
    "sezon sonuna 5 maçtan az kalmış": "fewer than 5 matches left in the season",
    "görevine son verildi": "sacked",
    "karşılıklı anlaşma": "mutual consent",
    istifa: "resigned",
    "sözleşme bitti": "contract expired",
    "geçici görev bitti": "caretaker spell ended",
    vefat: "passed away",
    "B takımına alındı": "moved to the B team",
    "2025/26 sezonunun bitimine 6 hafta kala": "6 weeks before the end of 2025/26",
    "kaynakta ayrılış tarihi yok": "source gives no departure date",
    "yeni hoca henüz belli değil": "new manager not yet decided",
    "kalıcı hoca kaynakta belli değil": "permanent manager not stated in the source",
    _went: (club) => `left for ${club}`,
  },
  it: {
    "Geçici hoca var mı?": "C'è un traghettatore?",
    "Serinin kötülüğü": "Quanto era brutta la serie?",
    "Sezonun hangi döneminde?": "In che fase della stagione?",
    "Takımın normal seviyesi": "Livello abituale della squadra",
    "Yeni hocanın deneyimi": "Esperienza del nuovo allenatore",
    "doğrudan yeni hoca": "subito il nuovo allenatore",
    "geçici hoca ile": "con un traghettatore",
    "kötü (2–3)": "brutta (2–3)",
    "vasat (4+)": "mediocre (4+)",
    "çok kötü seri (0–1 puan / 4 maç)": "serie pessima (0–1 punti / 4 partite)",
    "erken (ilk 1/3)": "inizio (primo terzo)",
    "geç (son 1/3)": "fine (ultimo terzo)",
    orta: "metà",
    "güçlü (>1.5)": "forte (>1,5)",
    "orta (1.0–1.5)": "media (1,0–1,5)",
    "zayıf takım (<1.0 PPG)": "squadra debole (<1,0 punti/partita)",
    "deneyimli (7 ligde önceki görevi var)": "esperto (precedenti nei 7 campionati)",
    "ilk kez (7 ligde ilk görevi)": "esordiente (prima panchina nei 7 campionati)",
    "sezonun ilk haftaları: öncesinde yeterli maç yok": "inizio stagione: poche partite prima",
    "sezon sonuna 5 maçtan az kalmış": "meno di 5 partite alla fine della stagione",
    "görevine son verildi": "esonerato",
    "karşılıklı anlaşma": "risoluzione consensuale",
    istifa: "dimissioni",
    "sözleşme bitti": "contratto scaduto",
    "geçici görev bitti": "fine dell'interim",
    vefat: "scomparso",
    "B takımına alındı": "passato alla squadra B",
    "2025/26 sezonunun bitimine 6 hafta kala": "a 6 settimane dalla fine del 2025/26",
    "kaynakta ayrılış tarihi yok": "la fonte non indica la data di uscita",
    "yeni hoca henüz belli değil": "nuovo allenatore ancora da decidere",
    "kalıcı hoca kaynakta belli değil": "allenatore definitivo non indicato nella fonte",
    _went: (club) => `nuovo club: ${club}`,
  },
};

const DICTS = { tr, en, it };

function makeT(lang) {
  const d = DICTS[lang] ?? tr;
  const t = (k, ...a) => {
    const v = d[k] ?? tr[k];
    if (v === undefined) return k;
    return typeof v === "function" ? v(...a) : v;
  };
  /** Veriden gelen Türkçe metni çevir (bilinmiyorsa olduğu gibi bırak) */
  t.data = (s) => {
    if (!s || lang === "tr") return s;
    const m = DATA[lang];
    if (m[s]) return m[s];
    const went = s.match(/^(.+?)'(?:a|e|ya|ye|na|ne)\s+gitti$/);
    if (went) return m._went(went[1]);
    return s;
  };
  t.lang = lang;
  return t;
}

const LangCtx = createContext("tr");
export const LangProvider = LangCtx.Provider;
export function useT() {
  const lang = useContext(LangCtx);
  return useMemo(() => makeT(lang), [lang]);
}

export const LANG_LABELS = { tr: "TR", en: "EN", it: "IT" };

/** İlk açılışta dil: ?lang= > kayıtlı tercih > tarayıcı dili */
export function initialLang() {
  const q = new URLSearchParams(location.search).get("lang");
  if (q && DICTS[q]) return q;
  try {
    const s = localStorage.getItem("lang");
    if (s && DICTS[s]) return s;
  } catch {
    /* gizli mod */
  }
  const nav = (navigator.language || "tr").slice(0, 2).toLowerCase();
  return nav === "tr" || nav === "it" ? nav : nav === "en" ? "en" : "tr";
}
