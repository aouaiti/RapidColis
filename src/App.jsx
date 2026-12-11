import { useEffect, useMemo, useState } from 'react';
import Hub from './Hub.jsx';
import { ChainDiagram, BuildDiagram, Gantt, TripTable, LoadChart, HoursChart, Legend } from './charts.jsx';
import { buildSchedule } from './schedule.js';
import { STRINGS } from './i18n.js';

export default function App() {
  const [lang, setLang] = useState(() => localStorage.getItem('lang') || (navigator.language.startsWith('fr') ? 'fr' : 'en'));
  const [day, setDay] = useState(0);
  const [broken, setBroken] = useState(false);
  const t = STRINGS[lang];
  const { trips, unserved, week } = useMemo(() => buildSchedule({ breakdown: broken }), [broken]);

  useEffect(() => {
    localStorage.setItem('lang', lang);
    document.documentElement.lang = lang;
    document.title = t.title;
  }, [lang, t]);

  const stats = [
    [t.served, `${trips.length} / ${trips.length + unserved.length}`],
    [t.rounds, trips.filter((a) => a.day === day).length + ` · ${t.days[day]}`],
    [t.hours, `${Object.values(week).reduce((s, v) => s + v, 0)} h`],
    [t.missed, unserved.length],
  ];

  return (
    <main>
      <header>
        <h1>{t.title}</h1>
        <div className="lang" role="group" aria-label="Language">
          {['fr', 'en'].map((l) => <button key={l} type="button" aria-pressed={lang === l} onClick={() => setLang(l)}>{l.toUpperCase()}</button>)}
        </div>
        <p>{t.intro}</p>
      </header>

      <div className="controls">
        <div role="group" aria-label={t.day}>
          {t.days.map((d, i) => <button key={d} type="button" aria-pressed={day === i} onClick={() => setDay(i)}>{d}</button>)}
        </div>
        <label><input type="checkbox" checked={broken} onChange={(e) => { setBroken(e.target.checked); if (e.target.checked && day < 2) setDay(2); }} /> {t.breakdown}</label>
      </div>

      <dl className="stats">{stats.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>

      <section><h2>{t.hubTitle}</h2><Legend t={t} /><Hub trips={trips} day={day} broken={broken && day >= 2} t={t} /></section>
      <section><h2>{t.ganttTitle}</h2><Legend t={t} /><div className="card"><Gantt t={t} trips={trips} day={day} broken={broken && day >= 2} /><TripTable t={t} trips={trips} /></div></section>
      {unserved.length > 0 && (
        <section className="warning">
          <h2>⚠ {t.missedTitle}</h2>
          <p>{t.missedWhy}</p>
          <ul>{unserved.map((j) => <li key={j.id}>{t.days[j.day]} · {j.zone} · {t.types[j.type]} · {j.kg} kg · {j.m3} m³</li>)}</ul>
        </section>
      )}
      <section><h2>{t.chainTitle}</h2><div className="card"><ChainDiagram t={t} /></div></section>
      <section><h2>{t.buildTitle}</h2><div className="card"><BuildDiagram t={t} /></div><p className="note">{t.note}</p></section>
      <section className="two">
        <div><h2>{t.loadTitle}</h2><div className="card"><LoadChart t={t} trips={trips} /></div></div>
        <div><h2>{t.hoursTitle}</h2><div className="card"><HoursChart t={t} week={week} /></div></div>
      </section>
      <section>
        <h2>{t.rulesTitle}</h2>
        <div className="two">
          <div className="card"><h3>{t.hardTitle}</h3><ul>{t.hard.map((r) => <li key={r}>{r}</li>)}</ul></div>
          <div className="card"><h3>{t.softTitle}</h3><ul>{t.soft.map((r) => <li key={r}>{r}</li>)}</ul></div>
        </div>
      </section>
      <footer>{t.footer}</footer>
    </main>
  );
}
