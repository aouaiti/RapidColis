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
  return (
    <div className="scroll"><svg viewBox="0 0 880 130" className="diagram" role="img" aria-label={t.chainTitle}>
      <Head />
      {t.chain.map((label, i) => <Box key={label} x={4 + i * 150} y={16} w={122} h={48} label={label} accent={i === 2} />)}
      {t.chain.slice(1).map((label, i) => <Arrow key={label} d={`M${126 + i * 150} 40H${152 + i * 150}`} />)}
      <Arrow d="M815 64V94H365V68" />
      <text x="590" y="112" textAnchor="middle" className="muted">{t.returns}</text>
    </svg></div>
  );
}

export function BuildDiagram({ t }) {
  return (
    <div className="scroll"><svg viewBox="0 0 880 270" className="diagram" role="img" aria-label={t.buildTitle}>
      <Head />
      {t.inputs.map((label, i) => (
        <g key={label}>
          <Box x={4} y={8 + i * 52} w={130} h={40} label={label} />
          <Arrow d={`M134 ${28 + i * 52}H160V106H182`} />
        </g>
      ))}
      {t.steps.map((label, i) => <Box key={label} x={184 + i * 136} y={80} w={112} h={52} label={label} accent={i === 2} />)}
      {[0, 1, 2].map((i) => <Arrow key={i} d={`M${296 + i * 136} 106H${318 + i * 136}`} />)}
      <Arrow d="M704 106H728" />
      <Box x={730} y={80} w={146} h={52} label={t.output} accent />
      <Arrow d="M803 132V240H240V136" />
      <text x="520" y="260" textAnchor="middle" className="muted">{t.replan}</text>
    </svg></div>
  );
}

export function Legend({ t }) {
  return <ul className="legend">{Object.entries(COLORS).map(([type, color]) => <li key={type}><i style={{ background: color }} />{t.types[type]}</li>)}</ul>;
}

const name = (id) => DRIVERS.find((d) => d.id === id).name;

export function Gantt({ t, trips, day, broken }) {
  const x = (h) => 52 + ((h - RULES.open) / (RULES.close - RULES.open)) * 820;
  return (
    <div className="scroll"><svg viewBox="0 0 880 244" className="chart" role="img" aria-label={t.ganttTitle}>
      {Array.from({ length: RULES.close - RULES.open + 1 }, (_, i) => RULES.open + i).map((h) => (
        <g key={h}><line x1={x(h)} x2={x(h)} y1="18" y2="244" className="grid" /><text x={x(h)} y="12" textAnchor="middle" className="muted">{h}h</text></g>
      ))}
      {TRUCKS.map((truck, i) => (
        <g key={truck.id} transform={`translate(0 ${24 + i * 44})`}>
          <text x="4" y="22">{truck.id}</text>
          {broken && truck.id === 'T2' && <text x={x(12.5)} y="22" textAnchor="middle" className="muted">{t.out}</text>}
          {trips.filter((a) => a.day === day && a.truck === truck.id).map((a) => (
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
  return (
    <svg viewBox="0 0 420 220" className="chart" role="img" aria-label={t.hoursTitle}>
      {DRIVERS.map((d, i) => (
        <g key={d.id} className="bar">
          <title>{`${d.name} : ${week[d.id]} h`}</title>
          <text x="0" y={24 + i * 33}>{d.name}</text>
          <rect x="70" y={12 + i * 33} width="300" height="16" rx="4" className="track" />
          <rect x="70" y={12 + i * 33} width={(300 * week[d.id]) / RULES.weekDrive} height="16" rx="4" fill={COLORS.standard} />
          <text x="378" y={25 + i * 33}>{week[d.id]} h</text>
        </g>
      ))}
    </svg>
  );
}
