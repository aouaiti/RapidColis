import { useEffect, useMemo, useRef, useState } from 'react';
import * as k from './iso/iso-kit.mjs';
import './iso/iso.css';
import { hhmm } from './schedule.js';
import { scene, paintOrder, LANE, PARK_Y } from './motion.js';
import { COLORS, ROLE_COLORS, STATUS_COLORS } from './theme.js';

const W = 900, H = 520;
const PLATE = { x: -192, y: -138, w: 482, d: 254, r: 10 };
const P = k.fitProjection(
  [...k.boxCorners(PLATE, -14, 0), [-188, -132, 50], [254, -118, 112], [70, -118, 112]],
  W, H, { pad: 8, azimuth: 68, elevation: 42 },
);
const S = (paths, style) => k.solidSvg(paths, style);
const L = (d, style) => k.lineSvg(d, style);
const box = (x, y, w, d, z, h, style, r = 1) => S(k.slabOf({ x, y, w, d, r }, z, h, P, 3, 0.4), style);
const pt = (p) => k.iso(p, P);
const poly = (points) => k.pathOf(points.map(pt), true);
const floorText = (x, y, z, text, size = 9) => k.faceTextSvg(k.topMatrix([x, y], z, P), text, { size, tone: 'hi', anchor: 'middle' });
const tinted = (color, svg) => `<g style="--anatomy-paper:${color};--anatomy-top:${color};--anatomy-shade-0:${color};--anatomy-shade-1:${color}cc;--anatomy-shade-2:${color}dd;--anatomy-shade-3:${color}bb">${svg}</g>`;

const BOARD = { x: 72, y: -118, w: 182, z: 34, h: 76, face: -112.8 };
const HOURS = [5, 22];
const COL = (BOARD.w - 20) / (HOURS[1] - HOURS[0]);
const colX = (hour) => BOARD.x + 16 + (hour - HOURS[0]) * COL;

function backdrop(rows) {
  const out = [`<path class="iso-halo" d="${k.haloOf(PLATE, -12, 12, P)}"/>`, S(k.slabOf(PLATE, -12, 12, P, 8, 1.6), { tone: 'mid' })];
  out.push(box(-186, 62, 470, 46, 0, 0.6, { tone: 'lo', crease: 'none' }));
  out.push(L(k.segment([-180, 85, 0.6], [278, 85, 0.6], P), { tone: 'mid', dashed: true }));
  // lane markings: one lane per truck, so trucks never cross
  const lanes = [LANE.in, ...LANE.docks, ...Object.values(LANE.bays)];
  out.push(L(lanes.flatMap((x) => [x - 14, x + 14]).map((x) => k.segment([x, -32, 0], [x, 22, 0], P)).join(''), { tone: 'lo' }));
  out.push(floorText(LANE.in, 34, 0, '▼ IN'), ...LANE.docks.map((x, i) => floorText(x, 34, 0, `▲ D${i + 1}`)));
  out.push(box(-190, -132, 214, 5, 0, 48, { tone: 'mid' }), box(-190, -127, 5, 40, 0, 48, { tone: 'mid' }));
  out.push(L([14, 26, 38].map((z) => k.segment([-185, -127, z], [24, -127, z], P)).join(''), { tone: 'faint' }));
  // timetable board
  for (const x of [BOARD.x + 8, BOARD.x + BOARD.w - 12]) out.push(box(x, BOARD.y, 4, 4, 0, BOARD.z, { tone: 'lo' }));
  out.push(box(BOARD.x, BOARD.y, BOARD.w, 5, BOARD.z, BOARD.h, { tone: 'mid' }));
  const text = (x, z, s) => k.faceTextSvg(k.sideMatrix([x, BOARD.face], z, P, 'left'), s, { size: 6, tone: 'hi' });
  const row = (BOARD.h - 14) / rows.length;
  rows.forEach((id, i) => {
    const z = BOARD.z + BOARD.h - 9 - (i + 1) * row;
    out.push(text(BOARD.x + 3, z + 2, id), L(k.segment([BOARD.x + 14, BOARD.face, z], [BOARD.x + BOARD.w - 3, BOARD.face, z], P), { tone: 'faint' }));
  });
  for (let h = 6; h < 22; h += 3) out.push(text(colX(h), BOARD.z + BOARD.h - 7, `${h}h`));
  return out.join('');
}

function conveyor() {
  const out = [];
  for (let x = -172; x <= 10; x += 36) out.push(box(x, -90, 3, 14, 0, 11, { tone: 'lo' }));
  out.push(box(-178, -91, 196, 16, 11, 4, { tone: 'mid' }));
  out.push(L(Array.from({ length: 32 }, (_, i) => k.segment([-174 + i * 6, -91, 15], [-174 + i * 6, -75, 15], P)).join(''), { tone: 'faint' }));
  return out.join('');
}

