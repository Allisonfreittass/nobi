import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import Icon from '../../components/Icon.jsx';
import { Block, Dot, GardenScreen, GroupTitle } from '../../components/Garden.jsx';
import { Chip, ErrorNote, Skeleton } from '../../components/ui.jsx';
import { useLoad, invalidateLoad } from '../../lib/useLoad.js';
import { api } from '../../lib/api.js';
import { NumField, PickRow } from './parts.jsx';

const LENGTHS = [12, 24, 36, 48];
const letter = (i) => String.fromCharCode(65 + i);
const blankExercise = () => ({ name: '', sets: 3, reps: '10', load: '' });
const blankDay = (i) => ({ name: `Treino ${letter(i)}`, exercises: [blankExercise()] });

function ExerciseEditor({ ex, index, total, onChange, onRemove, onMove, canRemove }) {
  const set = (k) => (v) => onChange({ ...ex, [k]: v });
  return (
    <div className="exercise-edit stack gap-8">
      <div className="row between gap-8">
        <span className="t-14 strong muted">Exercício {index + 1}</span>
        <span className="row" style={{ gap: 0 }}>
          {total > 1 && <button type="button" className="icon-btn plain" aria-label="Subir exercício" disabled={index === 0} onClick={() => onMove(-1)}>↑</button>}
          {total > 1 && <button type="button" className="icon-btn plain" aria-label="Descer exercício" disabled={index === total - 1} onClick={() => onMove(1)}>↓</button>}
          {canRemove && <button type="button" className="icon-btn plain" aria-label={`Remover ${ex.name || `exercício ${index + 1}`}`} onClick={onRemove}><Icon name="trash" size={18} /></button>}
        </span>
      </div>
      <input className="input" placeholder={index === 0 ? 'Ex.: Supino reto' : 'Nome do exercício'} value={ex.name} maxLength={60}
        aria-label={`Nome do exercício ${index + 1}`} onChange={(e) => set('name')(e.target.value)} />
      <div className="num-row">
        <NumField label="Séries" value={ex.sets} min={1} max={20} onChange={(v) => set('sets')(v === '' ? '' : Math.max(1, Math.min(20, v)))} />
        <label className="num-field">
          <span className="num-field-label">Reps</span>
          <span className="num-field-box"><input value={ex.reps} maxLength={12} placeholder="8-12" onChange={(e) => set('reps')(e.target.value)} onFocus={(e) => e.target.select()} /></span>
        </label>
        <NumField label="Carga" value={ex.load} step={0.5} decimal suffix="kg" onChange={set('load')} />
      </div>
    </div>
  );
}

