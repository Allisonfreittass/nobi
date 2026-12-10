// Nobi — mascote Broto: o urso branco com capacete de planta (arte do Muse, dez/2026).
// Um personagem só, sempre de corpo inteiro e sem fundo, em web/public/broto/poses/.
// Exceções: ícone e logo do app (<BrotoHead />) e avatar (<BrotoFace />), que são o rosto.
//
// stage (nível) e golden (sequência >= 7 dias) seguem calculados pelo servidor. Enquanto não há
// arte por estágio, todos os níveis usam a mesma arte; golden vira um brilho dourado em volta.
// Os acessórios também esperam arte própria: o urso ainda não os veste.

import React from 'react';

export const STAGES = ['broto', 'muda', 'botao', 'flor'];
export const EXPRESSIONS = ['padrao', 'comemorando', 'foco', 'saudade', 'descanso'];

/** Poses recortadas: largura / altura da arte e texto alternativo. */
export const POSES = {
  still: { ratio: 554 / 720, alt: 'Broto de pé' },
  wave: { ratio: 574 / 720, alt: 'Broto acenando' },
  happy: { ratio: 569 / 720, alt: 'Broto contente' },
  laugh: { ratio: 572 / 720, alt: 'Broto rindo' },
  read: { ratio: 545 / 720, alt: 'Broto lendo um livro' },
  sad: { ratio: 565 / 720, alt: 'Broto com saudade' },
  sleep: { ratio: 543 / 720, alt: 'Broto cochilando' },
};

const POSE_OF = { padrao: 'still', comemorando: 'laugh', foco: 'read', saudade: 'sad', descanso: 'sleep' };

export function stageFromLevel(level) {
  if (level >= 50) return 'flor';
  if (level >= 25) return 'botao';
  if (level >= 10) return 'muda';
  return 'broto';
}

export function isGolden(maxActiveStreakDays) {
  return maxActiveStreakDays >= 7;
}

/** Arte de uma pose; até 180 px de altura usa a versão menor. */
export function poseSrc(pose, height = 720) {
  return `/broto/poses/${POSES[pose] ? pose : 'still'}${height <= 180 ? '-sm' : ''}.webp`;
}

/**
 * Broto de corpo inteiro, sem fundo.
 * @param {object} props
 * @param {keyof typeof POSES} [props.pose='still']
 * @param {number} [props.height=140] altura em px
 * @param {boolean} [props.golden] brilho dourado
 * @param {boolean} [props.calm=true] respira devagar (desliga com "Animações do Broto")
 * @param {string} [props.title] se informado, vira imagem acessível com esse texto; senão é decorativa
 */
export function BrotoPose({ pose = 'still', height = 140, golden = false, calm = true, title, priority = false, className = '' }) {
  const art = POSES[pose] || POSES.still;
  return (
    <span className={`broto-pose ${golden ? 'golden' : ''} ${className}`}>
      <img
        src={poseSrc(pose, height)}
        width={Math.round(height * art.ratio)}
        height={height}
        alt={title ?? ''}
        aria-hidden={title ? undefined : true}
        loading={priority ? 'eager' : 'lazy'}
        fetchPriority={priority ? 'high' : undefined}
        decoding={priority ? 'sync' : 'async'}
        draggable={false}
        className={calm ? 'broto-calm' : undefined}
        style={{ width: height * art.ratio, height, transformOrigin: '50% 100%' }}
      />
    </span>
  );
}

/**
 * Broto numa caixa quadrada, para listas, avisos e cartões.
 * @param {object} props
 * @param {boolean} [props.golden=false]
 * @param {'padrao'|'comemorando'|'foco'|'saudade'|'descanso'} [props.expression='padrao']
 * @param {number} [props.size=120] lado da caixa em px
 * @param {string} [props.title]
 * @param {boolean} [props.priority=false]
 */
export default function Broto({ golden = false, expression = 'padrao', size = 120, title, priority = false, className = '' }) {
  return (
    <span className={className} style={{ display: 'inline-flex', width: size, height: size, alignItems: 'flex-end', justifyContent: 'center', lineHeight: 0 }}>
      <BrotoPose pose={POSE_OF[expression] || 'still'} height={size} golden={golden} calm={false} title={title} priority={priority} />
    </span>
  );
}

/** Rosto do Broto num círculo, para avatar. */
export function BrotoFace({ size = 40 }) {
  return <img src="/broto/poses/face.webp" width={size} height={size} alt="" aria-hidden="true" loading="lazy" decoding="async" style={{ display: 'block', width: '100%', height: '100%', objectFit: 'cover' }} />;
}

/** Ícone do app (o rosto atrás da colina). Escolhe o PNG mais próximo do tamanho pedido. */
export function BrotoHead({ size = 40, title, basePath = '/icon/' }) {
  const sizes = [24, 32, 40, 48, 64, 120, 152, 167, 180, 192, 512, 1024];
  const want = size * (typeof window !== 'undefined' ? window.devicePixelRatio || 2 : 2);
  const pick = sizes.find((s) => s >= want) || 1024;
  return (
    <img
      src={`${basePath}nobi-icon-${pick}.png?v=3`}
      width={size}
      height={size}
      alt={title ?? ''}
      aria-hidden={title ? undefined : true}
      style={{ borderRadius: '22.5%', display: 'block' }}
    />
  );
}

/** Pré-carrega as poses de um estado (ex.: antes de abrir a tela de Conquista). */
export function preloadBroto(states = []) {
  states.forEach((st) => {
    const img = new Image();
    img.src = poseSrc(st.pose || POSE_OF[st.expression] || 'still');
  });
}
