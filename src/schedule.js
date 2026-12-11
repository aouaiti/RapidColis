// Demo scheduler: a greedy heuristic over one week. All data is fictional.
// Every order is covered: when normal means run out it escalates (overtime, recall, rental/temp, late).
// Hours are decimal (7.5 = 07:30).

export const DAYS = 6; // Monday..Saturday
export const RULES = {
  dayDrive: 9, extDrive: 10, extDaysPerWeek: 2, weekDrive: 56, breakAfter: 4.5, breakLen: 0.75,
  shift: 11, extShift: 13, load: 0.5, turnover: 0.5, service: 0.5, docks: 2,
  open: 5, close: 19, extClose: 22, sortExpress: 6, sortOther: 7.5,
};
export const SHIFTS = { am: [5, 13], pm: [11, 19] };
export const NEED = { am: { supervisor: 1, load: 2, unload: 2, sort: 3 }, pm: { supervisor: 1, load: 2, unload: 2 } };
export const MAX_EXTRA = 4; // hours a warehouse worker can stay longer

const truck = (id, kind, kg, m3, licence, cold, adr, rental = false) => ({ id, kind, kg, m3, licence, cold, adr, rental });
export const TRUCKS = [
  truck('T1', 'van', 1200, 9, 'B', false, false),
  truck('T2', 'rigid', 3500, 20, 'C', false, false),
  truck('T3', 'reefer', 2500, 14, 'C', true, false),
  truck('T4', 'adr', 3000, 18, 'C', false, true),
  truck('T5', 'van', 1200, 9, 'B', false, false),
  truck('R1', 'reefer', 3500, 20, 'C', true, true, true),
  truck('R2', 'rigid', 3500, 20, 'C', true, true, true),
];

const driver = (id, name, licence, cold, adr, off, temp = false) => ({ id, name, licence, cold, adr, off, temp });
export const DRIVERS = [
  driver('D1', 'Amine', 'C', true, false, 5),
  driver('D2', 'Sara', 'C', false, true, 2),
  driver('D3', 'Youssef', 'C', true, true, 0),
  driver('D4', 'Lina', 'B', false, false, 3),
  driver('D5', 'Karim', 'C', false, false, 4),
  driver('D6', 'Nour', 'B', false, false, 1),
  driver('X1', 'Intérim 1', 'C', true, true, -1, true),
  driver('X2', 'Intérim 2', 'C', true, true, -1, true),
];

const staff = (id, name, shift, skills, off) => ({ id, name, shift, skills, off });
// The first skill is the usual job; the others are what the person can cover.
export const STAFF = [
  staff('S1', 'Hedi', 'am', ['supervisor'], 5),
  staff('S2', 'Mariem', 'pm', ['supervisor'], 0),
  staff('S3', 'Walid', 'am', ['sort', 'supervisor'], 2),
  staff('W1', 'Rami', 'am', ['unload', 'load'], 0),
  staff('W2', 'Ines', 'am', ['unload', 'sort'], 1),
  staff('W3', 'Omar', 'am', ['unload', 'load'], 3),
  staff('W4', 'Salma', 'am', ['sort', 'unload'], 2),
  staff('W5', 'Aziz', 'am', ['sort', 'load'], 4),
  staff('W6', 'Dorra', 'am', ['sort', 'unload'], 5),
  staff('W7', 'Fares', 'am', ['load', 'unload'], 1),
  staff('W8', 'Mouna', 'am', ['load', 'sort'], 3),
  staff('W9', 'Bilel', 'pm', ['unload', 'load'], 1),
  staff('W10', 'Rim', 'pm', ['unload', 'load'], 4),
  staff('W11', 'Sami', 'pm', ['load', 'unload'], 2),
  staff('W12', 'Hana', 'pm', ['load', 'supervisor'], 3),
  staff('W13', 'Tarek', 'pm', ['load', 'unload'], 5),
  staff('W14', 'Yasmine', 'am', ['sort', 'unload'], 0),
];

export const SCENARIOS = ['breakdown', 'driverSick', 'staffSick', 'supervisorSick', 'peak'];
const truckBroken = (s, id, day) => s.breakdown && id === 'T2' && day >= 2;
const sick = (s, id, day) =>
  (s.driverSick && id === 'D3' && (day === 2 || day === 3)) ||
  (s.staffSick && (((id === 'W1' || id === 'W7') && (day === 3 || day === 4)) || (id === 'W11' && day === 4))) ||
  (s.supervisorSick && id === 'S1' && day === 3);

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
const PEAK = [
  ['express', 'Airport', 800, 6, 2, 9, 13],
  ['standard', 'Hills', 2800, 16, 4, 9, 18],
  ['standard', 'Lake', 1100, 8, 3.5, 10, 18],
  ['cold', 'Market', 1500, 9, 3, 9, 15],
];

