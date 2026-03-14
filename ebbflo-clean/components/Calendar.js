import { useState, useEffect, useCallback } from 'react';
import styles from './Calendar.module.css';

// ─── CONSTANTS ────────────────────────────────────────────────────────────────
const MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"];
const MONTH_SHORT = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
const DAYS = ["Su","Mo","Tu","We","Th","Fr","Sa"];

const PHASES = [
  { key: "menstrual",  label: "Menstrual",  color: "#c0392b" },
  { key: "follicular", label: "Follicular", color: "#e8956d" },
  { key: "ovulation",  label: "Ovulation",  color: "#f7c948" },
  { key: "luteal",     label: "Luteal",     color: "#9b7fa6" },
  { key: "none",       label: "—",          color: "transparent" },
];

const WORKOUTS = [
  { key: "strength", label: "Strength", color: "#5b8a6e", icon: "🏋" },
  { key: "zone2",    label: "Cardio",   color: "#4a7fa5", icon: "🚴" },
  { key: "hiit",     label: "HIIT",     color: "#c0724a", icon: "⚡" },
  { key: "walk",     label: "Walk",     color: "#7a9e7e", icon: "🚶" },
  { key: "stretch",  label: "Stretch",  color: "#a0836e", icon: "🧘" },
  { key: "none",     label: "—",        color: "transparent", icon: "" },
];

const SIGNAL_LABELS = {
  energy:        { label: "Energy",   emoji: ["😴","😔","😐","😊","⚡"], color: "#f7c948" },
  mood:          { label: "Mood",     emoji: ["😞","😕","😐","🙂","😄"], color: "#9b7fa6" },
  sleep_quality: { label: "Sleep",    emoji: ["😩","😪","😐","😴","🌙"], color: "#4a7fa5" },
  recovery:      { label: "Recovery", emoji: ["🔴","🟠","🟡","🟢","✨"], color: "#5b8a6e" },
};

const STORAGE_KEY = "ebbflo_v2";

// ─── HELPERS ──────────────────────────────────────────────────────────────────
function dateKey(y, m, d) {
  return `${y}-${String(m+1).padStart(2,"0")}-${String(d).padStart(2,"0")}`;
}
function getDays(y, m) { return new Date(y, m+1, 0).getDate(); }
function getFirst(y, m) { return new Date(y, m, 1).getDay(); }
function avg(arr) {
  const v = arr.filter(x => x !== null && x !== undefined && x !== "" && x !== 0);
  return v.length ? v.reduce((a,b) => a + Number(b), 0) / v.length : null;
}
function r1(n) { return n ? Math.round(n * 10) / 10 : null; }

function load() {
  if (typeof window === "undefined") return {};
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}"); } catch { return {}; }
}
function save(data) {
  if (typeof window === "undefined") return;
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); } catch {}
}

const EMPTY = {
  menstrualPhase: "none", workoutPhase: "none", isRest: false,
  protein: "", energy: 0, mood: 0, sleep_quality: 0, recovery: 0,
  notes: "", meals: [],
};

// ─── PATTERN ENGINE ───────────────────────────────────────────────────────────
function getPhaseStats(dayData) {
  const days = Object.entries(dayData).map(([k,d]) => ({key:k,...d}))
    .filter(d => d.menstrualPhase && d.menstrualPhase !== "none");
  const stats = {};
  ["menstrual","follicular","ovulation","luteal"].forEach(phase => {
    const pd = days.filter(d => d.menstrualPhase === phase);
    stats[phase] = {
      total: pd.length,
      workouts: pd.filter(d => d.workoutPhase && d.workoutPhase !== "none" && !d.isRest).length,
      restDays: pd.filter(d => d.isRest).length,
      avgEnergy: avg(pd.map(d => d.energy)),
      avgMood: avg(pd.map(d => d.mood)),
      avgSleep: avg(pd.map(d => d.sleep_quality)),
      avgRecovery: avg(pd.map(d => d.recovery)),
    };
  });
  return stats;
}

