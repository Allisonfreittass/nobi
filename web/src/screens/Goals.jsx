import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import Icon from '../components/Icon.jsx';
import { PushCard } from '../components/PushPrompt.jsx';
import { ShieldNotice } from '../components/Shields.jsx';
import { Block, Dot, GardenScreen } from '../components/Garden.jsx';
import { Avatar, Chip } from '../components/ui.jsx';
import Hoje from './metas/Hoje.jsx';
import { Semana, Mes, Concluidas } from './metas/Periodo.jsx';
import { useLoad, invalidateLoad } from '../lib/useLoad.js';
import { useSession } from '../lib/session.jsx';
import { useToast } from '../lib/toast.jsx';
import { api } from '../lib/api.js';
import { capitalize, goalTone, longToday, monthName } from '../lib/format.js';
import { useConfirm } from '../lib/confirm.jsx';

/** Treinos ativos na visão Hoje: a divisão do dia e o atalho para registrar as cargas. */
function TreinoHoje() {
  const navigate = useNavigate();
  const { data } = useLoad('/treinos');
  const plans = (data || []).filter((p) => !p.progress.completed);
  if (!plans.length) return null;
  return plans.slice(0, 3).map((p) => (
    <Block key={p.id} tone="sage" className="row-block" aria-label={`Treino de hoje: ${p.name}`}>
      <Link to={`/treinos/${p.id}`} className="grow stack" style={{ gap: 2, minWidth: 0 }}>
        <span className="t-14" style={{ fontWeight: 500 }}>{p.todaySessionId ? 'Treino feito hoje' : 'Treino de hoje'}</span>
        <span className="title t-22" style={{ fontWeight: 800 }}>{p.todaySessionId ? p.name : p.next?.name || p.name}</span>
        <span className="t-14 muted">{p.todaySessionId ? '' : `${p.name} · `}{p.progress.done} de {p.progress.total} treinos</span>
      </Link>
      {p.todaySessionId
        ? <span className="check-mark on" style={{ width: 44, height: 44 }} aria-hidden="true"><Icon name="check" size={20} stroke={3} /></span>
        : p.next && <button type="button" className="btn btn-dark" onClick={() => navigate(`/treinos/${p.id}/sessao?dia=${p.next.key}`)}>Treinar</button>}
    </Block>
  ));
}

function Invites({ onJoined }) {
  const { data, setData } = useLoad('/goals/invites');
  const toast = useToast();
  const navigate = useNavigate();
  if (!data?.length) return null;
  async function answer(inv, yes) {
    try {
      await api(`/goals/${inv.id}/${yes ? 'join' : 'decline'}`, { method: 'POST' });
      setData((l) => l.filter((x) => x.id !== inv.id));
      if (yes) { onJoined(); toast(`Você entrou em “${inv.title}”.`); if (inv.endsAt) navigate(`/desafios/${inv.id}`); }
    } catch (e) { toast(e.message); }
  }
  return (
    <section className="stack gap-8" aria-label="Convites">
      {data.map((inv) => (
        <Block key={inv.id} tone="blue" as="div">
          <div className="row gap-12">
            <Avatar user={inv.owner} size={46} />
            <div className="grow stack" style={{ gap: 1, minWidth: 0 }}>
              <span className="t-14"><strong>{inv.owner?.name.split(' ')[0]}</strong> chamou você para</span>
              <span className="title t-20" style={{ fontWeight: 800 }}>{inv.title}</span>
              <span className="t-14 muted">{inv.mode === 'together' ? 'Juntos · sem competição' : 'Disputa · ranking semanal'}</span>
            </div>
          </div>
          <div className="row gap-8">
            <button type="button" className="btn btn-dark" onClick={() => answer(inv, true)}>Topar</button>
            <button type="button" className="btn btn-soft" onClick={() => answer(inv, false)}>Agora não</button>
          </div>
        </Block>
      ))}
    </section>
  );
}

