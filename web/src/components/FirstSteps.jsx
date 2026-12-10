// "Primeiros passos" no topo do feed para quem acabou de chegar: um caminho curto até o app ficar vivo.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from './Icon.jsx';
import InviteSheet from './InviteSheet.jsx';
import { Dot, GroupTitle } from './Garden.jsx';
import { api } from '../lib/api.js';
import { useLoad } from '../lib/useLoad.js';
import { useSession } from '../lib/session.jsx';
import { shareInvite } from '../lib/invite.js';
import { ClubTile, useJoin } from '../screens/community/parts.jsx';

const LOOK = {
  goal: ['mustard', 'target', 'Pode ser pequena'],
  checkin: ['clay', 'check', 'Leva uns segundos'],
  follow: ['blue', 'users', 'Senão o feed é só eu falando'],
  club: ['sage', 'globe', 'Tem gente com a mesma meta'],
  friend: ['teal', 'send', 'Vocês acompanham a evolução um do outro'],
};

export default function FirstSteps() {
  const { me } = useSession();
  const { data, setData, reload } = useLoad('/home/onboarding');
  const [invite, setInvite] = useState(false);
  const { join, busy } = useJoin(() => reload());
  if (!data?.show) return null;
  const done = data.steps.filter((s) => s.done).length;
  async function dismiss() {
    setData({ ...data, show: false });
    api('/home/onboarding/dismiss', { method: 'POST' }).catch(() => {});
  }
  async function callFriend() {
    if ((await shareInvite(me.username)) === 'unavailable') setInvite(true);
  }
  const clubStep = data.steps.find((s) => s.id === 'club');
  return (
    <section className="stack gap-8" aria-label="Primeiros passos">
      <GroupTitle right={(
        <span className="row gap-4">
          {done} de {data.steps.length}
          <button type="button" className="icon-btn plain" style={{ margin: '-12px -12px -12px 0' }} aria-label="Fechar primeiros passos" onClick={dismiss}><Icon name="close" size={18} /></button>
        </span>
      )}>Primeiros passos</GroupTitle>
      <ol className="list-card">
        {data.steps.map((s) => {
          const [tone, icon, sub] = LOOK[s.id] || ['sand', 'sprout', null];
          const body = (
            <>
              <Dot tone={s.done ? 'mark' : tone} icon={s.done ? 'check' : icon} />
              <span className="grow stack" style={{ gap: 1 }}>
                <span className={`t-16 ${s.done ? 'muted' : ''}`} style={{ fontWeight: 600, textDecoration: s.done ? 'line-through' : 'none' }}>{s.label}</span>
                {!s.done && sub && <span className="t-14 muted">{sub}</span>}
              </span>
              {!s.done && <Icon name="chevron" size={20} />}
              <span className="sr-only">{s.done ? 'feito' : 'a fazer'}</span>
            </>
          );
          return (
            <li key={s.id}>
              {s.done ? <div className="list-row">{body}</div>
                : s.to ? <Link to={s.to} className="list-row">{body}</Link>
                  : <button type="button" className="list-row" onClick={callFriend}>{body}</button>}
            </li>
          );
        })}
      </ol>
      {!clubStep?.done && data.clubs?.length > 0 && (
        <>
          <GroupTitle as="h3">Clubes para começar</GroupTitle>
          <div className="list-card">
            {data.clubs.map((c) => (
              <div key={c.id} className="list-row">
                <Link to={`/clubes/${c.slug}`} className="row gap-12 grow">
                  <ClubTile club={c} size={46} />
                  <span className="stack grow" style={{ gap: 1 }}>
                    <span className="t-16 ellipsis" style={{ fontWeight: 600 }}>{c.name}</span>
                    <span className="t-14 muted ellipsis">{[c.tags, c.city].filter(Boolean).join(' · ')}</span>
                  </span>
                </Link>
                <button type="button" className="btn sm btn-dark" disabled={busy} aria-label={`Entrar em ${c.name}`} onClick={() => join(c)}>Entrar</button>
              </div>
            ))}
          </div>
        </>
      )}
      <InviteSheet open={invite} onClose={() => setInvite(false)} username={me.username} />
    </section>
  );
}
