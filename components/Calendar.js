import { useState, useEffect, useCallback } from 'react';
import styles from './Calendar.module.css';

// ─── CONSTANTS ────────────────────────────────────────────────────────────────
const MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"];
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
  { key: "cardio",   label: "Cardio",   color: "#4a7fa5", icon: "🚴" },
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

// ─── PLAN TEMPLATES ───────────────────────────────────────────────────────────
const PLAN_TEMPLATES = [
  {
    key: "strength_focus",
    name: "Strength Focus",
    icon: "🏋",
    description: "4 days lifting, 1 cardio, 2 rest",
    daysPerWeek: 5,
    schedule: [
      { dayOfWeek: 1, type: "strength", label: "Upper Body" },
      { dayOfWeek: 2, type: "cardio",   label: "Cardio" },
      { dayOfWeek: 3, type: "strength", label: "Lower Body" },
      { dayOfWeek: 4, type: "rest",     label: "Rest" },
      { dayOfWeek: 5, type: "strength", label: "Full Body" },
    ],
  },
  {
    key: "cardio_base",
    name: "Cardio Base",
    icon: "🚴",
    description: "4 cardio sessions, 1 strength, 2 rest",
    daysPerWeek: 5,
    schedule: [
      { dayOfWeek: 1, type: "cardio",   label: "Zone 2" },
      { dayOfWeek: 2, type: "strength", label: "Strength" },
      { dayOfWeek: 3, type: "cardio",   label: "Zone 2" },
      { dayOfWeek: 4, type: "walk",     label: "Walk" },
      { dayOfWeek: 5, type: "cardio",   label: "Long Cardio" },
    ],
  },
  {
    key: "balanced",
    name: "Balanced",
    icon: "⚖️",
    description: "Strength, cardio, mobility, rest",
    daysPerWeek: 5,
    schedule: [
      { dayOfWeek: 1, type: "strength", label: "Strength" },
      { dayOfWeek: 2, type: "cardio",   label: "Cardio" },
      { dayOfWeek: 3, type: "stretch",  label: "Mobility" },
      { dayOfWeek: 4, type: "strength", label: "Strength" },
      { dayOfWeek: 5, type: "hiit",     label: "HIIT" },
    ],
  },
  {
    key: "active_recovery",
    name: "Active Recovery",
    icon: "🧘",
    description: "Light movement, stretch, rest",
    daysPerWeek: 4,
    schedule: [
      { dayOfWeek: 1, type: "walk",    label: "Walk" },
      { dayOfWeek: 2, type: "stretch", label: "Stretch" },
      { dayOfWeek: 3, type: "walk",    label: "Walk" },
      { dayOfWeek: 5, type: "stretch", label: "Yoga / Mobility" },
    ],
  },
];

const STORAGE_KEY   = "ebbflo_v2";
const PLAN_STOR_KEY = "ebbflo_plan_v1";

// ─── HELPERS ──────────────────────────────────────────────────────────────────
function dateKey(y, m, d) {
  return `${y}-${String(m+1).padStart(2,"0")}-${String(d).padStart(2,"0")}`;
}
function fromDateKey(k) {
  const [y,m,d] = k.split("-").map(Number);
  return new Date(y, m-1, d);
}
function getDays(y, m) { return new Date(y, m+1, 0).getDate(); }
function getFirst(y, m) { return new Date(y, m, 1).getDay(); }
function addDays(date, n) { const d = new Date(date); d.setDate(d.getDate()+n); return d; }
function toKey(date) { return dateKey(date.getFullYear(), date.getMonth(), date.getDate()); }
function avg(arr) {
  const v = arr.filter(x => x !== null && x !== undefined && x !== "" && x !== 0);
  return v.length ? v.reduce((a,b) => a + Number(b), 0) / v.length : null;
}
function r1(n) { return n ? Math.round(n*10)/10 : null; }

function load(key) {
  if (typeof window === "undefined") return null;
  try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
}
function save(key, data) {
  if (typeof window === "undefined") return;
  try { localStorage.setItem(key, JSON.stringify(data)); } catch {}
}

