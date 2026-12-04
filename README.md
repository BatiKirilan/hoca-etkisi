# Hoca değiştirmek işe yarıyor mu?

**Süper Lig + Avrupa'nın 6 büyük ligi · 2012–2026 · 1.063 sezon içi hoca değişikliği**

Kötü giden takım hocasını gönderir, yeni hocayla puanlar yükselir. Ama hocasını *göndermeyen* takımlar da aynı şekilde toparlanıyorsa? Bu proje, benzer kötü seriye girip hocasını **tutan** takımları kontrol grubu olarak kullanarak sezon içi hoca değişikliklerinin gerçek etkisini ölçüyor.

🔗 **İnteraktif sayfa:** **https://batikirilan.github.io/hoca-etkisi/**

- **"Başkan sen olsan?" simülatörü:** Son 4 maçı, takımın seviyesini ve gelecek hocanın profilini seç. Aynı durumdaki gerçek takımlardan hocasını gönderenlerin ve tutanların sonraki 10 maçını gör.
- **En iyi ve en kötü hoca değişiklikleri:** Lig lig, isim isim.
- **İtfaiyeci hocalar:** Sezon ortasında en çok göreve çağrılan hocalar ve sonuçları.
- **Kulüp karnesi:** Her kulübün 14 yıllık hoca dönemleri ve form grafiği.
- **Bu sezon (2026/27) sekmesi:** Bu sezonun hoca değişiklikleri, sezonun normalden hızlı mı yavaş mı gittiği ve yeni gelen hocaların geçmiş sezon ortası karneleri.
- Bütün sayfa 7 ligin her biri için ayrı ayrı çalışıyor. "Rakip gücüne göre düzelt" anahtarıyla Elo düzeltmeli sonuçlara geçilebiliyor.

> **TL;DR (English):** Using 14 seasons of Transfermarkt data across 7 European leagues, I matched 897 mid-season managerial changes to 4,485 "near-sack" situations where clubs in an identical 4-game slump kept their manager. The Süper Lig changes managers more than any other league (19.6 per season, vs. 8.2 in the Premier League) yet the effect on the next 10 games is **essentially zero** (+0.1 points over 10 games after an Elo-based opponent-strength adjustment, 95% CI −0.5 to +0.8). The apparent "new manager bounce" is regression to the mean. Across all 7 leagues there are weak signals that changes work slightly better when the new manager is experienced and appointed directly (no caretaker). The Bundesliga is the only league with a clear positive effect.

---

## Bulgular

### 1. Süper Lig, Avrupa'da en çok hoca değiştiren lig

| Lig | Sezon içi değişiklik | Sezon başına |
|---|---:|---:|
| **Süper Lig** | 275 | **19,6** |
| Liga Portugal | 170 | 12,1 |
| Serie A | 145 | 10,4 |
| LaLiga | 138 | 9,9 |
| Premier League | 115 | 8,2 |
| Bundesliga | 115 | 8,2 |
| Ligue 1 | 105 | 7,5 |

### 2. "Yeni hoca etkisi" aslında ortalamaya dönüş

Sadece hocasını değiştiren takımlara bakınca güçlü bir etki görünüyor. Süper Lig'de puanlar değişiklikten önceki son maçta dibe vuruyor (maç başı 0,26 puan), yeni hocanın ilk maçında 1,22'ye çıkıyor.

![Naif olay çalışması](reports/figures/event_study_naive.png)

Ama aynı kötü seriye girip hocasını tutan takımlar da **aynı hızla** toparlanıyor:

![Kontrol grubuyla Süper Lig](reports/figures/event_study_control_super_lig.png)

### 3. Etki: sonraki 10 maçta, maç başına puan

| Lig | n | Ham puan | %95 GA | Elo düzeltmeli | %95 GA |
|---|---:|---:|---|---:|---|
| **Süper Lig** | 216 | +0,02 | [−0,05, +0,09] | **+0,01** | [−0,05, +0,07] |
| Liga Portugal | 140 | +0,03 | [−0,05, +0,12] | +0,01 | [−0,06, +0,09] |
| Premier League | 100 | +0,07 | [−0,03, +0,18] | +0,04 | [−0,05, +0,13] |
| LaLiga | 125 | +0,01 | [−0,08, +0,10] | −0,02 | [−0,10, +0,06] |
| Serie A | 128 | +0,08 | [−0,01, +0,17] | +0,04 | [−0,03, +0,13] |
| **Bundesliga** | 93 | +0,16 | [+0,08, +0,25] | **+0,12** | [+0,04, +0,19] |
| Ligue 1 | 95 | +0,04 | [−0,07, +0,15] | −0,02 | [−0,11, +0,07] |
| **7 lig** | 897 | +0,05 | [+0,02, +0,09] | **+0,02** | [−0,01, +0,05] |

