import { useState } from 'react';
import Icon from './Icon.jsx';
import { Block } from './Garden.jsx';
import { Sheet } from './ui.jsx';
import { api } from '../lib/api.js';
import { useSession } from '../lib/session.jsx';

const DAY = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const dayName = (iso) => {
  const d = new Date(`${iso}T12:00:00Z`);
  const y = new Date(); y.setDate(y.getDate() - 1);
  const isYesterday = iso === `${y.getFullYear()}-${String(y.getMonth() + 1).padStart(2, '0')}-${String(y.getDate()).padStart(2, '0')}`;
  return isYesterday ? 'ontem' : `${DAY[d.getUTCDay()]}, ${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
};

/** Escudos guardados: os disponíveis cheios, os outros só no contorno. Usa a cor do texto em volta. */
export function ShieldIcons({ available, max = 3, size = 22 }) {
  return (
    <span className="row gap-4" aria-hidden="true">
      {Array.from({ length: max }, (_, i) => (
        <Icon key={i} name="shield" size={size} stroke={2.2} style={i < available ? { fill: 'currentColor' } : { opacity: 0.4 }} />
      ))}
    </span>
  );
}

export function ShieldsHelp({ open, onClose }) {
  return (
    <Sheet open={open} onClose={onClose} title="Escudo de sequência">
      <ul className="stack gap-12" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
        {[
          ['Como ganha', 'Cada semana com 5 ou mais dias ativos vale 1 escudo. Você guarda até 3.'],
          ['Como funciona', 'Se um dia que contava passar sem registro, um escudo protege suas sequências sozinho. Um escudo cobre o dia inteiro, todos os objetivos.'],
          ['O que ele faz', 'O dia protegido conta como descanso: a sequência não quebra, mas também não soma.'],
          ['Sem culpa', 'Falhar um dia faz parte. O escudo existe para você seguir em frente sem recomeçar do zero.'],
        ].map(([t, d]) => (
          <li key={t} className="stack gap-4">
            <span className="strong t-15">{t}</span>
            <span className="t-14 secondary">{d}</span>
          </li>
        ))}
      </ul>
      <button type="button" className="btn btn-dark" onClick={onClose}>Entendi</button>
    </Sheet>
  );
}

/** Item do Perfil: quantos escudos a pessoa tem. */
export function ShieldsItem() {
  const { me } = useSession();
  const [help, setHelp] = useState(false);
  const s = me.shields;
  if (!s) return null;
  return (
    <>
      <Block as="button" type="button" tone="blue" className="row-block" style={{ width: '100%' }} onClick={() => setHelp(true)} aria-label={`Escudos de sequência: ${s.available} de ${s.max}`}>
        <span className="grow stack" style={{ gap: 2 }}>
          <span className="title t-18" style={{ fontWeight: 800 }}>{s.available} de {s.max} escudos</span>
          <span className="t-14" style={{ fontWeight: 500 }}>{s.available ? 'Falhou um dia? Eu seguro com um escudo.' : 'Uma semana com 5 dias ativos rende 1.'}</span>
        </span>
        <ShieldIcons available={s.available} max={s.max} />
      </Block>
      <ShieldsHelp open={help} onClose={() => setHelp(false)} />
    </>
  );
}

/** Aviso positivo: o escudo segurou um dia, ou um escudo novo foi ganho. */
export function ShieldNotice() {
  const { me, patchMe } = useSession();
  const [help, setHelp] = useState(false);
  const s = me?.shields;
  if (!s || (!s.protectedDays?.length && !s.newlyEarned)) return null;
  const saved = s.protectedDays?.length;
  const last = saved ? s.protectedDays[s.protectedDays.length - 1] : null;
  async function ok() {
    patchMe({ shields: { ...s, protectedDays: [], newlyEarned: 0 } });
    api('/me/shields/seen', { method: 'POST' }).catch(() => {});
  }
  const title = saved
    ? `Segurei sua sequência de ${dayName(last)}. De nada.`
    : s.newlyEarned > 1 ? `+${s.newlyEarned} escudos. Eu carrego.` : 'Semana boa. +1 escudo.';
  const body = saved
    ? `${saved > 1 ? `${saved} dias protegidos. ` : ''}${s.available ? `Ainda tem ${s.available} ${s.available === 1 ? 'escudo' : 'escudos'}.` : 'Os escudos acabaram por enquanto: 5 dias ativos nesta semana rendem outro.'}`
    : `Você tem ${s.available} de ${s.max}. Falhou um dia? Eu seguro com um escudo.`;
  // A folha fica fora do bloco de cor para não herdar o texto em tinta à noite
  return (
    <>
    <Block tone="blue" role="status">
      <div className="stack gap-4">
        <span className="title t-22" style={{ fontWeight: 800 }}>{title}</span>
        <span className="t-15">{body}</span>
      </div>
      <div className="row gap-8 wrap">
        <button type="button" className="btn btn-dark sm" onClick={ok}>Boa!</button>
        <button type="button" className="btn btn-ghost sm" onClick={() => setHelp(true)}>Como funciona</button>
        <span style={{ marginLeft: 'auto' }}><ShieldIcons available={s.available} max={s.max} /></span>
      </div>
    </Block>
    <ShieldsHelp open={help} onClose={() => setHelp(false)} />
    </>
  );
}