function generateInsights(dayData) {
  const days = Object.entries(dayData).map(([k,d]) => ({key:k,...d}))
    .filter(d => d.menstrualPhase && d.menstrualPhase !== "none");
  if (days.length < 5) return [];
  const ps = getPhaseStats(dayData);
  const PHASE_LABELS = { menstrual:"Menstrual", follicular:"Follicular", ovulation:"Ovulation", luteal:"Luteal" };
  const insights = [];
  const phases = ["menstrual","follicular","ovulation","luteal"];

  const byEnergy = phases.filter(p => ps[p].avgEnergy !== null)
    .sort((a,b) => ps[b].avgEnergy - ps[a].avgEnergy);
  if (byEnergy.length >= 2) {
    const top = byEnergy[0];
    insights.push({ icon:"⚡", text:`Your energy averages ${r1(ps[top].avgEnergy)}/5 during ${PHASE_LABELS[top]} — your highest point in the cycle.` });
  }

  const byWorkouts = phases.filter(p => ps[p].workouts > 0)
    .sort((a,b) => ps[b].workouts - ps[a].workouts);
  if (byWorkouts.length >= 1) {
    const top = byWorkouts[0];
    insights.push({ icon:"🏋", text:`Your strongest training frequency is during ${PHASE_LABELS[top]} phase — ${ps[top].workouts} session${ps[top].workouts !== 1 ? "s" : ""} logged.` });
  }

  const byRest = phases.filter(p => ps[p].restDays > 0)
    .sort((a,b) => ps[b].restDays - ps[a].restDays);
  if (byRest.length >= 1) {
    const top = byRest[0];
    insights.push({ icon:"🌙", text:`You tend to rest more during ${PHASE_LABELS[top]} phase — ${ps[top].restDays} rest day${ps[top].restDays !== 1 ? "s" : ""} logged.` });
  }

  const bySleep = phases.filter(p => ps[p].avgSleep !== null)
    .sort((a,b) => ps[b].avgSleep - ps[a].avgSleep);
  if (bySleep.length >= 2) {
    const best = bySleep[0], worst = bySleep[bySleep.length-1];
    insights.push({ icon:"😴", text:`Sleep is best during ${PHASE_LABELS[best]} (${r1(ps[best].avgSleep)}/5) and lowest during ${PHASE_LABELS[worst]} (${r1(ps[worst].avgSleep)}/5).` });
  }

  const byMood = phases.filter(p => ps[p].avgMood !== null)
    .sort((a,b) => ps[b].avgMood - ps[a].avgMood);
  if (byMood.length >= 2) {
    const top = byMood[0];
    insights.push({ icon:"🌱", text:`Mood peaks during ${PHASE_LABELS[top]} phase — averaging ${r1(ps[top].avgMood)}/5.` });
  }

  const totalLogged = days.length;
  const totalWorkouts = days.filter(d => d.workoutPhase && d.workoutPhase !== "none").length;
  if (totalLogged >= 7) {
    const pct = Math.round((totalWorkouts / totalLogged) * 100);
    insights.push({ icon:"📅", text:`Across ${totalLogged} logged days, you trained on ${pct}% of them.` });
  }

  return insights;
}

function getWeeklyConsistency(dayData) {
  const today = new Date();
  const weeks = [];
  for (let w = 7; w >= 0; w--) {
    const weekStart = new Date(today);
    weekStart.setDate(today.getDate() - (w * 7) - today.getDay());
    let onTrack = 0, total = 0;
    for (let d = 0; d < 7; d++) {
      const dt = new Date(weekStart);
      dt.setDate(weekStart.getDate() + d);
      if (dt > today) continue;
      total++;
      const k = dateKey(dt.getFullYear(), dt.getMonth(), dt.getDate());
      const dd = dayData[k];
      if (dd && (dd.workoutPhase !== "none" || dd.isRest || dd.energy > 0)) onTrack++;
    }
    weeks.push({ label: `W${8-w}`, score: total > 0 ? onTrack / total : 0 });
  }
  return weeks;
}

