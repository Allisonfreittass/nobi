import { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import Icon from '../components/Icon.jsx';
import { Block, Dot, GardenScreen, GroupTitle } from '../components/Garden.jsx';
import { ColorPicker, DayPicker } from '../components/GoalActions.jsx';
import { Avatar, Chip, ErrorNote, Segmented, SelectRow } from '../components/ui.jsx';
import { useLoad, invalidateLoad } from '../lib/useLoad.js';
import { api } from '../lib/api.js';
import { CATEGORIES, CATEGORY_ORDER, firstName, goalColor, goalTone } from '../lib/format.js';

const TYPES = [
  { id: 'daily', label: 'Hábito', icon: 'flame', desc: 'Todo dia ou nos dias que escolher' },
  { id: 'weekly', label: 'Semanal', icon: 'calendar', desc: 'Algumas vezes por semana' },
  { id: 'count', label: 'Contagem', icon: 'drop', desc: 'Vai somando ao longo do dia' },
  { id: 'project', label: 'Projeto', icon: 'flag', desc: 'Com prazo e etapas' },
];
const DURATIONS = [['0', 'Sem prazo'], ['7', '7 dias'], ['30', '30 dias'], ['84', 'Temporada']];
const DEFAULT_COLOR = { treino: '#FF5B2E', leitura: '#6C4DFF', estudo: '#2E9C6A', habito: '#3B82C4', objetivo: '#E0457B', projeto: '#141218' };

/** Número grande entre menos e mais. */
function BigStep({ value, onChange, min = 1, max = 999, step = 1, label, unit = '' }) {
  return (
    <div className="big-step" role="group" aria-label={label}>
      <button type="button" className="icon-btn" aria-label={`Menos ${step}${unit && ` ${unit}`}`} disabled={value <= min} onClick={() => onChange(Math.max(min, value - step))}><Icon name="minus" size={22} stroke={2.6} /></button>
      <span className="num" aria-live="polite">{value}</span>
      <button type="button" className="icon-btn" aria-label={`Mais ${step}${unit && ` ${unit}`}`} disabled={value >= max} onClick={() => onChange(Math.min(max, value + step))}><Icon name="plus" size={22} stroke={2.6} /></button>
    </div>
  );
}

/** Checklist do desafio: tarefas do dia, cada uma com pontos (na Disputa). */
function ChecklistEditor({ tasks, setTasks, showPoints }) {
  const [focusLast, setFocusLast] = useState(false);
  const set = (i, patch) => setTasks((l) => l.map((t, j) => (j === i ? { ...t, ...patch } : t)));
  const add = () => { setTasks((l) => [...l, { label: '', pts: 10 }]); setFocusLast(true); };
  return (
    <div className="stack gap-12">
      {tasks.map((t, i) => (
        <div key={i} className="stack gap-6">
          <div className="row gap-8">
            <label className="grow"><span className="sr-only">Tarefa {i + 1}</span>
              <input className="input" value={t.label} maxLength={60} placeholder={['Ler 20 minutos', 'Treinar', 'Dormir antes das 23h'][i] || `Tarefa ${i + 1}`}
                autoFocus={focusLast && i === tasks.length - 1} onChange={(e) => set(i, { label: e.target.value })} />
            </label>
            <button type="button" className="icon-btn plain" aria-label={`Remover tarefa ${i + 1}`} onClick={() => setTasks((l) => l.filter((_, j) => j !== i))}><Icon name="close" /></button>
          </div>
          {showPoints && (
            <div className="row between" role="group" aria-label={`Pontos da tarefa ${i + 1}`}>
              <span className="t-14 muted">Vale no ranking</span>
              <div className="row gap-4">
                <button type="button" className="icon-btn plain" aria-label="Menos pontos" disabled={t.pts <= 5} onClick={() => set(i, { pts: Math.max(5, t.pts - 5) })}><Icon name="minus" size={16} /></button>
                <span className="num t-15" style={{ minWidth: 52, textAlign: 'center' }} aria-live="polite">{t.pts} pts</span>
                <button type="button" className="icon-btn plain" aria-label="Mais pontos" disabled={t.pts >= 50} onClick={() => set(i, { pts: Math.min(50, t.pts + 5) })}><Icon name="plus" size={16} /></button>
              </div>
            </div>
          )}
        </div>
      ))}
      {tasks.length < 8 && (
        <button type="button" className="btn btn-soft" onClick={add}><Icon name="plus" size={16} /> {tasks.length ? 'Adicionar tarefa' : 'Criar checklist'}</button>
      )}
    </div>
  );
}

export default function NewGoal() {
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();
  // Dois passos na mesma tela. O segundo ganha uma entrada no histórico, para o voltar do celular
  // cair no primeiro sem perder o que foi preenchido. Recarregou a página: recomeça do primeiro.
  const [started, setStarted] = useState(false);
  const step = started && location.state?.newGoalStep === 2 ? 2 : 1;
  useEffect(() => { window.scrollTo(0, 0); }, [step]);
  const { data: home } = useLoad('/home');
  const friends = home?.ring || [];
  const startCat = CATEGORIES[params.get('categoria')] ? params.get('categoria') : 'habito';

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState(startCat);
  const [kind, setKind] = useState(startCat === 'projeto' ? 'project' : 'daily');
  const [color, setColor] = useState(DEFAULT_COLOR[startCat]);
  const [days, setDays] = useState([1, 2, 3, 4, 5, 6, 0]);
  const [amount, setAmount] = useState(4);
  const [unit, setUnit] = useState('');
  const [minutes, setMinutes] = useState(0);
  const [deadline, setDeadline] = useState('');
  const [steps, setSteps] = useState([{ title: '', isMilestone: false }]);
  const [scheduleTime, setScheduleTime] = useState('');
  const [mode, setMode] = useState(params.get('amigos') ? 'amigos' : 'pessoal');
  const [style, setStyle] = useState('together');
  const [duration, setDuration] = useState(params.get('amigos') ? '30' : '0');
  const [picked, setPicked] = useState([]);
  const [checklist, setChecklist] = useState([]);
  const [description, setDescription] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  // Aberto a partir do clube ("Criar desafio do clube"): desafio para os membros, sem convite
  const clubSlug = params.get('clube');
  const [club, setClub] = useState(null);
  useEffect(() => {
    if (!clubSlug) return;
    api(`/clubs/${encodeURIComponent(clubSlug)}`).then((c) => {
      if (!c.canModerate) return;
      setClub(c);
      setMode('amigos');
      setStyle('versus');
      setDuration('30');
      setCategory(c.category === 'projeto' ? 'objetivo' : c.category);
      setColor(DEFAULT_COLOR[c.category] || color);
    }).catch(() => {});
  }, [clubSlug]); // eslint-disable-line react-hooks/exhaustive-deps

  const withFriends = mode === 'amigos';
  const isChallenge = withFriends && duration !== '0';
  const tasksFilled = checklist.filter((t) => t.label.trim().length >= 2);
  const usesChecklist = isChallenge && kind === 'daily' && tasksFilled.length > 0;
  const pickCategory = (c) => {
    setCategory(c);
    if (Object.values(DEFAULT_COLOR).includes(color)) setColor(DEFAULT_COLOR[c]);
    if (c === 'projeto') setKind('project');
    else if (kind === 'project') setKind('daily');
  };
  const pickKind = (k) => {
    setKind(k);
    if (k === 'weekly') { setAmount(4); setUnit(category === 'treino' ? 'treinos' : 'vezes'); }
    if (k === 'count') { setAmount(8); setUnit(category === 'habito' ? 'copos' : ''); }
    if (k === 'project') setCategory('projeto');
  };
  const flip = (d) => setDays((list) => (list.includes(d) ? list.filter((x) => x !== d) : [...list, d]));

  const hint = useMemo(() => {
    if (withFriends) return style === 'together'
      ? 'Você vê quem já fez hoje. A sequência do grupo vale quando metade ou mais marca: ninguém é punido por uma pessoa.'
      : 'Você vê quem já fez hoje. Pontos zeram toda semana, no domingo.';
    if (kind === 'project') return 'Conta os dias em que você avança no projeto.';
    if (kind === 'weekly') return `${amount} por semana · conta em semanas`;
    return `${days.length} ${days.length === 1 ? 'dia' : 'dias'} por semana · conta em dias · descanso não quebra`;
  }, [withFriends, style, kind, amount, days]);

  const checklistOk = !usesChecklist || tasksFilled.length >= 2;
  const cta = club ? 'Criar desafio do clube'
    : withFriends ? (picked.length ? `Criar e convidar ${picked.length}` : 'Escolha pelo menos 1 amigo') : 'Plantar meta';
  const canSubmit = title.trim() && days.length && (!withFriends || club || picked.length) && checklistOk;

  const close = () => (window.history.length > 1 ? window.history.back() : navigate('/metas'));
  function next() {
    if (!title.trim()) return;
    setStarted(true);
    navigate(`${location.pathname}${location.search}`, { state: { ...location.state, newGoalStep: 2 } });
  }
  /** Sai do formulário sem deixar o passo 1 vazio no histórico. */
  function finish(to, state) {
    window.addEventListener('popstate', () => navigate(to, { replace: true, state }), { once: true });
    window.history.back();
  }

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      const target = kind === 'daily'
        ? (minutes > 0 ? { amount: minutes, unit: 'min' } : { amount: 1, unit: '' })
        : kind === 'project' ? { amount: 1, unit: '' } : { amount, unit: unit.trim() };
      const body = {
        title, category, kind, color, target, activeDays: days,
        dueAt: deadline || undefined,
        scheduleTime: kind !== 'project' && scheduleTime ? scheduleTime : undefined,
        tasks: kind === 'project' ? steps.filter((t) => t.title.trim()) : undefined,
        shared: withFriends ? {
          mode: style, invite: club ? [] : picked, durationDays: Number(duration),
          tasks: usesChecklist ? tasksFilled.map((t) => ({ label: t.label.trim(), pts: style === 'versus' ? t.pts : 10 })) : undefined,
          clubSlug: club?.slug, description: isChallenge ? description.trim() || undefined : undefined,
        } : undefined,
      };
      const g = await api('/goals', { method: 'POST', body });
      invalidateLoad('/goals', '/home');
      if (g.shared) finish(g.shared.endsAt ? `/desafios/${g.id}` : '/metas');
      else finish(`/comecou/${g.id}`, { goal: g }); // tela "Plantada."
    } catch (e) {
      setError(e);
      setBusy(false);
    }
  }

  const tone = goalTone(color);
  const restsWeekend = !days.includes(6) && !days.includes(0);

  if (step === 1) {
    return (
      <GardenScreen
        key="passo-1"
        title={club ? 'Desafio do clube' : 'O que vai ser?'}
        eyebrow="1 de 2"
        onClose={close}
        nav={false}
        pose="wave"
        poseSize={130}
        foot={<button type="button" className="btn btn-dark tall-btn" disabled={!title.trim()} onClick={next}>Continuar</button>}
      >
        {club && <p className="area-hint">Para os membros de <strong>{club.name}</strong>. Quem é do clube entra pela aba Desafios, sem precisar de convite.</p>}
        {params.get('primeiro') && <p className="area-hint">Que bom ter você aqui. Comece com uma meta: cada uma tem a sua própria sequência.</p>}

        <Block tone={tone} style={{ gap: 6 }}>
          <label className="title-field">
            {club ? 'Nome do desafio' : 'Nome da meta'}
            <input value={title} maxLength={80} placeholder="Ex.: Ler antes de dormir" autoFocus enterKeyHint="next"
              onChange={(e) => setTitle(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); next(); } }} />
          </label>
          <span className="t-14" style={{ fontWeight: 500 }}>Escreva do seu jeito.</span>
        </Block>

        <section className="stack gap-8" aria-label="Como ela funciona">
          <GroupTitle>Como {club ? 'ele' : 'ela'} funciona</GroupTitle>
          <div className="type-grid" role="group" aria-label="Tipo">
            {TYPES.map((t) => (
              <button key={t.id} type="button" className="type-card" aria-pressed={kind === t.id} onClick={() => pickKind(t.id)}>
                <Icon name={t.icon} size={24} stroke={2.2} />
                <span className="title t-20" style={{ fontWeight: 800 }}>{t.label}</span>
                <span className="t-14 type-desc">{t.desc}</span>
              </button>
            ))}
          </div>
        </section>

        <section className="stack gap-8" aria-label="Categoria">
          <GroupTitle>Categoria</GroupTitle>
          <div className="row gap-8 wrap" role="group" aria-label="Categoria">
            {CATEGORY_ORDER.map((c) => (
              <Chip key={c} on={category === c} onClick={() => pickCategory(c)}>
                <span className="tone-dot" style={{ background: goalColor(CATEGORIES[c].color) }} aria-hidden="true" />{CATEGORIES[c].label}
              </Chip>
            ))}
          </div>
        </section>

        <section className="stack gap-8" aria-label="Cor do bloco">
          <GroupTitle>Cor do bloco</GroupTitle>
          <div style={{ padding: '4px 12px' }}><ColorPicker value={color} onChange={setColor} /></div>
        </section>
      </GardenScreen>
    );
  }

  return (
    <GardenScreen
      key="passo-2"
      title={title.trim()}
      titleSize={title.trim().length > 20 ? 'sm' : 'md'}
      eyebrow="2 de 2"
      back={() => window.history.back()}
      nav={false}
      pose="read"
      poseSize={150}
      foot={(
        <>
          <ErrorNote error={error} />
          <button type="button" className="btn btn-dark tall-btn" disabled={!canSubmit || busy} onClick={submit}>{busy ? 'Criando…' : cta}</button>
        </>
      )}
    >
      {kind === 'daily' && !usesChecklist && (
        <Block tone={tone} aria-label="Quanto por dia" style={{ gap: 14 }}>
          <h2 className="t-16 strong">Quanto por dia</h2>
          {minutes > 0 && <BigStep value={minutes} onChange={setMinutes} min={5} max={995} step={5} unit="minutos" label="Minutos por dia" />}
          <div className="row gap-8" role="group" aria-label="Como contar">
            <Chip on={minutes === 0} onClick={() => setMinutes(0)}>só marcar</Chip>
            <Chip on={minutes > 0} onClick={() => setMinutes((m) => m || 20)}>minutos</Chip>
          </div>
          <p className="t-14">{minutes ? `Conta quando somar ${minutes} min no dia.` : 'Um toque por dia e pronto.'}</p>
        </Block>
      )}
      {(kind === 'weekly' || kind === 'count') && (
        <Block tone={tone} aria-label={kind === 'weekly' ? 'Quantas vezes por semana' : 'Quanto por dia'} style={{ gap: 14 }}>
          <h2 className="t-16 strong">{kind === 'weekly' ? 'Quantas vezes por semana' : 'Quanto por dia'}</h2>
          <BigStep value={amount} onChange={setAmount} max={kind === 'weekly' ? 14 : 999} label="Quantidade" />
          <label className="field">
            Unidade
            <input className="input" value={unit} maxLength={20} onChange={(e) => setUnit(e.target.value)} placeholder={kind === 'weekly' ? 'treinos' : 'copos'} />
          </label>
        </Block>
      )}
      {kind === 'project' && (
        <Block tone="card" className="on-card" aria-label="Etapas do projeto">
          <h2 className="t-16 strong">Etapas do projeto</h2>
          {steps.map((t, i) => (
            <div key={i} className="row gap-6">
              <label className="grow"><span className="sr-only">Etapa {i + 1}</span>
                <input className="input" value={t.title} maxLength={120} placeholder={`Etapa ${i + 1}`} onChange={(e) => setSteps((l) => l.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)))} />
              </label>
              <button type="button" className="chip" aria-pressed={t.isMilestone} onClick={() => setSteps((l) => l.map((x, j) => (j === i ? { ...x, isMilestone: !x.isMilestone } : x)))}><Icon name="flag" size={14} />Marco</button>
              {steps.length > 1 && <button type="button" className="icon-btn plain" aria-label={`Remover etapa ${i + 1}`} onClick={() => setSteps((l) => l.filter((_, j) => j !== i))}><Icon name="close" /></button>}
            </div>
          ))}
          <button type="button" className="btn btn-soft" onClick={() => setSteps((l) => [...l, { title: '', isMilestone: false }])}><Icon name="plus" size={18} /> Adicionar etapa</button>
          <p className="t-14 muted">Dá para adicionar subetapas, datas e reordenar depois, no projeto.</p>
        </Block>
      )}

      {kind !== 'project' && (
        <Block tone="card" aria-label="Dias">
          <h2 className="t-16 strong">{kind === 'weekly' ? 'Em quais dias você pretende fazer' : 'Em quais dias'}</h2>
          <DayPicker value={days} onToggle={flip} />
          {days.length === 0 ? <p className="t-14 muted" role="status">Escolha pelo menos um dia.</p>
            : kind !== 'weekly' && days.length < 7 && (
              <p className="t-14 muted">{restsWeekend ? 'Fim de semana livre não quebra a sequência. Eu também durmo.' : 'Dia livre não quebra a sequência.'}</p>
            )}
        </Block>
      )}

      <div className="list-card">
        {kind !== 'project' && !withFriends && (
          <label className="list-row">
            <Dot tone="blue" icon="timer" />
            <span className="grow stack" style={{ gap: 1, minWidth: 0 }}>
              <span className="t-16" style={{ fontWeight: 600 }}>Horário</span>
              <span className="t-14 muted">Opcional</span>
            </span>
            <input type="time" className="inline-input" style={{ width: 'auto' }} value={scheduleTime} onChange={(e) => setScheduleTime(e.target.value)} aria-label="Horário" />
          </label>
        )}
        <label className="list-row">
          <Dot tone="teal" icon="flag" />
          <span className="grow stack" style={{ gap: 1, minWidth: 0 }}>
            <span className="t-16" style={{ fontWeight: 600 }}>Prazo</span>
            <span className="t-14 muted">Opcional</span>
          </span>
          <input type="date" className="inline-input" style={{ width: 'auto' }} value={deadline} onChange={(e) => setDeadline(e.target.value)} aria-label="Prazo" />
        </label>
      </div>
      <p className="area-hint">
        {kind === 'project' ? 'Com prazo, o app mostra se você está no ritmo.'
          : `${withFriends ? '' : 'Com horário, o hábito entra na linha do tempo da Rotina. '}O prazo é para metas com data, como “inglês até junho”.`}
      </p>

      <section className="stack gap-8" aria-label={club ? 'Como funciona' : 'Com quem'}>
        <GroupTitle>{club ? 'Como funciona' : 'Com quem'}</GroupTitle>
        {!club && <Segmented label="Com quem" options={[['pessoal', 'Só eu'], ['amigos', 'Com amigos']]} value={mode} onChange={setMode} />}
        {withFriends && (
          <Block tone="card" className="on-card" as="div" style={{ gap: 14 }}>
            {club ? null : friends.length === 0 ? (
              <p className="t-15 muted">Você ainda não tem amigos no app. Amigos são pessoas que seguem você e que você segue.</p>
            ) : (
              <ul className="chips friend-picks" aria-label="Convidar amigos">
                {friends.map((f) => {
                  const on = picked.includes(f.id);
                  return (
                    <li key={f.id}>
                      <button type="button" aria-pressed={on} onClick={() => setPicked((p) => (on ? p.filter((x) => x !== f.id) : [...p, f.id]))}>
                        <span className="friend-pic">
                          <Avatar user={f} size={48} />
                          {on && <span className="friend-on"><Icon name="check" size={13} stroke={3} /></span>}
                        </span>
                        <span className="t-13 ellipsis">{firstName(f.name)}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
            <div className="type-grid" role="group" aria-label="Estilo">
              {[['together', 'Juntos', 'Ninguém compete. O grupo mantém uma sequência só.'], ['versus', 'Disputa', 'Ranking semanal de quem foi mais consistente.']].map(([key, label, desc]) => (
                <button key={key} type="button" className="type-card" aria-pressed={style === key} onClick={() => setStyle(key)}>
                  <span className="t-16 strong">{label}</span><span className="t-14 type-desc">{desc}</span>
                </button>
              ))}
            </div>
            <div className="row-group">
              <SelectRow label="Duração" hint={duration === '0' ? 'meta contínua com amigos' : 'com prazo vira um desafio, com página própria'} value={duration} onChange={setDuration}
                options={DURATIONS.filter(([v]) => !club || v !== '0').map(([v, t]) => [v, t === 'Temporada' ? 'Temporada (12 semanas)' : t])} />
            </div>
            {isChallenge && (
              <label className="field">Sobre o desafio (opcional)
                <textarea className="textarea" rows={2} maxLength={280} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Ex.: 30 dias para criar o hábito de ler antes de dormir." />
              </label>
            )}
          </Block>
        )}
      </section>

      {isChallenge && kind === 'daily' && (
        <section className="stack gap-8" aria-label="Checklist do dia">
          <GroupTitle right="opcional">Checklist do dia</GroupTitle>
          <Block tone="card" as="div"><ChecklistEditor tasks={checklist} setTasks={setChecklist} showPoints={style === 'versus'} /></Block>
          <p className="area-hint">
            {checklist.length === 0
              ? 'Sem checklist, cada um só marca o dia como feito. Com checklist, cada tarefa conta separado.'
              : style === 'versus'
                ? 'Cada tarefa feita no dia soma os pontos dela no ranking da semana. Mínimo de 2 tarefas.'
                : 'Cada um marca as tarefas que fez no dia. Mínimo de 2 tarefas.'}
          </p>
        </section>
      )}

      <div className="list-card">
        <div className="list-row">
          <Dot icon="sprout" />
          <span className="grow stack" style={{ gap: 1, minWidth: 0 }}>
            <span className="t-16" style={{ fontWeight: 600 }}>{withFriends ? 'Cada um registra no próprio app' : 'Sua sequência começa hoje'}</span>
            <span className="t-14 muted">{hint}</span>
          </span>
        </div>
        <div className="list-row">
          <Dot icon="lock" />
          <span className="grow stack" style={{ gap: 1, minWidth: 0 }}>
            <span className="t-16" style={{ fontWeight: 600 }}>Você decide o que posta</span>
            <span className="t-14 muted">Nada vai para o feed sozinho. A cada registro ou marco batido, você escolhe se posta ou não.</span>
          </span>
        </div>
      </div>
    </GardenScreen>
  );
}
