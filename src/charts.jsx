import { TRUCKS, DRIVERS, RULES, DAYS, hhmm } from './schedule.js';
import { COLORS } from './theme.js';

const Box = ({ x, y, w, h, label, accent }) => {
  const words = label.split(' ');
  const lines = label.length * 6.6 > w - 10 ? [words.slice(0, Math.ceil(words.length / 2)).join(' '), words.slice(Math.ceil(words.length / 2)).join(' ')] : [label];
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx="6" className={accent ? 'node accent' : 'node'} />
      {lines.map((s, i) => <text key={i} x={x + w / 2} y={y + h / 2 + 4 + (i - (lines.length - 1) / 2) * 14} textAnchor="middle">{s}</text>)}
    </g>
  );
};
const Arrow = ({ d }) => <path d={d} className="arrow" markerEnd="url(#head)" />;
const Head = () => <defs><marker id="head" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L8 4L0 8z" /></marker></defs>;

export function ChainDiagram({ t }) {
  const x = (i) => 4 + i * 127;
  return (
    <div className="scroll"><svg viewBox="0 0 880 200" className="diagram" role="img" aria-label={t.chainTitle}>
      <Head />
      <rect x={x(2) - 6} y="6" width={3 * 127 - 5} height="106" rx="8" className="zone" />
      <text x={x(3) + 55} y="22" textAnchor="middle" className="muted">{t.supervised}</text>
      {t.chain.map((label, i) => <g key={label}><Box x={x(i)} y={34} w={110} h={48} label={label} accent={i >= 2 && i <= 4} /><text x={x(i) + 55} y="100" textAnchor="middle" className="muted">{t.who[i]}</text></g>)}
      {t.chain.slice(1).map((label, i) => <Arrow key={label} d={`M${x(i) + 110} 58H${x(i + 1) - 2}`} />)}
      <Arrow d={`M${x(6) + 55} 106V156H${x(3) + 55}V116`} />
      <text x={x(5)} y="178" textAnchor="middle" className="muted">{t.returns}</text>
    </svg></div>
  );
}

export function BuildDiagram({ t }) {
  return (
    <div className="scroll"><svg viewBox="0 0 880 340" className="diagram" role="img" aria-label={t.buildTitle}>
      <Head />
      {t.inputs.map((label, i) => (
        <g key={label}>
          <Box x={4} y={8 + i * 44} w={130} h={36} label={label} />
          <Arrow d={`M134 ${26 + i * 44}H160V114H182`} />
        </g>
      ))}
      {t.steps.map((label, i) => <Box key={label} x={184 + i * 136} y={88} w={112} h={52} label={label} accent={i === 2} />)}
      {[0, 1, 2].map((i) => <Arrow key={i} d={`M${296 + i * 136} 114H${318 + i * 136}`} />)}
      <Arrow d="M704 114H728" />
      <Box x={730} y={88} w={146} h={52} label={t.output} accent />
      <text x="184" y="232" className="muted">{t.ladderTitle}</text>
      {t.ladder.map((label, i) => <Box key={label} x={184 + i * 140} y={242} w={118} h={50} label={label} accent={i === 1} />)}
      {t.ladder.slice(1).map((label, i) => <Arrow key={label} d={`M${302 + i * 140} 267H${322 + i * 140}`} />)}
      <Arrow d="M512 140V239" />
      <Arrow d="M803 140V324H243V296" />
      <text x="560" y="318" textAnchor="middle" className="muted">{t.replan}</text>
    </svg></div>
  );
}

export function Legend({ t }) {
  return <ul className="legend">{Object.entries(COLORS).map(([type, color]) => <li key={type}><i style={{ background: color }} />{t.types[type]}</li>)}</ul>;
}

const name = (id) => DRIVERS.find((d) => d.id === id).name;

