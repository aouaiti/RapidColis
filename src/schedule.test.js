// Checks every hard rule on the produced schedule. Run: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildSchedule, TRUCKS, DRIVERS, RULES, DAYS } from './schedule.js';

const overlap = (list, from, to) => list.some((a, i) => list.some((b, j) => i < j && a[from] < b[to] - 1e-9 && b[from] < a[to] - 1e-9));

for (const breakdown of [false, true]) {
  test(`hard rules hold (breakdown=${breakdown})`, () => {
    const { trips, unserved, week, total } = buildSchedule({ breakdown });
    assert.equal(trips.length + unserved.length, total);
    for (const t of trips) {
      const truck = TRUCKS.find((x) => x.id === t.truck), driver = DRIVERS.find((x) => x.id === t.driver);
      assert.ok(t.job.kg <= truck.kg && t.job.m3 <= truck.m3, 'capacity');
      assert.ok(truck.licence === 'B' || driver.licence === 'C', 'licence');
      if (t.job.type === 'cold') assert.ok(truck.cold && driver.cold, 'cold');
      if (t.job.type === 'hazard') assert.ok(truck.adr && driver.adr, 'adr');
      assert.notEqual(driver.off, t.day, 'day off');
      assert.ok(t.arrive >= t.job.from - 1e-9 && t.arrive <= t.job.to + 1e-9, 'time window');
      assert.ok(t.start >= (t.job.type === 'express' ? RULES.sortExpress : RULES.sortOther), 'sorted first');
      assert.ok(t.end <= RULES.close, 'closing');
      if (breakdown && t.day >= 2) assert.notEqual(t.truck, 'T2', 'broken truck');
    }
    for (const h of Object.values(week)) assert.ok(h <= RULES.weekDrive, 'weekly hours');
    for (let day = 0; day < DAYS; day++) {
      const today = trips.filter((t) => t.day === day);
      for (const d of DRIVERS) {
        const mine = today.filter((t) => t.driver === d.id).sort((a, b) => a.start - b.start);
        assert.ok(!overlap(mine, 'start', 'end'), 'driver double-booked');
        assert.ok(mine.reduce((s, t) => s + t.job.drive, 0) <= RULES.dayDrive, 'daily driving');
        let since = 0;
        mine.forEach((t, i) => {
          if (i && t.start - mine[i - 1].end >= RULES.breakLen - 1e-9) since = 0;
          since += t.job.drive;
          assert.ok(since <= RULES.breakAfter + 1e-9, `break rule ${d.id} day ${day}`);
        });
        if (mine.length) assert.ok(mine.at(-1).end - mine[0].start <= RULES.shift, 'shift length');
      }
      for (const t of TRUCKS) assert.ok(!overlap(today.filter((x) => x.truck === t.id), 'start', 'end'), 'truck double-booked');
      for (let dock = 0; dock < RULES.docks; dock++) assert.ok(!overlap(today.filter((x) => x.dock === dock), 'start', 'depart'), 'dock double-booked');
    }
  });
}