// ─── SIGNAL PICKER ────────────────────────────────────────────────────────────
function SignalPicker({ field, value, onChange }) {
  const cfg = SIGNAL_LABELS[field];
  return (
    <div className={styles.signalRow}>
      <div className={styles.signalLabel}>{cfg.label}</div>
      <div className={styles.signalPips}>
        {[1,2,3,4,5].map(n => (
          <button key={n}
            className={`${styles.signalPip} ${Number(value) === n ? styles.signalPipActive : ""}`}
            style={Number(value) === n ? { background: cfg.color, borderColor: cfg.color } : {}}
            onClick={() => onChange(Number(value) === n ? 0 : n)}>
            {cfg.emoji[n-1]}
          </button>
        ))}
      </div>
      {value > 0 && <div className={styles.signalVal} style={{ color: cfg.color }}>{value}/5</div>}
    </div>
  );
}

// ─── RADIAL SCORE ─────────────────────────────────────────────────────────────
function RadialScore({ value, color, label, size=78 }) {
  const r = (size-10)/2, cx = size/2, cy = size/2;
  const circ = 2*Math.PI*r;
  const dash = value ? (value/5)*circ : 0;
  return (
    <div className={styles.radialWrap} style={{width:size,height:size}}>
      <svg width={size} height={size} style={{transform:"rotate(-90deg)"}}>
        <circle cx={cx} cy={cy} r={r} fill="none" stroke="var(--border)" strokeWidth={6}/>
        {value > 0 && <circle cx={cx} cy={cy} r={r} fill="none" stroke={color}
          strokeWidth={6} strokeDasharray={`${dash} ${circ-dash}`} strokeLinecap="round"/>}
      </svg>
      <div className={styles.radialCenter}>
        <div className={styles.radialVal} style={{color}}>{value||"—"}</div>
        <div className={styles.radialLabel}>{label}</div>
      </div>
    </div>
  );
}

