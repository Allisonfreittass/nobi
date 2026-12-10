import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { BrotoPose } from '../components/Broto.jsx';
import Icon from '../components/Icon.jsx';
import { brotoOf, useSession, useMascotMotion } from './session.jsx';
import { useShare } from './share.jsx';
import { goalTone } from './format.js';

const CelebrateCtx = createContext(() => {});
const DURATION = 4800;

const SINGULAR = { treinos: 'Treino', corridas: 'Corrida', copos: 'Copo', lições: 'Lição', vezes: 'Feito' };

/** Título e frase da comemoração do dia. Muda conforme a sequência para não ficar repetitivo. */
export function dailyMessage(goal) {
  const s = goal.streak;
  const st = goal.status;
  if (goal.kind === 'weekly') {
    if (st.periodDone) return { title: s.current > 1 ? `${s.current} semanas seguidas.` : 'Semana fechada.', text: 'Meta da semana batida. Pode descansar, eu rego.' };
    const left = st.need - st.weekValue;
    return { title: `${SINGULAR[goal.target?.unit] || 'Feito'} de hoje.`, text: `${st.weekValue} de ${st.need} nesta semana. ${left === 1 ? 'Falta 1.' : `Faltam ${left}.`}` };
  }
  const n = s.current;
  if (n <= 1) return { title: 'Dia 1.', text: goal.kind === 'project' ? 'Primeiro avanço no projeto. Já é mais que zero.' : 'Já é mais que zero.' };
  if (n === 2) return { title: '2 dias seguidos.', text: 'Tá pegando ritmo. Reparei.' };
  if (n < 7) return { title: `${n} dias seguidos.`, text: `${7 - n === 1 ? 'Falta 1' : `Faltam ${7 - n}`} para eu ficar dourado.` };
  return { title: `${n} dias seguidos.`, text: 'Sigo dourado. Nada mal.' };
}

/** O dia acabou de ser concluído com este registro? (antes não estava, agora está) */
export function closedTheDay(before, after) {
  if (!before || !after) return false;
  const was = before.status.doneToday || before.status.periodDone;
  const is = after.status.doneToday || after.status.periodDone;
  return !was && is;
}

/**
 * Comemoração pequena de cada dia concluído: cartão que sobe por baixo, some sozinho
 * e não trava nada. A tela cheia (Conquista) fica para 7, 30 e 100 dias.
 * Sem confete aqui: confete só na tela de Conquista.
 */
export function CelebrateProvider({ children }) {
  const [item, setItem] = useState(null);
  const share = useShare();
  const motion = useMascotMotion();
  const { me } = useSession();
  const timer = useRef();
  const hovering = useRef(false);

  const close = useCallback(() => { clearTimeout(timer.current); setItem(null); }, []);
  const arm = useCallback(() => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => { if (!hovering.current) setItem(null); }, DURATION);
  }, []);

  // goal = null: momento rápido sem objetivo (ex.: entrou num clube), com title e text próprios.
  const celebrate = useCallback((goal, { checkinId, posted, level, title, text } = {}) => {
    const msg = goal ? dailyMessage(goal) : { title, text };
    if (level) msg.text = `E você subiu para o nível ${level}.`;
    setItem({ goal, checkinId, posted, key: Date.now(), ...msg });
    arm();
    try { if (motion && navigator.vibrate) navigator.vibrate(18); } catch { /* sem vibração */ }
  }, [arm, motion]);

  useEffect(() => () => clearTimeout(timer.current), []);

  const g = item?.goal;
  return (
    <CelebrateCtx.Provider value={celebrate}>
      {children}
      {item && (
        <div className="cheer-wrap">
          <section
            key={item.key}
            className={`cheer tone-${g ? goalTone(g.color) : 'mustard'}`}
            role="status"
            aria-live="polite"
            onMouseEnter={() => { hovering.current = true; }}
            onMouseLeave={() => { hovering.current = false; arm(); }}
            onFocus={() => { hovering.current = true; }}
            onBlur={() => { hovering.current = false; arm(); }}
          >
            <div className="cheer-broto" aria-hidden="true">
              <div className={motion ? 'nobi-hop' : ''} style={{ animationIterationCount: 2 }}>
                <BrotoPose pose="laugh" height={104} golden={brotoOf(me).golden} calm={false} />
              </div>
            </div>
            <div className="stack grow" style={{ gap: 2 }}>
              <span className="title t-20 nobi-pop" style={{ fontWeight: 800 }}>{item.title}</span>
              <span className="t-14" style={{ fontWeight: 500 }}>{item.posted ? 'Publicado para seus amigos.' : item.text}</span>
              {g && <span className="t-13 ellipsis" style={{ color: 'var(--block-ink-2)' }}>{g.title}</span>}
              {item.checkinId && !item.posted && (
                <button
                  type="button"
                  className="btn sm cheer-share"
                  onClick={() => { close(); share({ checkinId: item.checkinId, title: `${item.title} · ${g.title}` }); }}
                >
                  Postar
                </button>
              )}
            </div>
            <button type="button" className="icon-btn plain cheer-close" aria-label="Fechar" onClick={close}><Icon name="close" size={18} /></button>
          </section>
        </div>
      )}
    </CelebrateCtx.Provider>
  );
}

export const useCelebrate = () => useContext(CelebrateCtx);
