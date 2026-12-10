// Metas: Semana, Mês e Concluídas (DESIGN.md 8.1)
import Icon from '../../components/Icon.jsx';
import { Block, Dot, GroupTitle, Plant, PlantTile, plantOfStreak } from '../../components/Garden.jsx';
import { ErrorNote, ProgressBar, Skeleton } from '../../components/ui.jsx';
import { TaskRow, ObjectiveCard, shortDay } from '../../components/metas/parts.jsx';
import { useLoad } from '../../lib/useLoad.js';
import { useShare } from '../../lib/share.jsx';
import { capitalize, goalBar, goalTone, monthName, weekOrder } from '../../lib/format.js';

const DAY_NAMES = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];

function useView(view) {
  const r = useLoad(`/metas?view=${view}`);
  const fallback = r.error ? <ErrorNote error={r.error} onRetry={r.reload} /> : (!r.data ? <><Skeleton height={180} /><Skeleton height={160} /></> : null);
  return { ...r, fallback };
}

export function Semana({ me }) {
  const { data, setData, fallback } = useView('semana');
  if (fallback) return fallback;
  const order = weekOrder(me.prefs?.weekStart).map((w) => w);
  const byWd = new Map(data.habits.days.map((d) => [d.weekday, d]));
  const pct = data.habits.total ? Math.round((data.habits.done / data.habits.total) * 100) : null;
  const update = (t) => setData((d) => ({ ...d, taskGroups: d.taskGroups.map((gr) => ({ ...gr, tasks: gr.tasks.map((x) => (x.id === t.id ? t : x)) })) }));
  const habits = [
    ...(data.habits.goals || []).filter((g) => g.active > 0).map((g) => ({ ...g, of: g.active, text: `${g.done} de ${g.active} ${g.active === 1 ? 'dia' : 'dias'}` })),
    ...data.weekly.map((g) => ({ ...g, done: g.value, of: g.need, text: `${g.value} de ${g.need} vezes` })),
  ];
  const tasks = data.taskGroups.flatMap((gr) => gr.tasks);
  return (
    <>
      <Block tone="blue" aria-label="Hábitos da semana" style={{ gap: 18 }}>
        <p className="row gap-10" style={{ alignItems: 'flex-end' }}>
          <span className="big-num">{pct != null ? `${pct}%` : '–'}</span>
          <span className="t-16 strong" style={{ lineHeight: 1.2 }}>dos hábitos<br />da semana</span>
        </p>
        <div className="week-marks" role="img" aria-label={order.map((w) => { const d = byWd.get(w.d); return `${w.full}: ${d?.rest ? 'descanso' : `${d?.done || 0} de ${d?.active || 0}`}`; }).join(', ')}>
          {order.map((w) => {
            const d = byWd.get(w.d);
            const full = d && !d.future && d.active > 0 && d.done >= d.active;
            const part = d && !d.future && !full && d.done > 0;
            return (
              <span key={w.d} className={`${full ? 'on' : part ? 'part' : d?.rest ? 'off' : ''} ${d?.date === data.today ? 'today' : ''}`} style={part ? { '--part': `${Math.round((d.done / d.active) * 100)}%` } : undefined} aria-hidden="true">
                <i>{full && <Icon name="check" size={17} stroke={3} />}</i>{w.short}
              </span>
            );
          })}
        </div>
      </Block>

      {habits.length > 0 && (
        <section aria-label="Hábitos" className="stack gap-8">
          <GroupTitle>Hábitos</GroupTitle>
          <div className="list-card">
            {habits.map((g) => (
              <div key={g.id} className="list-row">
                <PlantTile tone={goalTone(g.color)} kind={plantOfStreak(g.streak)} />
                <span className="grow stack gap-6" style={{ minWidth: 0 }}>
                  <span className="t-16" style={{ fontWeight: 600, lineHeight: 1.25 }}>{g.title}</span>
                  <ProgressBar value={g.done / g.of} color={goalBar(g.color)} label={`${g.title}: ${g.text}`} />
                  <span className="t-14 muted">{g.text}</span>
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      <section aria-label="Tarefas da semana" className="stack gap-8">
        <GroupTitle right={tasks.length > 0 ? `${tasks.filter((t) => t.done).length} de ${tasks.length}` : null}>Tarefas da semana</GroupTitle>
        {tasks.length === 0
          ? <p className="t-15 secondary" style={{ padding: '0 12px' }}>Nenhuma tarefa com data nesta semana.</p>
          : <div className="list-card">{tasks.map((t) => <TaskRow key={t.id} task={t} onChange={update} />)}</div>}
      </section>
    </>
  );
}

export function Mes({ me }) {
  const { data, setData, fallback } = useView('mes');
  if (fallback) return fallback;
  const update = (t) => setData((d) => ({ ...d, dueThisMonth: d.dueThisMonth.map((x) => (x.id === t.id ? t : x)) }));
  const done = new Map((data.days || []).map((d) => [d.date, d]));
  const last = Number(data.end.slice(8, 10));
  const cells = Array.from({ length: last }, (_, i) => {
    const date = `${data.start.slice(0, 8)}${String(i + 1).padStart(2, '0')}`;
    const d = done.get(date);
    const pct = d?.active ? d.done / d.active : 0;
    return { date, n: i + 1, kind: !d?.done ? null : pct >= 1 ? 'tree' : pct >= 0.5 ? 'seedling' : 'sprout' };
  });
  const planted = cells.filter((c) => c.kind).length;
  return (
    <>
      <Block tone="mustard" aria-label="Jardim do mês" style={{ padding: '20px 16px' }}>
        <h2 className="title t-22" style={{ fontWeight: 800 }}>O jardim de {monthName(Number(data.start.slice(5, 7)) - 1)}</h2>
        <div className="month-garden" role="img" aria-label={`${planted} ${planted === 1 ? 'dia' : 'dias'} com hábito registrado`}>
          {cells.map((c) => (
            <span key={c.date} className={`${c.kind ? 'grown' : ''} ${c.date === data.today ? 'today' : ''}`}>
              {c.kind ? <Plant kind={c.kind} height={{ sprout: 40, seedling: 34, tree: 38 }[c.kind]} /> : c.n}
            </span>
          ))}
        </div>
        <p className="t-14" style={{ fontWeight: 500 }}>{planted ? `${planted} ${planted === 1 ? 'dia, 1 planta' : `dias, ${planted} plantas`}. Quanto mais você registra, mais ela cresce.` : 'Nada plantado ainda. Um registro já vira broto.'}</p>
      </Block>

      <div className="block-pair">
        <Block tone="blue" as="div"><span className="num t-40">{data.habitsPct != null ? `${data.habitsPct}%` : '–'}</span><span className="t-14 strong">dos hábitos cumpridos</span></Block>
        <Block tone="teal" as="div"><span className="num t-40">{data.tasksDone}</span><span className="t-14 strong">{data.tasksDone === 1 ? 'tarefa feita' : 'tarefas feitas'}</span></Block>
      </div>

      {data.milestones.length > 0 && (
        <section aria-label="Marcos do mês" className="stack gap-8">
          <GroupTitle right={`${data.milestones.length} ${data.milestones.length === 1 ? 'batido' : 'batidos'}`}>Marcos do mês</GroupTitle>
          <div className="list-card">
            {data.milestones.map((t) => (
              <div key={t.id} className="list-row">
                <Dot tone={goalTone(t.goal?.color)} icon="check" />
                <span className="grow stack" style={{ gap: 1, minWidth: 0 }}><span className="t-16" style={{ fontWeight: 600 }}>{t.title}</span><span className="t-14 muted">{t.goal?.title}</span></span>
              </div>
            ))}
          </div>
        </section>
      )}

      <section aria-label="Vence até o fim do mês" className="stack gap-8">
        <GroupTitle>Vence até o fim do mês</GroupTitle>
        {data.dueThisMonth.length === 0
          ? <p className="t-15 secondary" style={{ padding: '0 12px' }}>Nada com prazo até o fim do mês.</p>
          : <div className="list-card">{data.dueThisMonth.map((t) => <TaskRow key={t.id} task={t} onChange={update} />)}</div>}
      </section>

      {data.objectives.length > 0 && (
        <section aria-label="Objetivos" className="stack gap-8">
          <GroupTitle>Objetivos</GroupTitle>
          {data.objectives.map((o) => <ObjectiveCard key={o.id} o={o} meId={me.id} />)}
        </section>
      )}
    </>
  );
}

export function Concluidas() {
  const { data, setData, fallback } = useView('concluidas');
  const share = useShare();
  if (fallback) return fallback;
  const total = data.days.reduce((s, d) => s + d.tasks.length, 0);
  const update = (t) => setData((d) => ({ ...d, days: d.days.map((day) => ({ ...day, tasks: day.tasks.map((x) => (x.id === t.id ? t : x)) })) }));
  return (
    <>
      <Block tone="sage" aria-label="Últimos 30 dias">
        <p className="row gap-10" style={{ alignItems: 'flex-end' }}>
          <span className="big-num">{data.checkins}</span>
          <span className="t-16 strong" style={{ lineHeight: 1.2 }}>{data.checkins === 1 ? 'registro' : 'registros'}<br />em 30 dias</span>
        </p>
        {total > 0 && <p className="t-14" style={{ fontWeight: 500 }}>E {total} {total === 1 ? 'tarefa concluída' : 'tarefas concluídas'}.</p>}
      </Block>
      {data.days.length === 0 && <p className="t-15 secondary" style={{ padding: 12 }}>Nada concluído nos últimos 30 dias. O primeiro é o que mais conta.</p>}
      {data.days.map((day) => (
        <section key={day.date} aria-label={day.date} className="stack gap-8">
          <GroupTitle>{capitalize(DAY_NAMES[new Date(`${day.date}T12:00:00Z`).getUTCDay()])}, {shortDay(day.date)}</GroupTitle>
          <div className="list-card">
            {day.tasks.map((t) => (
              <TaskRow key={t.id} task={t} onChange={update} extra={t.isMilestone ? (
                <button type="button" className="btn btn-soft sm" onClick={() => share({ goalId: t.goalId, celebration: { kind: 'milestone', title: t.title }, title: `Marco: ${t.title}` })}>Postar</button>
              ) : null} />
            ))}
          </div>
        </section>
      ))}
    </>
  );
}
