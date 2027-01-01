#!/bin/sh
# Ortsdatenbank für die Reklametafeln im Race (race_srv/geo.py) holen oder erneuern: DB-IP City Lite, CC BY 4.0, rund 125 MB
set -eu
cd "$(dirname "$0")/.."; mkdir -p data/geo; t=data/geo/neu.mmdb
for m in "$(date +%Y-%m)" "$(date -d '-10 days' +%Y-%m)" "$(date -d '-40 days' +%Y-%m)"; do
  if curl -fsS -m 600 -o $t.gz "https://download.db-ip.com/free/dbip-city-lite-$m.mmdb.gz"; then gunzip -f $t.gz; mv $t data/geo/city.mmdb; echo "Stand $m"; exit 0; fi
done
echo "Keine Datenbank gefunden" >&2; exit 1