const EMPTY_DAY = {
  menstrualPhase: "none", workoutPhase: "none", isRest: false,
  protein: "", energy: 0, mood: 0, sleep_quality: 0, recovery: 0,
  notes: "", meals: [],
};

// ─── PLAN ENGINE ──────────────────────────────────────────────────────────────
function generatePlanDays(plan) {
  if (!plan) return {};
  const planned = {};
  const start = new Date(plan.startDate);
  const totalDays = plan.durationWeeks * 7;
  const template = PLAN_TEMPLATES.find(t => t.key === plan.templateKey);
  if (!template) return {};

  for (let week = 0; week < plan.durationWeeks; week++) {
    template.schedule.forEach(slot => {
      const dayOffset = (week * 7) + slot.dayOfWeek;
      if (dayOffset >= totalDays) return;
      const d = addDays(start, dayOffset);
      const k = toKey(d);
      planned[k] = { type: slot.type, label: slot.label, week: week + 1 };
    });
  }
  return planned;
}

function getShiftedPlan(plan, dayData) {
  if (!plan) return {};
  const raw = generatePlanDays(plan);
  const today = new Date();
  today.setHours(0,0,0,0);
  const shifted = {};

  Object.entries(raw).forEach(([k, planned]) => {
    const d = fromDateKey(k);
    d.setHours(0,0,0,0);

    // Future days — keep as-is
    if (d >= today) { shifted[k] = { ...planned, status: "upcoming" }; return; }

    // Past days — check if logged
    const logged = dayData[k];
    const wasLogged = logged && (logged.workoutPhase !== "none" || logged.isRest);
    if (wasLogged) { shifted[k] = { ...planned, status: "completed" }; return; }

    // Missed — find next available day and shift
    shifted[k] = { ...planned, status: "missed" };

    // Find next day not already planned or shifted
    let shiftDate = addDays(d, 1);
    let attempts = 0;
    while (attempts < 14) {
      const sk = toKey(shiftDate);
      shiftDate.setHours(0,0,0,0);
      const alreadyPlanned = raw[sk] || shifted[sk];
      const alreadyLogged = dayData[sk] && (dayData[sk].workoutPhase !== "none" || dayData[sk].isRest);
      if (!alreadyPlanned && !alreadyLogged && shiftDate >= today) {
        shifted[sk] = { ...planned, status: "shifted", shiftedFrom: k };
        return;
      }
      shiftDate = addDays(shiftDate, 1);
      attempts++;
    }
  });

  return shifted;
}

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
    };
  });
  return stats;
}

function generateInsights(dayData) {
  const days = Object.entries(dayData).map(([k,d]) => ({key:k,...d}))
    .filter(d => d.menstrualPhase && d.menstrualPhase !== "none");
  if (days.length < 5) return [];
  const ps = getPhaseStats(dayData);
  const PL = { menstrual:"Menstrual", follicular:"Follicular", ovulation:"Ovulation", luteal:"Luteal" };
  const insights = [];
  const phases = ["menstrual","follicular","ovulation","luteal"];

  const byEnergy = phases.filter(p => ps[p].avgEnergy !== null).sort((a,b) => ps[b].avgEnergy - ps[a].avgEnergy);
  if (byEnergy.length >= 2) insights.push({ icon:"⚡", text:`Your energy averages ${r1(ps[byEnergy[0]].avgEnergy)}/5 during ${PL[byEnergy[0]]} — your highest point in the cycle.` });

  const byWorkouts = phases.filter(p => ps[p].workouts > 0).sort((a,b) => ps[b].workouts - ps[a].workouts);
  if (byWorkouts.length >= 1) insights.push({ icon:"🏋", text:`Your strongest training frequency is during ${PL[byWorkouts[0]]} phase — ${ps[byWorkouts[0]].workouts} sessions logged.` });

  const byRest = phases.filter(p => ps[p].restDays > 0).sort((a,b) => ps[b].restDays - ps[a].restDays);
  if (byRest.length >= 1) insights.push({ icon:"🌙", text:`You tend to rest more during ${PL[byRest[0]]} phase — ${ps[byRest[0]].restDays} rest days logged.` });

  const bySleep = phases.filter(p => ps[p].avgSleep !== null).sort((a,b) => ps[b].avgSleep - ps[a].avgSleep);
  if (bySleep.length >= 2) insights.push({ icon:"😴", text:`Sleep is best during ${PL[bySleep[0]]} (${r1(ps[bySleep[0]].avgSleep)}/5) and lowest during ${PL[bySleep[bySleep.length-1]]} (${r1(ps[bySleep[bySleep.length-1]].avgSleep)}/5).` });

  const totalLogged = days.length;
  const totalWorkouts = days.filter(d => d.workoutPhase && d.workoutPhase !== "none").length;
  if (totalLogged >= 7) insights.push({ icon:"📅", text:`Across ${totalLogged} logged days, you trained on ${Math.round((totalWorkouts/totalLogged)*100)}% of them.` });

  return insights;
}

