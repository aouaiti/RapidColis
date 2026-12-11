import { useEffect, useMemo, useRef, useState } from 'react';
import * as k from './iso/iso-kit.mjs';
import './iso/iso.css';
import { TRUCKS, RULES, hhmm } from './schedule.js';
import { COLORS } from './theme.js';

const W = 760, H = 470;
const P = k.fitProjection(
  [...k.boxCorners({ x: -180, y: -125, w: 360, d: 240, r: 0 }, -14, 0), [-165, -118, 52], [170, -103, 108], [35, -103, 108]],
  W, H, { pad: 14, azimuth: 40 },
);
const S = (paths, style) => k.solidSvg(paths, style);
const L = (d, style) => k.lineSvg(d, style);
const box = (x, y, w, d, z, h, style, r = 1) => S(k.slabOf({ x, y, w, d, r }, z, h, P, 3, 0.4), style);
const pt = (p) => k.iso(p, P);
const poly = (points) => k.pathOf(points.map(pt), true);

const BAYS = { T1: 40, T2: 70, T3: 100, T4: 130, T5: 160 };
const DOCKS = [-115, -48];
const PARK_Y = -14, GATE_Y = 80;
const BOARD = { x: 36, y: -103, w: 134, z: 38, h: 68, face: -97.8 };
const COL = (BOARD.w - 18) / (RULES.close - RULES.open);
const ROW = (BOARD.h - 14) / TRUCKS.length;
const colX = (hour) => BOARD.x + 15 + (hour - RULES.open) * COL;
const rowZ = (i) => BOARD.z + BOARD.h - 8 - (i + 1) * ROW;

function scenery() {
  const plate = { x: -180, y: -125, w: 360, d: 240, r: 10 };
  const out = [`<path class="iso-halo" d="${k.haloOf(plate, -12, 12, P)}"/>`, S(k.slabOf(plate, -12, 12, P, 8, 1.6), { tone: 'mid' })];
  // road and gate
  out.push(box(-172, 66, 344, 40, 0, 0.6, { tone: 'lo', crease: 'none' }));
  out.push(L(k.segment([-166, 86, 0.6], [166, 86, 0.6], P), { tone: 'mid', dashed: true }));
  // parking bays
  out.push(L(Object.values(BAYS).concat(190).map((x) => k.segment([x - 15, -42, 0], [x - 15, 20, 0], P)).join(''), { tone: 'lo' }));
  // hall walls
  out.push(box(-168, -118, 178, 5, 0, 52, { tone: 'mid' }));
  out.push(box(-168, -113, 5, 62, 0, 52, { tone: 'mid' }));
  out.push(L([14, 26, 38].map((z) => k.segment([-163, -113, z], [10, -113, z], P)).join(''), { tone: 'faint' }));
  // board
  for (const x of [BOARD.x + 6, BOARD.x + BOARD.w - 10]) out.push(box(x, BOARD.y, 4, 4, 0, BOARD.z, { tone: 'lo' }));
  out.push(box(BOARD.x, BOARD.y, BOARD.w, 5, BOARD.z, BOARD.h, { tone: 'mid' }));
  const text = (x, z, s, anchor) => k.faceTextSvg(k.sideMatrix([x, BOARD.face], z, P, 'left'), s, { size: 5.5, anchor, tone: 'hi' });
  TRUCKS.forEach((t, i) => {
    out.push(text(BOARD.x + 3, rowZ(i) + 2.5, t.id));
    out.push(L(k.segment([BOARD.x + 13, BOARD.face, rowZ(i)], [BOARD.x + BOARD.w - 3, BOARD.face, rowZ(i)], P), { tone: 'faint' }));
  });
  for (let h = RULES.open; h < RULES.close; h += 3) out.push(text(colX(h), BOARD.z + BOARD.h - 6, `${h}h`));
  // conveyor
  for (let x = -148; x <= -8; x += 35) out.push(box(x, -88, 3, 14, 0, 12, { tone: 'lo' }));
  out.push(box(-154, -89, 158, 16, 12, 4, { tone: 'mid' }));
  out.push(L(Array.from({ length: 26 }, (_, i) => k.segment([-150 + i * 6, -89, 16], [-150 + i * 6, -73, 16], P)).join(''), { tone: 'faint' }));
  out.push(box(-92, -95, 5, 5, 0, 38, { tone: 'mid' }));
  return out.join('');
}

