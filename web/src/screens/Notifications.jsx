import { useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Block, Dot, GardenScreen, GroupTitle } from '../components/Garden.jsx';
import { Avatar, ErrorNote, Skeleton } from '../components/ui.jsx';
import { clubTone } from './community/parts.jsx';
import { invalidateLoad, useLoad } from '../lib/useLoad.js';
import { useToast } from '../lib/toast.jsx';
import { useSession } from '../lib/session.jsx';
import { api } from '../lib/api.js';
import { firstName, timeAgo } from '../lib/format.js';

const ASKS = ['follow-request', 'invite', 'pair-invite', 'group-invite', 'book-invite'];

const dayOf = (at) => {
  const d = new Date(at).toDateString();
  if (d === new Date().toDateString()) return 'Hoje';
  if (d === new Date(Date.now() - 86400000).toDateString()) return 'Ontem';
  return 'Antes';
};
/** "12 min" hoje, "19h" ontem, "3 dias" antes disso. */
const when = (at) => (dayOf(at) === 'Ontem' ? `${new Date(at).getHours()}h` : timeAgo(at).replace('há ', ''));

/** Convite ou pedido que espera resposta: bloco de cor com as duas opções. */
function Ask({ tone, user, icon, title, sub, yes, no, onYes, onNo, to }) {
  const face = user ? <Avatar user={user} size={46} /> : <Dot icon={icon || 'users'} />;
  return (
    <Block tone={tone} as="article" aria-label={title}>
      <div className="row gap-12">
        {user ? <Link to={`/u/${user.username}`} aria-label={`Ver perfil de ${user.name}`}>{face}</Link> : face}
        <span className="grow stack" style={{ gap: 2, minWidth: 0 }}>
          <span className="title t-18" style={{ fontWeight: 800, overflowWrap: 'anywhere' }}>{title}</span>
          {sub && <span className="t-14" style={{ fontWeight: 500 }}>{sub}</span>}
        </span>
      </div>
      <div className="row gap-8 wrap">
        {to ? <Link to={to} className="btn btn-dark">{yes}</Link> : <button type="button" className="btn btn-dark" onClick={onYes}>{yes}</button>}
        {onNo && <button type="button" className="btn btn-soft" aria-label={`${no}: ${title}`} onClick={onNo}>{no}</button>}
      </div>
    </Block>
  );
}

/** Aviso comum: abre o que aconteceu. */
function Row({ to, user, icon, tone, title, sub, at }) {
  return (
    <Link to={to} className="list-row">
      {user ? <Avatar user={user} size={46} /> : <Dot tone={tone} icon={icon} />}
      <span className="grow stack" style={{ gap: 1, minWidth: 0 }}>
        <span className="t-16" style={{ fontWeight: 600, lineHeight: 1.25, overflowWrap: 'anywhere' }}>{title}</span>
        {sub && <span className="t-14 muted notice-text">{sub}</span>}
      </span>
      {at && <span className="t-13 muted" style={{ whiteSpace: 'nowrap' }}>{when(at)}</span>}
    </Link>
  );
}

