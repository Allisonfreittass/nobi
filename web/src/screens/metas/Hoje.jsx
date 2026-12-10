import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import Icon from '../../components/Icon.jsx';
import { Block, Dot, GroupTitle } from '../../components/Garden.jsx';
import { ErrorNote, Sheet, SelectRow, Skeleton } from '../../components/ui.jsx';
import { TaskRow, ObjectiveCard, RoutineRow, CheckCircle, useTaskToggle, shortDay } from '../../components/metas/parts.jsx';
import { api } from '../../lib/api.js';
import { useLoad } from '../../lib/useLoad.js';
import { useToast } from '../../lib/toast.jsx';
import { goalTone } from '../../lib/format.js';

const MAX = 3;

/** Escolher uma tarefa existente ou criar uma nova como prioridade de hoje. */
function AddPriority({ open, onClose, candidates, goals, onAdded }) {
  const toast = useToast();
  const [title, setTitle] = useState('');
  const [goalId, setGoalId] = useState('');
  const [busy, setBusy] = useState(false);
  const gid = goalId || goals[0]?.id || '';
  async function pick(t) {
    setBusy(true);
    try { await api(`/tasks/${t.id}`, { method: 'PATCH', body: { priority: true } }); onAdded(); onClose(); } catch (e) { toast(e.message); } finally { setBusy(false); }
  }
  async function create(e) {
    e.preventDefault();
    if (!title.trim() || !gid) return;
    setBusy(true);
    try { await api(`/tasks/goal/${gid}`, { method: 'POST', body: { title, priority: true } }); setTitle(''); onAdded(); onClose(); } catch (err) { toast(err.message); } finally { setBusy(false); }
  }
  return (
    <Sheet open={open} routed onClose={onClose} title="Prioridade de hoje">
      <form className="stack gap-12" onSubmit={create}>
        <label className="field">Nova tarefa<input className="input" value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} placeholder="Ex.: revisar as telas do feed" /></label>
        {goals.length > 0 && (
          <div className="row-group">
            <SelectRow label="Objetivo" value={gid} onChange={setGoalId} options={goals.map((g) => [g.id, g.title])} />
          </div>
        )}
        <button type="submit" className="btn btn-dark block" disabled={busy || !title.trim() || !gid}>Adicionar</button>
      </form>
      {candidates.length > 0 && (
        <section className="stack gap-6">
          <h3 className="t-14 strong muted">Ou escolha uma tarefa</h3>
          <div className="list-card">
            {candidates.map((t) => (
              <button key={t.id} type="button" className="list-row" onClick={() => pick(t)} disabled={busy}>
                <Dot tone={goalTone(t.goal?.color)} icon="target" size={40} />
                <span className="grow stack" style={{ gap: 1 }}>
                  <span className="t-15" style={{ fontWeight: 500 }}>{t.title}</span>
                  <span className="t-12 muted">{t.goal?.title}{t.dueDate ? ` · ${shortDay(t.dueDate)}` : ''}</span>
                </span>
                <Icon name="plus" size={18} />
              </button>
            ))}
          </div>
        </section>
      )}
    </Sheet>
  );
}

function Priorities({ items, setItems, candidates, goals, reload }) {
  const location = useLocation();
  const navigate = useNavigate();
  const toast = useToast();
  const toggle = useTaskToggle((t) => setItems((l) => l.map((x) => (x.id === t.id ? t : x))));
  const open = location.hash === '#prioridade';
  const done = items.filter((t) => t.done).length;
  async function unpick(t) {
    setItems((l) => l.filter((x) => x.id !== t.id));
    try { await api(`/tasks/${t.id}`, { method: 'PATCH', body: { priority: false } }); } catch (e) { toast(e.message); reload(); }
  }
  return (
    <Block tone="mustard" aria-label="3 prioridades de hoje">
      <div className="row between gap-12" style={{ alignItems: 'baseline' }}>
        <h2 className="title t-22" style={{ fontWeight: 800 }}>3 prioridades de hoje</h2>
        {items.length > 0 && <span className="t-14 strong">{done} de {items.length}</span>}
      </div>
      {items.length === 0 && <p className="t-15">Escolha até 3 coisas que fariam o dia valer. O resto pode esperar.</p>}
      {items.length > 0 && (
        <div className="stack">
          {items.map((t) => (
            <div key={t.id} className="task-row">
              <CheckCircle light done={t.done} onClick={() => toggle(t)} label={`${t.done ? 'Desfazer' : 'Concluir'} ${t.title}`} />
              <div className="grow stack" style={{ gap: 1, minWidth: 0 }}>
                <span className="t-16" style={{ fontWeight: 600, textDecoration: t.done ? 'line-through' : 'none' }}>{t.title}</span>
                {t.goal?.title && <span className="t-13 muted ellipsis">{t.goal.title}</span>}
              </div>
              <button type="button" className="more-btn" style={{ margin: '0 -8px 0 0' }} aria-label={`Tirar ${t.title} das prioridades`} onClick={() => unpick(t)}><Icon name="close" size={16} /></button>
            </div>
          ))}
        </div>
      )}
      {items.length < MAX && (
        <button type="button" className="btn btn-soft sm" style={{ alignSelf: 'flex-start' }} onClick={() => navigate('#prioridade')}>
          <Icon name="plus" size={16} /> Adicionar prioridade
        </button>
      )}
      <AddPriority open={open} onClose={() => navigate(-1)} candidates={candidates} goals={goals} onAdded={reload} />
    </Block>
  );
}

