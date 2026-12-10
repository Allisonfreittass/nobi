import { useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import Icon from '../components/Icon.jsx';
import InviteSheet from '../components/InviteSheet.jsx';
import PersonRow from '../components/PersonRow.jsx';
import { Block, GardenScreen } from '../components/Garden.jsx';
import { Avatar, ErrorNote, Segmented, Skeleton } from '../components/ui.jsx';
import { useLoad, invalidateLoad } from '../lib/useLoad.js';
import { useSession } from '../lib/session.jsx';
import { useToast } from '../lib/toast.jsx';
import { api } from '../lib/api.js';
import { firstName } from '../lib/format.js';
import { shareInvite } from '../lib/invite.js';
import { useConfirm } from '../lib/confirm.jsx';

const TABS = { seguidores: 'followers', seguindo: 'following' };

/** Link de convite: quem entra por ele já vira amigo. */
function InviteBlock({ username }) {
  const [open, setOpen] = useState(false);
  async function invite() {
    if ((await shareInvite(username)) === 'unavailable') setOpen(true);
  }
  return (
    <>
      <Block tone="mustard" className="row-block">
        <div className="stack grow" style={{ gap: 2 }}>
          <h2 className="title t-22" style={{ fontWeight: 800 }}>Chame alguém</h2>
          <span className="t-14" style={{ fontWeight: 500 }}>Seu link já deixa vocês amigos.</span>
        </div>
        <button type="button" className="btn btn-dark" onClick={invite}>Convidar</button>
      </Block>
      <InviteSheet open={open} onClose={() => setOpen(false)} username={username} />
    </>
  );
}

/** Quem pediu para seguir você (perfil com aprovação). */
function Requests({ onAnswered }) {
  const toast = useToast();
  const { data, error, reload, setData } = useLoad('/users/follow-requests');
  async function answer(r, action) {
    try {
      await api(`/users/follow-requests/${r.id}/${action}`, { method: 'POST' });
      setData((l) => l.filter((x) => x.id !== r.id));
      invalidateLoad('/home/notifications');
      if (action === 'accept') onAnswered();
    } catch (e) { toast(e.message); }
  }
  if (error) return <ErrorNote error={error} onRetry={reload} />;
  if (!data) return <Skeleton height={120} />;
  if (!data.length) return <p className="t-15 secondary" style={{ padding: '8px 12px' }}>Nenhum pedido esperando.</p>;
  return data.map((r) => (
    <Block key={r.id} tone="teal" aria-label={`Pedido de ${r.user.name}`}>
      <Link to={`/u/${r.user.username}`} className="row gap-12" style={{ minWidth: 0 }}>
        <Avatar user={r.user} size={46} />
        <span className="stack grow" style={{ gap: 1, minWidth: 0 }}>
          <span className="title t-18" style={{ fontWeight: 800, overflowWrap: 'anywhere' }}>{firstName(r.user.name)} quer seguir você</span>
          <span className="t-14 ellipsis" style={{ fontWeight: 500 }}>@{r.user.username}</span>
        </span>
      </Link>
      <div className="row gap-8 wrap">
        <button type="button" className="btn btn-dark" onClick={() => answer(r, 'accept')}>Aceitar</button>
        <button type="button" className="btn btn-soft" onClick={() => answer(r, 'decline')}>Recusar</button>
      </div>
    </Block>
  ));
}

export default function Connections() {
  const { username, tab } = useParams();
  const navigate = useNavigate();
  const { me } = useSession();
  const toast = useToast();
  const confirm = useConfirm();
  const mine = username === me.username;
  const requests = mine && tab === 'pedidos';
  const kind = TABS[tab];
  const valid = Boolean(kind || requests);
  const profile = useLoad(valid ? `/users/${username}` : null);
  const list = useLoad(kind ? `/users/${username}/${kind}` : null);
  if (!valid) return <Navigate to={`/u/${username}`} replace />;
  const people = list.data?.people || [];

  async function removeFollower(u) {
    if (!(await confirm({ title: `Remover ${u.name}?`, message: 'A pessoa sai dos seus seguidores e não é avisada.', confirmLabel: 'Remover', danger: true }))) return;
    try {
      await api(`/users/me/followers/${u.id}`, { method: 'DELETE' });
      list.setData((d) => ({ ...d, people: d.people.filter((p) => p.id !== u.id) }));
      toast('Seguidor removido.');
    } catch (e) { toast(e.message); }
  }

  const name = profile.data?.name;
  const count = (n) => (profile.data && n != null ? ` ${n}` : '');
  return (
    <GardenScreen
      title={mine ? 'Amigos' : name || `@${username}`}
      titleSize={!mine && (name || username).length > 20 ? 'sm' : 'md'}
      sub={`@${username}`}
      back
      plants={[['seedling', 50, 72], ['tree', 60, 83]]}
      className="club-full"
    >
      <Segmented
        label="Lista"
        className="tight-seg"
        value={tab}
        onChange={(t) => navigate(`/u/${username}/${t}`, { replace: true })}
        options={[
          ['seguidores', `Seguidores${count(profile.data?.followers)}`],
          ['seguindo', `Seguindo${count(profile.data?.following)}`],
          ...(mine ? [['pedidos', 'Pedidos']] : []),
        ]}
      />
      {mine && <InviteBlock username={me.username} />}
      {requests ? <Requests onAnswered={profile.reload} /> : (
        <>
          <ErrorNote error={list.error} onRetry={list.reload} />
          {list.loading && !list.data && <Skeleton height={240} />}
          {list.data?.hidden && (
            <Block tone="sand" className="row-block"><Icon name="lock" size={26} /><p className="t-15 grow">Só amigos veem quem {name ? firstName(name) : 'essa pessoa'} segue e quem segue.</p></Block>
          )}
          {list.data && !list.data.hidden && people.length === 0 && (
            <p className="t-15 secondary" style={{ padding: '8px 12px' }}>
              {tab === 'seguidores' ? (mine ? 'Ninguém segue você ainda. Mande seu link de convite!' : 'Ninguém por aqui ainda.') : (mine ? 'Você ainda não segue ninguém. Procure gente em Pessoas.' : 'Ainda não segue ninguém.')}
            </p>
          )}
          {people.length > 0 && (
            <div className="list-card">
              {people.map((u) => (
                <PersonRow
                  key={u.id}
                  u={u}
                  onRelation={(relation) => list.setData((d) => ({ ...d, people: d.people.map((p) => (p.id === u.id ? { ...p, relation } : p)) }))}
                  extra={mine && tab === 'seguidores' ? (
                    <button type="button" className="more-btn remove-btn" aria-label={`Remover ${u.name} dos seguidores`} onClick={() => removeFollower(u)}><Icon name="close" size={18} /></button>
                  ) : null}
                />
              ))}
            </div>
          )}
        </>
      )}
    </GardenScreen>
  );
}
