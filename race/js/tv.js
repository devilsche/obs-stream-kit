/* Race – Fernsehbild im Spiel nach der eigenen Zieldurchfahrt: dieselbe Regie wie in der OBS-Übertragung (director.js). Solange noch Menschen fahren, zeigt sie die.
 *   createTv({ T, scene, cam }) → { on, start(autos), stop(), update(dt, race) → { car, focus, cut, kind, zoom } | null, eye(auto, bild) }
 * Die Streckenkameras werden erst beim ersten Mal gesucht. */
import * as THREE from 'three';
import { createDirector } from './director.js';
export function createTv({ T, scene, cam, mirror }) {
  let D = null, on = false; const look = new THREE.Object3D();
  function rows(race) {
    const st = race.standings(), people = st.some((s) => !s.time && s.c.human); let gap = 0;
    const l = st.map((s) => { const r = { slot: s.c.slot, uid: s.uid, name: s.name, place: s.place, prog: s.c.prog, done: s.time, gap: s.gap, ahead: Math.max(0, s.gap - gap), human: !!s.c.human, bot: !!s.c.bot, speed: s.c.speed, best: s.best, seen: !people || !!s.c.human }; gap = s.gap; return r; });
    if (l[0]) l[0].goal = race.opt.laps * T.length; return l;
  }
  return {
    get on() { return on; }, get director() { return D; },
    start(cars) { D ||= createDirector({ T, scene, cam, aspect: cam.aspect, mirror }); D.resize(cam.aspect); D.start(cars); on = true; }, stop() { if (D) D.stop(); on = false; },
    update(dt, race) { D.resize(cam.aspect); return D.update(dt, race.clock, rows(race), null); },
    // Detailstufe nach Größe im Bild: die Streckenkameras zoomen stark
    eye(c, o) { look.position.copy(cam.position).sub(c.v).multiplyScalar(Math.min(1, o.zoom)).add(c.v); return look; }
  };
}