// A truck built around (0,0), cab towards +y.
function truckSvg(id, kind) {
  const tall = { van: 14, rigid: 25, reefer: 22, adr: 19, in: 27 }[kind];
  const wheel = (x, y) => box(x, y, 4, 9, 0, 8, { tone: 'lo' }, 3);
  const out = [wheel(-12, -20), wheel(-12, 11), box(-9, -24, 18, 47, 4, 4, { tone: 'lo' }), wheel(8, -20), wheel(8, 11)];
  out.push(box(-11, -24, 22, 31, 8, tall, { tone: 'hi' }));
  out.push(L([-17, -10, -3].map((y) => k.segment([11, y, 10], [11, y, 6 + tall], P)).join(''), { tone: 'faint' }));
  if (kind === 'reefer') out.push(box(-7, 1, 14, 7, 8 + tall, 6, { tone: 'mid' }));
  if (kind === 'adr') out.push(`<path d="${poly([[11.2, -10, 24], [11.2, -5, 19], [11.2, -10, 14], [11.2, -15, 19]])}" fill="${COLORS.express}"/>`);
  const stripe = id === 'IN' ? '#3d4654' : id.startsWith('R') ? STATUS_COLORS.temp : null;
  if (stripe) out.push(`<path d="${poly([[11.3, -24, 12], [11.3, 7, 12], [11.3, 7, 17], [11.3, -24, 17]])}" fill="${stripe}"/>`);
  out.push(box(-10, 9, 20, 15, 8, 13, { tone: 'mid' }, 3));
  out.push(`<path class="glass" d="${poly([[-7, 24.2, 13], [7, 24.2, 13], [7, 24.2, 19], [-7, 24.2, 19]])}"/>`);
  out.push(floorText(0, -9, 8 + tall, id));
  return out.join('');
}

// A worker built around (0,0). Vest = job, helmet = how the shift was filled.
function personSvg(p) {
  const round = (r, z, h, style) => S(k.cylinder(0, 0, r, z, h, P, 14), style);
  const out = [round(2.6, 0, 7, { tone: 'lo' }), tinted(ROLE_COLORS[p.role], round(3.8, 7, 9, { tone: 'hi' })), round(2.5, 16, 4, { tone: 'hi' }),
    tinted(STATUS_COLORS[p.status], round(3.1, 20, 2, { tone: 'hi' }))];
  if ((p.role === 'unload' || p.role === 'load')) out.push(`<g data-carry>${tinted('#c8a165', box(-3.5, 3, 7, 5, 8, 6, { tone: 'hi' }))}</g>`);
  if (p.role === 'supervisor') out.push(box(2, 3, 5, 2, 9, 7, { tone: 'hi' }));
  return out.join('');
}

