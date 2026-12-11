import { useEffect, useMemo, useState } from 'react';
import Hub from './Hub.jsx';
import { ChainDiagram, BuildDiagram, Gantt, TripTable, LoadChart, HoursChart, Legend } from './charts.jsx';
import Roster, { Solutions } from './Roster.jsx';
import { buildSchedule, SCENARIOS } from './schedule.js';
import { STRINGS } from './i18n.js';

export default function App() {
  const [lang, setLang] = useState(() => localStorage.getItem('lang') || (navigator.language.startsWith('fr') ? 'fr' : 'en'));
  const [day, setDay] = useState(0);
  const [scenario, setScenario] = useState({});
  const t = STRINGS[lang];
  const plan = useMemo(() => buildSchedule(scenario), [scenario]);
  const { trips, week } = plan;
  const toggle = (key, on) => {
    setScenario({ ...scenario, [key]: on });
    if (on) setDay({ breakdown: 2, driverSick: 2, staffSick: 3, supervisorSick: 3, peak: 4 }[key]);
  };

  useEffect(() => {
    localStorage.setItem('lang', lang);
    document.documentElement.lang = lang;
    document.title = t.title;
  }, [lang, t]);

  const stats = [
    [t.served, `${plan.served} / ${plan.orders}`],
    [t.overtime, `${plan.overtime} h`],
    [t.recalls, trips.filter((a) => a.fixes.includes('recall')).length + plan.shortages.filter((a) => a.fix === 'recall').length],
    [t.rentals, trips.filter((a) => a.fixes.includes('rental')).length + plan.shortages.filter((a) => a.fix === 'temp').length],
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
      </div>

      <fieldset className="scenarios">
        <legend>{t.scenarioTitle}</legend>
        {SCENARIOS.map((key) => <label key={key}><input type="checkbox" checked={!!scenario[key]} onChange={(e) => toggle(key, e.target.checked)} /> {t.scenarios[key]}</label>)}
      </fieldset>

      <dl className="stats">{stats.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>

      <section><h2>{t.hubTitle}</h2><Legend t={t} /><Hub plan={plan} day={day} t={t} /></section>
      <section><h2>{t.rosterTitle}</h2><Roster plan={plan} day={day} setDay={setDay} t={t} /></section>
      <section><h2>{t.ganttTitle} — {t.days[day]}</h2><Legend t={t} /><div className="card"><Gantt t={t} plan={plan} day={day} /><TripTable t={t} trips={trips} /></div></section>
      <section><h2>{t.solutionsTitle}</h2><Solutions plan={plan} t={t} /></section>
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
