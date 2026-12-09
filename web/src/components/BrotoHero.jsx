// Broto herói animado: clipes de vídeo do Muse (dez/2026) em web/public/broto/clipes/.
// Loops: repouso, aceno, livro, saudade, cochilo. Uma vez só: pulinho, cocegas, capacete.
// Em close (só o rosto, 520×624, arquivos close-*): repouso em loop; aceno, cocegas e pulinho uma vez só.
// Para não haver corte seco:
// - o loop toca em vaivém (o arquivo -re é o mesmo clipe de trás para a frente), então nunca salta ao começo;
// - uma reação espera o loop chegar à pose neutra mais próxima (acelerado, no sentido que for mais curto)
//   e entra com fusão curta; se a pose neutra estiver longe, entra direto com fusão mais longa;
// - ao terminar, o loop continua do quadro mais parecido com o fim da reação.
// Com a animação desligada (prefers-reduced-motion ou "Animações do Broto") fica a arte parada.
import { useEffect, useRef } from 'react';
import { useMascotMotion } from '../lib/session.jsx';

export const CLIP_PATH = '/broto/clipes/broto-';
const CLOSE_PATH = '/broto/clipes/close-';

/** Clipe de cada variante, quadro parado (sem animação) e texto alternativo.
 * O quadro parado é o primeiro quadro do clipe; na comemoração, um quadro feliz do pulinho. */
export const BROTO_HERO = {
  saudando: { loop: 'aceno', alt: 'Broto acenando' },
  repouso: { loop: 'repouso', alt: 'Broto' },
  foco: { loop: 'livro', alt: 'Broto concentrado segurando um livro' },
  comemorando: { loop: 'repouso', intro: 'pulinho', still: 'comemorando', alt: 'Broto comemorando' },
  saudade: { loop: 'saudade', alt: 'Broto com saudade' },
  descanso: { loop: 'cochilo', alt: 'Broto cochilando' },
  // Close do rosto: topo das telas de entrada e do Início
  rosto: { close: true, loop: 'repouso', alt: 'Broto' },
  rostoSaudando: { close: true, loop: 'repouso', intro: 'aceno', still: 'aceno', alt: 'Broto acenando' },
};

/** Clipes que tocam uma vez por cima do loop e devolvem a pose neutra. */
export const BROTO_ONE_SHOTS = ['pulinho', 'cocegas', 'capacete'];

// Medido nos arquivos de vídeo (dez/2026). d: duração em segundos;
// n: janelas em que o loop está na pose neutra; r: onde o loop retoma depois de cada reação.
const LOOP_DATA = {
  repouso: { d: 4.917, n: [[0, 0.29], [3.88, 3.92], [4.71, 4.88]], r: { pulinho: 4.62, cocegas: 4.75, capacete: 4.33 } },
  aceno: { d: 3.042, n: [[0, 0.29], [3, 3]], r: { pulinho: 0, cocegas: 0.12, capacete: 0.17 } },
  livro: { d: 3.417, n: [[0, 0.12], [0.29, 0.38], [0.46, 0.54]], r: { pulinho: 0.58, cocegas: 0.5, capacete: 0.5 } },
  saudade: { d: 5, n: [[0, 0.25], [4.67, 4.96]], r: { pulinho: 0.21, cocegas: 4.96, capacete: 4.67 } },
  cochilo: { d: 4.75, n: [[0, 0.25], [0.54, 0.62], [0.96, 1.17]], r: { pulinho: 1, cocegas: 0.08, capacete: 1 } },
  'close-repouso': { d: 4.417, n: [[3.33, 3.5], [4, 4.29]], r: { aceno: 3.375, cocegas: 3.458, pulinho: 4 } },
};

const RATE = 2; // velocidade para chegar à pose neutra
const MAX_WAIT = 0.45; // espera máxima (s) antes de desistir e fundir direto
const FADE = 120;
const FADE_FAR = 260;
const EDGE = 0.05; // folga das pontas do vaivém

// Nos clipes o Broto ocupa 76% da altura (sobra espaço para o pulo); a arte parada ocupava 85%.
// O zoom padrão devolve esse tamanho, com os pés fixos. Use zoom={1} onde o pulinho toca.
const DEFAULT_ZOOM = 1.12;

const fill = (style, zoom) => ({
  position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block',
  objectFit: style?.objectFit || 'cover', objectPosition: style?.objectPosition || '50% 50%',
  transform: zoom !== 1 ? `scale(${zoom})` : undefined, transformOrigin: '50% 95%',
});

