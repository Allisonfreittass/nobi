import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { BrotoPose } from '../components/Broto.jsx';
import { Block, Dot, Plant, plantFor } from '../components/Garden.jsx';
import { MentionInput } from '../components/Mentions.jsx';
import Icon from '../components/Icon.jsx';
import { Chip, ErrorNote, Skeleton, Sheet, SelectRow, SwitchRow } from '../components/ui.jsx';
import { GoalTile } from './Feed.jsx';
import { useLoad, afterCheckin, afterPost, invalidateLoad } from '../lib/useLoad.js';
import { useOpenAchievement, useSession } from '../lib/session.jsx';
import { useToast } from '../lib/toast.jsx';
import { api } from '../lib/api.js';
import { CATEGORIES, fmtNum, goalTone } from '../lib/format.js';
import PhotoPicker, { sendPostPhoto } from '../components/PhotoPicker.jsx';
import { useCelebrate, closedTheDay } from '../lib/celebrate.jsx';

// A unidade é texto livre. Só as conhecidas ganham "quantas/quantos" e singular; o resto fica neutro.
const UNITS = {
  páginas: ['Quantas', 'página'], lições: ['Quantas', 'lição'], corridas: ['Quantas', 'corrida'], vezes: ['Quantas', 'vez'], horas: ['Quantas', 'hora'],
  copos: ['Quantos', 'copo'], litros: ['Quantos', 'litro'], treinos: ['Quantos', 'treino'], exercícios: ['Quantos', 'exercício'], capítulos: ['Quantos', 'capítulo'], km: ['Quantos', 'km'],
};
const known = (unit) => UNITS[(unit || '').toLowerCase()];
const withUnit = (n, unit) => `${fmtNum(n)} ${n === 1 ? known(unit)?.[1] || unit : unit}`.trim();

/** Número grande com menos e mais; também dá para digitar. */
function Stepper({ value, onChange, min, max, step, label }) {
  const clamp = (n) => Math.min(max, Math.max(min, n));
  const down = step === 1 ? value - 1 : Math.ceil(value / step) * step - step;
  const up = step === 1 ? value + 1 : Math.floor(value / step) * step + step;
  return (
    <div className="stepper" role="group" aria-label={label}>
      <button type="button" aria-label="Menos" disabled={value <= min} onClick={() => onChange(clamp(down))}><Icon name="minus" size={24} stroke={2.8} /></button>
      <input className="num" inputMode="numeric" aria-label={label} value={value || ''} placeholder="0" maxLength={5} style={value > 999 ? { fontSize: '3rem' } : undefined}
        onChange={(e) => onChange(Math.min(max, Number(e.target.value.replace(/\D/g, '')) || 0))} onBlur={() => onChange(clamp(value))} />
      <button type="button" aria-label="Mais" disabled={value >= max} onClick={() => onChange(clamp(up))}><Icon name="plus" size={24} stroke={2.8} /></button>
    </div>
  );
}

/** A planta de agora e a de depois deste registro. Só para metas com quantidade, em que dá para fazer a conta. */
function Growth({ current, need, adding, unit, weekly }) {
  const after = current + adding;
  const left = need - after;
  return (
    <div className="growth">
      <div className="grow stack gap-4">
        <span className="title t-20" style={{ fontWeight: 800 }}>{left <= 0 ? `Com mais ${fmtNum(adding)}, ela dá fruto.` : `${left === 1 ? 'Ainda falta 1' : `Ainda faltam ${fmtNum(left)}`}. Sem pressa.`}</span>
        <span className="t-14 muted" style={{ fontWeight: 500 }}>{fmtNum(current)} + {fmtNum(adding)} = {withUnit(after, unit)}{weekly ? ' na semana' : ''}</span>
      </div>
      <Plant kind={plantFor(Math.min(current / need, 0.99))} height={52} />
      <Plant kind={plantFor(after / need)} height={left <= 0 ? 88 : 68} />
    </div>
  );
}

