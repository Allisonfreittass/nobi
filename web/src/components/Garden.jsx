// Peças do visual "Jardim em blocos" (dez/2026): céu e colinas no topo, Broto em pé sobre o
// primeiro bloco, blocos de cor e a planta que cresce com a meta.
import Icon from './Icon.jsx';
import { BackButton } from './ui.jsx';
import { BrotoPose } from './Broto.jsx';

const STARS = [[5, 96], [14, 22], [25, 60], [33, 14], [38, 104], [47, 30], [53, 66], [61, 18], [67, 88], [74, 44], [82, 110], [88, 20], [95, 96]];

function Scenery() {
  return (
    <div className="garden-scene" aria-hidden="true">
      <div className="garden-stars">
        {STARS.map(([x, y], i) => <i key={x} style={{ left: `${x}%`, top: y, width: i % 3 ? 2.4 : 4, height: i % 3 ? 2.4 : 4, opacity: i % 2 ? 0.6 : 0.9 }} />)}
      </div>
      <svg className="garden-hills" viewBox="0 0 390 900" preserveAspectRatio="none">
        <defs>
          <linearGradient id="nobi-hill" x1="0" y1="50" x2="0" y2="420" gradientUnits="userSpaceOnUse">
            <stop style={{ stopColor: 'var(--nobi-hill-near)' }} />
            <stop offset="1" style={{ stopColor: 'var(--nobi-bg)' }} />
          </linearGradient>
        </defs>
        <path d="M0 62C70 20 130 46 210 38S340 4 390 30V900H0Z" style={{ fill: 'var(--nobi-hill-far)' }} />
        <path d="M0 108C90 66 170 64 240 74S350 96 390 82V900H0Z" fill="url(#nobi-hill)" />
      </svg>
    </div>
  );
}

/**
 * Tela com o jardim no topo.
 * @param {object} props
 * @param {React.ReactNode} props.title use "\n" para quebrar a linha
 * @param {React.ReactNode} [props.eyebrow] linha pequena acima do título (ex.: "Bom dia, Caio")
 * @param {React.ReactNode} [props.sub] linha abaixo do título
 * @param {React.ReactNode} [props.extra] qualquer coisa abaixo do título, ainda no jardim (ex.: pílula da sequência)
 * @param {boolean|Function} [props.back] seta de voltar (função = ação própria)
 * @param {Function} [props.onClose] X no canto direito, para fluxos que fecham
 * @param {React.ReactNode} [props.actions] botões redondos do canto direito
 * @param {string} [props.pose] pose do Broto (ver POSES em Broto.jsx); sem pose, o topo fica mais baixo
 * @param {number} [props.poseSize] altura do Broto em px
 * @param {boolean} [props.golden] brilho dourado no Broto (sequência de 7 dias ou mais)
 * @param {boolean} [props.hero] tela de momento: título grande em cima e Broto grande no meio
 * @param {Array<[string, number, number]>} [props.plants] plantas atrás do primeiro bloco: [tipo, altura, posição em %]
 * @param {'sm'|'md'|'lg'|'xl'} [props.titleSize]
 * @param {boolean} [props.nav] false quando a tela não tem barra de abas
 * @param {boolean} [props.wide] conteúdo largo no computador
 * @param {React.ReactNode} [props.foot] ações presas ao fim da tela
 */
export function GardenScreen({
  title, eyebrow, sub, extra, back, onClose, actions, pose, poseSize, poseTitle, golden, hero = false, plants = [],
  titleSize, nav = true, wide = false, foot, className = '', children,
}) {
  const height = poseSize || (hero ? 280 : 140);
  const size = titleSize || (hero ? 'xl' : 'md');
  return (
    <div className={`garden ${hero ? 'is-hero' : ''} ${pose ? 'has-pose' : ''} ${nav ? '' : 'no-nav'} ${wide ? 'is-wide' : ''} ${className}`}>
      <header className="garden-top">
        <Scenery />
        <div className="garden-top-in" style={hero && pose ? { paddingBottom: height - 5 } : pose ? { minHeight: height + 70 } : undefined}>
          {(back || actions || onClose) && (
            <div className={`garden-bar ${back ? '' : 'float'}`}>
              {back && <BackButton onClick={typeof back === 'function' ? back : undefined} />}
              <div className="row gap-8">
                {actions}
                {onClose && <button type="button" className="icon-btn" aria-label="Fechar" onClick={onClose}><Icon name="close" /></button>}
              </div>
            </div>
          )}
          <div className="garden-heading">
            {eyebrow && <span className="garden-eyebrow">{eyebrow}</span>}
            {title != null && <h1 className={`display garden-title ${size}`}>{title}</h1>}
            {sub && <p className="garden-sub">{sub}</p>}
            {extra}
          </div>
          {plants.map(([kind, h, x]) => <span key={`${kind}-${x}`} className="garden-plant" style={{ left: `${x}%` }}><Plant kind={kind} height={h} /></span>)}
          {pose && <BrotoPose pose={pose} height={height} title={poseTitle} golden={golden} priority className="garden-broto" />}
        </div>
      </header>
      <div className="garden-body">
        {children}
        {foot && <div className="garden-foot">{foot}</div>}
      </div>
    </div>
  );
}