function dockFront() {
  const out = [box(-92, -71, 5, 5, 0, 38, { tone: 'mid' }), box(-93, -96, 7, 31, 38, 7, { tone: 'hi' })];
  out.push(box(-160, -54, 165, 15, 0, 11, { tone: 'mid' }));
  DOCKS.forEach((x, i) => {
    for (const dx of [-17, 14]) out.push(box(x + dx, -40, 3, 3, 0, 18, { tone: 'lo' }));
    out.push(k.faceTextSvg(k.topMatrix([x - 5, -44], 11, P), `D${i + 1}`, { size: 8, tone: 'hi' }));
  });
  return out.join('');
}

// A truck built around (0,0), cab towards +y.
function truckSvg(t) {
  const tall = { van: 14, rigid: 25, reefer: 22, adr: 19 }[t.kind];
  const wheel = (x, y) => box(x, y, 4, 9, 0, 8, { tone: 'lo' }, 3);
  const out = [wheel(-12, -20), wheel(-12, 11), box(-9, -24, 18, 47, 4, 4, { tone: 'lo' }), wheel(8, -20), wheel(8, 11)];
  out.push(box(-11, -24, 22, 31, 8, tall, { tone: 'hi' }));
  out.push(L([-17, -10, -3].map((y) => k.segment([11, y, 10], [11, y, 6 + tall], P)).join(''), { tone: 'faint' }));
  if (t.kind === 'reefer') out.push(box(-7, 1, 14, 7, 8 + tall, 6, { tone: 'mid' }));
  if (t.kind === 'adr') out.push(`<path d="${poly([[11.2, -10, 24], [11.2, -5, 19], [11.2, -10, 14], [11.2, -15, 19]])}" fill="${COLORS.express}"/>`);
  out.push(box(-10, 9, 20, 15, 8, 13, { tone: 'mid' }, 3));
  out.push(`<path class="glass" d="${poly([[-7, 24.2, 13], [7, 24.2, 13], [7, 24.2, 19], [-7, 24.2, 19]])}"/>`);
  out.push(k.dotsSvg([pt([-7, 24.3, 10]), pt([7, 24.3, 10])], { size: 1 }));
  out.push(k.faceTextSvg(k.topMatrix([-6, -10], 8 + tall, P), t.id, { size: 8, tone: 'hi' }));
  return out.join('');
}

const lerp = (a, b, f) => a + (b - a) * Math.min(1, Math.max(0, f));

// Where a truck is at a given hour, from its trips of the day.
function placeTruck(id, hour, trips) {
  const home = BAYS[id];
  for (const t of trips) {
    const dock = DOCKS[t.dock];
    if (hour >= t.start - 0.4 && hour < t.start) return { x: lerp(home, dock, (hour - t.start + 0.4) / 0.4), y: PARK_Y + 28 * Math.sin(Math.PI * (hour - t.start + 0.4) / 0.4), o: 1 };
    if (hour >= t.start && hour < t.depart) return { x: dock, y: PARK_Y, o: 1 };
    if (hour >= t.depart && hour < t.depart + 0.7) {
      const f = (hour - t.depart) / 0.7;
      return { x: dock, y: lerp(PARK_Y, GATE_Y, f), o: 1 - Math.max(0, f - 0.6) / 0.4 };
    }
    if (hour >= t.depart + 0.7 && hour < t.end - 0.6) return { x: dock, y: GATE_Y, o: 0 };
    if (hour >= t.end - 0.6 && hour < t.end) {
      const f = (hour - t.end + 0.6) / 0.6;
      return { x: home, y: lerp(GATE_Y, PARK_Y, f), o: Math.min(1, f * 2.5) };
    }
  }
  return { x: home, y: PARK_Y, o: 1 };
}