export default function Notifications() {
  const { me } = useSession();
  const navigate = useNavigate();
  const toast = useToast();
  const { data, error, reload, setData } = useLoad('/home/notifications');
  useEffect(() => { api('/me/notifications/seen', { method: 'POST' }).catch(() => {}); }, []);
  const drop = (id) => setData((d) => ({ ...d, items: d.items.filter((i) => i.id !== id) }));

  async function follow(item, action) {
    try {
      await api(`/users/follow-requests/${item.requestId}/${action}`, { method: 'POST' });
      drop(item.id);
    } catch (e) { toast(e.message); }
  }
  async function invite(item, yes) {
    try {
      await api(`/goals/${item.goal.id}/${yes ? 'join' : 'decline'}`, { method: 'POST' });
      invalidateLoad('/goals/invites', '/home/challenges');
      drop(item.id);
      if (yes) navigate(`/desafios/${item.goal.id}`);
    } catch (e) { toast(e.message); }
  }

  async function pair(item, yes) {
    try {
      if (yes) await api(`/pairs/${item.pairId}/accept`, { method: 'POST' });
      else await api(`/pairs/${item.pairId}`, { method: 'DELETE' });
      invalidateLoad('/pairs');
      if (yes) toast(`Sequência a dois com ${firstName(item.user.name)} começou hoje.`);
    } catch (e) { toast(e.message); }
    drop(item.id);
  }

  async function group(item, yes) {
    try {
      await api(`/clubs/${item.club.slug}/invite/${yes ? 'accept' : 'decline'}`, { method: 'POST' });
      drop(item.id);
      invalidateLoad('/community');
      if (yes) navigate(`/clubes/${item.club.slug}`);
    } catch (e) { toast(e.message); drop(item.id); }
  }

  function ask(i) {
    const who = i.user ? firstName(i.user.name) : 'Alguém';
    switch (i.type) {
      case 'follow-request':
        return <Ask tone="teal" user={i.user} title={`${i.user.name} quer seguir você`} yes="Aceitar" no="Recusar" onYes={() => follow(i, 'accept')} onNo={() => follow(i, 'decline')} />;
      case 'invite':
        return <Ask tone="sage" user={i.user} icon="trophy" title={`${who} chamou você para ${i.goal.title}`} sub={i.goal.mode === 'together' ? 'Juntos, sem competição' : 'Disputa, com ranking semanal'} yes="Topar" no="Agora não" onYes={() => invite(i, true)} onNo={() => invite(i, false)} />;
      case 'pair-invite':
        return <Ask tone="blue" user={i.user} title={`${who} quer uma sequência a dois`} sub="O dia conta quando os dois registram algo." yes="Topar" no="Agora não" onYes={() => pair(i, true)} onNo={() => pair(i, false)} />;
      case 'group-invite':
        return <Ask tone={clubTone(i.club)} user={i.user} title={`${who} chamou você para o grupo ${i.club.name}`} yes="Entrar" no="Recusar" onYes={() => group(i, true)} onNo={() => group(i, false)} />;
      case 'book-invite':
        return <Ask tone="mustard" user={i.user} title={`${who} chamou você para ler ${i.book.title} junto`} yes="Ver na estante" to="/estante" />;
      default:
        return null;
    }
  }

  function row(i) {
    const who = i.user ? firstName(i.user.name) : '';
    const at = i.at;
    switch (i.type) {
      case 'reminder':
        return <Row to="/metas" icon="timer" tone="mustard" title={`${i.count === 1 ? 'Falta' : 'Faltam'} ${i.count} hoje`} sub={`${i.titles.join(', ')}. Sem pressa: cada meta tem a sua sequência.`} />;
      case 'pair-nudge':
        return <Row to="/" user={i.user} at={at} title={`${who} está esperando você`} sub="Falta seu registro para a sequência a dois contar hoje" />;
      case 'nudge':
        return <Row to={i.goal.challenge ? `/desafios/${i.goal.id}` : `/metas/${i.goal.id}`} user={i.user} at={at} title={`${who} lembrou de você`} sub={`Falta você em ${i.goal.title}`} />;
      case 'reaction':
        return <Row to={`/u/${me.username}`} user={i.user} at={at} title={`${who} disse “Boa!”`} sub={i.post.title || 'No seu post'} />;
      case 'tag':
        return <Row to={`/u/${i.user.username}`} user={i.user} at={at} title={`${who} marcou você num post`} sub={i.text ? `“${i.text}”` : null} />;
      case 'mention':
        return <Row to={i.post.author ? `/u/${i.post.author}` : `/u/${i.user.username}`} user={i.user} at={at} title={`${who} mencionou você`} sub={`“${i.text}”`} />;
      case 'comment':
        return <Row to={`/u/${me.username}`} user={i.user} at={at} title={`${who} comentou`} sub={`“${i.text}”`} />;
      default:
        return null;
    }
  }

  const items = data?.items || [];
  const asks = items.filter((i) => ASKS.includes(i.type));
  const news = items.filter((i) => !ASKS.includes(i.type));
  const groups = ['Hoje', 'Ontem', 'Antes'].map((day) => [day, news.filter((i) => dayOf(i.at) === day)]).filter(([, l]) => l.length);
  const empty = data && items.length === 0;

  return (
    <GardenScreen title="Avisos" back pose={empty ? 'sleep' : 'wave'} poseSize={130}>
      <ErrorNote error={error} onRetry={reload} />
      {!data && !error && <><Skeleton height={130} /><Skeleton height={240} /></>}
      {empty && (
        <Block tone="blue">
          <h2 className="title t-22" style={{ fontWeight: 800 }}>Tudo em dia por aqui</h2>
          <p className="t-15">Nenhum aviso. Aproveitei para cochilar.</p>
        </Block>
      )}
      {asks.length > 0 && (
        <section className="stack gap-8" aria-label="Convites e pedidos">
          {asks.map((i) => <div key={i.id}>{ask(i)}</div>)}
        </section>
      )}
      {groups.map(([day, list]) => (
        <section key={day} className="stack gap-8" aria-label={day}>
          <GroupTitle>{day}</GroupTitle>
          <ul className="list-card">{list.map((i) => <li key={i.id}>{row(i)}</li>)}</ul>
        </section>
      ))}
    </GardenScreen>
  );
}