Ham puandaki küçük olumlu etkinin yarısından fazlası, hocasını değiştiren takımların biraz daha güçlü olmasından kaynaklanıyor (değişiklik anında Elo 1471'e karşı 1453). Rakip gücü düzeltilince 7 lig etkisi de anlamsızlaşıyor.

### 4. Ne zaman işe yarıyor? (7 lig, Elo düzeltmeli)

| Koşul | Etki | %95 GA | |
|---|---:|---|---|
| Yeni hoca bu 7 ligde daha önce görev yapmış (deneyimli) | +0,05 | [+0,01, +0,09] | işaret |
| Yeni hoca bu 7 ligde ilk kez görev alıyor | −0,01 | [−0,06, +0,03] | |
| Doğrudan kalıcı yeni hoca | +0,04 | [+0,00, +0,07] | işaret |
| Önce geçici hoca | −0,03 | [−0,10, +0,03] | |

Çok sayıda alt grup test edildiği için bunlar kesin bulgu değil, **zayıf ama tutarlı işaretler** olarak okunmalı. Ham puanda görünen "güçlü takımlarda işe yarıyor" sonucu Elo düzeltmesiyle ortadan kalkıyor.

---

## Yöntem

1. **Veri.** [transfermarkt-datasets](https://github.com/dcaribou/transfermarkt-datasets) (CC0), 6 Temmuz 2026'ya kadar. Her maçta iki takımın hocasının adı var.
2. **Hoca dönemleri.** Aynı kulüpte aynı hocayla art arda oynanan lig maçları.
   - 3 veya daha az lig maçı süren hocalar *geçici hoca* sayıldı ve ayrı bir değişiklik olarak değil, önceki değişikliğin devamı olarak ele alındı.
   - **A → X (≤3 maç) → A** kalıbı tek bir A dönemi sayıldı. Hoca ceza veya hastalık yüzünden kenarda olmayınca Transfermarkt o maçlara yardımcısını yazıyor; bu gerçek bir hoca değişikliği değil.
3. **Olay (tedavi).** Sezon ortasında kalıcı bir hocanın gidişi. Göreli maç 0 = yeni (veya geçici) hocanın ilk lig maçı. Öncesinde en az 7, sonrasında en az 5 maç olan 897 değişiklik analizde.
4. **Kontrol grubu (eşleştirme).** Her değişiklik için 5 kontrol anı:
   - aynı lig,
   - son 4 maçta **birebir aynı** puan,
   - o 4 maçtan önceki sezon ortalaması (takımın "normal seviyesi") ve sezon haftası en yakın,
   - o maçta ve önceki 10 maçta hocası değişmemiş.
5. **Etki.** Sonraki 10 maçta değiştirenlerin ortalaması − eşleşen kontrollerin ortalaması. Güven aralıkları olay bazında bootstrap (2.000 tekrar).
6. **Rakip gücü (Elo).** Bahis oranları Türkiye'den erişilemediği için 88.216 kulüp maçından (lig, kupa, Avrupa) kendi Elo modelim kuruldu (K = 20, gol farkı çarpanlı). Elo farkı → beklenen puan eşlemesi veriden kalibre edildi. Sonuç ölçüsü: *alınan puan − beklenen puan*.

### Yolda yakalanan hatalar

1. **Geleceğe bakarak kontrol seçmek.** İlk sürümde kontrol adayları için "önceki **ve sonraki** 10 maçta hoca değişmemiş olsun" şartı vardı. Bu geleceğe göre seçimdir: hocasını tutabilen takımlar zaten sonradan iyi gidenlerdir. Bu yanlılık Süper Lig etkisini yapay olarak **−0,17**'ye çekiyordu (hoca değiştirmek zararlı gibi). Şart sadece geçmişe bakacak şekilde düzeltildi ([`src/control_group.py`](src/control_group.py) içindeki not). Kontrol takımları sonradan hocasını gönderebilir; bu, "o anda göndermeme" kararının gerçek sonucudur (intention-to-treat).
2. **Sahte hoca değişiklikleri.** İnteraktif sayfada en iyi değişiklikler listesinde "Nottingham Forest: Nuno → (yardımcısı) → Nuno" görünce fark ettim: hocanın 1–3 maçlık yokluğu değişiklik sayılıyordu. 78 sahte değişiklik (%7) bulunup temizlendi ([`src/build_spells.py`](src/build_spells.py) içindeki `absorb_short_absences`). Ana sonuç değişmedi.

### Sağlamlık

Elo ayarları değiştirilince Süper Lig sonucu her seferinde sıfıra yakın kalıyor ([`reports/robustness_elo.csv`](reports/robustness_elo.csv)):

| K | Ev avantajı | R² | 7 lig etki | Süper Lig etki |
|---:|---:|---:|---|---|
| 10 | 60 | 0,152 | +0,007 [−0,02, +0,04] | −0,002 [−0,07, +0,06] |
| **20** | **60** | **0,156** | +0,022 [−0,01, +0,05] | +0,011 [−0,05, +0,07] |
| 30 | 60 | 0,154 | +0,035 [+0,01, +0,06] | +0,020 [−0,04, +0,08] |
| 20 | 30 | 0,156 | +0,022 [−0,01, +0,05] | +0,010 [−0,05, +0,07] |
| 20 | 90 | 0,156 | +0,022 [−0,01, +0,05] | +0,010 [−0,05, +0,07] |

![Elo kalibrasyonu](reports/figures/elo_calibration.png)

### Sınırlamalar

- **Tek bir değişikliğin etkisi çok gürültülü.** 10 maç az; sonuçlar grup ortalamaları olarak okunmalı.
- **Seçim gözlenmeyen nedenlere de bağlı.** Eşleştirme formu ve takım seviyesini dengeler, ama soyunma odası, sakatlık veya yönetim krizi gibi gözlenmeyen nedenleri dengeleyemez.
- **Elo, bahis oranları kadar bilgili değil.** Sadece sonuçlara bakar; sakatlık ve kadro haberlerini içermez. 2012/13 sezonu Elo'nun oturma dönemidir.
- **Çoklu karşılaştırma.** Çok sayıda alt grup ve sezon test edildi; sınırda anlamlı sonuçların bir kısmı şans olabilir.
- **Simülatör daha kaba.** Simülatördeki karşılaştırma eşleştirme yerine benzer durumların ortalamasını kullanır (son 4 maçta ±1 puan, aynı seviye); keşif içindir, ana sonuç yukarıdaki tablodur.
- **Kapsam.** Sadece sezon içi değişiklikler ve sonraki 10 maç. Uzun vadeli etki (sezon sonu sıralama, sonraki sezon) incelenmedi.

---

## Projeyi çalıştırma

Gereksinimler: Python 3.9+, Node 20+.

```bash
./run_pipeline.sh            # veriyi indirir, tüm tabloları, grafikleri ve web verisini üretir (~2 dk)
./run_pipeline.sh --robust   # + Elo duyarlılık testi

cd web
npm install
npm run dev                  # http://localhost:5173
```

## Proje yapısı

```
src/
  build_spells.py     # ham maçlar → hoca dönemleri ve sezon içi değişiklikler
  event_study.py      # naif önce/sonra grafiği
  elo.py              # Elo puanları ve maç başına beklenen puan
  control_group.py    # eşleştirme, etki tahmini, kontrol grafikleri
  heterogeneity.py    # değişiklik bazında etki, sezon ve alt grup tabloları
  robustness_elo.py   # Elo ayarlarına duyarlılık testi
  names.py            # kulüp adlarını okunur hale getirir (Beşiktaş, Fenerbahçe, AS Roma...)
  export_web.py       # arayüz için JSON (7 lig, simülatör havuzu, kulüp zaman çizelgeleri)
  current_season.py   # 2026/27 sekmesi: tempo, hoca karnesi, hoca karuseli
data/processed/       # spells.csv, changes.csv, change_effects*.csv (küçük, repoda)
data/season_2026_27/  # bu sezonun hoca değişiklikleri (Wikipedia'dan elle derlendi, kaynaklar SOURCES.md'de)
reports/              # özet tablolar ve grafikler
web/                  # React + D3 arayüz (statik site, GitHub Pages; Türkçe / English / Italiano, metinler web/src/i18n.jsx)
```

## Veri ve lisans

Maç verisi: [transfermarkt-datasets](https://github.com/dcaribou/transfermarkt-datasets) (CC0 1.0), kaynağı [Transfermarkt](https://www.transfermarkt.com). Ham veri bu repoda tutulmaz; `run_pipeline.sh` ile indirilir.

2026/27 sezonu: Wikipedia lig sayfalarının hoca değişiklikleri tabloları (CC BY-SA 4.0), 29 Kasım 2026 itibarıyla. Ayrıntılar: [`data/season_2026_27/SOURCES.md`](data/season_2026_27/SOURCES.md).