function Archived({ onRestored }) {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const { data, setData } = useLoad('/goals/archived');
  const confirm = useConfirm();
  if (!data?.length) return null;
  async function restore(g) {
    try {
      const fresh = await api(`/goals/${g.id}/restore`, { method: 'POST' });
      setData((l) => l.filter((x) => x.id !== g.id));
      onRestored(fresh);
      toast('Objetivo de volta.');
    } catch (e) { toast(e.message); }
  }
  async function destroy(g) {
    if (!(await confirm({ title: `Excluir “${g.title}” de vez?`, message: 'Apaga os registros e os posts dele, com fotos. Não dá para desfazer.', confirmLabel: 'Excluir de vez', danger: true }))) return;
    try {
      await api(`/goals/${g.id}?modo=excluir`, { method: 'DELETE' });
      setData((l) => l.filter((x) => x.id !== g.id));
      toast('Objetivo excluído.');
    } catch (e) { toast(e.message); }
  }
  return (
    <section className="stack gap-8" aria-label="Arquivados">
      <button type="button" className="btn btn-ghost" aria-expanded={open} onClick={() => setOpen((v) => !v)} style={{ alignSelf: 'center' }}>
        Arquivados ({data.length}) <Icon name="chevron" size={16} style={{ transform: open ? 'rotate(90deg)' : 'none', transition: 'transform var(--nobi-dur-fast)' }} />
      </button>
      {open && (
        <div className="list-card">
          {data.map((g) => (
            <div key={g.id} className="list-row">
              <Dot tone={goalTone(g.color)} icon="target" size={40} />
              <span className="grow t-15 strong ellipsis">{g.title}</span>
              <button type="button" className="btn btn-soft sm" onClick={() => restore(g)}>Restaurar</button>
              <button type="button" className="icon-btn plain" aria-label={`Excluir ${g.title} de vez`} onClick={() => destroy(g)}><Icon name="trash" size={18} /></button>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

const VIEWS = [['hoje', 'Hoje'], ['semana', 'Semana'], ['mes', 'Mês'], ['concluidas', 'Feitas']];
const POSE = { hoje: 'still', semana: 'happy', mes: 'laugh', concluidas: 'happy' };

export default function Goals() {
  const { me } = useSession();
  const [params, setParams] = useSearchParams();
  const view = VIEWS.some(([v]) => v === params.get('visao')) ? params.get('visao') : 'hoje';
  const { reload } = useLoad('/goals');
  const [round, setRound] = useState(0);
  const sub = { hoje: longToday(), semana: 'Esta semana', mes: capitalize(monthName(new Date().getMonth())), concluidas: 'Últimos 30 dias' }[view];

  return (
    <GardenScreen
      title="Metas"
      sub={sub}
      pose={POSE[view]}
      poseSize={130}
      actions={(
        <>
          <Link to="/treinos" className="icon-btn" aria-label="Treinos" title="Treinos"><Icon name="dumbbell" size={20} /></Link>
          <Link to="/metas/novo" className="icon-btn" aria-label="Criar meta" title="Criar meta"><Icon name="plus" size={21} /></Link>
        </>
      )}
    >
      <div className="chips" role="group" aria-label="Período">
        {VIEWS.map(([v, text]) => (
          <Chip key={v} on={view === v} onClick={() => setParams(v === 'hoje' ? {} : { visao: v }, { replace: true })}>{text}</Chip>
        ))}
      </div>

      {view === 'hoje' && (
        <>
          <ShieldNotice />
          <Invites onJoined={reload} />
          <PushCard />
          <Hoje key={round} me={me} workout={<TreinoHoje />} />
          <Archived onRestored={() => { invalidateLoad('/metas?view=hoje'); setRound((n) => n + 1); }} />
        </>
      )}
      {view === 'semana' && <Semana me={me} />}
      {view === 'mes' && <Mes me={me} />}
      {view === 'concluidas' && <Concluidas />}
    </GardenScreen>
  );
}