export default function Hub({ plan, day, t }) {
  const svg = useRef(null);
  const clock = useRef(null);
  const still = useMemo(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches, []);
  const [playing, setPlaying] = useState(!still);
  const hour = useRef(still ? 10 : 5);

  const data = useMemo(() => {
    const trips = plan.trips.filter((x) => x.day === day);
    const truckIds = ['T1', 'T2', 'T3', 'T4', 'T5', ...['R1', 'R2'].filter((id) => trips.some((x) => x.truck === id))];
    const roster = plan.roster.filter((x) => x.day === day);
    return { trips, truckIds, roster, end: Math.min(HOURS[1], Math.max(19, ...trips.map((x) => x.end))) };
  }, [plan, day]);
  const broken = plan.broken(day);

  const markup = useMemo(() => {
    const row = (BOARD.h - 14) / data.truckIds.length;
    const tiles = data.trips.map((trip, n) => {
      const z = BOARD.z + BOARD.h - 9 - (data.truckIds.indexOf(trip.truck) + 1) * row + 1, y = BOARD.face + 0.2;
      return `<path data-tile="${n}" fill="${COLORS[trip.job.type]}" d="${poly([[colX(trip.start), y, z], [colX(trip.end) - 0.8, y, z], [colX(trip.end) - 0.8, y, z + row - 2], [colX(trip.start), y, z + row - 2]])}"/>`;
    }).join('');
    const parcels = Array.from({ length: 9 }, (_, i) => `<g data-parcel="${i}">${tinted('#c8a165', box(-176, -87, 9, 9, 15, i % 3 === 0 ? 10 : 7, { tone: 'hi' }))}</g>`).join('');
    const posts = new Map(data.roster.map((e) => [`P-${e.id}`, e]));
    const people = (filter) => [...posts].filter(([, e]) => filter(e)).map(([id, e]) => `<g data-id="${id}">${personSvg(e)}</g>`).join('');
    const trucks = [...data.truckIds, 'IN'].map((id) => {
      const kind = id === 'IN' ? 'in' : id === 'T1' || id === 'T5' ? 'van' : id === 'T4' ? 'adr' : id === 'T3' || id === 'R1' ? 'reefer' : 'rigid';
      return `<g data-id="${id}" class="${broken && id === 'T2' ? 'broken' : ''}">${truckSvg(id, kind)}</g>`;
    }).join('');
    // cones stand beside the broken truck's lane markings, never on another lane
    const cones = broken ? [-13, 13].map((dx) => { const x = LANE.bays.T2 + dx; return S(k.cylinder(x, 30, 2, 0, 1.2, P, 12), { tone: 'lo' }) + `<path d="${poly([[x - 1.8, 30, 1.2], [x, 30, 10], [x + 1.8, 30, 1.2]])}" fill="${COLORS.express}"/>`; }).join('') : '';
    return `${backdrop(data.truckIds)}<g>${tiles}</g><path data-now class="now"/><g>${people((e) => e.role === 'sort')}</g>${conveyor()}<g>${parcels}</g><g data-front>${people((e) => e.role !== 'sort')}${trucks}</g>${cones}`;
  }, [data, broken]);

  useEffect(() => {
    const root = svg.current;
    const front = root.querySelector('[data-front]');
    const nodes = new Map([...root.querySelectorAll('[data-id]')].map((el) => [el.dataset.id, el]));
    const tiles = [...root.querySelectorAll('[data-tile]')];
    const parcels = [...root.querySelectorAll('[data-parcel]')];
    const now = root.querySelector('[data-now]');
    let order = '', raf, last, visible = true;

    const draw = () => {
      const h = Math.min(hour.current, data.end);
      const { trucks, people } = scene(h, data);
      const shown = new Set();
      for (const item of [...trucks, ...people]) {
        const el = nodes.get(item.id);
        if (!el) continue;
        shown.add(item.id);
        el.setAttribute('transform', k.translateAlong(P, [item.x, item.y, 0]));
        el.style.opacity = item.o;
        const carry = el.querySelector('[data-carry]');
        if (carry) carry.style.display = item.busy ? '' : 'none';
      }
      nodes.forEach((el, id) => { el.style.display = shown.has(id) ? '' : 'none'; });
      const sorted = paintOrder([...trucks, ...people.filter((p) => p.role !== 'sort')]);
      const next = sorted.map((x) => x.id).join();
      if (next !== order) { order = next; sorted.forEach((x) => nodes.get(x.id) && front.appendChild(nodes.get(x.id))); }
      tiles.forEach((el, n) => { el.style.opacity = h >= data.trips[n].start ? 1 : 0.12; });
      parcels.forEach((el, i) => el.setAttribute('transform', k.translateAlong(P, [(h * 40 + i * 21) % 184, 0, 0])));
      now.setAttribute('d', k.segment([colX(h), BOARD.face + 0.4, BOARD.z + 3], [colX(h), BOARD.face + 0.4, BOARD.z + BOARD.h - 9], P));
      clock.current.textContent = hhmm(Math.floor(h * 12) / 12);
      clock.current.nextElementSibling.value = h;
    };

    const tick = (time) => {
      if (playing && visible && last !== undefined) {
        hour.current += Math.min(0.05, (time - last) / 1000) * 0.4;
        if (hour.current > data.end) hour.current = 4.5;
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
  }, [markup, data, playing]);

  return (
    <figure className="card iso" data-theme="light">
      <ul className="legend">
        {Object.entries(ROLE_COLORS).map(([role, color]) => <li key={role}><i style={{ background: color }} />{t.roles[role]}</li>)}
        <li className="sep">{t.helmet}</li>
        {['overtime', 'recall', 'temp'].map((s) => <li key={s}><i style={{ background: STATUS_COLORS[s] }} />{t.status[s]}</li>)}
      </ul>
      <svg ref={svg} className="iso-svg" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={t.figureLabel} dangerouslySetInnerHTML={{ __html: markup }} />
      <div className="player">
        <button type="button" onClick={() => setPlaying(!playing)}>{playing ? t.pause : t.play}</button>
        <output ref={clock} />
        <input type="range" min="4.5" max={data.end} step="0.02" defaultValue={hour.current} aria-label={t.hour}
          onChange={(e) => { setPlaying(false); hour.current = Number(e.target.value); svg.current.redraw(); }} />
      </div>
      <figcaption>{t.figureCaption}</figcaption>
    </figure>
  );
}
