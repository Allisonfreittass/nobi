import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import Icon from '../../components/Icon.jsx';
import { Block, Dot, GardenScreen, GroupTitle } from '../../components/Garden.jsx';
import { ErrorNote, ProgressBar, Sheet, Skeleton } from '../../components/ui.jsx';
import { useLoad, invalidateLoad } from '../../lib/useLoad.js';
import { api } from '../../lib/api.js';
import { useToast } from '../../lib/toast.jsx';
import { useConfirm } from '../../lib/confirm.jsx';
import { shortDate } from '../../lib/format.js';
import { Delta, LoadChart, NumField, exerciseSlug, kg, kgShort, plannedText, setsText, volume } from './parts.jsx';

/** Melhor carga de um exercício em cada sessão do programa, da mais antiga para a mais nova. */
function loadPoints(plan, slug) {
  return [...plan.sessions].sort((a, b) => (a.date < b.date ? -1 : 1)).flatMap((s) => s.exercises
    .filter((e) => exerciseSlug(e.name) === slug)
    .map((e) => ({ e, sets: e.sets.filter((x) => x.done !== false) }))
    .filter(({ sets }) => sets.length)
    .map(({ sets }) => ({ date: s.date, planId: plan.id, planName: plan.name, sets, bestLoad: Math.max(0, ...sets.filter((x) => x.reps > 0).map((x) => x.load || 0)) })));
}

/** Edita (ou cria) um exercício do plano sem abrir o treino inteiro: séries, reps, carga, ordem. */
function ExerciseSheet({ open, onClose, initial, position, count, onSave, onDelete, onMove }) {
  const [ex, setEx] = useState(initial);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (open) setEx(initial); }, [open, initial]);
  if (!ex) return null;
  const isNew = !initial?.key;
  const set = (k) => (v) => setEx((e) => ({ ...e, [k]: v }));
  const run = async (fn) => { setBusy(true); try { await fn(); } finally { setBusy(false); } };
  return (
    <Sheet open={open} onClose={onClose} title={isNew ? 'Novo exercício' : 'Editar exercício'}>
      <div className="stack gap-14">
        <label className="field">
          Nome
          <input className="input" value={ex.name} maxLength={60} placeholder="Ex.: Supino reto" onChange={(e) => set('name')(e.target.value)} />
        </label>
        <div className="num-row">
          <NumField label="Séries" value={ex.sets} min={1} max={20} onChange={(v) => set('sets')(v === '' ? '' : Math.max(1, Math.min(20, v)))} />
          <label className="num-field">
            <span className="num-field-label">Reps</span>
            <span className="num-field-box"><input value={ex.reps} maxLength={12} placeholder="8-12" onChange={(e) => set('reps')(e.target.value)} onFocus={(e) => e.target.select()} /></span>
          </label>
          <NumField label="Carga" value={ex.load} step={0.5} decimal suffix="kg" onChange={set('load')} />
        </div>
        <p className="t-13 muted">É a carga planejada. No treino do dia, o app sugere o que você fez da última vez.</p>
        {!isNew && count > 1 && (
          <div className="row gap-8">
            <button type="button" className="chip" disabled={busy || position === 0} onClick={() => run(() => onMove(-1))}>↑ Subir</button>
            <button type="button" className="chip" disabled={busy || position === count - 1} onClick={() => run(() => onMove(1))}>↓ Descer</button>
          </div>
        )}
        <button type="button" className="btn btn-dark wide-btn" disabled={busy || !String(ex.name).trim()}
          onClick={() => run(() => onSave({ ...ex, name: String(ex.name).trim(), sets: Number(ex.sets) || 1, load: Number(ex.load) || 0, reps: String(ex.reps || '').trim() || '10' }))}>
          {busy ? 'Salvando…' : isNew ? 'Adicionar' : 'Salvar'}
        </button>
        {!isNew && <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => run(onDelete)}><Icon name="trash" size={17} /> Remover do treino</button>}
      </div>
    </Sheet>
  );
}