// ─── INSIGHTS VIEW ────────────────────────────────────────────────────────────
function InsightsView({ dayData }) {
  const insights = generateInsights(dayData);
  const weeks = getWeeklyConsistency(dayData);
  const ps = getPhaseStats(dayData);
  const allDays = Object.values(dayData);
  const logged = allDays.filter(d => d.menstrualPhase !== "none" || d.energy > 0);

  const avgE = r1(avg(logged.map(d => d.energy)));
  const avgM = r1(avg(logged.map(d => d.mood)));
  const avgS = r1(avg(logged.map(d => d.sleep_quality)));
  const avgR = r1(avg(logged.map(d => d.recovery)));

  const PHASE_LIST = [
    { key:"menstrual",  label:"Menstrual",  color:"#c0392b" },
    { key:"follicular", label:"Follicular", color:"#e8956d" },
    { key:"ovulation",  label:"Ovulation",  color:"#f7c948" },
    { key:"luteal",     label:"Luteal",     color:"#9b7fa6" },
  ];

  const maxWeek = Math.max(...weeks.map(w => w.score), 0.01);

  return (
    <div className={styles.insightsRoot}>
      <div className={styles.insightsHeader}>
        <div className={styles.insightsTitle}>Your Patterns</div>
        <div className={styles.insightsSub}>{logged.length} days of data</div>
      </div>

      {logged.length < 5 ? (
        <div className={styles.emptyState}>
          <div className={styles.emptyIcon}>🌱</div>
          <div className={styles.emptyTitle}>Keep logging</div>
          <div className={styles.emptyText}>Log at least 5 days to start seeing your biological patterns emerge. The more consistent you are, the more intelligent the insights become.</div>
        </div>
      ) : null}

      {logged.length >= 3 && (
        <div className={styles.insightSection}>
          <div className={styles.insightSectionTitle}>Overall Averages</div>
          <div className={styles.radialRow}>
            <RadialScore value={avgE} color="#f7c948" label="Energy"/>
            <RadialScore value={avgM} color="#9b7fa6" label="Mood"/>
            <RadialScore value={avgS} color="#4a7fa5" label="Sleep"/>
            <RadialScore value={avgR} color="#5b8a6e" label="Recovery"/>
          </div>
        </div>
      )}

      {insights.length > 0 && (
        <div className={styles.insightSection}>
          <div className={styles.insightSectionTitle}>Pattern Observations</div>
          {insights.map((ins, i) => (
            <div key={i} className={styles.insightCard}>
              <span className={styles.insightIcon}>{ins.icon}</span>
              <span className={styles.insightText}>{ins.text}</span>
            </div>
          ))}
        </div>
      )}

      {logged.length >= 5 && (
        <div className={styles.insightSection}>
          <div className={styles.insightSectionTitle}>Weekly Consistency</div>
          <div className={styles.weekBars}>
            {weeks.map((w,i) => (
              <div key={i} className={styles.weekBar}>
                <div className={styles.weekBarTrack}>
                  <div className={styles.weekBarFill} style={{
                    height:`${(w.score/maxWeek)*100}%`,
                    background: w.score>=0.7?"#5b8a6e":w.score>=0.4?"#e8956d":"var(--border-mid)"
                  }}/>
                </div>
                <div className={styles.weekBarLabel}>{w.label}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {logged.length >= 5 && (
        <div className={styles.insightSection}>
          <div className={styles.insightSectionTitle}>By Cycle Phase</div>
          {PHASE_LIST.map(phase => {
            const s = ps[phase.key];
            if (!s || s.total === 0) return null;
            return (
              <div key={phase.key} className={styles.phaseCard}>
                <div className={styles.phaseCardDot} style={{background:phase.color}}/>
                <div className={styles.phaseCardBody}>
                  <div className={styles.phaseCardName}>{phase.label}</div>
                  <div className={styles.phaseCardStats}>
                    <span>{s.workouts} workouts</span>
                    <span>·</span>
                    <span>{s.restDays} rest</span>
                    {s.avgEnergy && <><span>·</span><span>⚡{r1(s.avgEnergy)} energy</span></>}
                  </div>
                  {[
                    ["Energy", s.avgEnergy, "#f7c948"],
                    ["Mood",   s.avgMood,   "#9b7fa6"],
                    ["Sleep",  s.avgSleep,  "#4a7fa5"],
                  ].map(([lbl, val, col]) => val ? (
                    <div key={lbl} className={styles.phaseBar}>
                      <span className={styles.phaseBarLabel}>{lbl}</span>
                      <div className={styles.phaseBarTrack}>
                        <div className={styles.phaseBarFill} style={{width:`${(val/5)*100}%`,background:col}}/>
                      </div>
                      <span className={styles.phaseBarNum}>{r1(val)}</span>
                    </div>
                  ) : null)}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div style={{height:100}}/>
    </div>
  );
}

// ─── MAIN COMPONENT ───────────────────────────────────────────────────────────
export default function Calendar() {
  const today = new Date();
  const TY = today.getFullYear(), TM = today.getMonth(), TD = today.getDate();

  const [tab, setTab]     = useState("calendar");
  const [view, setView]   = useState("year");
  const [year, setYear]   = useState(TY);
  const [month, setMonth] = useState(TM);
  const [day, setDay]     = useState(TD);
  const [data, setData]   = useState({});
  const [saved, setSaved] = useState(false);
  const [dark, setDark]   = useState(true);
  const [hydrated, setHydrated] = useState(false);
  const [mealInput, setMealInput] = useState("");

  useEffect(() => { setData(load()); setHydrated(true); }, []);
  useEffect(() => {
    if (!hydrated) return;
    save(data);
    setSaved(true);
    const t = setTimeout(() => setSaved(false), 1200);
    return () => clearTimeout(t);
  }, [data, hydrated]);

  const get = useCallback((y, m, d) => data[dateKey(y,m,d)] || EMPTY, [data]);

  const set = (y, m, d, field, val) => {
    const k = dateKey(y,m,d);
    setData(prev => ({ ...prev, [k]: { ...(prev[k] || EMPTY), [field]: val } }));
  };

  const addMeal = (y, m, d) => {
    if (!mealInput.trim()) return;
    const k = dateKey(y,m,d);
    setData(prev => {
      const ex = prev[k] || EMPTY;
      return { ...prev, [k]: { ...ex, meals: [...(ex.meals||[]), { name: mealInput.trim() }] } };
    });
    setMealInput("");
  };

  const removeMeal = (y, m, d, i) => {
    const k = dateKey(y,m,d);
    setData(prev => {
      const ex = prev[k] || EMPTY;
      return { ...prev, [k]: { ...ex, meals: ex.meals.filter((_,idx) => idx !== i) } };
    });
  };

  const isToday = (y,m,d) => y===TY && m===TM && d===TD;
  const navMonth = (dir) => { const dt = new Date(year, month+dir, 1); setYear(dt.getFullYear()); setMonth(dt.getMonth()); };
  const navDay = (dir) => { const dt = new Date(year, month, day+dir); setYear(dt.getFullYear()); setMonth(dt.getMonth()); setDay(dt.getDate()); };

  const getTrack = (dd) => {
    if (!dd) return null;
    const hasMove = dd.workoutPhase !== "none" || dd.isRest;
    const hasSig = dd.energy > 0 || dd.mood > 0;
    if (hasMove && hasSig) return "full";
    if (hasMove || hasSig) return "partial";
    return null;
  };

  if (!hydrated) return <div className={styles.root}/>;

  const dd = get(year, month, day);
  const phase = PHASES.find(p => p.key === dd.menstrualPhase) || PHASES[4];

  // ── YEAR VIEW ────────────────────────────────────────────────────────────
  const YearView = () => (
    <div className={styles.viewEnter}>
      <div className={styles.yearHeader}>
        <div className={styles.yearNum}>{year}</div>
        <div className={styles.yearNavRow}>
          <button className={styles.yearNavBtn} onClick={()=>setYear(y=>y-1)}>‹</button>
          <button className={styles.yearNavBtn} onClick={()=>setYear(y=>y+1)}>›</button>
        </div>
      </div>
      <div className={styles.yearGrid}>
        {MONTHS.map((_,mi) => {
          const total = getDays(year,mi), first = getFirst(year,mi);
          const cells = [...Array(first).fill(null), ...Array.from({length:total},(_,i)=>i+1)];
          return (
            <div key={mi} className={styles.miniMonth}
              onClick={()=>{ setMonth(mi); setView("month"); setTab("calendar"); }}>
              <div className={`${styles.miniName} ${mi===TM&&year===TY?styles.miniNameCur:""}`}>{MONTHS[mi]}</div>
              <div className={styles.miniHeaders}>{DAYS.map(d=><div key={d} className={styles.miniHeader}>{d[0]}</div>)}</div>
              <div className={styles.miniGrid}>
                {cells.map((d2,i) => {
                  if (!d2) return <div key={i}/>;
                  const dd2 = data[dateKey(year,mi,d2)];
                  const phaseC = dd2?.menstrualPhase && dd2.menstrualPhase !== "none"
                    ? PHASES.find(p=>p.key===dd2.menstrualPhase)?.color : null;
                  const track = getTrack(dd2);
                  return (
                    <div key={i} className={`${styles.miniDay} ${isToday(year,mi,d2)?styles.miniToday:""} ${dd2?styles.miniHasData:""}`}>
                      {d2}
                      {(phaseC || track) && (
                        <div className={styles.miniDot} style={{background: phaseC || (track==="full"?"#5b8a6e":"#e8956d")}}/>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );

  // ── MONTH VIEW ───────────────────────────────────────────────────────────
  const MonthView = () => {
    const total = getDays(year,month), first = getFirst(year,month);
    const cells = [...Array(first).fill(null), ...Array.from({length:total},(_,i)=>i+1)];
    while (cells.length%7!==0) cells.push(null);
    return (
      <div className={styles.viewEnter}>
        <div className={styles.monthHeader}>
          <button className={styles.monthNavBtn} onClick={()=>navMonth(-1)}>‹</button>
          <div className={styles.monthTitle}>{MONTHS[month]} <span className={styles.monthYear}>{year}</span></div>
          <button className={styles.monthNavBtn} onClick={()=>navMonth(1)}>›</button>
        </div>
        <div className={styles.phaseLegend}>
          {PHASES.filter(p=>p.key!=="none").map(p=>(
            <div key={p.key} className={styles.legendItem}>
              <div className={styles.legendDot} style={{background:p.color}}/><span>{p.label}</span>
            </div>
          ))}
        </div>
        <div className={styles.monthDayHeaders}>{DAYS.map(d=><div key={d} className={styles.monthDayHdr}>{d}</div>)}</div>
        <div className={styles.monthGrid}>
          {cells.map((d2,i) => {
            if (!d2) return <div key={i}/>;
            const dd2 = data[dateKey(year,month,d2)];
            const phaseColor = dd2?.menstrualPhase && dd2.menstrualPhase !== "none"
              ? PHASES.find(p=>p.key===dd2.menstrualPhase)?.color : null;
            const workoutInfo = dd2?.workoutPhase && dd2.workoutPhase !== "none"
              ? WORKOUTS.find(p=>p.key===dd2.workoutPhase) : null;
            const track = getTrack(dd2);
            return (
              <div key={i}
                className={`${styles.monthCell} ${isToday(year,month,d2)?styles.todayCell:""}`}
                style={phaseColor ? {background:phaseColor+"18"} : {}}
                onClick={()=>{ setDay(d2); setTab("log"); }}>
                <div className={styles.cellNum} style={isToday(year,month,d2)?{color:"var(--accent)",fontWeight:700}:{}}>{d2}</div>
                {workoutInfo && <div className={styles.cellIcon}>{workoutInfo.icon}</div>}
                {dd2?.isRest && !workoutInfo && <div className={styles.cellIcon}>🌙</div>}
                {track && <div className={styles.cellTrack} style={{background:track==="full"?"#5b8a6e":"#e8956d",opacity:track==="full"?1:0.6}}/>}
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  // ── LOG VIEW ─────────────────────────────────────────────────────────────
  const weekday = new Date(year,month,day).toLocaleDateString("en-US",{weekday:"long"});

  const LogView = () => (
    <div className={styles.viewEnter}>
      <div className={styles.dateHero} style={phase.key!=="none"?{borderLeft:`4px solid ${phase.color}`}:{}}>
        <div className={styles.dateWeekday}>{weekday}</div>
        <div className={styles.dateBig}>
          <span className={styles.dateBigDay}>{day}</span>
          <div className={styles.dateBigRight}>
            <div className={styles.dateBigMonth}>{MONTHS[month]}</div>
            <div className={styles.dateBigYear}>{year}</div>
          </div>
        </div>
        <div className={styles.dateNav}>
          <button className={styles.dateNavBtn} onClick={()=>navDay(-1)}>← Prev</button>
          <button className={styles.dateNavBtn} onClick={()=>navDay(1)}>Next →</button>
        </div>
      </div>

      <div className={styles.logSection}>
        <div className={styles.logLabel}>Cycle Phase</div>
        <div className={styles.pillRow}>
          {PHASES.map(p=>(
            <button key={p.key}
              className={`${styles.pill} ${dd.menstrualPhase===p.key?styles.pillActive:""}`}
              style={dd.menstrualPhase===p.key&&p.key!=="none"?{background:p.color+"22",borderColor:p.color,color:p.color}:{}}
              onClick={()=>set(year,month,day,"menstrualPhase",p.key)}>{p.label}</button>
          ))}
        </div>
      </div>

      <div className={styles.logSection}>
        <div className={styles.logLabel}>Movement</div>
        <div className={`${styles.restToggle} ${dd.isRest?styles.restActive:""}`}
          onClick={()=>set(year,month,day,"isRest",!dd.isRest)}>
          <div className={styles.toggleKnob}/>
          <span className={styles.toggleLabel}>{dd.isRest?"Rest day 🌙":"Mark as rest day"}</span>
        </div>
        {!dd.isRest && (
          <div className={styles.pillRow}>
            {WORKOUTS.filter(p=>p.key!=="none").map(p=>(
              <button key={p.key}
                className={`${styles.pill} ${dd.workoutPhase===p.key?styles.pillActive:""}`}
                style={dd.workoutPhase===p.key?{background:p.color+"22",borderColor:p.color,color:p.color}:{}}
                onClick={()=>set(year,month,day,"workoutPhase",p.key)}>{p.icon} {p.label}</button>
            ))}
          </div>
        )}
      </div>

      <div className={styles.logSection}>
        <div className={styles.logLabel}>Body Signals</div>
        <div className={styles.signalGrid}>
          {["energy","mood","sleep_quality","recovery"].map(field=>(
            <SignalPicker key={field} field={field} value={dd[field]||0}
              onChange={val=>set(year,month,day,field,val)}/>
          ))}
        </div>
      </div>

      <div className={styles.logSection}>
        <div className={styles.logLabel}>Protein Intake</div>
        <div className={styles.proteinRow}>
          <span className={styles.proteinNum}>{dd.protein||"0"}</span>
          <span className={styles.proteinUnit}>g</span>
        </div>
        <input type="range" min="0" max="300" step="5"
          value={dd.protein||0} className={styles.slider}
          onChange={e=>set(year,month,day,"protein",e.target.value)}/>
        <div className={styles.sliderLabels}><span>0g</span><span>150g</span><span>300g</span></div>
      </div>

      <div className={styles.logSection}>
        <div className={styles.logLabel}>Meals</div>
        {(dd.meals||[]).length > 0 && (
          <div className={styles.mealList}>
            {dd.meals.map((m,i)=>(
              <div key={i} className={styles.mealItem}>
                <span className={styles.mealName}>{m.name}</span>
                <button className={styles.mealDel} onClick={()=>removeMeal(year,month,day,i)}>×</button>
              </div>
            ))}
          </div>
        )}
        <div className={styles.mealAdd}>
          <input className={styles.mealInput} placeholder="Add a meal..."
            value={mealInput} onChange={e=>setMealInput(e.target.value)}
            onKeyDown={e=>e.key==="Enter"&&addMeal(year,month,day)}/>
          <button className={styles.mealAddBtn} onClick={()=>addMeal(year,month,day)}>+</button>
        </div>
      </div>

      <div className={styles.logSection} style={{borderBottom:"none",paddingBottom:120}}>
        <div className={styles.logLabel}>Notes</div>
        <textarea className={styles.notes}
          placeholder="How does your body feel today?"
          value={dd.notes||""}
          onChange={e=>set(year,month,day,"notes",e.target.value)}/>
      </div>
    </div>
  );

  // ── RENDER ───────────────────────────────────────────────────────────────
  return (
    <div className={`${styles.root} ${dark?"":styles.light}`}>
      <header className={styles.topbar}>
        <div className={styles.topbarBrand}>
          <span className={styles.brandEbb}>ebb</span>
          <span className={styles.brandFlo}>flo</span>
          {saved && <span className={styles.savedTag}>✓</span>}
        </div>
        <div className={styles.topbarRight}>
          <button className={styles.modeBtn} onClick={()=>setDark(d=>!d)}>{dark?"☀":"◑"}</button>
          {tab==="calendar" && view==="month" && (
            <button className={styles.topBtn} onClick={()=>setView("year")}>{year}</button>
          )}
          {tab!=="calendar" || view!=="year" ? (
            <button className={`${styles.topBtn} ${styles.topBtnAccent}`}
              onClick={()=>{setYear(TY);setMonth(TM);setDay(TD);setTab("log")}}>Today</button>
          ) : null}
        </div>
      </header>

      <div className={styles.content}>
        {tab==="calendar" && view==="year"  && <YearView/>}
        {tab==="calendar" && view==="month" && <MonthView/>}
        {tab==="log"      && <LogView/>}
        {tab==="insights" && <InsightsView dayData={data}/>}
      </div>

      <nav className={styles.bottomNav}>
        <button className={`${styles.navItem} ${tab==="calendar"?styles.navActive:""}`}
          onClick={()=>{ setTab("calendar"); }}>
          <span className={styles.navIcon}>📅</span>
          <span className={styles.navLabel}>Calendar</span>
        </button>
        <button className={`${styles.navItem} ${tab==="log"?styles.navActive:""}`}
          onClick={()=>setTab("log")}>
          <div className={`${styles.navCenterBtn} ${tab==="log"?styles.navCenterActive:""}`}>
            <span style={{fontSize:22,lineHeight:1}}>+</span>
          </div>
          <span className={styles.navLabel}>Log Day</span>
        </button>
        <button className={`${styles.navItem} ${tab==="insights"?styles.navActive:""}`}
          onClick={()=>setTab("insights")}>
          <span className={styles.navIcon}>✦</span>
          <span className={styles.navLabel}>Insights</span>
        </button>
      </nav>
    </div>
  );
}
