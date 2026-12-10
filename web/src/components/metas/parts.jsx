// Peças da aba Metas (DESIGN.md 8.1): linha de tarefa, card de objetivo com ritmo, linha da rotina.
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Icon from '../Icon.jsx';
import { Block, PlantTile, plantOfStreak } from '../Garden.jsx';
import GoalActions from '../GoalActions.jsx';
import { actionFor, valueLine } from '../GoalCard.jsx';
import { api } from '../../lib/api.js';
import { useToast } from '../../lib/toast.jsx';
import { useCheckin } from '../../lib/useCheckin.js';
import { useOpenAchievement } from '../../lib/session.jsx';
import { afterCheckin, invalidateLoad } from '../../lib/useLoad.js';
import { goalColor, goalTone, unitWord } from '../../lib/format.js';

const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
export const shortDay = (iso) => (iso ? `${Number(iso.slice(8, 10))} ${MONTHS[Number(iso.slice(5, 7)) - 1]}` : '');

/** Concluir/desfazer uma tarefa. Marco concluído abre a Conquista. */
export function useTaskToggle(onChange) {
  const toast = useToast();
  const openAchievement = useOpenAchievement();
  return async (task) => {
    const next = { ...task, done: !task.done };
    onChange?.(next);
    try {
      const r = await api(`/tasks/${task.id}`, { method: 'PATCH', body: { done: next.done } });
      if (r.goal) afterCheckin(r.goal);
      invalidateLoad('/metas?view=semana', '/metas?view=mes', '/metas?view=concluidas');
      if (r.celebration) openAchievement({ celebration: r.celebration });
      return r;
    } catch (e) {
      onChange?.(task);
      toast(e.message);
      return null;
    }
  };
}

export function CheckCircle({ done, onClick, label, light = false, color }) {
  const [bump, setBump] = useState(false);
  const click = () => {
    if (!done) { setBump(true); setTimeout(() => setBump(false), 450); }
    onClick();
  };
  // light: dentro de bloco de cor (tinta); color: cor do objetivo, sempre com o visto em tinta
  const ring = light ? '#141218' : 'var(--nobi-toggle-off)';
  const fill = light ? '#141218' : color || 'var(--nobi-control-on)';
  return (
    <button type="button" className={`check-circle ${bump ? 'nobi-bump' : ''}`} aria-pressed={done} aria-label={label} onClick={click}
      style={{ background: done ? fill : 'transparent', boxShadow: done ? 'none' : `inset 0 0 0 2px ${ring}`, color: color && !light ? '#141218' : '#FFFFFF' }}>
      {done && <Icon name="check" size={16} stroke={2.8} />}
    </button>
  );
}

/** Linha de tarefa com check, objetivo e data. */
export function TaskRow({ task, onChange, extra, showGoal = true }) {
  const toggle = useTaskToggle(onChange);
  const g = task.goal;
  return (
    <div className="task-row">
      <CheckCircle done={task.done} onClick={() => toggle(task)} label={`${task.done ? 'Desfazer' : 'Concluir'} ${task.title}`} color={g ? goalColor(g.color) : undefined} />
      <div className="grow stack" style={{ gap: 1, minWidth: 0 }}>
        <span className="t-15" style={{ fontWeight: 500, textDecoration: task.done ? 'line-through' : 'none', color: task.done ? 'var(--nobi-text-muted)' : undefined }}>
          {task.isMilestone && <Icon name="flag" size={14} style={{ marginRight: 4, verticalAlign: '-2px' }} />}
          {task.title}
        </span>
        {(showGoal && g) || task.dueDate ? (
          <span className="row gap-6 t-12 muted ellipsis">
            {showGoal && g && <><span style={{ width: 8, height: 8, borderRadius: 3, background: goalColor(g.color), flexShrink: 0 }} />{g.title}</>}
            {task.dueDate && <span>{showGoal && g ? '· ' : ''}{shortDay(task.dueDate)}</span>}
          </span>
        ) : null}
      </div>
      {extra}
    </div>
  );
}

