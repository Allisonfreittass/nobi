// Sequência a dois no feed: o dia conta quando os dois registram algo. Cutucar quando falta a outra pessoa.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Block, Plant, plantOfStreak } from './Garden.jsx';
import { api } from '../lib/api.js';
import { useLoad, invalidateLoad } from '../lib/useLoad.js';
import { useToast } from '../lib/toast.jsx';
import { firstName } from '../lib/format.js';

function status(p) {
  const name = firstName(p.partner.name);
  if (p.status === 'pending') return p.invitedByMe ? `Esperando ${name} aceitar.` : `${name} chamou você.`;
  const days = p.streak > 0 ? `${p.streak} ${p.streak === 1 ? 'dia' : 'dias'}. ` : '';
  if (p.meToday && p.partnerToday) return `${days}Hoje já contou.`;
  if (p.meToday) return `${days}Só falta ${name}.`;
  if (p.partnerToday) return `${days}Só falta você.`;
  return `${days}Hoje, nada ainda.`;
}

export default function PairStreaks() {
  const { data, setData } = useLoad('/pairs');
  const toast = useToast();
  const [nudged, setNudged] = useState(() => new Set());
  if (!data?.length) return null;
  async function nudge(p) {
    try {
      await api(`/pairs/${p.id}/nudge`, { method: 'POST' });
      toast(`${firstName(p.partner.name)} vai receber um lembrete.`);
    } catch (e) { toast(e.message); }
    setNudged((n) => new Set(n).add(p.id));
  }
  async function accept(p) {
    try {
      const v = await api(`/pairs/${p.id}/accept`, { method: 'POST' });
      setData(data.map((x) => (x.id === p.id ? v : x)));
      invalidateLoad('/home/notifications');
    } catch (e) { toast(e.message); }
  }
  return (
    <ul className="pair-list" aria-label="Sequências a dois">
      {data.map((p) => (
        <Block key={p.id} as="li" tone="teal">
          <Link to={`/u/${p.partner.username}`} className="row gap-12">
            <span className="stack grow" style={{ gap: 2 }}>
              <span className="t-14 strong">Sequência com {firstName(p.partner.name)}</span>
              <span className="title t-20" style={{ fontWeight: 800 }}>{status(p)}</span>
            </span>
            <span className="pair-plant" aria-hidden="true"><Plant kind={plantOfStreak({ current: p.streak, unit: 'days' })} height={46} /></span>
          </Link>
          {p.status === 'active' && p.meToday && !p.partnerToday && (
            <button type="button" className="btn btn-dark sm" style={{ alignSelf: 'flex-start' }} disabled={nudged.has(p.id)} onClick={() => nudge(p)}>{nudged.has(p.id) ? 'Cutucado' : 'Cutucar'}</button>
          )}
          {p.status === 'pending' && !p.invitedByMe && (
            <button type="button" className="btn btn-dark sm" style={{ alignSelf: 'flex-start' }} onClick={() => accept(p)}>Topar</button>
          )}
        </Block>
      ))}
    </ul>
  );
}