export function makeJobs(s = {}) {
  const jobs = [];
  const add = (day, i, [type, zone, kg, m3, drive, from, to]) => jobs.push({ id: `J${day + 1}-${i}`, day, type, zone, kg, m3, drive, from, to });
  for (let day = 0; day < DAYS; day++) {
    TEMPLATE.forEach((row, i) => { if (!((i + day) % 7 === 3 && row[0] === 'standard')) add(day, i, row); });
    if (s.peak && day === 4) PEAK.forEach((row, i) => add(day, 10 + i, row));
  }
  return jobs;
}

const canDrive = (d, t, job) => (t.licence === 'B' || d.licence === 'C') && (job.type !== 'cold' || d.cold) && (job.type !== 'hazard' || d.adr);
const canCarry = (t, job) => job.kg <= t.kg && job.m3 <= t.m3 && (job.type !== 'cold' || t.cold) && (job.type !== 'hazard' || t.adr);

function freeDock(docks, t) {
  const span = RULES.load + RULES.turnover;
  let best = null;
  docks.forEach((busy, dock) => {
    let start = t;
    for (const [a, b] of [...busy].sort((x, y) => x[0] - y[0])) if (start < b && start + span > a) start = b;
    if (!best || start < best.start) best = { dock, start };
  });
  return best;
}

// Escalation ladder, tried in this order.
const LADDER = [
  { fix: null },
  { fix: 'overtime', long: true },
  { fix: 'recall', long: true, recall: true },
  { fix: 'rental', long: true, recall: true, rental: true },
  { fix: 'late', long: true, recall: true, rental: true, late: true },
];

function planDriving(s) {
  const trips = [];
  const week = Object.fromEntries(DRIVERS.map((d) => [d.id, 0]));
  const longDays = Object.fromEntries(DRIVERS.map((d) => [d.id, 0]));
  const jobs = makeJobs(s);

  for (let day = 0; day < DAYS; day++) {
    const docks = Array.from({ length: RULES.docks }, () => []);
    const truckFree = {}, drivers = {};
    const queue = jobs.filter((j) => j.day === day).sort(
      (a, b) => (b.type === 'express') - (a.type === 'express') || (a.type === 'standard') - (b.type === 'standard') || a.to - b.to,
    );
    const own = TRUCKS.filter((t) => !t.rental && !truckBroken(s, t.id, day));

    while (queue.length) {
      const job = queue.shift();
      // No truck of ours is big enough today: split the load in two rounds.
      if (job.type !== 'hazard' && !own.some((t) => canCarry(t, job))) {
        queue.unshift(...[1, 2].map((n) => ({ ...job, id: `${job.id}/${n}`, kg: job.kg / 2, m3: job.m3 / 2, split: true })));
        continue;
      }
      let best = null;
      for (const step of LADDER) {
        const close = step.long ? RULES.extClose : RULES.close;
        for (const t of TRUCKS) {
          if ((t.rental && !step.rental) || truckBroken(s, t.id, day) || !canCarry(t, job)) continue;
          for (const d of DRIVERS) {
            if (sick(s, d.id, day) || !canDrive(d, t, job) || (d.temp && !step.rental) || (d.off === day && !step.recall)) continue;
            const st = drivers[d.id] || { free: RULES.open, first: null, drive: 0, since: 0 };
            const total = st.drive + job.drive;
            const extending = total > RULES.dayDrive && st.drive <= RULES.dayDrive;
            if (total > (step.long ? RULES.extDrive : RULES.dayDrive) || week[d.id] + job.drive > RULES.weekDrive) continue;
            if (extending && longDays[d.id] >= RULES.extDaysPerWeek) continue;
            const rest = st.since + job.drive > RULES.breakAfter ? RULES.breakLen : 0;
            const ready = Math.max(job.type === 'express' ? RULES.sortExpress : RULES.sortOther, st.free + rest, truckFree[t.id] ?? 0, job.from - job.drive / 2 - RULES.load);
            const { dock, start } = freeDock(docks, ready);
            const depart = start + RULES.load;
            const arrive = depart + job.drive / 2;
            const end = depart + job.drive + RULES.service;
            const first = st.first ?? start;
            if ((arrive > job.to && !step.late) || end > close || end - first > (step.long ? RULES.extShift : RULES.shift)) continue;
            const score = end + week[d.id] / 20 + (job.type === 'standard' ? (t.cold || t.adr) * 1.5 : 0) + t.kg / 5000 + (d.cold + d.adr) * 0.1 + (d.off === day) * 3 + d.temp * 2 + t.rental * 2;
            if (!best || score < best.score) best = { score, step, t, d, dock, start, depart, arrive, end, first, rest, st, extending };
          }
        }
        if (best) break;
      }
      if (!best) throw new Error(`no solution for ${job.id}`);
      const { step, t, d, dock, start, depart, arrive, end, first, rest, st, extending } = best;
      docks[dock].push([start, depart + RULES.turnover]);
      truckFree[t.id] = end + RULES.turnover;
      drivers[d.id] = { free: end, first, drive: st.drive + job.drive, since: (rest ? 0 : st.since) + job.drive };
      week[d.id] += job.drive;
      if (extending) longDays[d.id] += 1;
      // What was really needed for this round, whatever the search step.
      const fixes = [];
      if (end > RULES.close || extending || end - first > RULES.shift) fixes.push('overtime');
      if (d.off === day) fixes.push('recall');
      if (t.rental || d.temp) fixes.push('rental');
      if (arrive > job.to) fixes.push('late');
      if (job.split) fixes.push('split');
      trips.push({ day, job, truck: t.id, driver: d.id, dock, start, depart, arrive, end, rest, fix: step.fix, fixes });
    }
  }
  return { trips, week };
}