function Late({ items, setItems }) {
  const toast = useToast();
  async function patch(t, body, msg) {
    setItems((l) => l.filter((x) => x.id !== t.id));
    try { await api(`/tasks/${t.id}`, { method: 'PATCH', body }); toast(msg); } catch (e) { toast(e.message); setItems((l) => [...l, t]); }
  }
  async function remove(t) {
    setItems((l) => l.filter((x) => x.id !== t.id));
    try { await api(`/tasks/${t.id}`, { method: 'DELETE' }); toast('Tarefa removida.'); } catch (e) { toast(e.message); }
  }
  const today = new Date();
  const iso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  return (
    <Block tone="clay" aria-label="Ficou para trás">
      <div className="stack gap-4">
        <h2 className="title t-22" style={{ fontWeight: 800 }}>Ficou para trás</h2>
        <p className="t-15">Sem drama, decide aqui.</p>
      </div>
      {items.map((t) => (
        <div key={t.id} className="block-inner stack gap-10">
          <div className="row gap-10">
            <span className="grow stack" style={{ gap: 1, minWidth: 0 }}>
              <span className="t-16" style={{ fontWeight: 600 }}>{t.title}</span>
              <span className="t-14 muted">{t.goal?.title ? `${t.goal.title} · ` : ''}era para {shortDay(t.dueDate)}</span>
            </span>
            <button type="button" className="more-btn" style={{ margin: 0 }} aria-label={`Remover ${t.title}`} onClick={() => remove(t)}><Icon name="close" size={16} /></button>
          </div>
          <div className="row gap-8 wrap">
            <button type="button" className="btn btn-dark sm" onClick={() => patch(t, { dueDate: iso }, 'Foi para hoje.')}>Fazer hoje</button>
            <label className="btn btn-soft sm" style={{ position: 'relative' }}>
              Mudar a data
              <input type="date" min={iso} aria-label={`Nova data para ${t.title}`} onChange={(e) => e.target.value && patch(t, { dueDate: e.target.value }, `Reagendada para ${shortDay(e.target.value)}.`)}
                style={{ position: 'absolute', inset: 0, opacity: 0, width: '100%', cursor: 'pointer', fontSize: 'var(--nobi-text-lg)' }} />
            </label>
          </div>
        </div>
      ))}
    </Block>
  );
}

export default function Hoje({ me, workout }) {
  const navigate = useNavigate();
  const { data, error, loading, reload, setData } = useLoad('/metas?view=hoje');
  if (error) return <ErrorNote error={error} onRetry={reload} />;
  if (loading && !data) return <><Skeleton height={160} /><Skeleton height={240} /></>;
  if (!data) return null;
  const setPart = (key) => (fn) => setData((d) => ({ ...d, [key]: typeof fn === 'function' ? fn(d[key]) : fn }));
  const updateGoal = (g) => setData((d) => ({ ...d, routine: d.routine.map((x) => (x.id === g.id ? g : x)) }));
  const removeGoal = (id) => setData((d) => ({ ...d, routine: d.routine.filter((x) => x.id !== id), objectives: d.objectives.filter((x) => x.id !== id) }));
  const goalsForTasks = [...data.routine, ...data.objectives].filter((g, i, a) => a.findIndex((x) => x.id === g.id) === i);
  const todays = data.routine.filter((g) => g.status.activeToday || g.kind === 'weekly');
  const doneCount = todays.filter((g) => g.status.periodDone || g.status.doneToday).length;
  const empty = !data.routine.length && !data.objectives.length;

  if (empty) {
    return (
      <>
        <Block tone="mustard">
          <h2 className="title t-28" style={{ fontWeight: 800 }}>O que vai ser?</h2>
          <p className="t-15">Crie uma meta e ela ganha uma planta e uma sequência só dela. Pode ser pessoal ou com amigos.</p>
          <button type="button" className="btn btn-dark" style={{ alignSelf: 'flex-start' }} onClick={() => navigate('/metas/novo')}>Criar meta</button>
        </Block>
        {workout}
      </>
    );
  }

  return (
    <>
      <Priorities items={data.priorities} setItems={setPart('priorities')} candidates={data.candidates} goals={goalsForTasks} reload={reload} />

      {data.routine.length > 0 && (
        <section aria-label="Rotina" className="stack gap-8">
          <GroupTitle right={`${doneCount} de ${todays.length} hoje`}>Rotina</GroupTitle>
          <div className="list-card">
            {data.routine.map((g) => <RoutineRow key={g.id} goal={g} meId={me.id} onChange={updateGoal} onRemoved={removeGoal} />)}
          </div>
        </section>
      )}

      {workout}

      {data.objectives.length > 0 && (
        <section aria-label="Objetivos" className="stack gap-8">
          <GroupTitle right={`${data.objectives.length} ${data.objectives.length === 1 ? 'aberto' : 'abertos'}`}>Objetivos</GroupTitle>
          {data.objectives.map((o) => <ObjectiveCard key={o.id} o={o} meId={me.id} onRemoved={removeGoal} />)}
        </section>
      )}

      {data.overdue.length > 0 && <Late items={data.overdue} setItems={setPart('overdue')} />}
    </>
  );
}

export { TaskRow };
