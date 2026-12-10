// Peças de Pessoas e do Clube no visual do jardim.
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Icon from '../../components/Icon.jsx';
import { Block, CheckMark, Dot } from '../../components/Garden.jsx';
import { Avatar } from '../../components/ui.jsx';
import { api } from '../../lib/api.js';
import { useToast } from '../../lib/toast.jsx';
import { useCelebrate } from '../../lib/celebrate.jsx';
import { invalidateLoad } from '../../lib/useLoad.js';
import { CATEGORIES, firstName, goalTone } from '../../lib/format.js';

const SMALL = new Set(['de', 'do', 'da', 'dos', 'das', 'e', 'que', 'em']);
export const initials = (name) => name.split(/\s+/).filter((w) => !SMALL.has(w.toLowerCase())).slice(0, 2).map((w) => w[0].toUpperCase()).join('');
/** Tom do clube: o da categoria dele. Use em <Block tone> e <Dot tone>. */
export const clubTone = (c) => goalTone(CATEGORIES[c?.category]?.color || '#141218');
export const clubIcon = (c) => CATEGORIES[c?.category]?.icon || 'users';
export const people = (n) => Number(n).toLocaleString('pt-BR');
export const plural = (n, one, many) => `${people(n)} ${n === 1 ? one : many}`;

/** Símbolo redondo do clube, no tom dele: iniciais ou ícone da categoria. */
export function ClubTile({ club, size = 48, icon = false }) {
  return (
    <Dot tone={clubTone(club)} icon={icon ? clubIcon(club) : undefined} size={size}>
      <span className="title" style={{ fontSize: size / 2.6, fontWeight: 800 }}>{initials(club.name)}</span>
    </Dot>
  );
}

/** Rostos lado a lado, um por cima do outro. */
export function AvatarStack({ users, max = 4, size = 34 }) {
  return (
    <span className="avatar-stack" aria-hidden="true">
      {users.slice(0, max).map((u) => <Avatar key={u.id} user={u} size={size} />)}
    </span>
  );
}

/** Linha de ação dentro de uma folha (menu do clube, moderação, mensagem). */
export function SheetItem({ icon, label, desc, onClick, to, danger }) {
  const inner = (
    <>
      <Icon name={icon} size={20} />
      <span className="grow stack" style={{ gap: 1 }}><span className="t-16" style={{ fontWeight: 600 }}>{label}</span>{desc && <span className="t-14 muted">{desc}</span>}</span>
    </>
  );
  const className = `list-row ${danger ? 'danger-text' : ''}`;
  return to ? <Link to={to} className={className}>{inner}</Link> : <button type="button" className={className} onClick={onClick}>{inner}</button>;
}

/** Amigo que dá para marcar numa lista de convite. `state="invited"` mostra que já foi convidado. */
export function FriendPick({ user, picked, onFlip, state }) {
  if (state === 'invited') {
    return (
      <div className="list-row">
        <Avatar user={user} size={44} />
        <span className="t-16 grow ellipsis" style={{ fontWeight: 600 }}>{user.name}</span>
        <span className="t-14 muted">Convite enviado</span>
      </div>
    );
  }
  return (
    <label className="list-row pick-row">
      <input type="checkbox" className="sr-only" checked={picked} onChange={onFlip} />
      <Avatar user={user} size={44} />
      <span className="t-16 grow ellipsis" style={{ fontWeight: 600 }}>{user.name}</span>
      <CheckMark done={picked} />
    </label>
  );
}

/** Entrar num clube. Sair fica no menu do clube. */
export function useJoin(onJoined) {
  const toast = useToast();
  const celebrate = useCelebrate();
  const [busy, setBusy] = useState(false);
  async function join(club) {
    setBusy(true);
    try {
      const c = await api(`/clubs/${club.slug}/join`, { method: 'POST' });
      invalidateLoad('/community');
      onJoined?.(c);
      celebrate(null, { title: 'Você entrou!', text: `Agora você faz parte de ${club.name}.` });
    } catch (e) { toast(e.message); } finally { setBusy(false); }
  }
  return { join, busy };
}

/** Clube numa lista: Entrar, ou a seta quando a pessoa já faz parte. Vai dentro de .list-card. */
export function ClubRow({ club, onJoined }) {
  const { join, busy } = useJoin(onJoined);
  const joinable = !club.member;
  return (
    <div className="list-row">
      <Link to={`/clubes/${club.slug}`} className="row grow club-row-link" aria-label={`Abrir ${club.name}`}>
        <ClubTile club={club} size={46} icon />
        <span className="stack grow" style={{ gap: 1, minWidth: 0 }}>
          <span className="t-16" style={{ fontWeight: 600, lineHeight: 1.25, overflowWrap: 'anywhere' }}>{club.name}</span>
          <span className="t-14 muted">{[club.tags, club.city || 'Online'].filter(Boolean).join(' · ')}</span>
          <span className="t-14 muted">{plural(club.membersCount, 'membro', 'membros')}{club.member ? ', com você' : ''}</span>
        </span>
        {!joinable && <Icon name="chevron" size={20} />}
      </Link>
      {joinable && <button type="button" className="btn btn-soft sm" aria-label={club.banned ? `${club.name}: indisponível` : `Entrar em ${club.name}`} disabled={busy || club.banned} onClick={() => join(club)}>{club.banned ? 'Indisponível' : 'Entrar'}</button>}
    </div>
  );
}

