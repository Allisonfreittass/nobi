import { useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import Icon from '../components/Icon.jsx';
import { Block, CheckMark, Dot, GardenScreen, GroupTitle, PlantTile, plantFor, plantOfStreak } from '../components/Garden.jsx';
import { Avatar, ErrorNote, ProgressBar, Skeleton } from '../components/ui.jsx';
import { useLoad } from '../lib/useLoad.js';
import { useSession } from '../lib/session.jsx';
import { useToast } from '../lib/toast.jsx';
import { useShare } from '../lib/share.jsx';
import { useCheckin } from '../lib/useCheckin.js';
import GoalActions from '../components/GoalActions.jsx';
import ProjectChecklist from '../components/ProjectChecklist.jsx';
import { ShieldsHelp } from '../components/Shields.jsx';
import { actionFor, valueLine } from '../components/GoalCard.jsx';
import { api } from '../lib/api.js';
import { CATEGORIES, KIND_LABEL, WEEK, firstName, goalBar, goalTone, unitWord } from '../lib/format.js';

const LOG_LABEL = { leitura: 'Registrar leitura', treino: 'Registrar treino', estudo: 'Registrar estudo' };
const weekdayOf = (iso) => WEEK.find((w) => w.d === new Date(`${iso}T12:00:00Z`).getUTCDay());
const inARow = (unit, n) => (unit === 'weeks' ? (n === 1 ? 'seguida' : 'seguidas') : n === 1 ? 'seguido' : 'seguidos');

function SequenceBlock({ g, tone }) {
  const group = g.shared?.groupStreak;
  const n = group ? group.current : g.streak.current;
  const { unit } = g.streak;
  const { last7 } = g.status;
  const says = { done: 'feito', rest: 'descanso', today: 'ainda não', miss: 'sem registro' };
  return (
    <Block tone={tone} aria-label="Sequência" style={{ gap: 16 }}>
      <p className="row gap-12" style={{ alignItems: 'flex-end' }}>
        <span className="big-num">{n}</span>
        <span className="title t-22" style={{ fontWeight: 800, lineHeight: 1.05 }}>{unitWord(unit, n)}<br />{inARow(unit, n)}{group ? ' em grupo' : ''}</span>
      </p>
      <div className="week-marks" role="img" aria-label={`Últimos 7 dias: ${last7.map((d) => `${weekdayOf(d.date).full}, ${says[d.state]}`).join('; ')}`}>
        {last7.map((d, i) => (
          <span key={d.date} className={`${d.state === 'done' ? 'on' : d.state === 'rest' ? 'off' : ''} ${i === last7.length - 1 ? 'today' : ''}`} aria-hidden="true">
            <i>{d.state === 'done' && <Icon name="check" size={17} stroke={3} />}</i>{weekdayOf(d.date).short}
          </span>
        ))}
      </div>
      <p className="t-14" style={{ fontWeight: 500 }}>
        {group && `Só você: ${g.streak.current} ${unitWord(unit, g.streak.current)}. `}Melhor sequência: {g.streak.best} {unitWord(unit, g.streak.best)}
      </p>
    </Block>
  );
}

/** Quantos escudos estão guardados; tocar explica como funcionam. */
function ShieldBlock({ shields }) {
  const [help, setHelp] = useState(false);
  const { available, max } = shields;
  return (
    <>
      <Block tone="card" as="button" type="button" onClick={() => setHelp(true)} style={{ gap: 8 }}>
        <span className="t-16" style={{ fontWeight: 600 }}>{available >= max ? 'Os escudos estão cheios' : available ? `${available} de ${max} escudos guardados` : 'Nenhum escudo guardado'}</span>
        <span className="t-14 muted">{available ? 'Falhou um dia? Eu seguro com um escudo.' : 'Uma semana com 5 dias ativos vale um. Eu guardo.'}</span>
        <span className="row gap-8" aria-hidden="true">
          {Array.from({ length: max }, (_, i) => <Dot key={i} tone={i < available ? 'blue' : 'mark'} icon="shield" />)}
        </span>
      </Block>
      <ShieldsHelp open={help} onClose={() => setHelp(false)} />
    </>
  );
}

function Participants({ g, me }) {
  const toast = useToast();
  const [nudged, setNudged] = useState(() => new Set());
  const { participants, mode, groupStreak } = g.shared;
  const amIn = participants.some((p) => p.id === me.id);
  async function nudge(p) {
    try {
      await api(`/goals/${g.id}/nudge/${p.id}`, { method: 'POST' });
      toast(`${firstName(p.name)} vai receber um lembrete.`);
    } catch (e) { toast(e.message); }
    setNudged((n) => new Set(n).add(p.id)); // um por dia: não repete
  }
  return (
    <section className="stack gap-8" aria-label="Participantes">
      <GroupTitle right={`${participants.filter((p) => p.doneToday).length} de ${participants.length}`}>Quem já fez hoje</GroupTitle>
      <div className="list-card">
        {participants.map((p) => (
          <div key={p.id} className="list-row">
            <Avatar user={p} size={46} />
            <span className="grow stack" style={{ gap: 1, minWidth: 0 }}>
              <span className="t-16 ellipsis" style={{ fontWeight: 600 }}>{p.id === me.id ? 'Você' : firstName(p.name)}</span>
              <span className="t-14 muted">{p.doneToday ? 'Fez hoje' : 'Ainda não fez hoje'}</span>
            </span>
            {p.doneToday ? <CheckMark done />
              : p.id !== me.id && amIn && (
                <button type="button" className="btn btn-soft sm" disabled={nudged.has(p.id)} onClick={() => nudge(p)}
                  aria-label={nudged.has(p.id) ? `${firstName(p.name)} já recebeu um cutucão hoje` : `Cutucar ${firstName(p.name)}`}>
                  {nudged.has(p.id) ? 'Cutucado' : 'Cutucar'}
                </button>
              )}
          </div>
        ))}
      </div>
      {mode === 'together' && groupStreak && <p className="area-hint">A sequência do grupo conta quando {groupStreak.quorum} de {participants.length} marcam no dia.</p>}
    </section>
  );
}

export default function GoalDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { me } = useSession();
  const toast = useToast();
  const share = useShare();
  const { data: g, error, setData, reload } = useLoad(`/goals/${id}`);
  const { checkin, undo } = useCheckin((goal) => setData(goal));
  const [menu, setMenu] = useState(false);

  if (error) return <GardenScreen title="Meta" back nav={false}><ErrorNote error={error} onRetry={reload} /></GardenScreen>;
  if (!g) return <GardenScreen title="Meta" back nav={false}><Skeleton height={230} /><Skeleton height={120} /></GardenScreen>;
  if (g.shared?.endsAt) return <Navigate to={`/desafios/${g.id}`} replace />;

  const cat = CATEGORIES[g.category];
  const tone = goalTone(g.color);
  const project = g.kind === 'project';
  const { doneToday, periodDone } = g.status;
  const [value, hint] = valueLine({ ...g, meId: me.id });
  const period = project ? 'Andamento' : g.kind === 'weekly' ? 'Esta semana' : 'Hoje';
  const streakText = `${g.streak.current} ${unitWord(g.streak.unit, g.streak.current)} ${inARow(g.streak.unit, g.streak.current)}`;
  const left = g.pace?.daysLeft;

  const logLabel = project ? 'Avancei hoje' : g.kind === 'daily' ? LOG_LABEL[g.category] || 'Registrar' : actionFor(g).label;
  const action = doneToday
    ? <button type="button" className={`btn tall-btn ${project ? 'btn-soft' : 'btn-outline'}`} onClick={() => undo(g).catch((e) => toast(e.message))}><Icon name="check" size={19} stroke={2.6} /> {project ? 'Avançou hoje' : 'Feito hoje'}</button>
    : <button type="button" className="btn btn-dark tall-btn" onClick={() => checkin(g, g.kind === 'count' ? { value: 1 } : g.target?.unit === 'min' ? { minutes: g.status.need } : {}).catch((e) => toast(e.message))}><Icon name="plus" size={20} stroke={2.4} /> {logLabel}</button>;

  return (
    <GardenScreen
      title={g.title}
      titleSize={g.title.length > 20 ? 'sm' : 'md'}
      eyebrow={cat.label === KIND_LABEL[g.kind] ? cat.label : `${cat.label} · ${KIND_LABEL[g.kind]}`}
      back
      nav={false}
      pose={doneToday || periodDone ? 'happy' : ['leitura', 'estudo'].includes(g.category) ? 'read' : 'still'}
      poseSize={150}
      actions={(
        <>
          {g.postsCount === 0 && g.streak.current > 0 && (
            <button type="button" className="icon-btn" aria-label="Compartilhar" title="Compartilhar" onClick={() => share({ goalId: g.id, title: `${g.title} · ${streakText}` })}><Icon name="share" size={20} /></button>
          )}
          <button type="button" className="icon-btn" aria-label="Opções do objetivo" onClick={() => setMenu(true)}><Icon name="more" /></button>
        </>
      )}
      foot={project ? null : action}
    >
      <SequenceBlock g={g} tone={tone} />

      <Block tone={tone} aria-label={period}>
        <div className="row between gap-12">
          <div className="stack" style={{ gap: 2, minWidth: 0 }}>
            <span className="t-14" style={{ fontWeight: 500 }}>{period}</span>
            <span className="title t-22" style={{ fontWeight: 800 }}>{period === 'Hoje' ? value.replace(/ hoje$/, '') : value}</span>
            {hint && <span className="t-14 muted">{hint}</span>}
          </div>
          <span className="light-tile"><PlantTile tone={tone} kind={project ? plantFor(g.pct) : doneToday || periodDone ? 'tree' : plantOfStreak(g.streak)} size={60} /></span>
        </div>
        {(project ? g.pace?.pacePct == null : g.kind !== 'daily' || g.status.need > 1) && <ProgressBar value={g.pct} height={10} label={`Progresso de ${g.title}`} />}
        {project && action}
      </Block>

      {(project || g.tasks?.length > 0) && <ProjectChecklist goal={g} onGoal={setData} />}

      {g.pace?.pacePct != null && (
        <Block tone="card" aria-label="Ritmo">
          <div className="row between gap-12" style={{ alignItems: 'baseline' }}>
            <h2 className="title t-20" style={{ fontWeight: 800 }}>Ritmo</h2>
            <span className="t-14 muted">{left > 0 ? `${left} ${left === 1 ? 'dia restante' : 'dias restantes'}` : left === 0 ? 'vence hoje' : 'prazo passou, sem pressa'}</span>
          </div>
          <div className="pace-bar"><span className="pace-fill" style={{ width: `${Math.round((g.objectivePct ?? g.pct) * 100)}%`, background: goalBar(g.color) }} /><span className="pace-mark" style={{ left: `${g.pace.pacePct}%` }} /></div>
          <span className="t-14 strong">{g.pace.onPace ? 'No ritmo' : `Um pouco atrás do ritmo, ${g.pace.gap} pontos`}</span>
        </Block>
      )}

      {me.shields && <ShieldBlock shields={me.shields} />}
      {g.shared && <Participants g={g} me={me} />}

      {menu && <GoalActions goal={g} meId={me.id} open showDetails={false} onClose={() => setMenu(false)} onRemoved={() => navigate('/metas', { replace: true })} onChanged={(ng) => setData(ng)} />}
    </GardenScreen>
  );
}
