import { useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import Icon from '../components/Icon.jsx';
import { Block, CheckMark, GardenScreen, GroupTitle } from '../components/Garden.jsx';
import { ErrorNote, ProgressBar, Skeleton } from '../components/ui.jsx';
import { RankRow, gapLine, plural } from './community/parts.jsx';
import { useLoad, afterCheckin, invalidateLoad } from '../lib/useLoad.js';
import { useSession } from '../lib/session.jsx';
import { useToast } from '../lib/toast.jsx';
import { useCheckin } from '../lib/useCheckin.js';
import { useCelebrate, closedTheDay } from '../lib/celebrate.jsx';
import { api } from '../lib/api.js';
import { firstName, goalTone, unitWord } from '../lib/format.js';
import { useConfirm } from '../lib/confirm.jsx';

/** Outro tom para o bloco vizinho, para não repetir a cor do desafio. */
const toneAfter = (main, wanted) => (main === wanted ? 'sand' : wanted);

function Progress({ g }) {
  const s = g.shared;
  return (
    <Block tone={goalTone(g.color)} aria-label="Andamento do desafio">
      <p className="row gap-10" style={{ alignItems: 'flex-end' }}>
        <span className="big-num">{s.day}</span>
        <span className="title t-22" style={{ fontWeight: 800, lineHeight: 1.05 }}>de {s.totalDays}<br />dias</span>
      </p>
      <ProgressBar value={s.day / s.totalDays} height={10} label="Progresso do desafio" />
      <span className="t-14" style={{ fontWeight: 500 }}>{s.ended ? 'Desafio encerrado' : s.daysLeft === 0 ? 'Termina hoje' : `Termina em ${plural(s.daysLeft, 'dia', 'dias')}`}</span>
    </Block>
  );
}

function GroupStreak({ g }) {
  const s = g.shared;
  const n = s.groupStreak.current;
  return (
    <Block tone={toneAfter(goalTone(g.color), 'blue')} aria-label="Sequência do grupo">
      <p className="row gap-10" style={{ alignItems: 'flex-end' }}>
        <span className="big-num">{n}</span>
        <span className="title t-22" style={{ fontWeight: 800, lineHeight: 1.05 }}>{unitWord(s.groupStreak.unit, n)} {s.groupStreak.unit === 'weeks' ? (n === 1 ? 'seguida' : 'seguidas') : n === 1 ? 'seguido' : 'seguidos'}<br />do grupo</span>
      </p>
      <span className="t-14" style={{ fontWeight: 500 }}>Vale quando {s.groupStreak.quorum} de {s.participants.length} marcam. Ninguém paga por uma pessoa só.</span>
    </Block>
  );
}

/** Hoje: a checklist do desafio ou, sem checklist, o botão de marcar. */
function Today({ g, meId, onGoal }) {
  const toast = useToast();
  const celebrate = useCelebrate();
  const { checkin, undo } = useCheckin(onGoal);
  const [busy, setBusy] = useState(null);
  const s = g.shared;
  const done = new Set(s.myTasksToday || []);
  const mine = s.participants.find((p) => p.id === meId);
  async function flip(t) {
    setBusy(t.key);
    try {
      if (done.has(t.key)) {
        const r = await api(`/goals/${g.id}/checkins/today?taskKey=${encodeURIComponent(t.key)}`, { method: 'DELETE' });
        onGoal(r.goal);
      } else {
        const r = await api(`/goals/${g.id}/checkins`, { method: 'POST', body: { taskKey: t.key } });
        onGoal(r.goal);
        afterCheckin(r.goal);
        if (closedTheDay(g, r.goal)) celebrate(r.goal, { checkinId: r.checkin.id });
      }
    } catch (e) { toast(e.message); } finally { setBusy(null); }
  }
  const mark = () => (mine?.doneToday ? undo(g) : checkin({ ...g, meId }, g.target?.unit === 'min' ? { minutes: g.status.need } : { value: 1 })).catch((e) => toast(e.message));
  return (
    <Block tone={toneAfter(goalTone(g.color), 'mustard')} aria-label="Hoje">
      <div className="row between gap-12" style={{ alignItems: 'baseline' }}>
        <h2 className="title t-22" style={{ fontWeight: 800 }}>Hoje</h2>
        {s.tasks.length > 0 && <span className="t-14 strong">{done.size} de {s.tasks.length}</span>}
      </div>
      {s.tasks.length > 0 ? (
        <div className="stack gap-4">
          {s.tasks.map((t) => {
            const on = done.has(t.key);
            return (
              <button key={t.key} type="button" className="today-task" aria-pressed={on} disabled={busy === t.key || s.ended} onClick={() => flip(t)}>
                <CheckMark done={on} />
                <span className="grow t-16" style={{ fontWeight: 600, overflowWrap: 'anywhere' }}>{t.label}</span>
                <span className="t-14 strong" style={{ whiteSpace: 'nowrap' }}>{plural(t.pts, 'ponto', 'pontos')}</span>
              </button>
            );
          })}
        </div>
      ) : (
        <>
          <p className="t-15">{mine?.doneToday ? 'O seu já está marcado.' : 'Falta o seu.'}</p>
          <button type="button" className={`btn block ${mine?.doneToday ? 'btn-soft' : 'btn-dark lg'}`} aria-pressed={Boolean(mine?.doneToday)} onClick={mark}>
            <Icon name="check" size={18} stroke={3} /> {mine?.doneToday ? 'Feito hoje' : 'Marcar o que fiz hoje'}
          </button>
        </>
      )}
    </Block>
  );
}

/** Quem participa: ranking da semana na Disputa, ou só quem já fez hoje no Juntos. Quem não fez pode ser cutucado. */
function People({ g, meId, member }) {
  const toast = useToast();
  const [nudged, setNudged] = useState(() => new Set());
  const s = g.shared;
  const ranking = s.ranking;
  if (!ranking && !member) return null;
  async function nudge(p) {
    try {
      await api(`/goals/${g.id}/nudge/${p.id}`, { method: 'POST' });
      toast(`${firstName(p.name)} vai receber um lembrete.`);
    } catch (e) { toast(e.message); }
    setNudged((n) => new Set(n).add(p.id)); // já cutucou hoje (ou deu certo agora): não repete
  }
  const title = ranking ? 'Ranking da semana' : 'Quem já fez hoje';
  return (
    <section className="stack gap-8" aria-label={title}>
      <GroupTitle right={ranking ? 'zera domingo' : `${s.doneTodayCount} de ${s.participants.length}`}>{title}</GroupTitle>
      <ol className="list-card rank-list">
        {(ranking || s.participants).map((p, i) => {
          const me = p.id === meId;
          const status = p.doneToday ? 'fez hoje' : 'falta hoje';
          const gap = me && ranking && i > 0 ? gapLine(ranking[i - 1].points - p.points, 'ponto', 'pontos', ranking[i - 1].name) : null;
          const sent = nudged.has(p.id);
          return (
            <RankRow key={p.id} user={p} me={me} name={me ? 'Você' : firstName(p.name)} sub={gap || status}
              position={ranking ? p.position : null} value={ranking ? p.points : null} valueLabel="pontos"
              action={member && !me && !p.doneToday && !s.ended ? (
                <button type="button" className="btn btn-soft sm nudge" disabled={sent} onClick={() => nudge(p)} aria-label={sent ? `Cutucado: ${firstName(p.name)} já recebeu o lembrete de hoje` : `Cutucar ${firstName(p.name)}`}>
                  {sent ? 'Cutucado' : 'Cutucar'}
                </button>
              ) : null} />
          );
        })}
      </ol>
      {ranking && member && <span className="t-14 secondary" style={{ padding: '0 12px' }}>{s.doneTodayCount} de {s.participants.length} {s.doneTodayCount === 1 ? 'já fez' : 'já fizeram'} hoje.</span>}
    </section>
  );
}

export default function Challenge() {
  const { id } = useParams();
  const { me } = useSession();
  const navigate = useNavigate();
  const toast = useToast();
  const { data: g, error, reload, setData } = useLoad(`/goals/${id}`);
  const confirm = useConfirm();

  if (error) return <GardenScreen title="Desafio" back plants={[['sprout', 48, 78]]}><ErrorNote error={error} onRetry={reload} /></GardenScreen>;
  if (!g) return <GardenScreen title="Desafio" back pose="still" poseSize={150}><Skeleton height={180} /><Skeleton height={200} /></GardenScreen>;
  if (!g.shared) return <Navigate to={`/metas/${g.id}`} replace />;

  const s = g.shared;
  const outside = !g.invited && !s.joined;
  const member = !g.invited && !outside;

  async function answer(yes) {
    try {
      if (yes) setData(await api(`/goals/${g.id}/join`, { method: 'POST' }));
      else { await api(`/goals/${g.id}/decline`, { method: 'POST' }); navigate('/metas', { replace: true }); }
    } catch (e) { toast(e.message); }
  }
  async function participate() {
    try {
      setData(await api(`/goals/${g.id}/participate`, { method: 'POST' }));
      invalidateLoad('/home', '/goals', '/home/challenges', '/community/challenges');
      toast('Você está dentro. Bora!');
    } catch (e) { toast(e.message); }
  }
  async function leave() {
    if (!(await confirm({ title: 'Sair do desafio?', message: 'Seus registros ficam no seu histórico, e o grupo continua sem você.', confirmLabel: 'Sair do desafio', danger: true }))) return;
    try {
      await api(`/goals/${g.id}`, { method: 'DELETE' });
      navigate('/metas', { replace: true });
    } catch (e) { toast(e.message); }
  }

  return (
    <GardenScreen
      title={g.title}
      titleSize={g.title.length > 26 ? 'sm' : 'md'}
      eyebrow={s.totalDays ? `Desafio de ${s.totalDays} dias` : 'Com amigos'}
      sub={[plural(s.participants.length, 'participante', 'participantes'), me.season?.name && `Temporada ${me.season.name}`].filter(Boolean).join(' · ')}
      back
      pose={s.ended ? 'sleep' : g.category === 'leitura' || g.category === 'estudo' ? 'read' : 'happy'}
      poseSize={150}
      foot={member && <button type="button" className="btn btn-danger block" onClick={leave}><Icon name="logout" size={18} /> Sair do desafio</button>}
    >
      {g.invited && (
        <Block tone="teal">
          <h2 className="title t-22" style={{ fontWeight: 800 }}>Chamaram você para {s.endsAt ? 'este desafio' : 'esta meta'}</h2>
          <div className="row gap-8 wrap">
            <button type="button" className="btn btn-dark" onClick={() => answer(true)}>Topar</button>
            <button type="button" className="btn btn-soft" onClick={() => answer(false)}>Agora não</button>
          </div>
        </Block>
      )}
      {outside && (
        <Block tone="teal">
          <h2 className="title t-22" style={{ fontWeight: 800 }}>{s.public ? 'Desafio aberto da comunidade' : 'Desafio do clube'}</h2>
          {s.description && <p className="t-15" style={{ overflowWrap: 'anywhere' }}>{s.description}</p>}
          <p className="t-15">Seus registros nele contam no ranking.</p>
          <button type="button" className="btn btn-dark" style={{ alignSelf: 'flex-start' }} onClick={participate}>Participar</button>
        </Block>
      )}
      {s.totalDays > 0 && <Progress g={g} />}
      {member && s.mode === 'together' && <GroupStreak g={g} />}
      {member && <Today g={g} meId={me.id} onGoal={setData} />}
      <People g={g} meId={me.id} member={member} />
    </GardenScreen>
  );
}
