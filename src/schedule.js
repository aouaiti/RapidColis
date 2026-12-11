// Demo scheduler: a greedy heuristic over one week. The final app is meant to use a real solver.
// All hours are decimal (7.5 = 07:30). All data is fictional.

export const DAYS = 6; // Monday..Saturday
export const RULES = { dayDrive: 9, weekDrive: 56, breakAfter: 4.5, breakLen: 0.75, shift: 11, load: 0.5, service: 0.5, docks: 2, open: 6, close: 19, sortExpress: 6, sortOther: 7.5 };

export const TRUCKS = [
  { id: 'T1', kind: 'van', kg: 1200, m3: 9, licence: 'B', cold: false, adr: false },
  { id: 'T2', kind: 'rigid', kg: 3500, m3: 20, licence: 'C', cold: false, adr: false },
  { id: 'T3', kind: 'reefer', kg: 2500, m3: 14, licence: 'C', cold: true, adr: false },
  { id: 'T4', kind: 'adr', kg: 3000, m3: 18, licence: 'C', cold: false, adr: true },
  { id: 'T5', kind: 'van', kg: 1200, m3: 9, licence: 'B', cold: false, adr: false },
];

export const DRIVERS = [
  { id: 'D1', name: 'Amine', licence: 'C', cold: true, adr: false, off: 5 },
  { id: 'D2', name: 'Sara', licence: 'C', cold: false, adr: true, off: 2 },
  { id: 'D3', name: 'Youssef', licence: 'C', cold: true, adr: true, off: 0 },
  { id: 'D4', name: 'Lina', licence: 'B', cold: false, adr: false, off: 3 },
  { id: 'D5', name: 'Karim', licence: 'C', cold: false, adr: false, off: 4 },
  { id: 'D6', name: 'Nour', licence: 'B', cold: false, adr: false, off: 1 },
];

// [type, zone, kg, m3, drive hours there and back, window from, window to]
const TEMPLATE = [
  ['express', 'North', 700, 5, 2.5, 8, 11],
  ['express', 'Centre', 900, 7, 2, 9, 12],
  ['standard', 'South', 3100, 17, 4, 9, 17],
  ['cold', 'East', 1900, 11, 3.5, 8, 13],
  ['hazard', 'Port', 2400, 12, 3, 10, 16],
  ['standard', 'West', 1100, 8, 3, 9, 18],
  ['standard', 'Suburbs', 1000, 8, 2.5, 12, 18],
  ['cold', 'Coast', 1600, 9, 4, 12, 18],
];

export function makeJobs() {
  const jobs = [];
  for (let day = 0; day < DAYS; day++) {
    TEMPLATE.forEach(([type, zone, kg, m3, drive, from, to], i) => {
      if ((i + day) % 7 === 3 && type === 'standard') return; // some days are lighter
      jobs.push({ id: `J${day + 1}${i + 1}`, day, type, zone, kg, m3, drive, from, to });
    });
  }
  return jobs;
}

const canDrive = (d, t, job) =>
  (t.licence === 'B' || d.licence === 'C') && (job.type !== 'cold' || d.cold) && (job.type !== 'hazard' || d.adr);
const canCarry = (t, job) =>
  job.kg <= t.kg && job.m3 <= t.m3 && (job.type !== 'cold' || t.cold) && (job.type !== 'hazard' || t.adr);

// First start >= t at which a dock is free for the whole loading time.
function freeDock(docks, t) {
  let best = null;
  docks.forEach((busy, dock) => {
    let start = t;
    for (const [a, b] of [...busy].sort((x, y) => x[0] - y[0])) if (start < b && start + RULES.load > a) start = b;
    if (!best || start < best.start) best = { dock, start };
  });
  return best;
}

export function buildSchedule({ breakdown = false } = {}) {
  const trips = [], unserved = [];
  const week = Object.fromEntries(DRIVERS.map((d) => [d.id, 0]));
  let carried = [];
  const jobs = makeJobs();

  for (let day = 0; day < DAYS; day++) {
    const docks = Array.from({ length: RULES.docks }, () => []);
    const truckFree = {}, drivers = {};
    const todo = [...carried, ...jobs.filter((j) => j.day === day)].sort(
      (a, b) => (b.type === 'express') - (a.type === 'express') || (a.type === 'standard') - (b.type === 'standard') || a.to - b.to,
    );
    carried = [];

    for (const job of todo) {
      let best = null;
      for (const truck of TRUCKS) {
        if (breakdown && truck.id === 'T2' && day >= 2) continue;
        if (!canCarry(truck, job)) continue;
        for (const driver of DRIVERS) {
          if (driver.off === day || !canDrive(driver, truck, job)) continue;
          const st = drivers[driver.id] || { free: RULES.open, first: null, drive: 0, since: 0 };
          if (st.drive + job.drive > RULES.dayDrive || week[driver.id] + job.drive > RULES.weekDrive) continue;
          const rest = st.since + job.drive > RULES.breakAfter ? RULES.breakLen : 0;
          const ready = Math.max(job.type === 'express' ? RULES.sortExpress : RULES.sortOther, st.free + rest, truckFree[truck.id] ?? RULES.open, job.from - job.drive / 2 - RULES.load);
          const { dock, start } = freeDock(docks, ready);
          const depart = start + RULES.load;
          const arrive = depart + job.drive / 2;
          const end = depart + job.drive + RULES.service;
          const first = st.first ?? start;
          if (arrive > job.to || end > RULES.close || end - first > RULES.shift) continue;
          // earliest finish, then spread hours, then keep special trucks and skills free
          const score = end + week[driver.id] / 20 + (job.type === 'standard' ? (truck.cold || truck.adr) * 1.5 : 0) + truck.kg / 5000 + (driver.cold + driver.adr) * 0.1;
          if (!best || score < best.score) best = { score, truck, driver, dock, start, depart, arrive, end, first, rest, st };
        }
      }
      if (!best) {
        if (job.type === 'standard' && day < DAYS - 1) carried.push(job);
        else unserved.push(job);
        continue;
      }
      const { truck, driver, dock, start, depart, arrive, end, first, rest, st } = best;
      docks[dock].push([start, depart]);
      truckFree[truck.id] = end;
      drivers[driver.id] = { free: end, first, drive: st.drive + job.drive, since: (rest ? 0 : st.since) + job.drive };
      week[driver.id] += job.drive;
      trips.push({ day, job, truck: truck.id, driver: driver.id, dock, start, depart, arrive, end, rest, late: job.day < day });
    }
  }
  return { trips, unserved, week, total: jobs.length };
}

export const hhmm = (h) => `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.round((h % 1) * 60)).padStart(2, '0')}`;
