# Hoca değiştirmek işe yarıyor mu?

**Süper Lig + Avrupa'nın 6 büyük ligi · 2012–2026 · 1.139 sezon içi hoca değişikliği**

Kötü giden takım hocasını gönderir, yeni hocayla puanlar yükselir. Ama hocasını *göndermeyen* takımlar da aynı şekilde toparlanıyorsa? Bu proje, benzer kötü seriye girip hocasını **tutan** takımları kontrol grubu olarak kullanarak sezon içi hoca değişikliklerinin gerçek etkisini ölçüyor.

🔗 **İnteraktif sayfa:** _(GitHub Pages'te yayınlandıktan sonra link buraya gelecek)_

> **TL;DR (English):** Using 14 seasons of Transfermarkt data across 7 European leagues, I matched 954 mid-season managerial changes to 4,770 "near-sack" situations where clubs in an identical 4-game slump kept their manager. The Süper Lig changes managers more than any other league (22.2 per season, vs. 8.6 in the Premier League) yet the effect on the next 10 games is **zero** (+0.00 pts/game after an Elo-based opponent-strength adjustment). The apparent "new manager bounce" is regression to the mean. Across all 7 leagues there are weak signals that changes work slightly better when the new manager is experienced and appointed directly (no caretaker). The Bundesliga is the only league with a clear positive effect.

---

## Bulgular

### 1. Süper Lig, Avrupa'da en çok hoca değiştiren lig

| Lig | Sezon içi değişiklik | Sezon başına |
|---|---:|---:|
| **Süper Lig** | 311 | **22,2** |
| Liga Portugal | 190 | 13,6 |
| Serie A | 148 | 10,6 |
| LaLiga | 139 | 9,9 |
| Bundesliga | 125 | 8,9 |
| Premier League | 121 | 8,6 |
| Ligue 1 | 105 | 7,5 |

### 2. "Yeni hoca etkisi" aslında ortalamaya dönüş

Sadece hocasını değiştiren takımlara bakınca güçlü bir etki görünüyor: puanlar değişiklikten hemen önce dibe vuruyor (son maçta 0,37), yeni hocayla 1,2'nin üstüne çıkıyor.

![Naif olay çalışması](reports/figures/event_study_naive.png)

Ama aynı kötü seriye girip hocasını tutan takımlar da **aynı hızla** toparlanıyor:

![Kontrol grubuyla Süper Lig](reports/figures/event_study_control_super_lig.png)

### 3. Etki: sonraki 10 maçta, maç başına puan

| Lig | n | Ham puan | %95 GA | Elo düzeltmeli | %95 GA |
|---|---:|---:|---|---:|---|
| **Süper Lig** | 244 | +0,01 | [−0,05, +0,08] | **+0,00** | [−0,06, +0,06] |
| Liga Portugal | 155 | +0,05 | [−0,03, +0,13] | +0,02 | [−0,05, +0,09] |
| Premier League | 106 | +0,06 | [−0,04, +0,17] | +0,04 | [−0,05, +0,13] |
| LaLiga | 124 | +0,01 | [−0,09, +0,10] | −0,02 | [−0,11, +0,06] |
| Serie A | 130 | +0,07 | [−0,02, +0,16] | +0,03 | [−0,04, +0,12] |
| **Bundesliga** | 100 | +0,15 | [+0,07, +0,24] | **+0,11** | [+0,03, +0,18] |
| Ligue 1 | 95 | +0,04 | [−0,07, +0,15] | −0,02 | [−0,11, +0,07] |
| **7 lig** | 954 | +0,05 | [+0,02, +0,08] | **+0,02** | [−0,01, +0,05] |

Ham puandaki küçük olumlu etkinin yarısından fazlası, hocasını değiştiren takımların biraz daha güçlü olmasından kaynaklanıyor (değişiklik anında Elo 1476'ya karşı 1459). Rakip gücü düzeltilince 7 lig etkisi de anlamsızlaşıyor.

### 4. Ne zaman işe yarıyor? (7 lig, Elo düzeltmeli)

| Koşul | Etki | %95 GA | |
|---|---:|---|---|
| Yeni hoca 7 ligde daha önce görev yapmış (deneyimli) | +0,05 | [+0,01, +0,08] | işaret |
| Yeni hoca 7 ligde ilk kez görev alıyor | −0,02 | [−0,07, +0,02] | |
| Doğrudan kalıcı yeni hoca | +0,04 | [+0,00, +0,07] | işaret |
| Önce geçici hoca | −0,03 | [−0,09, +0,03] | |

Çok sayıda alt grup test edildiği için bunlar kesin bulgu değil, **zayıf ama tutarlı işaretler** olarak okunmalı. Ham puanda görünen "güçlü takımlarda işe yarıyor" sonucu Elo düzeltmesiyle ortadan kalkıyor.

Sezon sezon ve kulüp kulüp sonuçlar interaktif sayfada.

---

## Yöntem

1. **Veri.** [transfermarkt-datasets](https://github.com/dcaribou/transfermarkt-datasets) (CC0), 6 Temmuz 2026'ya kadar. Her maçta iki takımın hocasının adı var.
2. **Hoca dönemleri.** Aynı kulüpte aynı hocayla art arda oynanan lig maçları. 3 veya daha az lig maçı süren hocalar *geçici hoca* sayıldı ve ayrı bir değişiklik olarak değil, önceki değişikliğin devamı olarak ele alındı.
3. **Olay (tedavi).** Sezon ortasında kalıcı bir hocanın gidişi. Göreli maç 0 = yeni (veya geçici) hocanın ilk lig maçı. Öncesinde en az 7, sonrasında en az 5 maç olan 954 değişiklik analizde.
4. **Kontrol grubu (eşleştirme).** Her değişiklik için 5 kontrol anı:
   - aynı lig,
   - son 4 maçta **birebir aynı** puan,
   - o 4 maçtan önceki sezon ortalaması (takımın "normal seviyesi") ve sezon haftası en yakın,
   - o maçta ve önceki 10 maçta hocası değişmemiş.
5. **Etki.** Sonraki 10 maçta değiştirenlerin ortalaması − eşleşen kontrollerin ortalaması. Güven aralıkları olay bazında bootstrap (2.000 tekrar).
6. **Rakip gücü (Elo).** Bahis oranları Türkiye'den erişilemediği için 88.216 kulüp maçından (lig, kupa, Avrupa) kendi Elo modelim kuruldu (K = 20, gol farkı çarpanlı). Elo farkı → beklenen puan eşlemesi veriden kalibre edildi. Sonuç ölçüsü: *alınan puan − beklenen puan*.

### Yolda yakalanan hata

İlk sürümde kontrol adayları için "önceki **ve sonraki** 10 maçta hoca değişmemiş olsun" şartı vardı. Bu geleceğe göre seçimdir: hocasını tutabilen takımlar zaten sonradan iyi gidenlerdir. Bu yanlılık Süper Lig etkisini yapay olarak **−0,17**'ye çekiyordu (hoca değiştirmek zararlı gibi). Şart sadece geçmişe bakacak şekilde düzeltildi ([`src/control_group.py`](src/control_group.py) içindeki not). Kontrol takımları sonradan hocasını gönderebilir; bu, "o anda göndermeme" kararının gerçek sonucudur (intention-to-treat).

### Sağlamlık

Elo ayarları değiştirilince Süper Lig sonucu her seferinde sıfıra yakın kalıyor ([`reports/robustness_elo.csv`](reports/robustness_elo.csv)):

| K | Ev avantajı | R² | 7 lig etki | Süper Lig etki |
|---:|---:|---:|---|---|
| 10 | 60 | 0,152 | +0,005 [−0,03, +0,03] | −0,010 [−0,07, +0,05] |
| **20** | **60** | **0,156** | +0,019 [−0,01, +0,05] | +0,002 [−0,06, +0,06] |
| 30 | 60 | 0,154 | +0,031 [+0,00, +0,06] | +0,012 [−0,05, +0,07] |
| 20 | 30 | 0,156 | +0,019 [−0,01, +0,05] | +0,002 [−0,06, +0,06] |
| 20 | 90 | 0,156 | +0,018 [−0,01, +0,05] | +0,002 [−0,06, +0,06] |

![Elo kalibrasyonu](reports/figures/elo_calibration.png)

### Sınırlamalar

- **Tek bir değişikliğin etkisi çok gürültülü.** 10 maç az; sonuçlar grup ortalamaları olarak okunmalı.
- **Seçim gözlenmeyen nedenlere de bağlı.** Eşleştirme formu ve takım seviyesini dengeler, ama soyunma odası, sakatlık veya yönetim krizi gibi gözlenmeyen nedenleri dengeleyemez.
- **Elo, bahis oranları kadar bilgili değil.** Sadece sonuçlara bakar; sakatlık ve kadro haberlerini içermez. 2012/13 sezonu Elo'nun oturma dönemidir.
- **Çoklu karşılaştırma.** Çok sayıda alt grup ve sezon test edildi; sınırda anlamlı sonuçların bir kısmı şans olabilir.
- **Kapsam.** Sadece sezon içi değişiklikler ve sonraki 10 maç. Uzun vadeli etki (sezon sonu sıralama, sonraki sezon) incelenmedi.

---

## Projeyi çalıştırma

Gereksinimler: Python 3.9+, Node 20+.

```bash
./run_pipeline.sh            # veriyi indirir, tüm tabloları, grafikleri ve web verisini üretir (~1 dk)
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
  export_web.py       # arayüz için JSON
data/processed/       # spells.csv, changes.csv, change_effects*.csv (küçük, repoda)
reports/              # özet tablolar ve grafikler
web/                  # React + D3 arayüz (statik site)
```

## Veri ve lisans

Maç verisi: [transfermarkt-datasets](https://github.com/dcaribou/transfermarkt-datasets) (CC0 1.0), kaynağı [Transfermarkt](https://www.transfermarkt.com). Ham veri bu repoda tutulmaz; `run_pipeline.sh` ile indirilir.