export default function Hub({ trips, day, broken, t }) {
  const svg = useRef(null);
  const clock = useRef(null);
  const still = useMemo(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches, []);
  const [playing, setPlaying] = useState(!still);
  const hour = useRef(still ? 12 : RULES.open);
  const today = useMemo(() => trips.filter((x) => x.day === day), [trips, day]);

  const markup = useMemo(() => {
    const tiles = today.map((trip, n) => {
      const i = TRUCKS.findIndex((x) => x.id === trip.truck), z = rowZ(i) + 1.2, y = BOARD.face + 0.2;
      return `<path data-tile="${n}" fill="${COLORS[trip.job.type]}" d="${poly([[colX(trip.start), y, z], [colX(trip.end) - 0.8, y, z], [colX(trip.end) - 0.8, y, z + ROW - 2.4], [colX(trip.start), y, z + ROW - 2.4]])}"/>`;
    }).join('');
    const parcels = Array.from({ length: 7 }, (_, i) => `<g data-parcel="${i}">${box(-152, -85, 9, 9, 16, i % 3 === 0 ? 10 : 7, { tone: 'hi', lit: i % 3 === 0 })}</g>`).join('');
    const cone = broken ? [[56, 26], [84, 26]].map(([x, y]) => S(k.cylinder(x, y, 3.5, 0, 1.5, P, 16), { tone: 'lo' }) + `<path d="${poly([[x - 2.5, y, 1.5], [x, y, 13], [x + 2.5, y, 1.5]])}" fill="${COLORS.express}"/>`).join('') : '';
    const trucks = TRUCKS.map((x) => `<g data-truck="${x.id}" class="${broken && x.id === 'T2' ? 'broken' : ''}">${truckSvg(x)}</g>`).join('');
    return `${scenery()}<g>${tiles}</g><path data-now class="now"/><g data-parcels>${parcels}</g>${dockFront()}<g data-trucks>${trucks}</g>${cone}`;
  }, [today, broken]);

  useEffect(() => {
    const root = svg.current;
    const group = root.querySelector('[data-trucks]');
    const trucks = TRUCKS.map((x) => ({ id: x.id, el: root.querySelector(`[data-truck="${x.id}"]`) }));
    const tiles = [...root.querySelectorAll('[data-tile]')];
    const parcels = [...root.querySelectorAll('[data-parcel]')];
    const now = root.querySelector('[data-now]');
    let order = '', raf, last, visible = true;

    const draw = () => {
      const h = hour.current;
      const placed = trucks.map((x) => ({ ...x, ...placeTruck(x.id, h, today.filter((a) => a.truck === x.id)) }));
      placed.forEach((x) => {
        x.el.setAttribute('transform', k.translateAlong(P, [x.x, x.y, 0]));
        x.el.style.opacity = x.o;
      });
      placed.sort((a, b) => k.depthOf([a.x, a.y, 0], P) - k.depthOf([b.x, b.y, 0], P));
      const next = placed.map((x) => x.id).join();
      if (next !== order) { order = next; placed.forEach((x) => group.appendChild(x.el)); }
      tiles.forEach((el, n) => { el.style.opacity = h >= today[n].start ? 1 : 0; });
      parcels.forEach((el, i) => el.setAttribute('transform', k.translateAlong(P, [(h * 55 + i * 21) % 146, 0, 0])));
      now.setAttribute('d', k.segment([colX(h), BOARD.face + 0.4, BOARD.z + 4], [colX(h), BOARD.face + 0.4, BOARD.z + BOARD.h - 8], P));
      if (clock.current) {
        clock.current.textContent = hhmm(Math.floor(h * 12) / 12);
        clock.current.nextElementSibling.value = h;
      }
    };

    const tick = (time) => {
      if (playing && visible && last !== undefined) {
        hour.current += Math.min(0.05, (time - last) / 1000) * 0.55;
        if (hour.current > RULES.close) hour.current = RULES.open;
        draw();
      }
      last = time;
      raf = requestAnimationFrame(tick);
    };
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; });
    io.observe(root);
    root.redraw = draw;
    draw();
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); io.disconnect(); };
  }, [markup, today, playing]);

  return (
    <figure className="card iso" data-theme="light">
      <svg ref={svg} className="iso-svg" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={t.figureLabel} dangerouslySetInnerHTML={{ __html: markup }} />
      <div className="player">
        <button type="button" onClick={() => setPlaying(!playing)}>{playing ? t.pause : t.play}</button>
        <output ref={clock} />
        <input type="range" min={RULES.open} max={RULES.close} step="0.05" defaultValue={hour.current} aria-label={t.hour}
          onChange={(e) => { setPlaying(false); hour.current = Number(e.target.value); svg.current.redraw(); }} />
      </div>
      <figcaption>{t.figureCaption}</figcaption>
    </figure>
  );
}
