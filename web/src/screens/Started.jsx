import { useEffect, useState } from 'react';
import { Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';
import Icon from '../components/Icon.jsx';
import { Block, Dot, GardenScreen } from '../components/Garden.jsx';
import { Toggle, Skeleton } from '../components/ui.jsx';
import { api, localNow } from '../lib/api.js';
import { useSession } from '../lib/session.jsx';
import { useToast } from '../lib/toast.jsx';
import { afterCheckin, afterPost, invalidateLoad } from '../lib/useLoad.js';
import { optimisticCheckin } from '../lib/useCheckin.js';
import { CATEGORIES, KIND_LABEL, WEEK, firstName, goalTone } from '../lib/format.js';

const BADGE = { daily: 'Novo hábito', count: 'Novo hábito', weekly: 'Nova meta', project: 'Novo projeto' };
const FIRST = { treino: 'Registrar o primeiro treino', leitura: 'Registrar a primeira leitura', estudo: 'Registrar o primeiro estudo', projeto: 'Registrar o primeiro avanço' };
const VERB = { treino: 'começou a treinar', leitura: 'começou a ler', estudo: 'começou a estudar' };
const startedPhrase = (goal) => VERB[goal.category] || `começou “${goal.title}”`;

const addDays = (iso, n) => {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const weekdayOf = (iso) => new Date(`${iso}T12:00:00Z`).getUTCDay();
const dayInfo = (d) => WEEK.find((w) => w.d === d);

function daysText(active) {
  if (active.length === 7) return 'Todos os dias';
  const order = [1, 2, 3, 4, 5, 6, 0].filter((d) => active.includes(d));
  const consecutive = order.length > 1 && order.every((d, i) => i === 0 || [1, 2, 3, 4, 5, 6, 0].indexOf(d) === [1, 2, 3, 4, 5, 6, 0].indexOf(order[i - 1]) + 1);
  if (consecutive) return `${dayInfo(order[0]).label} a ${dayInfo(order[order.length - 1]).label}`;
  return order.map((d) => dayInfo(d).label).join(', ');
}

function restText(goal) {
  if (goal.kind === 'weekly') return `Conta em semanas: ${goal.target.amount} ${goal.target.unit || 'vezes'} por semana. Os dias você escolhe.`;
  if (goal.kind === 'project') return 'Conta cada dia em que você avançar. Com 7 dias seguidos, eu fico dourado.';
  const rest = [1, 2, 3, 4, 5, 6, 0].filter((d) => !goal.activeDays.includes(d)).map((d) => dayInfo(d).full.toLowerCase());
  const golden = 'Com 7 dias seguidos, eu fico dourado.';
  if (!rest.length) return golden;
  const names = rest.length === 1 ? rest[0] : `${rest.slice(0, -1).join(', ')} e ${rest[rest.length - 1]}`;
  const cap = names.charAt(0).toUpperCase() + names.slice(1);
  return `${cap} a gente descansa e a sequência não quebra. ${golden}`;
}

export default function Started() {
  const { id } = useParams();
  const { state } = useLocation();
  const navigate = useNavigate();
  const { me, patchMe } = useSession();
  const toast = useToast();
  const [goal, setGoal] = useState(state?.goal || null);
  const [error, setError] = useState(false);
  const [share, setShare] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!goal) api(`/goals/${id}`).then(setGoal).catch(() => setError(true));
  }, [id, goal]);

  if (error) return <Navigate to="/metas" replace />;
  if (!goal) return <GardenScreen title="Plantada." hero nav={false} pose="happy" poseSize={260}><Skeleton height={200} /></GardenScreen>;

  const cat = CATEGORIES[goal.category];
  const today = localNow().date;
  const isActive = (iso) => goal.kind === 'weekly' || goal.activeDays.includes(weekdayOf(iso));
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i));
  const todayActive = isActive(today);
  const nextActive = days.slice(1).find(isActive);
  const nextLabel = !nextActive ? 'depois' : nextActive === addDays(today, 1) ? 'amanhã' : dayInfo(weekdayOf(nextActive)).full.toLowerCase();
  const meta = goal.kind === 'weekly' ? `${KIND_LABEL.weekly} · ${goal.target.amount}x por semana` : `${cat.label} · ${daysText(goal.activeDays)} · em ${goal.streak.unit === 'weeks' ? 'semanas' : 'dias'}`;

  async function tellFriends() {
    if (!share) return;
    try {
      await api('/posts', { method: 'POST', body: { goalId: goal.id, start: true, audience: 'friends' } });
      afterPost();
    } catch (e) { toast(e.message); }
  }

  async function leave() {
    await tellFriends();
    invalidateLoad('/goals');
    navigate('/metas', { replace: true });
  }

  async function firstCheckin() {
    setBusy(true);
    const u = goal.target?.unit;
    const body = goal.kind === 'count' || goal.kind === 'weekly' ? { value: 1 } : goal.kind === 'project' ? {} : u === 'min' ? { minutes: goal.status.need } : { value: goal.status.need };
    const before = goal;
    setGoal(optimisticCheckin(goal, body)); // chama acende e o dia preenche no toque
    try {
      const r = await api(`/goals/${goal.id}/checkins`, { method: 'POST', body });
      setGoal(r.goal);
      setDone(true);
      afterCheckin(r.goal);
      patchMe({ level: r.me.level, xp: r.me.xp, golden: r.me.golden, stage: r.me.stage });
      await tellFriends();
      setTimeout(() => navigate('/metas', { replace: true }), 1300);
    } catch (e) {
      setGoal(before);
      toast(e.message);
      setBusy(false);
    }
  }

  const st = goal.status;
  const todayDone = st.doneToday;

  const canStart = todayActive && !todayDone;

  return (
    <GardenScreen
      hero
      title={done ? 'É isso!' : 'Plantada.'}
      eyebrow={BADGE[goal.kind]}
      sub={goal.title}
      nav={false}
      pose={done ? 'laugh' : 'happy'}
      poseSize={260}
      plants={[['sprout', 60, 8], ['tree', 92, 79]]}
      foot={(
        <>
          {canStart && <button type="button" className="btn btn-dark tall-btn" onClick={firstCheckin} disabled={busy}>{FIRST[goal.category] || 'Registrar a primeira vez'}</button>}
          <button type="button" className={`btn ${canStart ? 'btn-ghost' : 'btn-dark tall-btn'}`} onClick={leave} disabled={busy}>
            {todayDone ? 'Ver minhas metas' : `Começar ${nextLabel}`}
          </button>
        </>
      )}
    >
      <Block tone={goalTone(goal.color)} aria-label={goal.title} style={{ gap: 14 }}>
        <div className="stack gap-4">
          <h2 className="title t-22" style={{ fontWeight: 800 }}>{done ? 'Primeiro passo dado' : 'Seus próximos 7 dias'}</h2>
          <span className="t-14 muted">{meta}</span>
        </div>
        <ol className="next-days" aria-label="Próximos 7 dias">
          {days.map((iso, i) => {
            const active = isActive(iso);
            const isToday = i === 0;
            const filled = isToday && todayDone;
            return (
              <li key={iso} className={isToday && active ? 'today' : ''}>
                <span className={`next-day ${filled ? 'nobi-pop' : ''}`} aria-hidden="true">
                  {filled ? <Icon name="check" size={18} stroke={3} /> : !active ? '–' : isToday ? <Icon name="plus" size={18} stroke={2.8} /> : Number(iso.slice(8, 10))}
                </span>
                <span>{dayInfo(weekdayOf(iso)).label}</span>
                <span className="sr-only">{filled ? 'feito' : active ? 'conta' : 'descanso'}</span>
              </li>
            );
          })}
        </ol>
        <p className="t-14" style={{ fontWeight: 500 }}>{done ? 'Agora é um dia de cada vez.' : restText(goal)}</p>
      </Block>

      <div className="list-card">
        <div className="list-row">
          <Dot tone="blue" icon="users" />
          <span className="grow stack" style={{ gap: 1, minWidth: 0 }}>
            <span className="t-16" style={{ fontWeight: 600 }}>Contar para os amigos</span>
            <span className="t-14 muted">{share ? `Vai um post para os amigos: ${firstName(me.name)} ${startedPhrase(goal)}` : 'Nada é postado se você não ligar'}</span>
          </span>
          <Toggle checked={share} onChange={setShare} label="Contar para os amigos" disabled={busy} />
        </div>
      </div>
    </GardenScreen>
  );
}
