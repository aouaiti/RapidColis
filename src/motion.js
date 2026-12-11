// Where everything stands on the floor at a given hour. Pure, so the tests can prove nothing collides.
// Every truck only drives straight along its own lane (y axis); it never crosses another lane.
export const LANE = { in: -150, docks: [-94, -46], bays: { T1: 14, T2: 56, T3: 98, T4: 140, T5: 182, R1: 224, R2: 266 } };
export const PARK_Y = -6, GATE_Y = 82;
export const INBOUND = [5, 12];
export const MOVE = 0.25;

const clamp = (v) => Math.min(1, Math.max(0, v));
const truckBox = (id, x, y, o, extra) => ({ id, kind: 'truck', x, y, o, ...extra, x0: x - 12, x1: x + 12, y0: y - 24, y1: y + 24.5 });
const drive = (f, out) => { const p = out ? clamp(f) : 1 - clamp(f); return { y: PARK_Y + (GATE_Y - PARK_Y) * p, o: 1 - clamp((p - 0.6) / 0.4) }; };

function outbound(id, hour, trips) {
  const bay = LANE.bays[id];
  for (const t of trips) {
    const dock = LANE.docks[t.dock];
    if (hour >= t.start - 2 * MOVE && hour < t.start - MOVE) { const d = drive((hour - t.start + 2 * MOVE) / MOVE, true); return truckBox(id, bay, d.y, d.o); }
    if (hour >= t.start - MOVE && hour < t.start) { const d = drive((hour - t.start + MOVE) / MOVE, false); return truckBox(id, dock, d.y, d.o); }
    if (hour >= t.start && hour < t.depart) return truckBox(id, dock, PARK_Y, 1, { loading: t.dock });
    if (hour >= t.depart && hour < t.depart + MOVE) { const d = drive((hour - t.depart) / MOVE, true); return truckBox(id, dock, d.y, d.o); }
    if (hour >= t.depart + MOVE && hour < t.end - MOVE) return truckBox(id, bay, GATE_Y, 0);
    if (hour >= t.end - MOVE && hour < t.end) { const d = drive((hour - t.end + MOVE) / MOVE, false); return truckBox(id, bay, d.y, d.o); }
  }
  return truckBox(id, bay, PARK_Y, 1);
}

function inbound(hour) {
  for (const at of INBOUND) {
    if (hour >= at - MOVE && hour < at) { const d = drive((hour - at + MOVE) / MOVE, false); return truckBox('IN', LANE.in, d.y, d.o); }
    if (hour >= at && hour < at + 1) return truckBox('IN', LANE.in, PARK_Y, 1, { unloading: true });
    if (hour >= at + 1 && hour < at + 1 + MOVE) { const d = drive((hour - at - 1) / MOVE, true); return truckBox('IN', LANE.in, d.y, d.o); }
  }
  return truckBox('IN', LANE.in, GATE_Y, 0);
}

const person = (e, x, y, busy) => ({ id: `P-${e.id}`, kind: 'person', role: e.role, status: e.status, name: e.name, busy, x, y, o: 1, x0: x - 4, x1: x + 4, y0: y - 4, y1: y + 4 });
// Walking back and forth between the belt (y = -66) and the truck tail (y = -36).
const walk = (hour, phase) => -66 + 30 * Math.abs((((hour * 3 + phase) % 2) + 2) % 2 - 1);

export function scene(hour, { trips, roster, truckIds }) {
  const trucks = [...truckIds.map((id) => outbound(id, hour, trips.filter((t) => t.truck === id))), inbound(hour)];
  const onDuty = (role) => roster.filter((e) => e.role === role && hour >= e.start && hour <= e.end);
  const unloading = trucks.some((t) => t.unloading);
  const people = [];
  onDuty('unload').slice(0, 3).forEach((e, i) => people.push(person(e, [-170, -130, -180][i], unloading ? walk(hour, i * 0.7) : -64, unloading)));
  onDuty('load').slice(0, 4).forEach((e, i) => {
    const dock = i % 2, busy = trucks.some((t) => t.loading === dock);
    people.push(person(e, LANE.docks[dock] + (i < 2 ? -16 : 16), busy ? walk(hour, i * 0.5) : -64, busy));
  });
  onDuty('sort').slice(0, 4).forEach((e, i) => people.push(person(e, -128 + i * 32, -100, true)));
  onDuty('supervisor').slice(0, 1).forEach((e) => people.push(person(e, -70, -50 + 8 * Math.sin(hour * 2), true)));
  return { trucks, people };
}

// Painter's order for things that never share floor space: farther ones first.
export function paintOrder(items) {
  const behind = (a, b) => {
    const sameRow = a.y0 < b.y1 && b.y0 < a.y1, sameLane = a.x0 < b.x1 && b.x0 < a.x1;
    if (sameRow) return a.x < b.x;
    if (sameLane) return a.y < b.y;
    return a.x * 0.37 + a.y * 0.93 < b.x * 0.37 + b.y * 0.93;
  };
  const left = [...items], out = [];
  while (left.length) {
    let i = left.findIndex((a) => left.every((b) => a === b || !behind(b, a)));
    if (i < 0) i = 0;
    out.push(left.splice(i, 1)[0]);
  }
  return out;
}