const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });
const once = (el, ev) => new Promise((r) => { el.addEventListener(ev, r, { once: true }); });
export const show = (v, on, ms = 0) => { v.style.transition = ms ? `opacity ${ms}ms ease-in-out` : 'none'; v.style.opacity = on ? 1 : 0; };
export async function seek(v, t) {
  if (Math.abs(v.currentTime - t) < 0.01) return;
  v.currentTime = t;
  await Promise.race([once(v, 'seeked'), wait(400)]);
}

/** Controla os vídeos de um herói: vaivém do loop, reações e pausa fora da tela.
 * Também usado pela abertura da landing, que monta os próprios vídeos. */
export class BrotoPlayer {
  constructor(loop, fwd, rev, getShot) {
    this.data = LOOP_DATA[loop];
    this.f = fwd; this.r = rev; this.getShot = getShot;
    this.cur = fwd; this.shot = null; this.busy = false; this.running = false; this.alive = true;
    this.onEnd = (e) => { if (!this.busy) this.bounce(e.target); };
    fwd.addEventListener('ended', this.onEnd);
    rev.addEventListener('ended', this.onEnd);
  }

  destroy() {
    this.alive = false;
    this.f.removeEventListener('ended', this.onEnd);
    this.r.removeEventListener('ended', this.onEnd);
    [this.f, this.r].forEach((v) => v.pause());
  }

  // Posição no clipe original, seja qual for o vídeo que está tocando.
  pos() { return this.cur === this.f ? this.f.currentTime : this.data.d - this.r.currentTime; }

  setRunning(run) {
    this.running = run;
    const v = this.shot || this.cur;
    if (run) v.play().catch(() => {}); else { this.f.pause(); this.r.pause(); if (this.shot) this.shot.pause(); }
  }

  // Troca para o outro sentido no mesmo quadro (sem salto).
  async turn(p = this.pos()) {
    const next = this.cur === this.f ? this.r : this.f;
    await seek(next, next === this.f ? p : this.data.d - p);
    if (!this.alive) return;
    show(next, true); show(this.cur, false); this.cur.pause();
    this.cur = next;
  }

  async bounce(ended) {
    if (ended !== this.cur) return;
    await this.turn(ended === this.f ? this.data.d : 0);
    if (this.running && !this.busy) this.cur.play().catch(() => {});
  }

  // Leva o loop à pose neutra mais próxima; false se estiver longe demais.
  async toNeutral() {
    const p = this.pos();
    let best = null;
    this.data.n.forEach(([a, b]) => {
      const t = Math.min(Math.max(p, Math.max(a, EDGE)), Math.min(b, this.data.d - EDGE));
      if (best === null || Math.abs(t - p) < Math.abs(best - p)) best = t;
    });
    if (best === null || Math.abs(best - p) <= 0.04) return true;
    if (Math.abs(best - p) / RATE > MAX_WAIT || !this.running) return false;
    const forward = best > p;
    if (forward !== (this.cur === this.f)) await this.turn(p);
    const v = this.cur;
    v.playbackRate = RATE;
    v.play().catch(() => {});
    for (let i = 0; i < 80 && this.alive; i += 1) {
      await wait(15);
      const q = this.pos();
      if (forward ? q >= best : q <= best) break;
    }
    v.pause();
    v.playbackRate = 1;
    return true;
  }

  // Reação por cima do loop; ao terminar, o loop retoma do quadro mais parecido com o fim dela.
  async play(name, instant = false) {
    const v = this.getShot(name);
    if (!v || this.busy) return;
    this.busy = true;
    try {
      const near = instant || await this.toNeutral();
      const ms = instant ? 0 : near ? FADE : FADE_FAR;
      await seek(v, 0);
      this.shot = v;
      if (this.running) await v.play().catch(() => {});
      show(v, true, ms);
      await wait(ms);
      if (!this.alive) return;
      // Por baixo, o loop já fica parado no ponto de retomada, no sentido normal.
      this.f.pause(); this.r.pause();
      await seek(this.f, this.data.r[name] ?? 0);
      show(this.f, true); show(this.r, false); this.cur = this.f;
      if (!v.ended) await Promise.race([once(v, 'ended'), once(v, 'error')]);
      if (!this.alive) return;
      this.shot = null;
      if (this.running) this.f.play().catch(() => {});
      show(v, false, FADE);
    } finally {
      this.busy = false;
    }
  }
}