function useParticipate(ch, { onJoined, canJoin }) {
  const toast = useToast();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  async function participate() {
    if (!canJoin) { if (ch.club) navigate(`/clubes/${ch.club.slug}`); toast('Entre no clube para participar.'); return; }
    setBusy(true);
    try {
      await api(`/goals/${ch.id}/participate`, { method: 'POST' });
      invalidateLoad('/home', '/goals', '/home/challenges', '/community/challenges');
      onJoined?.(ch.id);
      toast('Você está dentro. Bora!');
    } catch (e) { toast(e.message); } finally { setBusy(false); }
  }
  return { participate, busy };
}

// O servidor manda 0 tanto no último dia quanto depois do fim, então aí não dizemos o prazo
const challengeMeta = (ch) => [
  plural(ch.participants, 'pessoa', 'pessoas'),
  ch.myPosition ? `você está em ${ch.myPosition}º` : null,
  ch.daysLeft > 0 ? `termina em ${plural(ch.daysLeft, 'dia', 'dias')}` : null,
];

/** Desafio em destaque, num bloco de cor. */
export function ChallengeBlock({ ch, label, onJoined, canJoin = true }) {
  const { participate, busy } = useParticipate(ch, { onJoined, canJoin });
  return (
    <Block tone={goalTone(ch.color)} as="article" aria-label={`${label}: ${ch.title}`} style={{ gap: 8 }}>
      <span className="t-14 strong">{label}</span>
      <Link to={`/desafios/${ch.id}`} className="title t-28" style={{ fontWeight: 800, lineHeight: 1.05, overflowWrap: 'anywhere' }}>{ch.title}</Link>
      <span className="t-15" style={{ fontWeight: 500 }}>{challengeMeta(ch).filter(Boolean).join(' · ')}</span>
      <div className="row gap-8 wrap" style={{ marginTop: 4 }}>
        {ch.joined
          ? <Link to={`/desafios/${ch.id}`} className="btn btn-soft"><Icon name="check" size={18} stroke={3} /> Você está dentro</Link>
          : (
            <>
              <button type="button" className="btn btn-dark" disabled={busy} onClick={participate}>Participar</button>
              {canJoin && <Link to={`/desafios/${ch.id}`} className="btn btn-soft">Ver desafio</Link>}
            </>
          )}
      </div>
    </Block>
  );
}

/** Desafio aberto numa lista: Participar, ou a seta para quem já está dentro. Vai dentro de .list-card. */
export function ChallengeRow({ ch, onJoined, canJoin = true }) {
  const { participate, busy } = useParticipate(ch, { onJoined, canJoin });
  return (
    <div className="list-row">
      <Link to={`/desafios/${ch.id}`} className="row grow club-row-link">
        <Dot tone={goalTone(ch.color)} icon={CATEGORIES[ch.category]?.icon || 'trophy'} />
        <span className="stack grow" style={{ gap: 1, minWidth: 0 }}>
          <span className="t-16" style={{ fontWeight: 600, lineHeight: 1.25, overflowWrap: 'anywhere' }}>{ch.title}</span>
          <span className="t-14 muted">{[ch.club?.name, ...challengeMeta(ch), ch.joined ? 'você está dentro' : null].filter(Boolean).join(' · ')}</span>
        </span>
        {ch.joined && <Icon name="chevron" size={20} />}
      </Link>
      {!ch.joined && <button type="button" className="btn btn-soft sm" aria-label={`Participar de ${ch.title}`} disabled={busy} onClick={participate}>Participar</button>}
    </div>
  );
}

/** "faltam 22 min para alcançar Bia", para a linha de quem está logado no ranking. */
export const gapLine = (gap, one, many, name) => (gap > 0
  ? `${gap === 1 ? 'falta' : 'faltam'} ${plural(gap, one, many)} para alcançar ${firstName(name)}`
  : `empate com ${firstName(name)}`);

/** Linha de ranking (ou de participante, sem posição). Vai dentro de .list-card.rank-list. */
export function RankRow({ position, user, name, sub, value, valueLabel, me, action }) {
  return (
    <li className={`rank-row ${me ? 'me' : ''}`}>
      {position != null && <span className="num t-20 rank-pos">{position}</span>}
      <Link to={`/u/${user.username}`} className="row gap-10 grow" style={{ minWidth: 0, minHeight: 44 }}>
        <Avatar user={user} size={40} />
        <span className="stack grow" style={{ gap: 0, minWidth: 0 }}>
          <span className="t-16 ellipsis" style={{ fontWeight: 600 }}>{name}</span>
          {sub && <span className="t-13 muted">{sub}</span>}
        </span>
      </Link>
      {action}
      {value != null && <span className="num t-20" style={{ whiteSpace: 'nowrap' }}>{value}{valueLabel && <span className="sr-only"> {valueLabel}</span>}</span>}
    </li>
  );
}
