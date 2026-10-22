// Brain-training style calendar: a stamp for every day you trained, month stats and a 7-day chart.

import { useState } from "react";
import { bestStreak, lastDays, monthTotals, studied, trainingStreak, trained, EMPTY_DAY } from "../engine/activity";
import { dayKey, today, type DayLog, type Profile } from "../engine/storage";
import { fx } from "../fx/feedback";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

function Stamp({ log, isToday, hue }: { log: DayLog; isToday: boolean; hue: number }) {
  const study = studied(log);
  const test = log.tests + log.pulses + log.practice > 0;
  const kind = study && test ? "both" : study ? "study" : "test";
  const big = log.xp >= 60;
  return (
    <span className={`stamp k-${kind} ${isToday ? "today" : ""} ${big ? "big" : ""}`} style={{ ["--stamp-hue" as string]: hue }}>
      <svg viewBox="0 0 40 40" aria-hidden>
        <circle cx="20" cy="20" r="17" className="stamp-ring" />
        {kind === "both" ? (
          <path d="M20 7 L23.5 15.5 L32.5 16 L25.5 21.8 L27.8 30.5 L20 25.6 L12.2 30.5 L14.5 21.8 L7.5 16 L16.5 15.5 Z" className="stamp-ink" />
        ) : (
          <>
            <ellipse cx="15" cy="18" rx="2.4" ry="3.2" className="stamp-ink" />
            <ellipse cx="25" cy="18" rx="2.4" ry="3.2" className="stamp-ink" />
            <path d="M13.5 24 Q20 30 26.5 24" className="stamp-line" />
          </>
        )}
      </svg>
    </span>
  );
}

function describe(log: DayLog) {
  const parts: string[] = [];
  if (log.lessons) parts.push(`${log.lessons} lesson${log.lessons > 1 ? "s" : ""}`);
  if (log.words) parts.push(`${log.words} word game${log.words > 1 ? "s" : ""}`);
  if (log.tests) parts.push(`${log.tests} test${log.tests > 1 ? "s" : ""}`);
  if (log.pulses) parts.push(`${log.pulses} pulse`);
  if (log.practice) parts.push(`${log.practice} practice win${log.practice > 1 ? "s" : ""}`);
  return parts.join(" · ");
}

export function TrainingCalendar({ profile }: { profile: Profile }) {
  const now = new Date();
  const [ym, setYm] = useState({ y: now.getFullYear(), m: now.getMonth() });
  const [picked, setPicked] = useState<string | null>(null);
  const first = new Date(ym.y, ym.m, 1);
  const daysIn = new Date(ym.y, ym.m + 1, 0).getDate();
  const lead = first.getDay();
  const tot = monthTotals(profile, ym.y, ym.m);
  const streak = trainingStreak(profile);
  const best = bestStreak(profile);
  const week = lastDays(profile, 7);
  const maxXp = Math.max(30, ...week.map((d) => d.log.xp));
  const todayKey = today();
  const isCurrent = ym.y === now.getFullYear() && ym.m === now.getMonth();
  const shift = (d: number) => {
    fx.tick();
    setPicked(null);
    setYm(({ y, m }) => {
      const t = new Date(y, m + d, 1);
      return { y: t.getFullYear(), m: t.getMonth() };
    });
  };
  const pickedLog = picked ? { ...EMPTY_DAY, ...profile.activity[picked] } : null;

  return (
    <section className="calendar card">
      <div className="cal-head">
        <div>
          <p className="eyebrow">Training record</p>
          <h3>{profile.name}'s calendar</h3>
        </div>
        <div className="cal-nav">
          <button onClick={() => shift(-1)} aria-label="Previous month">◀</button>
          <span>{MONTHS[ym.m].slice(0, 3)} {ym.y}</span>
          <button onClick={() => shift(1)} disabled={isCurrent} aria-label="Next month">▶</button>
        </div>
      </div>

      <div className="cal-stats">
        <div className="cal-stat streak"><b>{streak}</b><span>day streak 🔥</span></div>
        <div className="cal-stat"><b>{best}</b><span>best streak</span></div>
        <div className="cal-stat"><b>{tot.days}</b><span>days trained</span></div>
        <div className="cal-stat"><b>{tot.xp}</b><span>XP this month</span></div>
      </div>

      <div className="cal-grid">
        {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => <span key={i} className="cal-dow">{d}</span>)}
        {Array.from({ length: lead }, (_, i) => <span key={`l${i}`} />)}
        {Array.from({ length: daysIn }, (_, i) => {
          const key = dayKey(new Date(ym.y, ym.m, i + 1));
          const log = profile.activity[key];
          const isToday = key === todayKey;
          const future = key > todayKey;
          return (
            <button
              key={key}
              className={`cal-day ${isToday ? "is-today" : ""} ${future ? "future" : ""} ${picked === key ? "picked" : ""}`}
              disabled={future}
              onClick={() => { fx.tick(); setPicked(picked === key ? null : key); }}
            >
              <span className="cal-num">{i + 1}</span>
              {log && trained(log) && <Stamp log={log} isToday={isToday} hue={profile.hue} />}
            </button>
          );
        })}
      </div>

      <div className="cal-legend">
        <span><i className="lg k-study" />Study Hall</span>
        <span><i className="lg k-test" />Tests &amp; pulse</span>
        <span><i className="lg k-both" />Both ★</span>
      </div>

      {pickedLog && (
        <div className="cal-detail pop" key={picked}>
          <b>{new Date(picked + "T12:00:00").toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })}</b>
          <span>{trained(pickedLog) ? `${describe(pickedLog)} · +${pickedLog.xp} XP` : "No training this day."}</span>
        </div>
      )}

      <div className="cal-month">
        <span>📖 <b>{tot.lessons}</b> lessons</span>
        <span>🔤 <b>{tot.words}</b> word games</span>
        <span>🧠 <b>{tot.tests}</b> tests</span>
        <span>💓 <b>{tot.pulses}</b> pulses</span>
      </div>

      <div className="cal-chart" aria-label="XP over the last 7 days">
        {week.map((d) => (
          <div key={d.key} className={`bar-col ${d.key === todayKey ? "now" : ""}`}>
            <span className="bar-val">{d.log.xp || ""}</span>
            <span className="bar" style={{ height: `${Math.max(4, (d.log.xp / maxXp) * 100)}%` }}>
              {studied(d.log) && <i className="bar-study" style={{ height: `${Math.min(100, (d.log.studyXp / Math.max(1, d.log.xp)) * 100)}%` }} />}
            </span>
            <span className="bar-day">{d.label}</span>
          </div>
        ))}
      </div>
      <p className="tiny cal-foot">XP per day this week · teal part from the Study Hall</p>
    </section>
  );
}
