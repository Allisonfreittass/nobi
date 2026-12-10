import { useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import Icon from '../components/Icon.jsx';
import FirstSteps from '../components/FirstSteps.jsx';
import YearCard from '../components/YearCard.jsx';
import PairStreaks from '../components/PairStreaks.jsx';
import PostCard from '../components/PostCard.jsx';
import GoalCard, { actionFor } from '../components/GoalCard.jsx';
import FriendsRing from '../components/FriendsRing.jsx';
import ChallengeBanner from '../components/ChallengeBanner.jsx';
import SmartPrompt from '../components/PushPrompt.jsx';
import WeeklyCard from '../components/WeeklyCard.jsx';
import { ShieldNotice } from '../components/Shields.jsx';
import { Block, CheckMark, GardenScreen, GroupTitle, Plant, plantFor } from '../components/Garden.jsx';
import { Avatar, ErrorNote, Skeleton, ProgressBar } from '../components/ui.jsx';
import { useUnread } from '../components/Layout.jsx';
import { useLoad, useDesktop, afterCheckin } from '../lib/useLoad.js';
import { useCheckin } from '../lib/useCheckin.js';
import { useOpenAchievement, useSession } from '../lib/session.jsx';
import { api } from '../lib/api.js';
import { firstName, fmtNum, goalTone, greeting, longToday, signed, unitWord } from '../lib/format.js';
import { useToast } from '../lib/toast.jsx';

const MAX_TILES = 5;

function Bell() {
  const unread = useUnread();
  return (
    <Link to="/notificacoes" className="icon-btn" aria-label={unread ? `Avisos, ${unread} novos` : 'Avisos'}>
      <Icon name="bell" />
      {unread > 0 && <span className="dot" />}
    </Link>
  );
}

function usePosts() {
  const feed = useLoad('/feed');
  const [more, setMore] = useState([]);
  const [next, setNext] = useState(undefined);
  const cursor = next === undefined ? feed.data?.next : next;
  const posts = [...(feed.data?.posts || []), ...more];
  async function loadMore() {
    const r = await api(`/feed?before=${encodeURIComponent(cursor)}`);
    setMore((m) => [...m, ...r.posts]);
    setNext(r.next);
  }
  const remove = (id) => {
    feed.setData((d) => ({ ...d, posts: d.posts.filter((p) => p.id !== id) }));
    setMore((m) => m.filter((p) => p.id !== id));
  };
  return { ...feed, posts, cursor, loadMore, remove };
}

const isDone = (g) => g.status.periodDone || g.status.doneToday;
const SPROUTS = [['sprout', 52, 42], ['seedling', 70, 86]];
const GROWN = [['tree', 62, 42], ['tree', 88, 84]];

/** O dia de hoje num resumo: o que falta, a fala do topo e a pose do Broto. */
function dayOf(goals, name) {
  if (!goals) return { title: `${greeting()},\n${firstName(name)}.`, eyebrow: longToday(), pose: 'still', plants: SPROUTS, daily: [], tiles: [] };
  const daily = goals.filter((g) => g.kind !== 'project' && !g.shared?.tasks?.length);
  const tiles = daily.filter((g) => g.status.activeToday || isDone(g));
  const pending = tiles.filter((g) => !isDone(g)).length;
  const streak = Math.max(0, ...goals.filter((g) => g.streak.unit === 'days').map((g) => g.streak.current));
  const day = { daily, tiles, pending, streak, eyebrow: `${greeting()}, ${firstName(name)}` };
  if (!goals.length) return { ...day, empty: true, title: 'Tá meio\nvazio aqui.', pose: 'wave', plants: [['sprout', 50, 10], ['sprout', 40, 82]] };
  if (pending) return { ...day, title: `${pending === 1 ? 'Falta' : 'Faltam'} ${pending}.\nTô de olho.`, pose: 'still', plants: SPROUTS };
  // Só projetos, desafios ou dia de descanso: não há o que comemorar como "feito"
  if (!tiles.length) return { ...day, title: 'Hoje é livre.\nEu aprovo.', pose: 'sleep', plants: SPROUTS };
  return { ...day, complete: true, title: 'Tudo feito.\nOlha só.', pose: 'laugh', plants: GROWN };
}

function StreakBadge({ days }) {
  if (!days) return null;
  return (
    <span className="day-pill" aria-label={`Maior sequência ativa: ${days} ${unitWord('days', days)}`}>
      <Icon name="flame" size={17} stroke={2.4} /><span aria-hidden="true">{days} {unitWord('days', days)}</span>
    </span>
  );
}

/** Número grande e complemento do bloco da meta. */
function tileText(g, wide) {
  const st = g.status;
  const unit = g.target?.unit || '';
  const n = g.streak.current;
  if (g.kind === 'weekly') {
    if (isDone(g)) return ['Feito', `${fmtNum(st.weekValue)} de ${fmtNum(st.need)} na semana`];
    return [`${fmtNum(st.weekValue)} de ${fmtNum(st.need)}`, `${unit || 'vezes'} na semana`];
  }
  if (g.kind === 'project') return [`${Math.round(g.pct * 100)}%`, st.doneToday ? 'avançou hoje' : 'do projeto'];
  if (st.need > 1) {
    if (isDone(g)) return ['Feito', `${fmtNum(st.todayValue)} ${unit} hoje`.replace('  ', ' ')];
    return wide ? [`${fmtNum(st.todayValue)} de ${fmtNum(st.need)}`, `${unit} hoje`.trim()] : [fmtNum(st.todayValue), `de ${fmtNum(st.need)} ${unit}`.trim()];
  }
  if (!st.activeToday && !isDone(g)) return ['Livre', 'dia de descanso'];
  if (g.shared) return [isDone(g) ? 'Feito' : 'Falta', `${g.shared.doneTodayCount} de ${g.shared.participants.length} já fizeram`];
  if (isDone(g)) return ['Feito', n > 1 ? `${n} dias seguidos` : 'hoje'];
  return ['Falta', g.scheduleTime ? `hoje, às ${g.scheduleTime}` : 'registrar hoje'];
}

/**
 * Bloco de cor de uma meta, com a planta do dia. No Início leva para a meta e registra no botão redondo;
 * em Registrar (onPick) o bloco inteiro escolhe a meta.
 */
export function GoalTile({ goal, wide = false, onPick, action }) {
  const done = isDone(goal);
  const [big, sub] = tileText(goal, wide);
  const kind = done ? 'tree' : plantFor(goal.pct);
  const height = wide ? { sprout: 72, seedling: 96, tree: 124 }[kind] : { sprout: 52, seedling: 68, tree: 76 }[kind];
  const body = (
    <>
      <span className="goal-tile-text">
        <span className={`display goal-tile-big ${big.length > 8 ? 'long' : ''}`}>{big}</span>
        <span className="goal-tile-sub">{sub}</span>
      </span>
      <Plant kind={kind} height={height} className="goal-tile-plant" />
    </>
  );
  const cls = `goal-tile tone-${goalTone(goal.color)} ${wide ? 'wide' : ''}`;
  if (onPick) {
    return (
      <button type="button" className={cls} onClick={onPick}>
        <span className="goal-tile-name">{goal.title}</span>
        {body}
        <span className={`goal-tile-btn ${done ? 'done' : ''}`} aria-hidden="true"><Icon name={done ? 'check' : 'plus'} size={20} stroke={done ? 3 : 2.8} /></span>
      </button>
    );
  }
  return (
    <article className={cls} aria-label={goal.title}>
      <Link to={goal.shared?.endsAt ? `/desafios/${goal.id}` : `/metas/${goal.id}`} className="goal-tile-name">{goal.title}</Link>
      {body}
      {action}
    </article>
  );
}

/** Bloco do Início: toca no "+" e registra. Contagem grande (ex.: 20 páginas) abre a folha para dizer quanto. */
function TodayTile({ goal, wide, meId, onChange }) {
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const { checkin, undo } = useCheckin(onChange);
  const [busy, setBusy] = useState(false);
  const act = actionFor({ ...goal, meId });
  const done = isDone(goal);
  const asks = goal.kind === 'count' && goal.status.need > 10;
  async function run() {
    if (act.kind === 'link') { navigate(act.to); return; }
    if (asks && !done) { navigate('/registrar', { state: { backgroundLocation: location, goalId: goal.id } }); return; }
    if (act.done && goal.kind === 'count') return;
    setBusy(true);
    try {
      if (act.kind === 'undo') await undo(goal);
      else await checkin({ ...goal, meId }, act.body);
    } catch (e) { toast(e.message); } finally { setBusy(false); }
  }
  return (
    <GoalTile goal={goal} wide={wide} action={(
      <button type="button" className={`goal-tile-btn ${done ? 'done' : ''}`} aria-label={`${asks && !done ? 'Registrar' : act.label}: ${goal.title}`}
        aria-pressed={act.kind === 'undo' ? true : undefined} onClick={run} disabled={busy || (act.done && goal.kind === 'count')}>
        <Icon name={done ? 'check' : 'plus'} size={wide && !done ? 26 : 20} stroke={done ? 3 : 2.8} />
      </button>
    )} />
  );
}

/** As metas de hoje: a primeira larga, as outras em pares. Quem falta vem antes, e a ordem não pula ao registrar. */
function TodayTiles({ goals, total, meId, onChange }) {
  const key = goals.map((g) => g.id).sort().join();
  const order = useMemo(() => [...goals].sort((a, b) => isDone(a) - isDone(b)).map((g) => g.id), [key]); // eslint-disable-line react-hooks/exhaustive-deps
  const shown = order.slice(0, MAX_TILES).map((id) => goals.find((g) => g.id === id)).filter(Boolean);
  const firstWide = shown.length % 2 === 1;
  return (
    <section className="stack gap-8" aria-label="Metas de hoje">
      {shown.length > 0 && (
        <div className="goal-tiles">
          {shown.map((g, i) => <TodayTile key={g.id} goal={g} wide={(firstWide && i === 0) || shown.length === 2} meId={meId} onChange={onChange} />)}
        </div>
      )}
      {total > shown.length && <Link to="/metas" className="btn btn-ghost" style={{ alignSelf: 'center' }}>Ver minhas metas</Link>}
    </section>
  );
}

function FirstGoal() {
  return (
    <Block tone="mustard" aria-label="Primeira meta">
      <h2 className="title t-28" style={{ fontWeight: 800 }}>Plante a primeira meta</h2>
      <p className="t-16" style={{ fontWeight: 500 }}>Pode ser pequena. Uma página já me impressiona.</p>
      <Link to="/metas/novo" className="btn btn-dark" style={{ alignSelf: 'flex-start' }}><Icon name="plus" size={20} stroke={2.4} /> Criar meta</Link>
    </Block>
  );
}

function DayDone({ streak }) {
  return (
    <Block tone="card" as="div">
      <p className="title t-18" style={{ fontWeight: 800 }}>{streak > 1 ? `Dia ${streak} seguido. ` : ''}Pode descansar, eu rego.</p>
    </Block>
  );
}

function EmptyFeed() {
  return (
    <Block tone="teal" aria-label="Feed vazio">
      <h3 className="title t-22" style={{ fontWeight: 800 }}>Por enquanto, sou só eu.</h3>
      <p className="t-15">Siga quem você conhece e acompanhe a evolução de cada um. Seus registros só aparecem aqui se você escolher postar.</p>
      <Link to="/comunidade" className="btn btn-dark" style={{ alignSelf: 'flex-start' }}>Encontrar gente e clubes</Link>
    </Block>
  );
}

function MobileFeed() {
  const { me } = useSession();
  const home = useLoad('/home');
  const goals = useLoad('/goals');
  const feed = usePosts();
  const day = dayOf(goals.data, me.name);
  const update = (g) => goals.setData((l) => l.map((x) => (x.id === g.id ? g : x)));
  const [firstPost, ...otherPosts] = feed.posts;
  const post = (p) => <PostCard key={p.id} post={p} onDelete={feed.remove} />;
  return (
    <GardenScreen
      className={day.empty ? 'first-day' : ''}
      eyebrow={day.eyebrow}
      title={day.title}
      hero={Boolean(day.empty)}
      titleSize={day.empty ? 'lg' : 'md'}
      pose={day.pose}
      poseSize={day.empty ? 220 : 168}
      plants={day.plants}
      extra={<StreakBadge days={day.streak} />}
      actions={<Bell />}
    >
      <ShieldNotice />
      <ErrorNote error={goals.error} onRetry={goals.reload} />
      {goals.loading && !goals.data && <><Skeleton height={172} /><Skeleton height={166} /></>}
      {day.empty && <FirstGoal />}
      {goals.data && !day.empty && <TodayTiles goals={day.tiles} total={goals.data.length} meId={me.id} onChange={update} />}
      {day.complete && <DayDone streak={day.streak} />}
      <FirstSteps />
      <YearCard />
      <WeeklyCard />
      <SmartPrompt />
      {(home.data || !home.error) && (
        <section className="stack gap-8" aria-label="Amigos agora">
          <GroupTitle right={home.data?.ring.length ? `${home.data.ring.length} ${home.data.ring.length === 1 ? 'pessoa' : 'pessoas'}` : null}>Amigos agora</GroupTitle>
          {home.data ? <FriendsRing ring={home.data.ring} /> : <Skeleton height={108} />}
        </section>
      )}
      <PairStreaks />
      <GroupTitle>O que aconteceu</GroupTitle>
      <ErrorNote error={feed.error} onRetry={feed.reload} />
      {feed.loading && !feed.data && <><Skeleton height={260} /><Skeleton height={220} /></>}
      {feed.data && feed.posts.length === 0 && <EmptyFeed />}
      {firstPost && post(firstPost)}
      {home.data?.challenge && <ChallengeBanner c={home.data.challenge} />}
      {otherPosts.map(post)}
      {feed.cursor && <button type="button" className="btn btn-soft" onClick={feed.loadMore}>Ver mais</button>}
    </GardenScreen>
  );
}

function ProjectCard({ goal, onChange }) {
  const toast = useToast();
  const openAchievement = useOpenAchievement();
  async function toggle(m) {
    try {
      if (m.children?.length) { toast('Essa etapa fica feita quando todas as subetapas estiverem feitas.'); return; }
      const r = await api(`/tasks/${m.id}`, { method: 'PATCH', body: { done: !m.done } });
      onChange(r.goal);
      afterCheckin(r.goal);
      if (r.celebration) openAchievement({ celebration: r.celebration });
    } catch (e) { toast(e.message); }
  }
  const steps = goal.tasks || [];
  const nextIdx = steps.findIndex((m) => !m.done);
  return (
    <Block tone={goalTone(goal.color)} aria-label={goal.title}>
      <div className="row between gap-12">
        <div className="stack" style={{ gap: 2, minWidth: 0 }}>
          <span className="t-14 strong">Projeto</span>
          <Link to={`/metas/${goal.id}`} className="title t-22" style={{ fontWeight: 800 }}>{goal.title}</Link>
        </div>
        <span className="num t-30">{Math.round(goal.pct * 100)}%</span>
      </div>
      <ProgressBar value={goal.pct} height={10} label="Progresso do projeto" />
      <span className="t-14" style={{ fontWeight: 500 }}>{goal.deadline ? `prazo ${new Date(`${goal.deadline}T12:00`).toLocaleDateString('pt-BR', { month: 'long' })} · ` : ''}{goal.streak.current} {goal.streak.current === 1 ? 'dia seguido' : 'dias seguidos'} avançando</span>
      {steps.length > 0 && (
        <ol className="block-inner stack" style={{ listStyle: 'none', margin: 0, padding: '6px 14px' }}>
          {steps.map((m, i) => (
            <li key={m.id}>
              <button type="button" className="project-step" aria-pressed={m.done} onClick={() => toggle(m)}>
                <CheckMark done={m.done} size={28} />
                <span className="grow t-15" style={{ fontWeight: 500 }}>{m.title}</span>
                <span className={`t-13 ${!m.done && i === nextIdx ? 'strong' : 'muted'}`}>{m.done ? 'Feito' : i === nextIdx ? 'Agora' : 'Depois'}</span>
              </button>
            </li>
          ))}
        </ol>
      )}
    </Block>
  );
}

function Consistency12({ stats }) {
  const last = stats.weeks12.length - 1;
  return (
    <Block tone="blue" aria-label="Consistência">
      <div className="row between gap-12" style={{ alignItems: 'flex-end' }}>
        <div className="stack" style={{ gap: 2 }}>
          <h2 className="title t-22" style={{ fontWeight: 800 }}>Consistência</h2>
          <span className="t-14" style={{ fontWeight: 500 }}>últimas 12 semanas</span>
        </div>
        <div className="stack" style={{ alignItems: 'flex-end' }}>
          <span className="num t-40" style={{ lineHeight: 1 }}>{stats.consistency12 ?? '–'}{stats.consistency12 != null && '%'}</span>
          {stats.consistency12Delta != null && <span className="t-13 strong">{signed(stats.consistency12Delta)} vs. período anterior</span>}
        </div>
      </div>
      <div className="weeks-chart" role="img" aria-label={`Consistência semanal: ${stats.weeks12.map((w) => (w.pct == null ? 'sem dados' : `${w.pct}%`)).join(', ')}`}>
        {stats.weeks12.map((w, i) => (
          <span key={w.weekStart} title={w.pct == null ? 'sem dados' : `${w.pct}%`} className={i === last ? 'now' : w.pct == null ? 'none' : ''} style={{ height: `${Math.max(6, w.pct ?? 0)}%` }} />
        ))}
      </div>
    </Block>
  );
}

function RankingMini({ goal }) {
  if (!goal?.shared?.ranking) return null;
  return (
    <section className="stack gap-8" aria-label={`Ranking de ${goal.title}`}>
      <GroupTitle right={`dia ${goal.shared.day} de ${goal.shared.totalDays}`}><Link to={`/desafios/${goal.id}`}>{goal.title}</Link></GroupTitle>
      <ol className="list-card">
        {goal.shared.ranking.slice(0, 3).map((r) => (
          <li key={r.id}>
            <div className="list-row" style={{ minHeight: 52, fontWeight: r.me ? 700 : 500 }}>
              <span className="num t-18" style={{ width: 24 }}>{r.position}.</span>
              <Avatar user={r} size={36} />
              <span className="grow t-15 ellipsis">{r.me ? 'Você' : firstName(r.name)}</span>
              <span className="num t-18">{r.points}</span>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

function DesktopFeed() {
  const { me } = useSession();
  const goals = useLoad('/goals');
  const stats = useLoad('/me/stats');
  const feed = usePosts();
  const list = goals.data || [];
  const day = dayOf(goals.data, me.name);
  const update = (g) => goals.setData((l) => l.map((x) => (x.id === g.id ? g : x)));
  const project = list.find((g) => g.kind === 'project');
  const challenge = list.find((g) => g.shared?.ranking);

  return (
    <GardenScreen
      wide
      eyebrow={goals.data ? `${day.eyebrow} · ${longToday()}` : day.eyebrow}
      title={day.title}
      titleSize="lg"
      pose={day.pose}
      poseSize={180}
      plants={day.plants.map(([kind, h], i) => [kind, h, i ? 80 : 66])}
      extra={<StreakBadge days={day.streak} />}
      actions={(
        <>
          <Bell />
          <Link to="/metas/novo" className="btn btn-dark"><Icon name="plus" size={18} /> Criar meta</Link>
        </>
      )}
    >
      <div className="feed-cols">
        <div className="stack gap-12">
          <ErrorNote error={goals.error} onRetry={goals.reload} />
          {day.empty && <FirstGoal />}
          {day.complete && <DayDone streak={day.streak} />}
          <div className="goal-cards">
            {goals.loading && !goals.data && [1, 2, 3].map((i) => <Skeleton key={i} height={170} />)}
            {day.daily.map((g) => <GoalCard key={g.id} goal={g} meId={me.id} onChange={update} onRemove={(id) => goals.setData((l) => l.filter((x) => x.id !== id))} />)}
          </div>
          {project && <ProjectCard goal={project} onChange={update} />}
          {stats.data && <Consistency12 stats={stats.data} />}
        </div>
        <aside className="stack gap-12" style={{ position: 'sticky', top: 24 }}>
          <FirstSteps />
          <PairStreaks />
          <GroupTitle>Amigos agora</GroupTitle>
          <div className="stack gap-8 feed-scroll">
            <ErrorNote error={feed.error} onRetry={feed.reload} />
            {feed.loading && !feed.data && <Skeleton height={220} />}
            {feed.data && feed.posts.length === 0 && <EmptyFeed />}
            {feed.posts.slice(0, 10).map((p) => <PostCard key={p.id} post={p} compact onDelete={feed.remove} />)}
          </div>
          <RankingMini goal={challenge} />
        </aside>
      </div>
    </GardenScreen>
  );
}

export default function Feed() {
  return useDesktop() ? <DesktopFeed /> : <MobileFeed />;
}
