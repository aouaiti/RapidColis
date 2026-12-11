import { STAFF, DRIVERS, DAYS, hhmm } from './schedule.js';
import { STATUS_COLORS } from './theme.js';

const span = (a, b) => `${hhmm(a)}–${hhmm(b)}`;

function warehouseCell(plan, p, day, t) {
  const e = plan.roster.find((x) => x.day === day && x.id === p.id);
  if (plan.sickList.some((x) => x.day === day && x.id === p.id)) return { kind: 'sick', text: t.status.sick };
  if (e) return { kind: e.status, text: span(e.start, e.end), sub: t.roles[e.role] };
  if (p.off === day) return { kind: 'off', text: t.status.off };
  return { kind: 'off', text: t.status.reserve };
}

function driverCell(plan, d, day, t) {
  if (plan.sickList.some((x) => x.day === day && x.id === d.id)) return { kind: 'sick', text: t.status.sick };
  const mine = plan.trips.filter((x) => x.day === day && x.driver === d.id);
  if (!mine.length) return { kind: 'off', text: d.off === day ? t.status.off : t.status.reserve };
  const fixes = mine.flatMap((x) => x.fixes);
  const kind = d.temp ? 'temp' : fixes.includes('recall') ? 'recall' : fixes.includes('overtime') ? 'overtime' : 'normal';
  return { kind, text: span(Math.min(...mine.map((x) => x.start)), Math.max(...mine.map((x) => x.end))), sub: [...new Set(mine.map((x) => x.truck))].join(' + ') };
}

export default function Roster({ plan, day, setDay, t }) {
  const temps = [...new Map(plan.roster.filter((e) => e.id.startsWith('I-')).map((e) => [e.id, e])).values()];
  const groups = [
    [t.groups.warehouse, [...STAFF, ...temps], warehouseCell],
    [t.groups.drivers, DRIVERS.filter((d) => !d.temp || plan.trips.some((x) => x.driver === d.id)), driverCell],
  ];
  return (
    <div className="card scroll">
      <table className="roster">
        <thead><tr><th>{t.person}</th>{Array.from({ length: DAYS }, (_, i) => (
          <th key={i} className={i === day ? 'current' : ''}><button type="button" aria-pressed={i === day} onClick={() => setDay(i)}>{t.days[i]}</button></th>
        ))}</tr></thead>
        {groups.map(([title, people, cell]) => (
          <tbody key={title}>
            <tr><th colSpan={DAYS + 1} className="group">{title}</th></tr>
            {people.map((p) => (
              <tr key={p.id}>
                <th scope="row">{p.name}</th>
                {Array.from({ length: DAYS }, (_, i) => {
                  const c = cell(plan, p, i, t);
                  return (
                    <td key={i} className={`${c.kind} ${i === day ? 'current' : ''}`}>
                      {c.kind !== 'off' && c.kind !== 'sick' && <i style={{ background: STATUS_COLORS[c.kind] }} />}
                      {c.text}{c.sub && <small>{c.sub}{c.kind !== 'normal' && c.kind !== 'sick' && ` · ${t.status[c.kind]}`}</small>}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        ))}
      </table>
    </div>
  );
}

export function Solutions({ plan, t }) {
  const days = Array.from({ length: DAYS }, (_, day) => {
    const lines = [];
    if (plan.scenario.breakdown && day === 2) lines.push(t.event.breakdown);
    plan.sickList.filter((x) => x.day === day).forEach((x) => lines.push(`${x.name} : ${t.status.sick}`));
    plan.shortages.filter((x) => x.day === day).forEach((x) => lines.push(`${t.missing(x.missing, t.roles[x.role], t.shifts[x.shift])} → ${t.fix[x.fix]}${x.who ? ` (${x.who.join(', ')})` : ''}`));
    plan.trips.filter((x) => x.day === day && x.fixes.length).forEach((x) => lines.push(`${x.job.zone} (${x.truck}) → ${x.fixes.map((f) => t.fix[f]).join(', ')}`));
    return lines;
  });
  return (
    <div className="card solutions">
      {days.every((d) => !d.length) ? <p>{t.noProblem}</p> : days.map((lines, day) => lines.length > 0 && (
        <div key={day}><h3>{t.days[day]}</h3><ul>{lines.map((line, i) => <li key={i}>{line}</li>)}</ul></div>
      ))}
    </div>
  );
}