/**
 * @param {object} props
 * @param {'saudando'|'repouso'|'foco'|'comemorando'|'saudade'|'descanso'} [props.variant]
 * @param {boolean} [props.tickle] toque/clique faz cócegas (não use dentro de link ou botão)
 * @param {string} [props.oneShot] clipe de uma vez, já carregado; toca quando `oneShotKey` muda para um valor não vazio
 * @param {number} [props.zoom] aproximação do vídeo; 1 mostra o quadro inteiro
 */
export function BrotoHero({ variant = 'saudando', title, priority = false, className, style, tickle = false, oneShot, oneShotKey, zoom: zoomProp }) {
  const art = BROTO_HERO[variant] || BROTO_HERO.saudando;
  const path = art.close ? CLOSE_PATH : CLIP_PATH;
  const loopKey = art.close ? `close-${art.loop}` : art.loop;
  const zoom = zoomProp ?? (art.close ? 1 : DEFAULT_ZOOM);
  const motion = useMascotMotion();
  const wrapRef = useRef(null);
  const bodyRef = useRef(null);
  const fwdRef = useRef(null);
  const revRef = useRef(null);
  const shotEls = useRef({});
  const playerRef = useRef(null);
  const shots = [...new Set([art.intro, tickle && 'cocegas', oneShot].filter(Boolean))];

  // Um controlador por variante; a introdução (se houver) toca uma vez ao montar.
  useEffect(() => {
    if (!motion || !fwdRef.current || !revRef.current) return undefined;
    const player = new BrotoPlayer(loopKey, fwdRef.current, revRef.current, (n) => shotEls.current[n]);
    playerRef.current = player;
    let visible = true;
    const sync = () => player.setRunning(visible && !document.hidden);
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; sync(); });
    if (wrapRef.current) io.observe(wrapRef.current);
    document.addEventListener('visibilitychange', sync);
    sync();
    if (art.intro) player.play(art.intro, true);
    return () => {
      io.disconnect();
      document.removeEventListener('visibilitychange', sync);
      player.destroy();
      playerRef.current = null;
    };
  }, [motion, loopKey, art.intro]);

  useEffect(() => {
    if (motion && oneShot && oneShotKey && playerRef.current) playerRef.current.play(oneShot);
  }, [motion, oneShot, oneShotKey]);

  function onTickle() {
    const player = playerRef.current;
    if (!player || player.busy) return;
    // Resposta imediata ao toque enquanto o loop chega à pose neutra.
    if (bodyRef.current?.animate) {
      bodyRef.current.animate(
        [{ transform: 'scale(1)' }, { transform: 'scale(0.97, 0.955)', offset: 0.35 }, { transform: 'scale(1)' }],
        { duration: 260, easing: 'cubic-bezier(.3,.7,.4,1)' },
      );
    }
    player.play('cocegas');
  }

  const label = title ?? art.alt;
  const wrapStyle = { ...style, position: 'relative', display: 'block', overflow: 'hidden', objectFit: undefined, objectPosition: undefined };

  if (!motion) {
    return (
      <span className={className} style={wrapStyle}>
        <img src={`${path}${art.still || art.loop}.webp`} alt={label} loading={priority ? 'eager' : 'lazy'} decoding="async" draggable={false} style={fill(style, zoom)} />
      </span>
    );
  }

  const video = { muted: true, playsInline: true, disablePictureInPicture: true, preload: 'auto', 'aria-hidden': 'true' };
  return (
    <span
      ref={wrapRef}
      role="img"
      aria-label={label}
      className={className}
      style={{ ...wrapStyle, cursor: tickle ? 'pointer' : undefined, WebkitTapHighlightColor: 'transparent' }}
      onClick={tickle ? onTickle : undefined}
    >
      <span ref={bodyRef} style={{ position: 'absolute', inset: 0, transformOrigin: '50% 100%' }}>
        {/* Com introdução, o loop fica escondido até ela terminar. */}
        <video ref={fwdRef} key={`${loopKey}-f`} src={`${path}${art.loop}.mp4`} poster={`${path}${art.loop}.webp`} {...video} style={{ ...fill(style, zoom), opacity: art.intro ? 0 : 1 }} />
        <video ref={revRef} key={`${loopKey}-r`} src={`${path}${art.loop}-re.mp4`} {...video} style={{ ...fill(style, zoom), opacity: 0 }} />
        {shots.map((name) => (
          <video
            key={name}
            ref={(el) => { if (el) shotEls.current[name] = el; else delete shotEls.current[name]; }}
            src={`${path}${name}.mp4`}
            {...video}
            style={{ ...fill(style, zoom), opacity: name === art.intro ? 1 : 0 }}
          />
        ))}
      </span>
    </span>
  );
}