function planStaff(s, trips) {
  const roster = [], shortages = [];
  for (let day = 0; day < DAYS; day++) {
    const lastDeparture = Math.max(...trips.filter((t) => t.day === day).map((t) => t.depart));
    const entry = (p, shift, role, status) => ({ day, id: p.id, name: p.name, shift, role, status, start: SHIFTS[shift][0], end: SHIFTS[shift][1] });
    const used = new Set();
    const temps = {};
    for (const shift of ['am', 'pm']) {
      for (const [role, need] of Object.entries(NEED[shift])) {
        const free = (p) => !used.has(p.id) && !sick(s, p.id, day) && p.skills.includes(role);
        const take = (list, status, count) => list.sort((a, b) => a.skills.indexOf(role) - b.skills.indexOf(role)).slice(0, count)
          .map((p) => { used.add(p.id); const e = entry(p, shift, role, status); roster.push(e); return e; });
        const present = take(STAFF.filter((p) => p.shift === shift && p.off !== day && free(p)), 'normal', need);
        let missing = need - present.length;
        if (!missing) continue;
        const problem = { day, shift, role, missing };
        // 1. the people present stay longer
        if (role !== 'supervisor' && present.length >= 2 * missing) {
          const extra = Math.min(MAX_EXTRA, (8 * missing) / present.length);
          present.forEach((e) => { e.status = 'overtime'; if (shift === 'am') e.end += extra; else e.start -= extra; });
          shortages.push({ ...problem, fix: 'overtime' });
          continue;
        }
        // 2. someone from the other crew or on a day off comes in
        const recalled = take(STAFF.filter(free), 'recall', missing);
        if (recalled.length) shortages.push({ ...problem, missing: recalled.length, fix: 'recall', who: recalled.map((e) => e.name) });
        missing -= recalled.length;
        // 3. temporary agency
        for (let i = 0; i < missing; i++) {
          const n = (temps[shift] = (temps[shift] || 0) + 1);
          roster.push(entry({ id: `I-${shift}${n}`, name: `Intérim ${shift.toUpperCase()}${n}` }, shift, role, 'temp'));
        }
        if (missing) shortages.push({ ...problem, missing, fix: 'temp' });
      }
    }
    // Late departures: the evening crew stays until the last truck is loaded.
    for (const e of roster) if (e.day === day && e.shift === 'pm' && lastDeparture > e.end && (e.role === 'load' || e.role === 'supervisor')) { e.end = lastDeparture; e.status = e.status === 'normal' ? 'overtime' : e.status; }
  }
  return { roster, shortages };
}

export function buildSchedule(scenario = {}) {
  const { trips, week } = planDriving(scenario);
  const { roster, shortages } = planStaff(scenario, trips);
  const orders = makeJobs(scenario);
  const overtime = roster.reduce((sum, e) => sum + Math.max(0, e.end - e.start - 8), 0)
    + trips.filter((t) => t.end > RULES.close).reduce((sum, t) => sum + t.end - RULES.close, 0);
  const sickList = [];
  for (let day = 0; day < DAYS; day++) for (const p of [...STAFF, ...DRIVERS]) if (sick(scenario, p.id, day)) sickList.push({ day, id: p.id, name: p.name });
  return {
    trips, week, roster, shortages, sickList, scenario,
    orders: orders.length,
    served: new Set(trips.map((t) => t.job.id.split('/')[0])).size,
    overtime: Math.round(overtime * 2) / 2,
    broken: (day) => truckBroken(scenario, 'T2', day),
  };
}

export const hhmm = (h) => {
  const m = Math.round(h * 60);
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
};