/** Bloco de objetivo com % concluído, dias restantes e marcador de ritmo (nunca "atrasado"). */
export function ObjectiveCard({ o, meId, onRemoved }) {
  const [menu, setMenu] = useState(false);
  const { pace } = o;
  const left = pace?.daysLeft;
  const rhythm = pace?.pacePct != null ? (pace.onPace ? 'No ritmo.' : `Um pouco atrás do ritmo, ${pace.gap} pontos.`) : '';
  const time = left == null ? 'Sem prazo.' : left > 0 ? `${left === 1 ? 'Falta 1 dia' : `Faltam ${left} dias`}.` : left === 0 ? 'Vence hoje.' : 'O prazo passou, sem pressa.';
  return (
    <Block tone={goalTone(o.color)} as="article" aria-label={o.title}>
      <div className="row gap-8" style={{ alignItems: 'flex-start' }}>
        <Link to={`/metas/${o.id}`} className="title t-22 grow" style={{ fontWeight: 800 }}>{o.title}</Link>
        <span className="num t-22">{o.pct}%</span>
        {meId && <button type="button" className="more-btn" aria-label={`Opções de ${o.title}`} onClick={() => setMenu(true)}><Icon name="more" size={20} /></button>}
      </div>
      <div className="pace-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={o.pct} aria-label={`Progresso de ${o.title}`}>
        <span className="pace-fill" style={{ width: `${o.pct}%` }} />
        {pace?.pacePct != null && <span className="pace-mark" style={{ left: `${pace.pacePct}%` }} title={`Ritmo esperado hoje: ${pace.pacePct}%`} />}
      </div>
      <span className="t-14" style={{ fontWeight: 500 }}>{rhythm} {time}{o.total ? ` ${o.done} de ${o.total} etapas.` : ''}</span>
      {o.nextStep && <span className="t-14 muted">Próxima etapa: {o.nextStep}</span>}
      {menu && <GoalActions goal={o} meId={meId} open onClose={() => setMenu(false)} onRemoved={onRemoved} />}
    </Block>
  );
}

/** Linha da rotina: a planta do hábito, a sequência e o botão de registrar. */
export function RoutineRow({ goal, meId, onChange, onRemoved }) {
  const toast = useToast();
  const navigate = useNavigate();
  const { checkin, undo } = useCheckin(onChange);
  const [busy, setBusy] = useState(false);
  const [menu, setMenu] = useState(false);
  const g = { ...goal, meId };
  const act = actionFor(g);
  const [value] = valueLine(g);
  const doneToday = g.status.periodDone || g.status.doneToday;
  const rest = !g.status.activeToday && g.kind !== 'weekly';
  const n = g.streak.current;
  const line = [
    n > 0 && `${n} ${unitWord(g.streak.unit, n)} ${g.streak.unit === 'weeks' ? (n === 1 ? 'seguida' : 'seguidas') : n === 1 ? 'seguido' : 'seguidos'}`,
    rest ? 'dia de descanso' : (g.kind !== 'daily' || !n) && value,
    g.scheduleTime,
  ].filter(Boolean).join(' · ');

  async function run() {
    if (act.kind === 'link') return navigate(act.to);
    if (act.done && g.kind === 'count') return undefined;
    setBusy(true);
    try {
      if (act.kind === 'undo') await undo(goal);
      else await checkin({ ...goal, meId }, act.body);
    } catch (e) { toast(e.message); } finally { setBusy(false); }
    return undefined;
  }

  return (
    <div className="list-row" style={{ opacity: rest ? 0.7 : 1 }}>
      <PlantTile tone={goalTone(goal.color)} kind={plantOfStreak(g.streak)} />
      <Link to={`/metas/${g.id}`} className="grow stack" style={{ gap: 1, minWidth: 0 }}>
        <span className="t-16" style={{ fontWeight: 600, lineHeight: 1.25 }}>{g.title}</span>
        <span className="t-14 muted">{line}</span>
      </Link>
      <button type="button" className={`log-btn ${doneToday ? 'done' : ''}`} aria-pressed={act.kind === 'undo' ? true : undefined} aria-label={`${act.label}: ${g.title}`} onClick={run} disabled={busy}>
        <Icon name={doneToday ? 'check' : act.kind === 'link' ? 'chevron' : 'plus'} size={20} stroke={doneToday ? 3 : 2.6} />
      </button>
      <button type="button" className="more-btn" aria-label={`Opções de ${g.title}`} onClick={() => setMenu(true)}><Icon name="more" size={18} /></button>
      {menu && <GoalActions goal={goal} meId={meId} open onClose={() => setMenu(false)} onRemoved={onRemoved} onChanged={onChange} />}
    </div>
  );
}
