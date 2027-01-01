#!/bin/sh
# Ortsdaten für die Reklametafeln im Race holen oder erneuern, nach data/geo/:
#   city.mmdb   grober Ort zu einer IP (race_srv/geo.py): DB-IP City Lite, CC BY 4.0, rund 125 MB
#   places.db   Postleitzahlen und Orte weltweit (race_srv/places.py): GeoNames, CC BY 4.0
set -u
cd "$(dirname "$0")/.."; mkdir -p data/geo; g=data/geo; bad=1
for m in "$(date +%Y-%m)" "$(date -d '-10 days' +%Y-%m)" "$(date -d '-40 days' +%Y-%m)"; do
  if curl -fsS -m 600 -o $g/neu.mmdb.gz "https://download.db-ip.com/free/dbip-city-lite-$m.mmdb.gz" && gunzip -f $g/neu.mmdb.gz && mv $g/neu.mmdb $g/city.mmdb; then echo "DB-IP: Stand $m"; bad=0; break; fi
done
[ $bad = 0 ] || echo "DB-IP: keine Datenbank gefunden" >&2
if curl -fsS -m 600 -o $g/zip.zip https://download.geonames.org/export/zip/allCountries.zip && curl -fsS -m 600 -o $g/cities.zip https://download.geonames.org/export/dump/cities1000.zip \
  && python3 -m race_srv.places $g/zip.zip $g/cities.zip $g/neu.db && mv $g/neu.db $g/places.db; then echo "GeoNames: erneuert"; else echo "GeoNames: nicht erneuert" >&2; bad=1; fi
rm -f $g/zip.zip $g/cities.zip $g/neu.db $g/neu.mmdb.gz
exit $bad
