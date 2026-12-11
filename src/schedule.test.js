// Checks every hard rule, and that nothing collides in the animation, for all 32 scenarios. Run: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildSchedule, TRUCKS, DRIVERS, RULES, DAYS, SCENARIOS, NEED } from './schedule.js';
import { scene } from './motion.js';

const scenarios = Array.from({ length: 2 ** SCENARIOS.length }, (_, mask) => Object.fromEntries(SCENARIOS.map((s, i) => [s, !!(mask & (1 << i))])));
const overlap = (list, from, to, gap = 0) => list.some((a, i) => list.some((b, j) => i < j && a[from] < b[to] + gap - 1e-9 && b[from] < a[to] + gap - 1e-9));

test('every order is planned and driving rules hold', () => {
  for (const s of scenarios) {
    const plan = buildSchedule(s), tag = JSON.stringify(s);
    assert.equal(plan.served, plan.orders, `all served ${tag}`);
    for (const t of plan.trips) {
      const truck = TRUCKS.find((x) => x.id === t.truck), driver = DRIVERS.find((x) => x.id === t.driver);
      assert.ok(t.job.kg <= truck.kg && t.job.m3 <= truck.m3, 'capacity');
      assert.ok(truck.licence === 'B' || driver.licence === 'C', 'licence');
      if (t.job.type === 'cold') assert.ok(truck.cold && driver.cold, 'cold');
      if (t.job.type === 'hazard') assert.ok(truck.adr && driver.adr, 'adr');
      if (driver.off === t.day) assert.ok(t.fixes.includes('recall'), 'day off is flagged');
      if (!t.fixes.includes('late')) assert.ok(t.arrive >= t.job.from - 1e-9 && t.arrive <= t.job.to + 1e-9, 'time window');
      assert.ok(t.start >= (t.job.type === 'express' ? RULES.sortExpress : RULES.sortOther), 'sorted first');
      assert.ok(t.end <= RULES.extClose, 'closing');
      assert.ok(!(plan.broken(t.day) && t.truck === 'T2'), 'broken truck');
      assert.ok(!plan.sickList.some((p) => p.day === t.day && p.id === t.driver), 'sick driver');
    }
    for (const h of Object.values(plan.week)) assert.ok(h <= RULES.weekDrive, 'weekly hours');
    for (const d of DRIVERS) {
      let longDays = 0;
      for (let day = 0; day < DAYS; day++) {
        const mine = plan.trips.filter((t) => t.day === day && t.driver === d.id).sort((a, b) => a.start - b.start);
        assert.ok(!overlap(mine, 'start', 'end'), 'driver double-booked');
        const hours = mine.reduce((sum, t) => sum + t.job.drive, 0);
        assert.ok(hours <= RULES.extDrive, 'daily driving');
        if (hours > RULES.dayDrive) longDays += 1;
        let since = 0;
        mine.forEach((t, i) => {
          if (i && t.start - mine[i - 1].end >= RULES.breakLen - 1e-9) since = 0;
          since += t.job.drive;
          assert.ok(since <= RULES.breakAfter + 1e-9, 'break rule');
        });
        if (mine.length) assert.ok(mine.at(-1).end - mine[0].start <= RULES.extShift, 'shift length');
      }
      assert.ok(longDays <= RULES.extDaysPerWeek, 'long days per week');
    }
    for (let day = 0; day < DAYS; day++) {
      const today = plan.trips.filter((t) => t.day === day);
      for (const t of TRUCKS) assert.ok(!overlap(today.filter((x) => x.truck === t.id), 'start', 'end', RULES.turnover), 'truck double-booked');
      for (let dock = 0; dock < RULES.docks; dock++) assert.ok(!overlap(today.filter((x) => x.dock === dock), 'start', 'depart', RULES.turnover), 'dock double-booked');
    }
  }
});

test('every warehouse post is filled and nobody sick works', () => {
  for (const s of scenarios) {
    const { roster, shortages, sickList } = buildSchedule(s);
    for (let day = 0; day < DAYS; day++) {
      const today = roster.filter((e) => e.day === day);
      assert.equal(new Set(today.map((e) => e.id)).size, today.length, 'one post per person');
      assert.ok(!today.some((e) => sickList.some((p) => p.day === day && p.id === e.id)), 'sick person');
      assert.ok(today.every((e) => e.end - e.start <= 12), 'at most 12 h');
      for (const [shift, roles] of Object.entries(NEED)) {
        for (const [role, need] of Object.entries(roles)) {
          const count = today.filter((e) => e.shift === shift && e.role === role).length;
          const covered = shortages.filter((p) => p.day === day && p.shift === shift && p.role === role && p.fix === 'overtime').reduce((n, p) => n + p.missing, 0);
          assert.ok(count + covered >= need, `${role} ${shift} day ${day}`);
        }
      }
    }
  }
});

test('nothing overlaps anywhere in the animation', () => {
  for (const s of scenarios) {
    const plan = buildSchedule(s);
    for (let day = 0; day < DAYS; day++) {
      const trips = plan.trips.filter((t) => t.day === day);
      const input = { trips, roster: plan.roster.filter((e) => e.day === day), truckIds: [...new Set(['T1', 'T2', 'T3', 'T4', 'T5', ...trips.map((t) => t.truck)])] };
      for (let hour = 4.5; hour <= 22; hour += 0.02) {
        const { trucks, people } = scene(hour, input);
        const all = [...trucks, ...people].filter((a) => a.o > 0);
        for (let i = 0; i < all.length; i++) {
          for (let j = i + 1; j < all.length; j++) {
            const a = all[i], b = all[j];
            assert.ok(!(a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1), `${a.id} hits ${b.id} at ${hour.toFixed(2)} day ${day} ${JSON.stringify(s)}`);
          }
        }
      }
    }
  }
});