export const TONES = ['mustard', 'blue', 'sage', 'teal', 'clay', 'sand'];

/** Bloco de cor. O texto é sempre tinta, de dia e de noite. `tone="card"` é o bloco neutro do tema. */
export function Block({ tone = 'mustard', as: Tag = 'section', className = '', children, ...rest }) {
  return <Tag className={`block tone-${tone} ${className}`} {...rest}>{children}</Tag>;
}

/** Título de grupo fora dos blocos, com um complemento opcional à direita. */
export function GroupTitle({ children, right, as: Tag = 'h2' }) {
  return (
    <div className="group-title">
      <Tag className="title">{children}</Tag>
      {right && <span className="group-title-right">{right}</span>}
    </div>
  );
}

const LEAF = 'var(--plant-leaf, #4E9A4B)';
const STEM = 'var(--plant-stem, #3C7A3F)';

/** Planta da meta: 'sprout' (começou), 'seedling' (no caminho) ou 'tree' (feito, com fruto). */
export function Plant({ kind = 'sprout', height = 64, className = '' }) {
  return (
    <svg className={`plant ${className}`} width={(48 * height) / 68} height={height} viewBox="0 0 48 68" fill="none" aria-hidden="true">
      {kind === 'sprout' && (
        <>
          <path d="M24 68V50" stroke={STEM} strokeWidth="4" strokeLinecap="round" />
          <path d="M24 55c-8 0-13-5-13-12 8 0 13 4 13 12zM24 53c8 0 12-5 13-11-8 0-13 4-13 11z" fill={LEAF} />
        </>
      )}
      {kind === 'seedling' && (
        <>
          <path d="M24 68V34" stroke={STEM} strokeWidth="4" strokeLinecap="round" />
          <path d="M24 50c-11 0-17-6-18-15 11 0 17 6 18 15zM24 40c10 0 16-6 17-15-10 0-16 5-17 15z" fill={LEAF} />
          <path d="M24 34c-5-4-5-11 0-16 5 5 5 12 0 16z" fill={LEAF} />
        </>
      )}
      {kind === 'tree' && (
        <>
          <path d="M24 68V36M24 52l8-8" stroke="#7A4B22" strokeWidth="5" strokeLinecap="round" />
          <g fill="#2F7D3B"><circle cx="24" cy="17" r="15" /><circle cx="12" cy="29" r="11" /><circle cx="36" cy="29" r="11" /><circle cx="24" cy="32" r="11" /></g>
          <g fill="#FF8A1F"><circle cx="19" cy="15" r="4" /><circle cx="32" cy="24" r="4" /><circle cx="13" cy="30" r="4" /></g>
        </>
      )}
    </svg>
  );
}

/** Planta de um hábito pela sequência: 7 dias vira muda, 30 dias (ou 4 semanas) dá fruto. */
export const plantOfStreak = (streak) => {
  const days = (streak?.current || 0) * (streak?.unit === 'weeks' ? 7 : 1);
  return days >= 28 && (streak?.unit === 'weeks' || days >= 30) ? 'tree' : days >= 7 ? 'seedling' : 'sprout';
};

/** Qual planta mostrar para um progresso de 0 a 1. */
export const plantFor = (pct) => (pct >= 1 ? 'tree' : pct >= 0.34 ? 'seedling' : 'sprout');

const FILL = { sprout: 1.1, seedling: 0.82, tree: 0.9 };

/** Quadradinho colorido com a planta, para listas de metas. */
export function PlantTile({ tone = 'mustard', kind = 'sprout', size = 46 }) {
  return (
    <span className={`plant-tile tone-${tone}`} style={{ width: size, height: size, borderRadius: size * 0.36 }} aria-hidden="true">
      <Plant kind={kind} height={size * FILL[kind]} />
    </span>
  );
}

/** Símbolo redondo colorido, para linhas de lista. `tone="mark"` é o neutro do tema. */
export function Dot({ tone = 'mark', icon, size = 46, children }) {
  return (
    <span className={`dot-badge tone-${tone}`} style={{ width: size, height: size }} aria-hidden="true">
      {icon ? <Icon name={icon} size={Math.round(size * 0.46)} stroke={2.2} /> : children}
    </span>
  );
}

/** Círculo de "feito": cheio com o visto, ou só o contorno. Decorativo; quem clica é o botão em volta. */
export function CheckMark({ done, size = 34 }) {
  return (
    <span className={`check-mark ${done ? 'on' : ''}`} style={{ width: size, height: size }} aria-hidden="true">
      {done && <Icon name="check" size={Math.round(size / 2)} stroke={3} />}
    </span>
  );
}