function getWeeklyConsistency(dayData) {
  const today = new Date();
  return Array.from({length:8},(_,i) => {
    const weekStart = new Date(today);
    weekStart.setDate(today.getDate() - ((7-i)*7) - today.getDay());
    let on = 0, total = 0;
    for (let d=0; d<7; d++) {
      const dt = addDays(weekStart, d);
      if (dt > today) continue;
      total++;
      const dd = dayData[toKey(dt)];
      if (dd && (dd.workoutPhase !== "none" || dd.isRest || dd.energy > 0)) on++;
    }
    return { label:`W${i+1}`, score: total>0 ? on/total : 0 };
  });
}

// ─── UI COMPONENTS ────────────────────────────────────────────────────────────
function SignalPicker({ field, value, onChange }) {
  const cfg = SIGNAL_LABELS[field];
  return (
    <div className={styles.signalRow}>
      <div className={styles.signalLabel}>{cfg.label}</div>
      <div className={styles.signalPips}>
        {[1,2,3,4,5].map(n => (
          <button key={n}
            className={`${styles.signalPip} ${Number(value)===n?styles.signalPipActive:""}`}
            style={Number(value)===n?{background:cfg.color,borderColor:cfg.color}:{}}
            onClick={()=>onChange(Number(value)===n?0:n)}>
            {cfg.emoji[n-1]}
          </button>
        ))}
      </div>
      {value>0 && <div className={styles.signalVal} style={{color:cfg.color}}>{value}/5</div>}
    </div>
  );
}

function RadialScore({ value, color, label, size=78 }) {
  const r=(size-10)/2, cx=size/2, cy=size/2, circ=2*Math.PI*r;
  const dash = value ? (value/5)*circ : 0;
  return (
    <div className={styles.radialWrap} style={{width:size,height:size}}>
      <svg width={size} height={size} style={{transform:"rotate(-90deg)"}}>
        <circle cx={cx} cy={cy} r={r} fill="none" stroke="var(--border)" strokeWidth={6}/>
        {value>0 && <circle cx={cx} cy={cy} r={r} fill="none" stroke={color}
          strokeWidth={6} strokeDasharray={`${dash} ${circ-dash}`} strokeLinecap="round"/>}
      </svg>
      <div className={styles.radialCenter}>
        <div className={styles.radialVal} style={{color}}>{value||"—"}</div>
        <div className={styles.radialLabel}>{label}</div>
      </div>
    </div>
  );
}

