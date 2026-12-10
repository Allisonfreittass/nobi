// Coleção de acessórios do Broto: os que a pessoa ganhou (toque para escolher ou tirar) e os que faltam, com como ganhar.
// A arte do Broto ainda não veste os acessórios: a escolha é gravada e cada um aparece sozinho.
import { useEffect, useState } from 'react';
import { BrotoPose } from './Broto.jsx';
import Icon from './Icon.jsx';
import { Block, CheckMark, GroupTitle } from './Garden.jsx';
import { Sheet, Skeleton } from './ui.jsx';
import { api } from '../lib/api.js';
import { useBroto, useSession } from '../lib/session.jsx';
import { useToast } from '../lib/toast.jsx';

/** Vestir (ou tirar, com null) e já atualizar o Broto em todo o app. */
export function useWearAccessory() {
  const { patchMe } = useSession();
  const toast = useToast();
  return async (id) => {
    try {
      const r = await api('/me/broto', { method: 'PUT', body: { accessory: id } });
      patchMe({ brotoAccessory: r.brotoAccessory });
      return true;
    } catch (e) { toast(e.message); return false; }
  };
}

// Onde o desenho fica dentro da tela 768×768 do SVG: [x, y, largura, altura]
const ART = {
  faixa: [204, 276, 392, 82],
  'oculos-redondos': [204, 364, 358, 88],
  medalha: [318, 516, 132, 156],
  'coroa-flores': [168, 198, 430, 148],
  'oculos-sol': [206, 372, 356, 74],
  cachecol: [272, 498, 226, 160],
  'protetor-orelha': [140, 207, 486, 254],
};
const TILE = { faixa: 'blue', 'oculos-redondos': 'mustard', medalha: 'sage', 'coroa-flores': 'clay', 'oculos-sol': 'mustard', cachecol: 'sand', 'protetor-orelha': 'blue' };

/** O acessório sozinho num quadradinho, ampliado só na parte desenhada do SVG. */
function AccessoryTile({ id, size = 56, locked = false, tone }) {
  const [x, y, w, h] = ART[id] || [0, 0, 768, 768];
  const k = (size * 0.82) / Math.max(w, h);
  return (
    <span className={`pf-acc tone-${locked ? 'sand' : tone || TILE[id] || 'sand'} ${locked ? 'locked' : ''}`} style={{ width: size, height: size, borderRadius: size * 0.36 }} aria-hidden="true">
      <img src={`/broto/acessorios/${id}.svg`} alt="" loading="lazy" style={{ width: 768 * k, height: 768 * k, left: size / 2 - (x + w / 2) * k, top: size / 2 - (y + h / 2) * k }} />
    </span>
  );
}

export default function BrotoCloset({ open, onClose }) {
  const broto = useBroto();
  const wear = useWearAccessory();
  const [data, setData] = useState(null);
  useEffect(() => { if (open) api('/me/collection').then(setData).catch(() => setData({ equipped: null, items: [] })); }, [open]);
  const equipped = broto.accessory;
  const owned = data?.items.filter((i) => i.earnedAt).length || 0;
  const current = data?.items.find((i) => i.id === equipped);

  async function toggle(item) {
    if (!item.earnedAt) return;
    await wear(equipped === item.id ? null : item.id);
  }

  return (
    <Sheet open={open} onClose={onClose} title="Meu guarda-roupa">
      <div className="stack">
        <BrotoPose pose="happy" height={140} golden={broto.golden} className="pf-closet-broto" />
        <Block tone="blue">
          {equipped ? (
            <div className="row gap-14">
              <AccessoryTile id={equipped} size={72} tone="card" />
              <div className="grow stack gap-4">
                <h3 className="title t-22" style={{ fontWeight: 800 }}>{current?.name || 'Escolhido'}</h3>
                {current && <p className="t-14" style={{ fontWeight: 500 }}>{equipped === 'faixa' ? 'Você fez 7 dias seguidos. Quem ganhou a faixa fui eu.' : `${current.how}. Quem ganhou fui eu.`}</p>}
              </div>
            </div>
          ) : (
            <div className="stack gap-4">
              <h3 className="title t-22" style={{ fontWeight: 800 }}>{data && !owned ? 'Só cabides por enquanto' : 'Nenhum escolhido'}</h3>
              <p className="t-14" style={{ fontWeight: 500 }}>{!data ? 'Carregando…' : owned ? 'Toque em um da coleção para escolher.' : 'Faça 7 dias seguidos em um objetivo e eu ganho uma faixa.'}</p>
            </div>
          )}
          <p className="t-14">A roupa ainda não aparece em mim. Sua escolha fica guardada.</p>
          {equipped && <button type="button" className="btn btn-soft sm" style={{ alignSelf: 'flex-start' }} onClick={() => wear(null)}>Tirar</button>}
        </Block>
      </div>

      {!data && <Skeleton height={220} />}
      {data && (
        <section className="stack gap-4" aria-label="Coleção de acessórios">
          <GroupTitle as="h3" right={`${owned} de ${data.items.length}`}>Coleção</GroupTitle>
          <ul className="list-card">
            {data.items.map((i) => {
              const on = equipped === i.id;
              return (
                <li key={i.id}>
                  <button type="button" className="list-row" aria-pressed={on} disabled={!i.earnedAt} onClick={() => toggle(i)}
                    aria-label={i.earnedAt ? `${i.name}${on ? ', em uso. Toque para tirar' : '. Toque para escolher'}` : `${i.name}, bloqueado. ${i.how}`}>
                    <AccessoryTile id={i.id} locked={!i.earnedAt} />
                    <span className="grow stack" style={{ gap: 1 }}>
                      <span className="t-16" style={{ fontWeight: 600, lineHeight: 1.25 }}>{i.name}</span>
                      <span className="t-14 muted">{on ? 'Em uso' : i.earnedAt ? (i.season ? `Temporada ${i.season}` : 'Na coleção') : i.how}</span>
                    </span>
                    {i.earnedAt ? <CheckMark done={on} size={30} /> : <Icon name="lock" size={20} />}
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}
      <p className="t-14 muted">Ganhou, é seu para sempre. Os de temporada aparecem a cada estação: 21 dias seguidos durante a temporada e ele entra na coleção.</p>
    </Sheet>
  );
}