export default function Register() {
  const navigate = useNavigate();
  const openAchievement = useOpenAchievement();
  const { state } = useLocation();
  const { patchMe } = useSession();
  const toast = useToast();
  const celebrate = useCelebrate();
  const { data: allGoals, loading, error, reload } = useLoad('/goals');
  // Folha com rota própria: fechar volta para a tela de baixo (ou para o Feed, se abriu direto)
  const close = () => (state?.backgroundLocation ? navigate(-1) : navigate('/', { replace: true }));
  const goals = useMemo(() => (allGoals || []).filter((g) => !g.shared?.tasks?.length), [allGoals]);
  // Quem falta hoje aparece antes
  const choices = useMemo(() => {
    const rank = (g) => (g.status.periodDone || g.status.doneToday ? 2 : g.kind === 'project' || !g.status.activeToday ? 1 : 0);
    return [...goals].sort((a, b) => rank(a) - rank(b));
  }, [goals]);

  const preset = state?.preset;
  const [goalId, setGoalId] = useState(state?.goalId || null);
  const [mins, setMins] = useState(state?.minutes || 30);
  const [qty, setQty] = useState(1);
  const [pages, setPages] = useState('');
  const [km, setKm] = useState('');
  const [bookId, setBookId] = useState('');
  const [note, setNote] = useState('');
  const [share, setShare] = useState(Boolean(preset?.share));
  const [aud, setAud] = useState(preset?.audience || 'friends');
  const [photo, setPhoto] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);

  // Já abre na meta indicada, na da categoria pedida (clube) ou na única que existe; senão, a pessoa escolhe
  const started = useRef(false);
  useLayoutEffect(() => {
    if (!goals.length || started.current) return;
    started.current = true;
    const start = goals.find((g) => g.id === state?.goalId)
      || (preset?.category && choices.find((g) => g.category === preset.category))
      || (!preset?.category && goals.length === 1 && goals[0]);
    setGoalId(start?.id || null);
  }, [goals, choices, state, preset]);

  const goal = goals.find((g) => g.id === goalId) || null;
  const cat = goal?.category;
  const shelf = useLoad(cat === 'leitura' ? '/books' : null);
  const reading = shelf.data?.reading || [];
  useEffect(() => { if (reading.length && !bookId) setBookId(reading[0].id); }, [reading.length]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (goal?.kind === 'count') setQty(1);
    else if (goal?.target?.unit === 'min' && !state?.minutes) setMins(Math.max(5, Math.ceil(goal.status.need / 5) * 5));
  }, [goal?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Trocou de passo: volta ao topo da folha e avisa o leitor de tela pelo título
  const titleRef = useRef(null);
  const step = goal?.id || 'choose';
  const lastStep = useRef(step);
  useEffect(() => {
    if (lastStep.current === step) return;
    lastStep.current = step;
    const sheet = titleRef.current?.closest('.sheet');
    if (sheet) sheet.scrollTop = 0;
    titleRef.current?.focus({ preventScroll: true });
  }, [step]);

  const unit = goal?.target?.unit || '';
  const isCount = goal?.kind === 'count';
  const weekly = goal?.kind === 'weekly';
  // Meta contada em páginas ou km: o número grande já é a resposta, sem perguntar de novo
  const countsPages = isCount && unit.toLowerCase() === 'páginas';
  const countsKm = isCount && unit.toLowerCase() === 'km';
  const readPages = countsPages ? qty : cat === 'leitura' ? Number(pages) || 0 : 0;
  const ranKm = countsKm ? qty : cat === 'treino' ? Number(String(km).replace(',', '.')) || 0 : 0;
  const amount = isCount ? qty : mins;
  const min = isCount || unit === 'min' ? 1 : 0;
  // Quanto este registro soma na meta (a mesma conta do servidor)
  const adding = isCount ? qty : unit === 'min' ? mins : goal?.kind !== 'project' && unit === 'páginas' ? readPages : goal?.kind !== 'project' && unit === 'km' ? ranKm : 1;
  const current = goal ? (weekly ? goal.status.weekValue : goal.status.todayValue) : 0;
  const need = goal?.status.need || 1;
  const missing = need - current;
  const grows = goal && goal.kind !== 'project' && need > 1;
  const willClose = goal && !goal.status.periodDone && goal.wouldBe >= 2 && (goal.kind === 'project' || current + adding >= need);
  const measures = isCount || unit === 'min';

  async function submit() {
    if (!goal) return;
    setBusy(true);
    setErr(null);
    try {
      const body = isCount ? { value: qty } : { minutes: mins };
      if (readPages) body.pages = readPages;
      if (readPages && cat === 'leitura' && bookId) body.bookId = bookId;
      if (ranKm) body.km = ranKm;
      if (note.trim()) body.note = note.trim();
      const r = await api(`/goals/${goal.id}/checkins`, { method: 'POST', body });
      patchMe({ level: r.me.level, xp: r.me.xp, golden: r.me.golden, stage: r.me.stage });
      afterCheckin(r.goal);
      if (r.book) invalidateLoad('/books');
      if (r.book?.finished) toast(`Livro lido: “${r.book.title}”. Na conta do ano.`);
      if (r.celebration) {
        // Fechou um marco: a Conquista oferece postar (com a escolha de público já feita aqui, se houver)
        const sent = share ? await sendPostPhoto(photo) : undefined;
        openAchievement({ celebration: r.celebration, audience: share ? aud : null, text: note.trim(), photo: sent }, { replace: true });
        return;
      }
      if (share) {
        await api('/posts', { method: 'POST', body: { checkinId: r.checkin.id, audience: aud, text: note.trim(), photo: await sendPostPhoto(photo) } });
        afterPost();
      }
      if (closedTheDay(goal, r.goal)) {
        celebrate(r.goal, { checkinId: r.checkin.id, posted: share, level: r.me.leveledUp ? r.me.level : null });
      } else if (share) {
        toast(aud === 'public' ? 'Registrado e publicado para todo mundo.' : 'Registrado e publicado para seus amigos.');
      } else {
        toast(r.me.leveledUp ? `Registrado. Subiu para o nível ${r.me.level}.` : 'Registrado. Conta nas suas sequências.');
      }
      close();
    } catch (e) {
      setErr(e);
    } finally {
      setBusy(false);
    }
  }

  const question = !isCount ? (min ? 'Quantos minutos agora?' : 'Quantos minutos? (opcional)') : known(unit) ? `${known(unit)[0]} ${unit} agora?` : `Quanto agora?${unit ? ` (${unit})` : ''}`;
  const jumps = isCount ? (need > 5 ? [5, 10] : []) : [10, 30];
  const setAmount = (n) => (isCount ? setQty : setMins)(n);
  const max = isCount ? 99999 : 1440;
  const submitLabel = isCount ? `Registrar ${withUnit(qty, unit)}` : mins > 0 ? `Registrar ${mins} min` : 'Registrar';
  const title = goal ? goal.title : 'O que você fez?';

  return (
    <Sheet
      open
      routed
      onClose={close}
      labelledBy="registrar-titulo"
      peek={<BrotoPose pose={cat === 'leitura' || cat === 'estudo' ? 'read' : 'still'} height={112} className="register-peek" priority />}
      header={(
        <div className="row between gap-12" style={{ alignItems: 'flex-start' }}>
          {goal && goals.length > 1 && (
            <button type="button" className="icon-btn" aria-label="Escolher outra meta" onClick={() => setGoalId(null)}><Icon name="back" /></button>
          )}
          <h1 id="registrar-titulo" ref={titleRef} tabIndex={-1} className="title grow register-title">
            <span className="sr-only">Registrar: </span>{title}
          </h1>
          <button type="button" className="icon-btn" aria-label="Fechar" onClick={close}><Icon name="close" /></button>
        </div>
      )}
    >
      <ErrorNote error={error} onRetry={reload} />
      {loading && !allGoals && <Skeleton height={180} style={{ flexShrink: 0 }} />}

      {allGoals && !goal && (
        <>
          {preset?.category && CATEGORIES[preset.category] && !goals.some((g) => g.category === preset.category) && (
            <Block tone={goalTone(CATEGORIES[preset.category].color)}>
              <p className="title t-20" style={{ fontWeight: 800 }}>Você ainda não tem uma meta de {CATEGORIES[preset.category].label.toLowerCase()}.</p>
              <Link className="btn btn-dark" style={{ alignSelf: 'flex-start' }} to={`/metas/novo?categoria=${preset.category}`}>Criar meta de {CATEGORIES[preset.category].label.toLowerCase()}</Link>
            </Block>
          )}
          {choices.length > 0
            ? <div className="goal-tiles" role="group" aria-label="Suas metas">{choices.map((g) => <GoalTile key={g.id} goal={g} onPick={() => setGoalId(g.id)} />)}</div>
            : !preset?.category && <p className="t-16 secondary">Nada plantado ainda. Crie uma meta e o registro aparece aqui.</p>}
          <div className="list-card">
            <Link to="/metas/novo" className="list-row">
              <Dot tone="mark" icon="target" />
              <span className="grow t-16" style={{ fontWeight: 600 }}>Criar uma meta nova</span>
              <Icon name="chevron" size={20} />
            </Link>
          </div>
        </>
      )}

      {goal && (
        <>
          <Block tone={goalTone(goal.color)} aria-label="Quanto" style={{ gap: 14 }}>
            <span className="t-16" style={{ fontWeight: 600, textAlign: 'center' }}>{question}</span>
            <Stepper value={amount} onChange={setAmount} min={min} max={max} step={isCount ? 1 : 5} label={question} />
            <div className="row gap-8 wrap" style={{ justifyContent: 'center' }}>
              {jumps.map((n) => <button key={n} type="button" className="chip" aria-label={`Somar ${n}`} onClick={() => setAmount(Math.min(max, amount + n))}>+{n}</button>)}
              {measures && !weekly && missing > 0 && <button type="button" className="chip chip-done" aria-label={`Terminei: ${withUnit(missing, unit)}`} onClick={() => setAmount(missing)}>Terminei</button>}
            </div>
            {grows && !goal.status.periodDone && adding > 0 && <Growth current={current} need={need} adding={adding} unit={unit} weekly={weekly} />}
            {grows && goal.status.periodDone && <p className="t-14" style={{ fontWeight: 600, textAlign: 'center' }}>{weekly ? 'A semana já deu fruto.' : 'Hoje já deu fruto.'} O resto é bônus.</p>}
            {((cat === 'leitura' && (reading.length > 0 || !countsPages)) || (cat === 'treino' && !countsKm)) && (
              <div className="block-inner register-rows">
                {cat === 'leitura' && reading.length > 0 && (
                  <SelectRow label="Livro" hint={readPages ? 'as páginas sobem no livro' : 'preencha as páginas para somar no livro'} value={bookId} onChange={setBookId}
                    options={[...reading.map((b) => [b.id, b.title]), ['', 'Nenhum']]} />
                )}
                {((cat === 'leitura' && !countsPages) || cat === 'treino') && (
                  <label className="select-row">
                    <span className="grow t-15" style={{ fontWeight: 500 }}>{cat === 'leitura' ? 'Páginas' : 'Distância (km)'}</span>
                    <input className="inline-input" inputMode="decimal" value={cat === 'leitura' ? pages : km}
                      onChange={(e) => (cat === 'leitura' ? setPages(e.target.value.replace(/\D/g, '')) : setKm(e.target.value.replace(/[^\d.,]/g, '')))}
                      placeholder="opcional" aria-label={cat === 'leitura' ? 'Páginas' : 'Distância em km'} />
                  </label>
                )}
              </div>
            )}
          </Block>

          <Block tone="card" aria-label="Post e nota">
            <SwitchRow label="Postar no feed" hint={share ? undefined : 'Não vai pro feed. Conta nas suas sequências.'} checked={share} onChange={setShare} />
            {share && (
              <div className="row gap-8 wrap" role="group" aria-label="Para quem">
                <Chip on={aud === 'friends'} onClick={() => setAud('friends')}>Amigos</Chip>
                <Chip on={aud === 'public'} onClick={() => setAud('public')}>Todo mundo</Chip>
              </div>
            )}
            <div className="field">
              <label htmlFor="register-note">Nota (opcional)</label>
              <MentionInput id="register-note" rows={2} maxLength={280} value={note} onChange={setNote} placeholder="Como foi? Marque com @"
                suggestUrl={(q) => `/posts/mentionable/new?audience=${share ? aud : 'friends'}&q=${encodeURIComponent(q)}`} />
            </div>
            {share && <PhotoPicker value={photo} onChange={setPhoto} />}
          </Block>

          {willClose && (
            <p className="row gap-8 t-14 strong" style={{ color: 'var(--nobi-text)', justifyContent: 'center' }}>
              <Icon name="flame" size={18} style={{ color: 'var(--nobi-flame)' }} />
              Isso fecha {goal.streak.unit === 'weeks' ? 'sua' : 'seu'} {goal.wouldBe}{goal.streak.unit === 'weeks' ? 'ª semana seguida' : 'º dia seguido'} de {CATEGORIES[cat]?.label.toLowerCase()}
            </p>
          )}
          <ErrorNote error={err} />
          <button type="button" className="btn btn-primary" style={{ flexShrink: 0 }} onClick={submit} disabled={busy || amount < min}>{busy ? 'Registrando…' : submitLabel}</button>
        </>
      )}
    </Sheet>
  );
}