// ─── PLAN SETUP VIEW ──────────────────────────────────────────────────────────
function PlanSetup({ onSave, onCancel, existing }) {
  const [templateKey, setTemplateKey] = useState(existing?.templateKey || "");
  const [durationWeeks, setDurationWeeks] = useState(existing?.durationWeeks || 8);
  const [startDate, setStartDate] = useState(existing?.startDate || new Date().toISOString().slice(0,10));

  const selected = PLAN_TEMPLATES.find(t => t.key === templateKey);

  return (
    <div className={styles.planSetup}>
      <div className={styles.planSetupHeader}>
        <div className={styles.planSetupTitle}>Training Plan</div>
        <div className={styles.planSetupSub}>Set your intention. The app will track your follow-through.</div>
      </div>

      <div className={styles.planSetupSection}>
        <div className={styles.planSetupLabel}>Choose a template</div>
        <div className={styles.templateGrid}>
          {PLAN_TEMPLATES.map(t => (
            <button key={t.key}
              className={`${styles.templateCard} ${templateKey===t.key?styles.templateCardActive:""}`}
              onClick={()=>setTemplateKey(t.key)}>
              <div className={styles.templateIcon}>{t.icon}</div>
              <div className={styles.templateName}>{t.name}</div>
              <div className={styles.templateDesc}>{t.description}</div>
            </button>
          ))}
        </div>
      </div>

      {selected && (
        <div className={styles.planSetupSection}>
          <div className={styles.planSetupLabel}>Weekly schedule</div>
          <div className={styles.schedulePreview}>
            {selected.schedule.map((slot, i) => {
              const w = WORKOUTS.find(w => w.key === slot.type);
              return (
                <div key={i} className={styles.scheduleSlot}>
                  <div className={styles.scheduleDot} style={{background: w?.color || "#555"}}/>
                  <span className={styles.scheduleDay}>{["Sun","Mon","Tue","Wed","Thu","Fri","Sat"][slot.dayOfWeek]}</span>
                  <span className={styles.scheduleLabel}>{slot.label}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className={styles.planSetupSection}>
        <div className={styles.planSetupLabel}>Duration</div>
        <div className={styles.durationRow}>
          {[4,6,8,10,12,16,20].map(w => (
            <button key={w}
              className={`${styles.durationBtn} ${durationWeeks===w?styles.durationBtnActive:""}`}
              onClick={()=>setDurationWeeks(w)}>
              {w}w
            </button>
          ))}
        </div>
      </div>

      <div className={styles.planSetupSection}>
        <div className={styles.planSetupLabel}>Start date</div>
        <input type="date" className={styles.dateInput}
          value={startDate} onChange={e=>setStartDate(e.target.value)}/>
      </div>

      <div className={styles.planSetupActions}>
        {onCancel && <button className={styles.planCancelBtn} onClick={onCancel}>Cancel</button>}
        <button className={styles.planSaveBtn}
          disabled={!templateKey}
          onClick={()=>onSave({ templateKey, durationWeeks, startDate })}>
          {existing ? "Update Plan" : "Start Plan"} →
        </button>
      </div>
    </div>
  );
}

// ─── PLAN STATUS BANNER ───────────────────────────────────────────────────────
function PlanBanner({ plan, plannedDays, dayData, onEdit }) {
  if (!plan) return null;
  const template = PLAN_TEMPLATES.find(t => t.key === plan.templateKey);
  const today = new Date(); today.setHours(0,0,0,0);
  const start = new Date(plan.startDate);
  const end = addDays(start, plan.durationWeeks * 7);
  const totalDays = Math.round((end - start) / (1000*60*60*24));
  const elapsed = Math.max(0, Math.round((today - start) / (1000*60*60*24)));
  const progress = Math.min(100, Math.round((elapsed / totalDays) * 100));

  const completed = Object.values(plannedDays).filter(p => p.status === "completed").length;
  const missed = Object.values(plannedDays).filter(p => p.status === "missed").length;
  const shifted = Object.values(plannedDays).filter(p => p.status === "shifted").length;
  const upcoming = Object.values(plannedDays).filter(p => p.status === "upcoming").length;

  const weekNum = Math.min(plan.durationWeeks, Math.floor(elapsed / 7) + 1);

  return (
    <div className={styles.planBanner}>
      <div className={styles.planBannerTop}>
        <div className={styles.planBannerLeft}>
          <div className={styles.planBannerName}>{template?.name}</div>
          <div className={styles.planBannerWeek}>Week {weekNum} of {plan.durationWeeks}</div>
        </div>
        <button className={styles.planEditBtn} onClick={onEdit}>Edit</button>
      </div>
      <div className={styles.planProgressTrack}>
        <div className={styles.planProgressFill} style={{width:`${progress}%`}}/>
      </div>
      <div className={styles.planBannerStats}>
        <div className={styles.planStat}><span className={styles.planStatNum} style={{color:"#5b8a6e"}}>{completed}</span><span className={styles.planStatLabel}>done</span></div>
        <div className={styles.planStat}><span className={styles.planStatNum} style={{color:"#e8956d"}}>{shifted}</span><span className={styles.planStatLabel}>shifted</span></div>
        <div className={styles.planStat}><span className={styles.planStatNum} style={{color:"#c0392b"}}>{missed}</span><span className={styles.planStatLabel}>missed</span></div>
        <div className={styles.planStat}><span className={styles.planStatNum} style={{color:"var(--text-3)"}}>{upcoming}</span><span className={styles.planStatLabel}>ahead</span></div>
      </div>
    </div>
  );
}

// ─── INSIGHTS VIEW ────────────────────────────────────────────────────────────
function InsightsView({ dayData, plan, plannedDays }) {
  const insights = generateInsights(dayData);
  const weeks = getWeeklyConsistency(dayData);
  const ps = getPhaseStats(dayData);
  const logged = Object.values(dayData).filter(d => d.menstrualPhase !== "none" || d.energy > 0);
  const avgE = r1(avg(logged.map(d=>d.energy)));
  const avgM = r1(avg(logged.map(d=>d.mood)));
  const avgS = r1(avg(logged.map(d=>d.sleep_quality)));
  const avgR = r1(avg(logged.map(d=>d.recovery)));
  const maxW = Math.max(...weeks.map(w=>w.score), 0.01);
  const PHASE_LIST = [
    {key:"menstrual",label:"Menstrual",color:"#c0392b"},
    {key:"follicular",label:"Follicular",color:"#e8956d"},
    {key:"ovulation",label:"Ovulation",color:"#f7c948"},
    {key:"luteal",label:"Luteal",color:"#9b7fa6"},
  ];

  // Plan stats
  const completed = Object.values(plannedDays).filter(p=>p.status==="completed").length;
  const missed = Object.values(plannedDays).filter(p=>p.status==="missed").length;
  const shifted = Object.values(plannedDays).filter(p=>p.status==="shifted").length;
  const planTotal = completed + missed;
  const adherence = planTotal > 0 ? Math.round((completed/planTotal)*100) : null;

  return (
    <div className={styles.insightsRoot}>
      <div className={styles.insightsHeader}>
        <div className={styles.insightsTitle}>Your Patterns</div>
        <div className={styles.insightsSub}>{logged.length} days logged</div>
      </div>

      {logged.length < 5 && (
        <div className={styles.emptyState}>
          <div className={styles.emptyIcon}>🌱</div>
          <div className={styles.emptyTitle}>Keep logging</div>
          <div className={styles.emptyText}>Log at least 5 days to start seeing your biological patterns emerge.</div>
        </div>
      )}

      {plan && adherence !== null && (
        <div className={styles.insightSection}>
          <div className={styles.insightSectionTitle}>Plan Adherence</div>
          <div className={styles.adherenceRow}>
            <div className={styles.adherenceBig} style={{color: adherence>=70?"#5b8a6e":adherence>=40?"#e8956d":"#c0392b"}}>
              {adherence}%
            </div>
            <div className={styles.adherenceDetails}>
              <div>{completed} completed · {shifted} shifted · {missed} missed</div>
              <div className={styles.adherenceSub}>out of {planTotal} planned days past</div>
            </div>
          </div>
        </div>
      )}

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
          {insights.map((ins,i) => (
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
                    height:`${(w.score/maxW)*100}%`,
                    background:w.score>=0.7?"#5b8a6e":w.score>=0.4?"#e8956d":"var(--border-mid)"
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
            if (!s||s.total===0) return null;
            return (
              <div key={phase.key} className={styles.phaseCard}>
                <div className={styles.phaseCardDot} style={{background:phase.color}}/>
                <div className={styles.phaseCardBody}>
                  <div className={styles.phaseCardName}>{phase.label}</div>
                  <div className={styles.phaseCardStats}>
                    <span>{s.workouts} workouts</span><span>·</span>
                    <span>{s.restDays} rest</span>
                    {s.avgEnergy&&<><span>·</span><span>⚡{r1(s.avgEnergy)}</span></>}
                  </div>
                  {[["Energy",s.avgEnergy,"#f7c948"],["Mood",s.avgMood,"#9b7fa6"],["Sleep",s.avgSleep,"#4a7fa5"]].map(([lbl,val,col])=>val?(
                    <div key={lbl} className={styles.phaseBar}>
                      <span className={styles.phaseBarLabel}>{lbl}</span>
                      <div className={styles.phaseBarTrack}><div className={styles.phaseBarFill} style={{width:`${(val/5)*100}%`,background:col}}/></div>
                      <span className={styles.phaseBarNum}>{r1(val)}</span>
                    </div>
                  ):null)}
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

// ─── MAIN ─────────────────────────────────────────────────────────────────────
export default function Calendar() {
  const today = new Date();
  const TY=today.getFullYear(), TM=today.getMonth(), TD=today.getDate();

  const [tab,  setTab]  = useState("calendar");
  const [view, setView] = useState("year");
  const [year, setYear] = useState(TY);
  const [month,setMonth]= useState(TM);
  const [day,  setDay]  = useState(TD);
  const [data, setData] = useState({});
  const [plan, setPlan] = useState(null);
  const [showPlanSetup, setShowPlanSetup] = useState(false);
  const [saved,setSaved]= useState(false);
  const [dark, setDark] = useState(true);
  const [hydrated,setHydrated]=useState(false);
  const [mealInput,setMealInput]=useState("");

  useEffect(()=>{
    setData(load(STORAGE_KEY)||{});
    setPlan(load(PLAN_STOR_KEY));
    setHydrated(true);
  },[]);

  useEffect(()=>{
    if(!hydrated) return;
    save(STORAGE_KEY, data);
    setSaved(true);
    const t=setTimeout(()=>setSaved(false),1200);
    return ()=>clearTimeout(t);
  },[data,hydrated]);

  const get = useCallback((y,m,d)=>data[dateKey(y,m,d)]||EMPTY_DAY,[data]);

  const set = (y,m,d,field,val)=>{
    const k=dateKey(y,m,d);
    setData(prev=>({...prev,[k]:{...(prev[k]||EMPTY_DAY),[field]:val}}));
  };

  const addMeal=(y,m,d)=>{
    if(!mealInput.trim()) return;
    const k=dateKey(y,m,d);
    setData(prev=>{
      const ex=prev[k]||EMPTY_DAY;
      return {...prev,[k]:{...ex,meals:[...(ex.meals||[]),{name:mealInput.trim()}]}};
    });
    setMealInput("");
  };

  const removeMeal=(y,m,d,i)=>{
    const k=dateKey(y,m,d);
    setData(prev=>{
      const ex=prev[k]||EMPTY_DAY;
      return {...prev,[k]:{...ex,meals:ex.meals.filter((_,idx)=>idx!==i)}};
    });
  };

  const savePlan=(planData)=>{
    setPlan(planData);
    save(PLAN_STOR_KEY, planData);
    setShowPlanSetup(false);
  };

  const isToday=(y,m,d)=>y===TY&&m===TM&&d===TD;
  const navMonth=(dir)=>{const dt=new Date(year,month+dir,1);setYear(dt.getFullYear());setMonth(dt.getMonth());};
  const navDay=(dir)=>{const dt=new Date(year,month,day+dir);setYear(dt.getFullYear());setMonth(dt.getMonth());setDay(dt.getDate());};

  const getTrack=(dd)=>{
    if(!dd) return null;
    const hasMove=dd.workoutPhase!=="none"||dd.isRest;
    const hasSig=dd.energy>0||dd.mood>0;
    if(hasMove&&hasSig) return "full";
    if(hasMove||hasSig) return "partial";
    return null;
  };

  if(!hydrated) return <div className={styles.root}/>;

  const plannedDays = getShiftedPlan(plan, data);
  const dd = get(year,month,day);
  const phase = PHASES.find(p=>p.key===dd.menstrualPhase)||PHASES[4];
  const todayPlanned = plannedDays[dateKey(year,month,day)];

  // ── YEAR VIEW ──────────────────────────────────────────────────────────────
  const YearView=()=>(
    <div className={styles.viewEnter}>
      <div className={styles.yearHeader}>
        <div className={styles.yearNum}>{year}</div>
        <div className={styles.yearNavRow}>
          <button className={styles.yearNavBtn} onClick={()=>setYear(y=>y-1)}>‹</button>
          <button className={styles.yearNavBtn} onClick={()=>setYear(y=>y+1)}>›</button>
        </div>
      </div>

      {plan && !showPlanSetup && (
        <PlanBanner plan={plan} plannedDays={plannedDays} dayData={data} onEdit={()=>setShowPlanSetup(true)}/>
      )}

      {!plan && !showPlanSetup && (
        <button className={styles.addPlanBtn} onClick={()=>setShowPlanSetup(true)}>
          + Set up a training plan
        </button>
      )}

      {showPlanSetup && (
        <PlanSetup
          existing={plan}
          onSave={savePlan}
          onCancel={()=>setShowPlanSetup(false)}
        />
      )}

      {!showPlanSetup && (
        <div className={styles.yearGrid}>
          {MONTHS.map((_,mi)=>{
            const total=getDays(year,mi), first=getFirst(year,mi);
            const cells=[...Array(first).fill(null),...Array.from({length:total},(_,i)=>i+1)];
            return (
              <div key={mi} className={styles.miniMonth}
                onClick={()=>{setMonth(mi);setView("month");}}>
                <div className={`${styles.miniName} ${mi===TM&&year===TY?styles.miniNameCur:""}`}>{MONTHS[mi]}</div>
                <div className={styles.miniHeaders}>{DAYS.map(d=><div key={d} className={styles.miniHeader}>{d[0]}</div>)}</div>
                <div className={styles.miniGrid}>
                  {cells.map((d2,i)=>{
                    if(!d2) return <div key={i}/>;
                    const dd2=data[dateKey(year,mi,d2)];
                    const pk=dateKey(year,mi,d2);
                    const p2=plannedDays[pk];
                    const phaseC=dd2?.menstrualPhase&&dd2.menstrualPhase!=="none"?PHASES.find(p=>p.key===dd2.menstrualPhase)?.color:null;
                    const track=getTrack(dd2);
                    return (
                      <div key={i} className={`${styles.miniDay} ${isToday(year,mi,d2)?styles.miniToday:""} ${dd2?styles.miniHasData:""}`}>
                        {d2}
                        {(phaseC||track||p2) && (
                          <div className={styles.miniDot} style={{
                            background: phaseC||(track==="full"?"#5b8a6e":track==="partial"?"#e8956d":null)||(p2?.status==="upcoming"?"#3a3a42":null)||"transparent",
                            opacity: p2?.status==="upcoming"&&!phaseC&&!track?0.5:1
                          }}/>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );

  // ── MONTH VIEW ─────────────────────────────────────────────────────────────
  const MonthView=()=>{
    const total=getDays(year,month), first=getFirst(year,month);
    const cells=[...Array(first).fill(null),...Array.from({length:total},(_,i)=>i+1)];
    while(cells.length%7!==0) cells.push(null);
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
          <div className={styles.legendItem}>
            <div className={styles.legendDot} style={{background:"transparent",border:"1.5px dashed var(--text-3)"}}/><span>Planned</span>
          </div>
        </div>
        <div className={styles.monthDayHeaders}>{DAYS.map(d=><div key={d} className={styles.monthDayHdr}>{d}</div>)}</div>
        <div className={styles.monthGrid}>
          {cells.map((d2,i)=>{
            if(!d2) return <div key={i}/>;
            const k=dateKey(year,month,d2);
            const dd2=data[k];
            const p2=plannedDays[k];
            const phaseColor=dd2?.menstrualPhase&&dd2.menstrualPhase!=="none"?PHASES.find(p=>p.key===dd2.menstrualPhase)?.color:null;
            const wInfo=dd2?.workoutPhase&&dd2.workoutPhase!=="none"?WORKOUTS.find(p=>p.key===dd2.workoutPhase):null;
            const track=getTrack(dd2);
            const plannedWInfo=p2?.type?WORKOUTS.find(w=>w.key===p2.type):null;
            return (
              <div key={i}
                className={`${styles.monthCell} ${isToday(year,month,d2)?styles.todayCell:""}`}
                style={phaseColor?{background:phaseColor+"18"}:{}}
                onClick={()=>{setDay(d2);setTab("log");}}>
                <div className={styles.cellNum} style={isToday(year,month,d2)?{color:"var(--accent)",fontWeight:700}:{}}>{d2}</div>
                {wInfo&&<div className={styles.cellIcon}>{wInfo.icon}</div>}
                {dd2?.isRest&&!wInfo&&<div className={styles.cellIcon}>🌙</div>}
                {p2&&p2.status==="upcoming"&&!wInfo&&!dd2?.isRest&&(
                  <div className={styles.cellPlanned} style={{borderColor:plannedWInfo?.color||"var(--text-3)"}}>
                    {plannedWInfo?.icon||"·"}
                  </div>
                )}
                {p2&&p2.status==="shifted"&&!wInfo&&(
                  <div className={styles.cellShifted}>{plannedWInfo?.icon||"↩"}</div>
                )}
                {track&&<div className={styles.cellTrack} style={{background:track==="full"?"#5b8a6e":"#e8956d",opacity:track==="full"?1:0.6}}/>}
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  // ── LOG VIEW ───────────────────────────────────────────────────────────────
  const weekday=new Date(year,month,day).toLocaleDateString("en-US",{weekday:"long"});

  const LogView=()=>(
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

        {todayPlanned && (
          <div className={styles.todayPlanChip}
            style={{
              borderColor: todayPlanned.status==="completed"?"#5b8a6e":
                           todayPlanned.status==="missed"?"#c0392b":"var(--border-mid)",
              color: todayPlanned.status==="completed"?"#5b8a6e":
                     todayPlanned.status==="missed"?"#c0392b":"var(--text-3)"
            }}>
            {todayPlanned.status==="completed"?"✓ Completed":
             todayPlanned.status==="missed"?"✗ Missed":
             todayPlanned.status==="shifted"?"↩ Shifted from earlier":
             `📋 Planned: ${todayPlanned.label}`}
          </div>
        )}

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
        {!dd.isRest&&(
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
        {(dd.meals||[]).length>0&&(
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

  // ── RENDER ─────────────────────────────────────────────────────────────────
  return (
    <div className={`${styles.root} ${dark?"":styles.light}`}>
      <header className={styles.topbar}>
        <div className={styles.topbarBrand}>
          <span className={styles.brandEbb}>ebb</span>
          <span className={styles.brandFlo}>flo</span>
          {saved&&<span className={styles.savedTag}>✓</span>}
        </div>
        <div className={styles.topbarRight}>
          <button className={styles.modeBtn} onClick={()=>setDark(d=>!d)}>{dark?"☀":"◑"}</button>
          {tab==="calendar"&&view==="month"&&(
            <button className={styles.topBtn} onClick={()=>setView("year")}>{year}</button>
          )}
          {(tab!=="calendar"||(tab==="calendar"&&view!=="year"))&&(
            <button className={`${styles.topBtn} ${styles.topBtnAccent}`}
              onClick={()=>{setYear(TY);setMonth(TM);setDay(TD);setTab("log")}}>Today</button>
          )}
        </div>
      </header>

      <div className={styles.content}>
        {tab==="calendar"&&view==="year" &&<YearView/>}
        {tab==="calendar"&&view==="month"&&<MonthView/>}
        {tab==="log"     &&<LogView/>}
        {tab==="insights"&&<InsightsView dayData={data} plan={plan} plannedDays={plannedDays}/>}
      </div>

      <nav className={styles.bottomNav}>
        <button className={`${styles.navItem} ${tab==="calendar"?styles.navActive:""}`}
          onClick={()=>setTab("calendar")}>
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
