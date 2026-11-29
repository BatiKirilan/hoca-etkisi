#!/usr/bin/env bash
# Tüm analizi baştan çalıştırır: veriyi indirir, tabloları ve grafikleri üretir, web verisini dışa aktarır.
# Kullanım: ./run_pipeline.sh            (sağlamlık testi hariç, ~1 dk)
#           ./run_pipeline.sh --robust   (Elo duyarlılık testi dahil)
set -euo pipefail
cd "$(dirname "$0")"

PY=".venv/bin/python"
if [ ! -x "$PY" ]; then
  echo "→ Python ortamı kuruluyor (.venv)"
  python3 -m venv .venv
  .venv/bin/pip install -q --upgrade pip
  .venv/bin/pip install -q -r requirements.txt
fi

BASE="https://pub-e682421888d945d684bcae8890b0ec20.r2.dev/data"
mkdir -p data/raw data/processed reports/figures
for f in games clubs competitions; do
  if [ ! -f "data/raw/$f.csv.gz" ]; then
    echo "→ İndiriliyor: $f.csv.gz (transfermarkt-datasets, CC0)"
    curl -sSfL "$BASE/$f.csv.gz" -o "data/raw/$f.csv.gz"
  fi
done

echo "→ 1/6 Hoca dönemleri ve değişiklikler";     $PY -I src/build_spells.py data/raw/games.csv.gz data/processed
echo "→ 2/6 İlk olay çalışması (naif)";           $PY -I src/event_study.py data/processed reports/figures
echo "→ 3/6 Elo ve beklenen puan";                $PY -I src/elo.py data/raw/games.csv.gz data/processed reports/figures
echo "→ 4/6 Kontrol grubu ve lig etkileri";       $PY -I src/control_group.py data/processed reports/figures
echo "→ 5/6 Alt gruplar (ham ve Elo düzeltmeli)"
$PY -I src/heterogeneity.py data/processed reports points
$PY -I src/heterogeneity.py data/processed reports pts_over_xpts
if [ "${1:-}" = "--robust" ]; then
  echo "→ Elo duyarlılık testi";                   $PY -I src/robustness_elo.py data/raw/games.csv.gz data/processed reports
fi
echo "→ 6/6 Web verisi";                          $PY -I src/export_web.py data/processed web/public/data
echo "→ Bu sezon (2026/27, elle derlenen liste)"; $PY -I src/current_season.py data/season_2026_27/changes.csv data/processed web/public/data
echo "✓ Bitti. Arayüz için: cd web && npm install && npm run dev"
