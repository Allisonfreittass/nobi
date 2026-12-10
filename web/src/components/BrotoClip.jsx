// Broto em vídeo, sem fundo, para ficar em pé sobre qualquer cenário (dez/2026).
// Vídeo com transparência não é igual em todos os navegadores (o Safari pede outro formato). Por isso cada
// arquivo de /broto/anim/ traz a cor na metade de cima e o recorte na de baixo, e o canvas junta as duas.
// - `intro` toca uma vez e cai no `loop`; `tap` toca por cima quando `tapKey` muda.
// - Todos os clipes de reação começam e terminam na pose neutra, que é também o começo do loop "aceno".
// - Sem animação, sem WebGL ou com o vídeo bloqueado (modo de pouca energia), fica a arte parada.
import { useEffect, useRef } from 'react';
import { useMascotMotion } from '../lib/session.jsx';
import '../styles/broto-clip.css';

const PATH = '/broto/anim/';
const W = 432;
const H = 516;
const FADE = 160;

const VERTEX = 'attribute vec2 p;varying vec2 v;void main(){v=vec2(p.x,1.-p.y);gl_Position=vec4(p*2.-1.,0.,1.);}';
const FRAGMENT = `precision mediump float;varying vec2 v;uniform sampler2D t;uniform float o;
void main(){
  vec3 c=texture2D(t,vec2(v.x,v.y*.5*.998)).rgb;
  float a=clamp((texture2D(t,vec2(v.x,.5+v.y*.5*.998+.001)).g-.04)/.92,0.,1.)*o;
  gl_FragColor=vec4(c*a,a);
}`;

function createPainter(canvas) {
  const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false });
  if (!gl) return null;
  const program = gl.createProgram();
  [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]].forEach(([type, source]) => {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  });
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
  const position = gl.getAttribLocation(program, 'p');
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]
    .forEach(([key, value]) => gl.texParameteri(gl.TEXTURE_2D, key, value));
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const opacity = gl.getUniformLocation(program, 'o');
  return {
    clear() { gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); },
    draw(video, alpha) {
      gl.uniform1f(opacity, alpha);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, video);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
    free() { gl.getExtension('WEBGL_lose_context')?.loseContext(); },
  };
}

/** Toca os clipes de um Broto dentro de `box`. */
function createPlayer(box, { loop, intro, tap }) {
  // Direto na classe, sem estado do React: a arte parada some no mesmo quadro em que o vídeo aparece
  const onReady = (on) => box.classList.toggle('is-ready', on);
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const painter = createPainter(canvas);
  if (!painter) return null;

  const videos = {};
  [...new Set([intro, loop, tap].filter(Boolean))].forEach((name) => {
    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.setAttribute('playsinline', '');
    video.disablePictureInPicture = true;
    video.disableRemotePlayback = true;
    video.preload = 'auto';
    video.loop = name === loop;
    video.src = `${PATH}${name}.mp4`;
    box.append(video);
    videos[name] = video;
  });
  box.append(canvas);

  let current = intro || loop;
  let previous = null; // some por baixo enquanto o atual aparece
  let fadeStart = 0;
  let running = false;
  let frame = 0;
  let ready = false;
  let lastPaint = '';

  const play = (name) => videos[name].play().catch(() => {});
  const canPaint = (video) => video.readyState >= 2 && !video.seeking;

  function change(name, fade) {
    if (previous) videos[previous].pause();
    previous = current;
    current = name;
    fadeStart = fade ? 0 : -1;
    videos[name].currentTime = 0;
    if (running) play(name);
  }

  function paint(now) {
    if (!running) return;
    frame = requestAnimationFrame(paint);
    const video = videos[current];
    let mix = 1;
    if (previous) {
      // O clipe novo só entra quando já tem quadro para mostrar: nunca pisca
      if (!canPaint(video)) mix = 0;
      else if (fadeStart >= 0) { fadeStart = fadeStart || now; mix = Math.min(1, (now - fadeStart) / FADE); }
      if (mix === 1) { videos[previous].pause(); previous = null; }
    }
    const under = previous && videos[previous];
    if (!canPaint(under || video)) return;
    const key = `${current}${video.currentTime}/${under ? under.currentTime : ''}/${mix}`;
    if (key === lastPaint) return;
    lastPaint = key;
    painter.clear();
    if (under) painter.draw(under, 1);
    if (mix > 0) painter.draw(video, mix);
    if (!ready) { ready = true; onReady(true); }
  }

  // Introdução e toque terminam na pose neutra, igual ao começo do loop: troca direta
  [intro, tap].filter((name) => name && name !== loop).forEach((name) => {
    videos[name].addEventListener('ended', () => { if (current === name) change(loop, false); });
  });
  canvas.addEventListener('webglcontextlost', () => { running = false; cancelAnimationFrame(frame); onReady(false); });

  return {
    run(on) {
      if (on === running) return;
      running = on;
      if (on) { play(current); frame = requestAnimationFrame(paint); } else {
        cancelAnimationFrame(frame);
        Object.values(videos).forEach((video) => video.pause());
      }
    },
    tap() {
      if (!tap || current === tap) return;
      change(tap, true);
    },
    destroy() {
      running = false;
      cancelAnimationFrame(frame);
      onReady(false);
      Object.values(videos).forEach((video) => { video.pause(); video.removeAttribute('src'); video.load(); video.remove(); });
      canvas.remove();
      painter.free();
    },
  };
}

/**
 * Ocupa a altura que o CSS der ao `className`: é a altura do Broto em pé; o pulo passa dela para cima.
 * @param {object} props
 * @param {'aceno'|'pulinho'|'livro'|'cochilo'|'saudade'} props.loop
 * @param {string} [props.intro] clipe que toca uma vez antes do loop
 * @param {string} [props.tap] clipe de reação, disparado quando `tapKey` muda
 * @param {number} [props.tapKey]
 * @param {string} props.pose arte parada usada quando a animação está desligada
 */
export function BrotoClip({ loop, intro, tap, tapKey = 0, pose, className = '', priority = false }) {
  const motion = useMascotMotion();
  const boxRef = useRef(null);
  const playerRef = useRef(null);

  useEffect(() => {
    const box = boxRef.current;
    if (!motion || !box) return undefined;
    let near = false;
    const sync = () => {
      const on = near && !document.hidden;
      if (on && !playerRef.current) playerRef.current = createPlayer(box, { loop, intro, tap });
      playerRef.current?.run(on);
    };
    // Só baixa e toca perto da tela
    const io = new IntersectionObserver(([entry]) => { near = entry.isIntersecting; sync(); }, { rootMargin: '200px 0px' });
    io.observe(box);
    document.addEventListener('visibilitychange', sync);
    return () => {
      io.disconnect();
      document.removeEventListener('visibilitychange', sync);
      playerRef.current?.destroy();
      playerRef.current = null;
    };
  }, [motion, loop, intro, tap]);

  useEffect(() => { if (tapKey) playerRef.current?.tap(); }, [tapKey]);

  if (!motion) {
    return <span className={`broto-clip ${className}`}><img className="pose" src={pose} alt="" loading={priority ? 'eager' : 'lazy'} draggable={false} /></span>;
  }
  return (
    <span ref={boxRef} className={`broto-clip ${className}`}>
      <img src={`${PATH}${intro || loop}.webp`} width={W} height={H} alt="" loading={priority ? 'eager' : 'lazy'} fetchPriority={priority ? 'high' : undefined} draggable={false} />
    </span>
  );
}
