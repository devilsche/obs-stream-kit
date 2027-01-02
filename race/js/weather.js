/* Race – Wetter für alles, was nicht zur Landschaft gehört (Autos, Scheiben, Lichter). world.js stellt es vor dem ersten Auto ein und zählt time weiter.
 *   WX = { wet, night }, TIME (Uniform), DRY (Uniform: 1 = im Menü steht das Auto auf einer trockenen Strecke, plate.js)
 *   DROPS                GLSL für Scheiben: vec2 drops(Punkt am Auto, Flächennormale, Zeit) → Deckung, Helligkeit der Tropfen; die Frontscheibe wird dort frei, wo das Blatt gerade war (wipers.js) */
export const WX = { wet: 0, night: 0 }, TIME = { value: 0 }, DRY = { value: 0 };
export const DROPS = `uniform float wxT; float wh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
// Sekunden, seit das Blatt hier war → 0 frisch gewischt … 1 voller Tropfen. wpO = Mitte und Hochachse der Scheibe (y, z), wpA = quer, hoch, Länge, Blatt, wpB = Seite, Winkel von, bis, wpT = Takt, Dauer, läuft
uniform vec4 wpO, wpA[2]; uniform vec3 wpB[2], wpT;
float wiped(vec3 o){ if (wpT.z < .25) return 1.; float age = 1.; vec2 p = vec2(o.x, dot(o.yz - wpO.xy, wpO.zw)); if (abs(dot(o.yz - wpO.xy, vec2(-wpO.w, wpO.z))) > .3) return 1.;
  for (int i = 0; i < 2; i++) { vec4 A = wpA[i]; if (A.z <= 0.) continue; vec2 d = p - A.xy; d.x *= -wpB[i].x; float r = length(d), a = (atan(d.y, d.x) - wpB[i].y) / (wpB[i].z - wpB[i].y); if (r < A.z - A.w || r > A.z || a < 0. || a > 1.) continue; if (wpT.z < .75) { age = min(age, .45); continue; }
    float q = acos(1. - 2. * a) / 6.2831853; age = min(age, smoothstep(0., 1.25, min(fract(wpT.x - q), fract(wpT.x + q)) * wpT.y)); }
  return age; }
vec2 drops(vec3 o, vec3 n, float t){ vec2 u = abs(n.x) > .62 ? o.zy : vec2(o.x, o.y - o.z * .55); bool front = abs(n.x) <= .62 && o.z > 0.; vec2 r = vec2(0.);
  float age = front ? wiped(o) : 1.;
  for (int k = 0; k < 3; k++) { float s = k == 0 ? 42. : k == 1 ? 78. : 21.; vec2 q = u * s + float(k) * 13.7; if (k == 2) { q.x *= 1.6; q.y *= .55; q.y += t * (front ? -1.6 : .9) * (.4 + wh(vec2(floor(q.x), 3.))); } vec2 c = floor(q); float h = wh(c), life = k == 2 ? 1. : fract(h * 7. + t * .13); vec2 f = fract(q) - .5 - (vec2(wh(c + 3.), wh(c + 8.)) - .5) * .5; float R = max(.004, (.12 + .24 * wh(c + 5.)) * smoothstep(0., .12, life) * (.45 + .55 * age)), l = length(f);
    if (h > (k == 2 ? .93 : .5) && (!front || age > wh(c + 11.) * .9)) { float in1 = 1. - smoothstep(R * .72, R, l); r = mix(r, vec2(1., .30 - .55 * f.y / max(R, .01) + .5 * (1. - smoothstep(0., .35, length(f - vec2(-.3, .35) * R) / max(R, .01)))), in1); } }
  return r; }`;