export default function Treino() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const confirm = useConfirm();
  const { data: plan, error, reload, setData } = useLoad(`/treinos/${id}`);
  const [menu, setMenu] = useState(false);
  const [openSession, setOpenSession] = useState(null);
  const [tab, setTab] = useState(null);
  const [editing, setEditing] = useState(null); // { dayKey, ex, index }
  const [allSessions, setAllSessions] = useState(false);

  if (error) return <GardenScreen title="Treino" back={() => navigate('/treinos')} nav={false}><ErrorNote error={error} onRetry={reload} /></GardenScreen>;
  if (!plan) return <GardenScreen title="Treino" back={() => navigate('/treinos')} nav={false}><Skeleton height={200} /><Skeleton height={56} /><Skeleton height={220} /></GardenScreen>;

  const archived = Boolean(plan.archivedAt);
  const { completed } = plan.progress;
  const refresh = () => invalidateLoad('/treinos', '/treinos/historico', '/treinos/exercicios');
  const day = plan.days.find((d) => d.key === tab) || plan.days.find((d) => d.key === plan.next?.key) || plan.days[0];

  async function saveDays(days, msg) {
    try {
      const r = await api(`/treinos/${plan.id}`, { method: 'PATCH', body: { days } });
      setData((p) => ({ ...p, ...r }));
      refresh();
      if (msg) toast(msg);
      return true;
    } catch (e) { toast(e.message); return false; }
  }
  const withDay = (fn) => plan.days.map((d) => (d.key === editing.dayKey ? { ...d, exercises: fn(d.exercises) } : d));
  async function saveExercise(ex) {
    const days = withDay((list) => (ex.key ? list.map((e) => (e.key === ex.key ? ex : e)) : [...list, ex]));
    if (await saveDays(days, ex.key ? 'Exercício atualizado.' : 'Exercício adicionado.')) setEditing(null);
  }
  async function deleteExercise() {
    const others = plan.days.reduce((n, d) => n + d.exercises.length, 0);
    if (others <= 1) { toast('O treino precisa de pelo menos um exercício.'); return; }
    if (!(await confirm({ title: `Remover “${editing.ex.name}”?`, message: 'Sai do plano. O que você já registrou dele continua no histórico.', confirmLabel: 'Remover', danger: true }))) return;
    if (await saveDays(withDay((list) => list.filter((e) => e.key !== editing.ex.key)), 'Exercício removido.')) setEditing(null);
  }
  async function moveExercise(dir) {
    const i = editing.index;
    const days = withDay((list) => { const next = [...list]; const [it] = next.splice(i, 1); next.splice(i + dir, 0, it); return next; });
    if (await saveDays(days)) setEditing((e) => ({ ...e, index: i + dir }));
  }

  async function archive() {
    setMenu(false);
    try {
      await api(`/treinos/${plan.id}/${archived ? 'restaurar' : 'arquivar'}`, { method: 'POST' });
      refresh();
      setData((p) => ({ ...p, archivedAt: archived ? null : new Date().toISOString() }));
      toast(archived ? 'Treino de volta aos ativos.' : `“${plan.name}” foi para o histórico.`);
    } catch (e) { toast(e.message); }
  }
  async function destroy() {
    setMenu(false);
    if (!(await confirm({ title: `Excluir “${plan.name}” de vez?`, message: 'Apaga o programa e todas as sessões com as cargas. Os registros na meta continuam. Não dá para desfazer.', confirmLabel: 'Excluir de vez', danger: true }))) return;
    try {
      await api(`/treinos/${plan.id}`, { method: 'DELETE' });
      refresh();
      navigate('/treinos', { replace: true });
      toast('Treino excluído.');
    } catch (e) { toast(e.message); }
  }
  async function removeSession(s) {
    if (!(await confirm({ title: `Apagar o treino de ${shortDate(s.date)}?`, message: 'As cargas desse dia saem do histórico e o progresso volta um treino. O registro na meta continua.', confirmLabel: 'Apagar', danger: true }))) return;
    try {
      await api(`/treinos/${plan.id}/sessoes/${s.id}`, { method: 'DELETE' });
      refresh();
      setOpenSession(null);
      reload();
    } catch (e) { toast(e.message); }
  }

  const evolution = plan.summary.exercises.filter((e) => e.sessions > 1).slice(0, 5);
  const top = evolution[0];
  const points = top ? loadPoints(plan, top.slug) : [];
  const sessions = allSessions ? plan.sessions : plan.sessions.slice(0, 5);
  const status = archived ? 'Arquivado' : completed ? 'Concluído' : plan.todaySessionId ? 'Feito hoje' : 'Em andamento';
  const pct = Math.round(plan.progress.pct * 100);

  return (
    <GardenScreen
      title={plan.name}
      titleSize={plan.name.length > 22 ? 'sm' : 'md'}
      eyebrow={status}
      back={() => navigate(archived ? '/treinos/historico?aba=programas' : '/treinos')}
      nav={false}
      pose={completed || plan.todaySessionId ? 'happy' : 'still'}
      poseSize={150}
      actions={<button type="button" className="icon-btn" aria-label="Opções do treino" onClick={() => setMenu(true)}><Icon name="more" /></button>}
    >
      <Block tone="sage" aria-label="Progresso">
        <p className="row gap-10" style={{ alignItems: 'flex-end' }}>
          <span className="big-num">{plan.progress.done}</span>
          <span className="title t-20" style={{ fontWeight: 800 }}>de {plan.progress.total}<br />{plan.progress.total === 1 ? 'treino' : 'treinos'}</span>
        </p>
        <ProgressBar value={plan.progress.pct} height={10} label="Progresso do treino" />
        <div className="row between gap-12 wrap t-14 strong">
          <span>{pct}% concluído</span>
          {plan.summary.volume >= 1000 && <span>{Math.round(plan.summary.volume / 1000).toLocaleString('pt-BR')} t levantadas</span>}
        </div>
        <p className="t-14 anywhere">Desde {shortDate(plan.startedAt)}{plan.goal ? ` · conta em “${plan.goal.title}”` : ''}</p>
      </Block>

      {!archived && completed && (
        <Block tone="mustard">
          <h2 className="title t-22" style={{ fontWeight: 800 }}>Você fechou {plan.totalSessions === 1 ? 'o treino' : `os ${plan.totalSessions} treinos`}!</h2>
          <p className="t-15">Arquive para guardar as cargas no histórico e comparar com o próximo programa. Se quiser continuar, aumente o total em Editar.</p>
          <button type="button" className="btn btn-dark" style={{ alignSelf: 'flex-start' }} onClick={archive}>Arquivar no histórico</button>
        </Block>
      )}

      <section className="stack gap-8" aria-label="Divisões">
        <GroupTitle right={archived ? null : 'toque para editar'}>{plan.days.length > 1 ? 'Divisões' : day.name}</GroupTitle>
        {plan.days.length > 1 && (
          <div className="chips day-chips" role="group" aria-label="Divisões do treino">
            {plan.days.map((d) => {
              const isNext = plan.next?.key === d.key && !archived && !completed;
              return (
                <button key={d.key} type="button" className="chip" aria-pressed={d.key === day.key} onClick={() => setTab(d.key)}>
                  <span className="ellipsis">{d.name}</span>
                  {isNext && <span className="next-dot" title={plan.todaySessionId ? 'hoje' : 'próximo'}><span className="sr-only">{plan.todaySessionId ? 'hoje' : 'próximo'}</span></span>}
                </button>
              );
            })}
          </div>
        )}
        <div className="list-card" role="group" aria-label={day.name}>
          {day.exercises.map((ex, i) => (
            <button key={ex.key} type="button" className="list-row" disabled={archived} onClick={() => setEditing({ dayKey: day.key, ex, index: i })}>
              <Dot tone="sage"><span className="num t-18">{i + 1}</span></Dot>
              <span className="grow stack" style={{ gap: 1, minWidth: 0 }}>
                <span className="t-16 anywhere" style={{ fontWeight: 600, lineHeight: 1.25 }}>{ex.name}</span>
                <span className="t-14 muted">{plannedText(ex)}</span>
              </span>
              {!archived && <Icon name="chevron" size={20} className="muted" />}
            </button>
          ))}
          {!archived && day.exercises.length < 20 && (
            <button type="button" className="list-row" onClick={() => setEditing({ dayKey: day.key, ex: { name: '', sets: 3, reps: '10', load: '' }, index: day.exercises.length })}>
              <Dot icon="plus" />
              <span className="t-16" style={{ fontWeight: 600 }}>Adicionar exercício</span>
            </button>
          )}
          {archived && !day.exercises.length && <p className="t-15 muted" style={{ padding: '9px 0' }}>Sem exercícios nesta divisão.</p>}
        </div>
      </section>

      {!archived && !completed && (plan.todaySessionId ? (
        <button type="button" className="btn btn-outline wide-btn tall-btn" onClick={() => navigate(`/treinos/${plan.id}/sessao`)}><Icon name="check" size={18} /> Feito hoje, ajustar</button>
      ) : plan.next && (
        <button type="button" className="btn btn-dark wide-btn tall-btn cta-ellipsis" onClick={() => navigate(`/treinos/${plan.id}/sessao?dia=${day.key}`)}>
          <Icon name="dumbbell" size={20} /> <span className="ellipsis">Treinar {day.name}</span>
        </button>
      ))}

      {top && (
        <section className="stack gap-8" aria-label="Evolução das cargas">
          <GroupTitle right={<Link to="/treinos/historico?aba=exercicios" className="text-link">Ver tudo</Link>}>Evolução das cargas</GroupTitle>
          {points.length > 1 && (
            <Block tone="mustard">
              <div className="row between gap-12" style={{ alignItems: 'baseline' }}>
                <h3 className="title t-20 anywhere" style={{ fontWeight: 800 }}><Link to={`/treinos/historico?aba=exercicios&ex=${top.slug}`}>{top.name}</Link></h3>
                <Delta big from={top.firstLoad} to={top.bestLoad} />
              </div>
              <LoadChart points={points} height={130} />
              <p className="t-14" style={{ fontWeight: 500 }}>{points.length} treinos, {top.firstLoad === top.bestLoad ? `melhor carga: ${kg(top.bestLoad)}` : `de ${kgShort(top.firstLoad)} a ${kgShort(top.bestLoad)} kg`}</p>
            </Block>
          )}
          {evolution.length > (points.length > 1 ? 1 : 0) && (
            <div className="list-card">
              {evolution.slice(points.length > 1 ? 1 : 0).map((e) => (
                <Link key={e.slug} to={`/treinos/historico?aba=exercicios&ex=${e.slug}`} className="list-row">
                  <span className="grow stack" style={{ gap: 1, minWidth: 0 }}>
                    <span className="t-16 anywhere" style={{ fontWeight: 600, lineHeight: 1.25 }}>{e.name}</span>
                    <span className="t-14 muted">{kg(e.firstLoad)} → {kg(e.bestLoad)}</span>
                  </span>
                  <Delta from={e.firstLoad} to={e.bestLoad} />
                  <Icon name="chevron" size={20} className="muted" />
                </Link>
              ))}
            </div>
          )}
        </section>
      )}

      <section className="stack gap-8" aria-label="Sessões">
        <GroupTitle right={plan.sessions.length > 0 ? `${plan.sessions.length} no total` : null}>Sessões</GroupTitle>
        {plan.sessions.length === 0 ? (
          <p className="area-hint">Nenhum treino feito ainda. O primeiro é o mais importante.</p>
        ) : (
          <div className="list-card">
            {sessions.map((s) => (
              <button key={s.id} type="button" className="list-row" onClick={() => setOpenSession(s)}>
                <span className="grow stack" style={{ gap: 1, minWidth: 0 }}>
                  <span className="t-16 anywhere" style={{ fontWeight: 600, lineHeight: 1.25 }}>{shortDate(s.date)} · {s.dayName || 'Treino'}</span>
                  <span className="t-14 muted">{volume(s.volume)}{s.minutes ? ` · ${s.minutes} min` : ''}</span>
                </span>
                <Icon name="chevron" size={20} className="muted" />
              </button>
            ))}
            {plan.sessions.length > 5 && (
              <button type="button" className="list-row" aria-expanded={allSessions} onClick={() => setAllSessions((v) => !v)}>
                <span className="t-15 strong grow" style={{ textAlign: 'center' }}>{allSessions ? 'Mostrar menos' : `Ver todas (${plan.sessions.length})`}</span>
              </button>
            )}
          </div>
        )}
      </section>

      <ExerciseSheet open={Boolean(editing)} onClose={() => setEditing(null)} initial={editing?.ex}
        position={editing?.index} count={plan.days.find((d) => d.key === editing?.dayKey)?.exercises.length || 0}
        onSave={saveExercise} onDelete={deleteExercise} onMove={moveExercise} />

      <Sheet open={menu} onClose={() => setMenu(false)} title="Opções do treino">
        <div className="list-card">
          {!archived && <button type="button" className="list-row" onClick={() => { setMenu(false); navigate(`/treinos/${plan.id}/editar`); }}><Icon name="edit" size={20} /> <span className="grow t-15 strong">Editar nome, duração e divisões</span></button>}
          <button type="button" className="list-row" onClick={archive}><Icon name={archived ? 'sprout' : 'download'} size={20} /> <span className="grow t-15 strong">{archived ? 'Restaurar aos ativos' : 'Arquivar no histórico'}</span></button>
          <button type="button" className="list-row danger-row" onClick={destroy}><Icon name="trash" size={20} /> <span className="grow t-15 strong">Excluir de vez</span></button>
        </div>
      </Sheet>

      <Sheet open={Boolean(openSession)} onClose={() => setOpenSession(null)} title={openSession ? shortDate(openSession.date) : ''}>
        {openSession && (
          <div className="stack gap-12">
            <p className="t-14 secondary">{openSession.dayName} · {volume(openSession.volume)}{openSession.minutes ? ` · ${openSession.minutes} min` : ''}</p>
            <div className="list-card">
              {openSession.exercises.map((e, i) => (
                <div key={i} className="list-row" style={{ alignItems: 'flex-start' }}>
                  <span className="grow stack" style={{ gap: 2, minWidth: 0 }}>
                    <span className="t-15 strong" style={{ overflowWrap: 'anywhere' }}>{e.name}</span>
                    <span className="t-13 secondary">{setsText(e.sets)}</span>
                  </span>
                </div>
              ))}
            </div>
            {openSession.note && <p className="t-14 secondary">“{openSession.note}”</p>}
            {!archived && <button type="button" className="btn btn-ghost" onClick={() => removeSession(openSession)}><Icon name="trash" size={17} /> Apagar este treino</button>}
          </div>
        )}
      </Sheet>
    </GardenScreen>
  );
}