export function Gantt({ t, plan, day }) {
  const trips = plan.trips.filter((a) => a.day === day);
  const rows = TRUCKS.filter((truck) => !truck.rental || trips.some((a) => a.truck === truck.id));
  const x = (h) => 52 + ((h - RULES.open) / (RULES.extClose - RULES.open)) * 820;
  const height = 24 + rows.length * 44;
  return (
    <div className="scroll"><svg viewBox={`0 0 880 ${height}`} className="chart" role="img" aria-label={t.ganttTitle}>
      <rect x={x(RULES.close)} y="18" width={x(RULES.extClose) - x(RULES.close)} height={height - 18} className="late-zone" />
      {Array.from({ length: RULES.extClose - RULES.open + 1 }, (_, i) => RULES.open + i).map((h) => (
        <g key={h}><line x1={x(h)} x2={x(h)} y1="18" y2={height} className="grid" /><text x={x(h)} y="12" textAnchor="middle" className="muted">{h}h</text></g>
      ))}
      {rows.map((truck, i) => (
        <g key={truck.id} transform={`translate(0 ${24 + i * 44})`}>
          <text x="4" y="22">{truck.id}{truck.rental ? ' *' : ''}</text>
          {plan.broken(day) && truck.id === 'T2' && <text x={x(12.5)} y="22" textAnchor="middle" className="muted">{t.out}</text>}
          {trips.filter((a) => a.truck === truck.id).map((a) => (
            <g key={a.job.id} tabIndex="0" className="bar">
              <title>{`${a.job.zone} · ${t.types[a.job.type]} · ${name(a.driver)} · ${a.job.kg} kg · ${hhmm(a.start)}–${hhmm(a.end)} · D${a.dock + 1}`}</title>
              <rect x={x(a.start) + 1} y="3" width={x(a.end) - x(a.start) - 2} height="30" rx="4" fill={COLORS[a.job.type]} />
              <rect x={x(a.start) + 1} y="3" width={x(a.depart) - x(a.start) - 1} height="30" fill="#0003" />
              <text x={(x(a.depart) + x(a.end)) / 2} y="22" textAnchor="middle" className="on">{`${a.job.zone} · ${name(a.driver)}`}</text>
            </g>
          ))}
        </g>
      ))}
    </svg></div>
  );
}

export function TripTable({ t, trips }) {
  return (
    <details>
      <summary>{t.table}</summary>
      <div className="scroll"><table>
        <thead><tr>{t.cols.map((c) => <th key={c}>{c}</th>)}</tr></thead>
        <tbody>{[...trips].sort((a, b) => a.day - b.day || a.start - b.start).map((a) => (
          <tr key={a.job.id}><td>{t.days[a.day]}</td><td>{a.truck}</td><td>{name(a.driver)}</td><td>{a.job.zone}</td><td>{t.types[a.job.type]}</td><td>{hhmm(a.start)}</td><td>{hhmm(a.depart)}</td><td>{hhmm(a.end)}</td></tr>
        ))}</tbody>
      </table></div>
    </details>
  );
}

export function LoadChart({ t, trips }) {
  const values = Array.from({ length: DAYS }, (_, day) => {
    const today = trips.filter((a) => a.day === day);
    const fill = today.map((a) => { const truck = TRUCKS.find((x) => x.id === a.truck); return Math.max(a.job.kg / truck.kg, a.job.m3 / truck.m3); });
    return fill.length ? Math.round((100 * fill.reduce((s, v) => s + v, 0)) / fill.length) : 0;
  });
  return (
    <svg viewBox="0 0 420 220" className="chart" role="img" aria-label={t.loadTitle}>
      {[0, 50, 100].map((v) => <g key={v}><line x1="34" x2="420" y1={190 - v * 1.65} y2={190 - v * 1.65} className="grid" /><text x="28" y={194 - v * 1.65} textAnchor="end" className="muted">{v}%</text></g>)}
      {values.map((v, i) => (
        <g key={i} className="bar">
          <title>{`${t.days[i]} : ${v}%`}</title>
          <path d={`M${50 + i * 62} 190V${194 - v * 1.65}q0-4 4-4h22q4 0 4 4V190z`} fill={COLORS.standard} />
          <text x={65 + i * 62} y={183 - v * 1.65} textAnchor="middle">{v}%</text>
          <text x={65 + i * 62} y="208" textAnchor="middle" className="muted">{t.days[i].slice(0, 3)}</text>
        </g>
      ))}
    </svg>
  );
}

export function HoursChart({ t, week }) {
  const people = DRIVERS.filter((d) => !d.temp || week[d.id] > 0);
  return (
    <svg viewBox={`0 0 420 ${10 + people.length * 30}`} className="chart" role="img" aria-label={t.hoursTitle}>
      {people.map((d, i) => (
        <g key={d.id} className="bar">
          <title>{`${d.name} : ${week[d.id]} h`}</title>
          <text x="0" y={20 + i * 30}>{d.name}</text>
          <rect x="70" y={8 + i * 30} width="300" height="16" rx="4" className="track" />
          <rect x="70" y={8 + i * 30} width={(300 * week[d.id]) / RULES.weekDrive} height="16" rx="4" fill={COLORS.standard} />
          <text x="378" y={21 + i * 30}>{week[d.id]} h</text>
        </g>
      ))}
    </svg>
  );
}
