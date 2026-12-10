// Encontros do clube: bloco com a data, "Vou" e quem vai; marcar um (moderação ou membro do grupo privado).
import { useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from '../../components/Icon.jsx';
import { Block, Dot, GroupTitle } from '../../components/Garden.jsx';
import { ErrorNote, Sheet, Skeleton } from '../../components/ui.jsx';
import { api } from '../../lib/api.js';
import { useLoad, invalidateLoad } from '../../lib/useLoad.js';
import { useToast } from '../../lib/toast.jsx';
import { useConfirm } from '../../lib/confirm.jsx';
import { AvatarStack } from './parts.jsx';

const WD = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const TONES = ['teal', 'blue', 'sand', 'sage'];
const parts = (date) => { const d = new Date(`${date}T12:00:00`); return { wd: WD[d.getDay()], day: d.getDate(), month: MONTHS[d.getMonth()] }; };
const hour = (t) => (t.endsWith(':00') ? `${Number(t.slice(0, 2))}h` : `${Number(t.slice(0, 2))}h${t.slice(3)}`);

export function EventCard({ ev, slug, onChange, tone = 'teal', showClub = false, canJoin = true }) {
  const toast = useToast();
  const confirm = useConfirm();
  const [busy, setBusy] = useState(false);
  const p = parts(ev.date);
  async function toggle() {
    setBusy(true);
    try { onChange(await api(`/clubs/${slug}/events/${ev.id}/going`, { method: 'POST', body: { going: !ev.going } })); }
    catch (e) { toast(e.message); } finally { setBusy(false); }
  }
  async function cancel() {
    if (!(await confirm({ title: 'Cancelar o encontro?', message: 'Ele some da agenda do clube.', confirmLabel: 'Cancelar encontro', cancelLabel: 'Voltar', danger: true }))) return;
    try { await api(`/clubs/${slug}/events/${ev.id}`, { method: 'DELETE' }); onChange(null); } catch (e) { toast(e.message); }
  }
  return (
    <Block tone={tone} as="article" aria-label={ev.title} style={{ gap: 14 }}>
      <div className="row gap-14" style={{ alignItems: 'flex-start' }}>
        <span className="meet-date" aria-hidden="true"><strong>{p.day}</strong><span>{p.month}</span></span>
        <div className="stack grow" style={{ gap: 3, minWidth: 0 }}>
          {showClub && ev.club && <Link to={`/clubes/${ev.club.slug}`} className="t-14 strong ellipsis">{ev.club.name}</Link>}
          <h3 className="title t-22" style={{ fontWeight: 800, overflowWrap: 'anywhere' }}>{ev.title}</h3>
          <span className="t-15" style={{ fontWeight: 500 }}>{p.wd}<span className="sr-only">, {p.day} de {p.month}</span>, {hour(ev.time)}{ev.place ? `, ${ev.place}` : ''}</span>
          {ev.description && <span className="t-15">{ev.description}</span>}
        </div>
      </div>
      <div className="row gap-8 wrap">
        {canJoin
          ? <button type="button" className="btn btn-dark" aria-pressed={ev.going} disabled={busy} onClick={toggle}>{ev.going ? <><Icon name="check" size={18} stroke={3} /> Vou</> : 'Quero ir'}</button>
          : ev.club && <Link to={`/clubes/${ev.club.slug}`} className="btn btn-dark">Ver clube</Link>}
        <span className="meet-going">
          {ev.people.length > 0 && <AvatarStack users={ev.people} max={3} size={26} />}
          {ev.goingCount > 0 ? `${ev.goingCount} ${ev.goingCount === 1 ? 'vai' : 'vão'}` : 'Ninguém confirmou ainda'}
        </span>
        {ev.mine && <button type="button" className="btn btn-ghost" style={{ padding: '0 10px' }} onClick={cancel}>Cancelar encontro</button>}
      </div>
    </Block>
  );
}

function NewEventSheet({ slug, open, onClose, onCreated }) {
  const toast = useToast();
  const today = new Date().toLocaleDateString('en-CA');
  const [f, setF] = useState({ title: '', date: today, time: '07:00', place: '', description: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  async function create() {
    setBusy(true);
    setError(null);
    try {
      const ev = await api(`/clubs/${slug}/events`, { method: 'POST', body: f });
      toast('Encontro marcado. Os membros foram avisados.');
      onCreated(ev);
      onClose();
      setF({ title: '', date: today, time: '07:00', place: '', description: '' });
    } catch (e) { setError(e); } finally { setBusy(false); }
  }
  return (
    <Sheet open={open} onClose={onClose} title="Marcar um encontro">
      <label className="field">Nome<input className="input" value={f.title} maxLength={80} onChange={set('title')} placeholder="Treino na praça, encontro do clube do livro…" /></label>
      <div className="row gap-10">
        <label className="field grow">Data<input className="input" type="date" min={today} value={f.date} onChange={set('date')} /></label>
        <label className="field" style={{ width: 130 }}>Hora<input className="input" type="time" value={f.time} onChange={set('time')} /></label>
      </div>
      <label className="field">Local (opcional)<input className="input" value={f.place} maxLength={120} onChange={set('place')} placeholder="Praça da Liberdade, ou Online" /></label>
      <label className="field">Detalhes (opcional)<textarea className="textarea" rows={2} maxLength={500} value={f.description} onChange={set('description')} placeholder="Ritmo leve, todo mundo é bem-vindo." /></label>
      <ErrorNote error={error} />
      <button type="button" className="btn btn-dark block" disabled={busy || f.title.trim().length < 3} onClick={create}>{busy ? 'Marcando…' : 'Marcar encontro'}</button>
    </Sheet>
  );
}

/** Aba Agenda do clube. */
export function ClubAgenda({ club }) {
  const { data, error, reload, setData } = useLoad(`/clubs/${club.slug}/events`);
  const [creating, setCreating] = useState(false);
  if (error) return <ErrorNote error={error} onRetry={reload} />;
  if (!data) return <Skeleton height={170} />;
  const update = (id) => (v) => {
    setData({ ...data, events: v ? data.events.map((e) => (e.id === id ? v : e)) : data.events.filter((e) => e.id !== id) });
    invalidateLoad('/community/events');
  };
  return (
    <>
      {data.events.length === 0 && (
        <Block tone="teal">
          <h2 className="title t-22" style={{ fontWeight: 800 }}>Agenda livre</h2>
          <p className="t-15">{data.canCreate ? 'Nenhum encontro marcado. Alguém precisa começar, e eu não dirijo.' : 'Nenhum encontro marcado por enquanto.'}</p>
        </Block>
      )}
      {data.events.map((e, i) => <EventCard key={e.id} ev={e} slug={club.slug} tone={TONES[i % TONES.length]} canJoin={club.member} onChange={update(e.id)} />)}
      {data.canCreate && (
        <>
          <button type="button" className="btn btn-soft on-garden block" onClick={() => setCreating(true)}><Icon name="plus" size={18} /> Marcar um encontro</button>
          <NewEventSheet slug={club.slug} open={creating} onClose={() => setCreating(false)} onCreated={(ev) => { setData({ ...data, events: [...data.events, ev].sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)) }); invalidateLoad('/community/events'); }} />
        </>
      )}
    </>
  );
}

/** O próximo encontro, resumido em uma linha nos Posts do clube; leva para a Agenda. */
export function NextEvent({ club }) {
  const { data } = useLoad(`/clubs/${club.slug}/events`);
  const ev = data?.events[0];
  if (!ev) return null;
  const p = parts(ev.date);
  return (
    <div className="list-card">
      <Link to="?aba=agenda" replace className="list-row" aria-label={`Próximo encontro: ${ev.title}`}>
        <Dot tone="teal" icon="calendar" />
        <span className="stack grow" style={{ gap: 1, minWidth: 0 }}>
          <span className="t-16 ellipsis" style={{ fontWeight: 600 }}>{ev.title}</span>
          <span className="t-14 muted">{p.wd}, {p.day} de {p.month}, {hour(ev.time)}{ev.going ? ' · você vai' : ''}</span>
        </span>
        <Icon name="chevron" size={20} />
      </Link>
    </div>
  );
}

/** Pessoas: encontros dos meus clubes e da minha cidade. */
export function CommunityEvents() {
  const { data, setData } = useLoad('/community/events');
  if (!data?.length) return null;
  return (
    <section className="stack gap-8" aria-label="Próximos encontros">
      <GroupTitle>Próximos encontros</GroupTitle>
      {data.slice(0, 4).map((e, i) => (
        <EventCard key={e.id} ev={e} slug={e.club.slug} tone={TONES[i % TONES.length]} showClub canJoin={e.club.member}
          onChange={(v) => setData(v ? data.map((x) => (x.id === e.id ? { ...v, club: e.club } : x)) : data.filter((x) => x.id !== e.id))} />
      ))}
    </section>
  );
}
