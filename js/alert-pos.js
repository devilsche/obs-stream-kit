/* Platz der Alert-Kästen (alerts/_alerts.css): Standard oben, damit Mitte und Fadenkreuz frei bleiben; ?pos=center = Bildmitte. */
if (new URLSearchParams(location.search).get('pos') === 'center') document.documentElement.setAttribute('data-pos', 'center');