export default function NovoTreino() {
  const { id } = useParams();
  const editing = Boolean(id);
  const navigate = useNavigate();
  const { data: existing, error: loadError } = useLoad(editing ? `/treinos/${id}` : null, { skip: !editing });
  const { data: goals } = useLoad('/goals');
  const linkable = (goals || []).filter((g) => g.kind !== 'project' && !g.shared?.tasks?.length && !g.shared?.endsAt)
    .sort((a, b) => (a.category === 'treino' ? -1 : 0) - (b.category === 'treino' ? -1 : 0));

  const [name, setName] = useState('');
  const [total, setTotal] = useState(36);
  const [goalId, setGoalId] = useState(undefined); // undefined = ainda não escolhido
  const [days, setDays] = useState([blankDay(0)]);
  const [active, setActive] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [ready, setReady] = useState(!editing);

  useEffect(() => {
    if (!existing || ready) return;
    setName(existing.name);
    setTotal(existing.totalSessions);
    setGoalId(existing.goal?.id || '');
    setDays(existing.days.map((d) => ({ ...d, exercises: d.exercises.map((e) => ({ ...e, load: e.load || '' })) })));
    setReady(true);
  }, [existing, ready]);

  // Na criação, já liga ao primeiro objetivo de treino (dá para trocar)
  useEffect(() => {
    if (editing || goalId !== undefined || !goals) return;
    setGoalId(linkable.find((g) => g.category === 'treino')?.id || '');
  }, [goals]); // eslint-disable-line react-hooks/exhaustive-deps

  const updateDay = (i, d) => setDays((l) => l.map((x, j) => (j === i ? d : x)));
  const removeDay = (i) => { setDays((l) => l.filter((_, j) => j !== i)); setActive((a) => Math.max(0, Math.min(a, days.length - 2))); };
  const addDay = () => { setDays((l) => [...l, blankDay(l.length)]); setActive(days.length); };
  const moveEx = (i, j, dir) => updateDay(i, { ...days[i], exercises: (() => { const l = [...days[i].exercises]; const [it] = l.splice(j, 1); l.splice(j + dir, 0, it); return l; })() });

  const filled = days.some((d) => d.exercises.some((e) => e.name.trim()));
  const canSubmit = name.trim() && total >= 1 && filled && !busy;

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      const body = {
        name, totalSessions: Number(total), goalId: goalId || null,
        days: days.map((d) => ({
          key: d.key, name: d.name,
          exercises: d.exercises.filter((e) => e.name.trim()).map((e) => ({ ...e, sets: Number(e.sets) || 1, load: Number(e.load) || 0, reps: String(e.reps || '').trim() || '10' })),
        })),
      };
      const plan = await api(editing ? `/treinos/${id}` : '/treinos', { method: editing ? 'PATCH' : 'POST', body });
      invalidateLoad('/treinos', `/treinos/${plan.id}`, '/treinos/historico');
      navigate(`/treinos/${plan.id}`, { replace: true });
    } catch (e) {
      setError(e);
      setBusy(false);
    }
  }

  const leave = () => (window.history.length > 1 ? window.history.back() : navigate('/treinos'));
  const top = { title: editing ? 'Editar treino' : 'Novo treino', onClose: leave, nav: false, plants: [['sprout', 44, 68]] };
  if (loadError) return <GardenScreen {...top}><ErrorNote error={loadError} /></GardenScreen>;
  if (!ready) return <GardenScreen {...top}><Skeleton height={110} /><Skeleton height={240} /></GardenScreen>;

  const step = (d) => setTotal((t) => Math.max(1, Math.min(365, (Number(t) || 1) + d)));

  return (
    <GardenScreen
      {...top}
      foot={(
        <>
          <ErrorNote error={error} />
          <button type="button" className="btn btn-dark tall-btn" disabled={!canSubmit} onClick={submit}>
            {busy ? 'Salvando…' : editing ? 'Salvar treino' : 'Criar treino'}
          </button>
        </>
      )}
    >
      <Block tone="sage" style={{ gap: 4 }}>
        <label className="title-field">
          Nome do treino
          <input value={name} maxLength={60} placeholder="Ex.: Hipertrofia ABC" onChange={(e) => setName(e.target.value)} />
        </label>
      </Block>

      <Block tone="sage" aria-label="Duração do treino">
        <h2 className="t-16 strong">Quantos treinos ele dura</h2>
        <div className="big-step" role="group" aria-label="Quantos treinos">
          <button type="button" className="icon-btn" aria-label="Menos um treino" disabled={Number(total) <= 1} onClick={() => step(-1)}><Icon name="minus" size={22} stroke={2.6} /></button>
          <input type="number" inputMode="numeric" min={1} max={365} value={total} aria-label="Total de treinos"
            onChange={(e) => setTotal(e.target.value === '' ? '' : Math.max(1, Math.min(365, Number(e.target.value))))} onFocus={(e) => e.target.select()} />
          <button type="button" className="icon-btn" aria-label="Mais um treino" disabled={Number(total) >= 365} onClick={() => step(1)}><Icon name="plus" size={22} stroke={2.6} /></button>
        </div>
        <div className="four-chips" role="group" aria-label="Durações comuns">
          {LENGTHS.map((n) => <Chip key={n} on={Number(total) === n} aria-label={`${n} treinos`} onClick={() => setTotal(n)}>{n}</Chip>)}
        </div>
        <p className="t-14" style={{ fontWeight: 500 }}>Conta treinos feitos, não dias. Faltou? Ele espera.</p>
      </Block>

      <section className="stack gap-8" aria-label="Divisões">
        <GroupTitle right={`${days.length} de 7`}>Divisões</GroupTitle>
        <div className="chips day-chips" role="group" aria-label="Escolha a divisão para editar">
          {days.map((d, i) => (
            <button key={d.key || i} type="button" className="chip" aria-pressed={i === active} onClick={() => setActive(i)}>
              <span className="ellipsis">{d.name || `Treino ${letter(i)}`}</span>
              <span className="t-13" aria-label={`${d.exercises.filter((e) => e.name.trim()).length} exercícios`}>{d.exercises.filter((e) => e.name.trim()).length}</span>
            </button>
          ))}
          {days.length < 7 && <button type="button" className="chip" onClick={addDay}><Icon name="plus" size={14} /> Divisão</button>}
        </div>
        {(() => {
          const i = Math.min(active, days.length - 1);
          const d = days[i];
          return (
            <Block tone="card" aria-label={d.name} style={{ gap: 14 }}>
              <div className="row gap-8" style={{ alignItems: 'flex-end' }}>
                <label className="field grow">
                  Nome da divisão
                  <input className="input" value={d.name} maxLength={40} placeholder="Ex.: Peito e tríceps" onChange={(e) => updateDay(i, { ...d, name: e.target.value })} />
                </label>
                {days.length > 1 && <button type="button" className="icon-btn plain" style={{ marginBottom: 4 }} aria-label={`Remover ${d.name}`} onClick={() => removeDay(i)}><Icon name="trash" size={18} /></button>}
              </div>
              {d.exercises.map((ex, j) => (
                <ExerciseEditor key={ex.key || `${i}-${j}`} ex={ex} index={j} total={d.exercises.length} canRemove={d.exercises.length > 1}
                  onChange={(next) => updateDay(i, { ...d, exercises: d.exercises.map((x, k) => (k === j ? next : x)) })}
                  onMove={(dir) => moveEx(i, j, dir)}
                  onRemove={() => updateDay(i, { ...d, exercises: d.exercises.filter((_, k) => k !== j) })} />
              ))}
              {d.exercises.length < 20 && (
                <button type="button" className="btn btn-soft" onClick={() => updateDay(i, { ...d, exercises: [...d.exercises, blankExercise()] })}>
                  <Icon name="plus" size={18} /> Adicionar exercício
                </button>
              )}
            </Block>
          );
        })()}
      </section>

      {linkable.length > 0 && (
        <div className="list-card">
          <PickRow lead={<Dot tone="mustard" icon="target" />} label="Contar na meta" hint="O treino já registra nela" value={goalId || ''}
            options={[['', 'Nenhuma'], ...linkable.map((g) => [g.id, g.title])]} onChange={setGoalId} />
        </div>
      )}
    </GardenScreen>
  );
}
