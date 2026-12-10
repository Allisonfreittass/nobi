import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { BrotoHead } from '../components/Broto.jsx';
import { BrotoPlayer, CLIP_PATH, seek, show } from '../components/BrotoHero.jsx';
import { useMascotMotion } from '../lib/session.jsx';
import { useStatusBar } from '../lib/statusBar.js';
import { APP_NAME, MASCOT_NAME } from '../config.js';
import '../styles/landing.css';

// Landing (dez/2026): cartão coral com o Broto em vídeo. Abre com o rosto dele em close, ele dá risada
// e encolhe para o canto enquanto o título entra letra a letra; depois aparecem menu, texto e celular.
// Com a animação desligada (prefers-reduced-motion ou "Animações do Broto"), tudo já aparece no lugar.

const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });

// Apertão imediato no toque, enquanto o loop chega à pose neutra.
function poke(el) {
  if (!el?.animate) return;
  el.animate(
    [{ transform: 'scale(1)' }, { transform: 'scale(.97,.955)', offset: 0.35 }, { transform: 'scale(1)' }],
    { duration: 260, easing: 'cubic-bezier(.3,.7,.4,1)' },
  );
}

// Leva a cabeça do Broto ao centro do cartão, tomando a largura. No quadro do vídeo a cabeça (com as
// orelhas) ocupa 64% da largura e o meio dos olhos fica em 50% × 44%.
function zoomed(card, bear) {
  const c = card.getBoundingClientRect();
  const b = bear.getBoundingClientRect();
  const head = 0.64;
  const s = Math.max((c.width * 0.95) / (b.width * head), (c.height * 0.72) / (b.height * head));
  const tx = c.left + c.width / 2 - b.left - s * 0.5 * b.width;
  const ty = c.top + c.height * 0.5 - b.top - s * 0.44 * b.height;
  return `translate(${tx}px, ${ty}px) scale(${s})`;
}

// O navegador decodifica o vídeo com uma cor um pouco diferente da do arquivo: a página copia a cor
// do fundo do próprio vídeo, já decodificado, para a borda do quadro não aparecer.
function matchStage(video, el) {
  if (!el) return;
  try {
    const c = document.createElement('canvas');
    c.width = 48; c.height = 48;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(video, 0, 0, 48, 48);
    const d = g.getImageData(0, 0, 48, 48).data;
    const sum = [0, 0, 0];
    const pts = [[1, 1], [2, 2], [1, 12], [1, 24], [1, 36], [2, 46], [6, 2]];
    pts.forEach(([x, y]) => { const k = (y * 48 + x) * 4; sum[0] += d[k]; sum[1] += d[k + 1]; sum[2] += d[k + 2]; });
    el.style.setProperty('--lp-stage', `rgb(${sum.map((x) => Math.round(x / pts.length)).join(',')})`);
  } catch {
    // Sem canvas: fica a cor padrão.
  }
}

const CHIPS = [
  { color: 'var(--nobi-cat-treino)', paths: ['m6 20 4-5 3 2 2-5 4 2M9 10l3-3 3 2'], circle: true },
  { color: 'var(--nobi-cat-leitura)', paths: ['M4 5h6a2 2 0 0 1 2 2v12a2 2 0 0 0-2-2H4zM20 5h-6a2 2 0 0 0-2 2v12a2 2 0 0 1 2-2h6z'] },
  { color: 'var(--nobi-cat-estudo)', paths: ['M5 19c0-8 5-13 14-14-1 9-6 14-14 14Z', 'm5 19 8-8'] },
];

// Letras do título com o índice da animação (os três ícones contam como uma letra cada).
const Letters = ({ text, from }) => [...text].map((c, k) => (
  <span key={from + k} className="lp-ch" style={{ '--i': from + k }}>{c}</span>
));

function Title() {
  const l1 = 'Evoluir fica';
  const w2 = 'melhor';
  const l3 = 'quando é junto.';
  const chipsAt = l1.length;
  const w2At = chipsAt + CHIPS.length;
  return (
    <h1 className="lp-title" aria-label="Evoluir fica melhor quando é junto.">
      <span className="lp-ln" aria-hidden="true"><Letters text={l1} from={0} /></span>
      <span className="lp-ln" aria-hidden="true">
        <span className="lp-chips">
          {CHIPS.map((chip, k) => (
            <span key={chip.color} className="lp-chip" style={{ '--i': chipsAt + k }}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" style={{ color: chip.color }}>
                {chip.circle && <circle cx="14" cy="4.5" r="2" />}
                {chip.paths.map((d) => <path key={d} d={d} />)}
              </svg>
            </span>
          ))}
        </span>
        <Letters text={w2} from={w2At} />
      </span>
      <span className="lp-ln" aria-hidden="true"><Letters text={l3} from={w2At + w2.length} /></span>
    </h1>
  );
}

const PhoneIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="6.5" y="2.5" width="11" height="19" rx="2.8" /><path d="M10.5 18.5h3" /></svg>
);
const LaptopIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="4" y="5" width="16" height="10.5" rx="1.8" /><path d="M2 19h20" /></svg>
);

// Celular ilustrativo, com nomes e números de exemplo.
function PhonePreview() {
  return (
    <div className="lp-phone" aria-hidden="true">
      <div className="lp-phone-island" />
      <div className="lp-phone-bar"><span>9:41</span><span>100%</span></div>
      <div className="lp-phone-top"><img src={`${CLIP_PATH}rosto.webp`} alt="" loading="lazy" decoding="async" /></div>
      <div className="lp-phone-sheet">
        <div className="lp-phone-hi">Bom dia, Rafa.</div>
        <div className="lp-phone-row"><i style={{ background: 'var(--nobi-cat-treino)' }} />Correr 5 km<span>feito</span></div>
        <div className="lp-phone-row"><i style={{ background: 'var(--nobi-cat-leitura)' }} />Ler 20 páginas<span>pág. 112</span></div>
        <div className="lp-phone-row"><i style={{ background: 'var(--nobi-cat-estudo)' }} />Estudar inglês<span>15 min</span></div>
      </div>
    </div>
  );
}

function Hero({ rootRef }) {
  const motion = useMascotMotion();
  const cardRef = useRef(null);
  const bearRef = useRef(null);
  const bearInRef = useRef(null);
  const fwdRef = useRef(null);
  const revRef = useRef(null);
  const tickleRef = useRef(null);
  const playerRef = useRef(null);
  const openingRef = useRef(false);
  const [intro, setIntro] = useState(motion);
  const [shown, setShown] = useState(!motion);

  // 1% da largura e da altura do cartão, usado nas posições do CSS.
  useLayoutEffect(() => {
    const card = cardRef.current;
    const measure = () => {
      const r = card.getBoundingClientRect();
      card.style.setProperty('--lp-cqw', `${r.width / 100}px`);
      card.style.setProperty('--lp-cqh', `${r.height / 100}px`);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(card);
    return () => ro.disconnect();
  }, []);

  // Antes da primeira pintura, o Broto já fica em close (sem piscar no canto).
  useLayoutEffect(() => {
    if (motion) bearRef.current.style.transform = zoomed(cardRef.current, bearRef.current);
  }, [motion]);

  useEffect(() => {
    if (!motion) {
      setIntro(false);
      setShown(true);
      return undefined;
    }
    const f = fwdRef.current;
    const bear = bearRef.current;
    const card = cardRef.current;
    const player = new BrotoPlayer('repouso', f, revRef.current, (n) => (n === 'cocegas' ? tickleRef.current : null));
    playerRef.current = player;
    let visible = true;
    let alive = true;
    let started = false;
    let timer = 0;
    const sync = () => player.setRunning(visible && !document.hidden);
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; sync(); });
    io.observe(bear);
    document.addEventListener('visibilitychange', sync);
    sync();

    async function opening() {
      openingRef.current = true;
      bear.style.transition = 'none';
      bear.style.transform = zoomed(card, bear);
      await wait(1500);
      if (!alive) return;
      poke(bearInRef.current);
      player.play('cocegas');
      await wait(1250);
      if (!alive) return;
      setShown(true);
      bear.style.transition = 'transform 1.15s var(--lp-ease)';
      bear.style.transform = 'none';
      await wait(250);
      if (!alive) return;
      setIntro(false);
      await wait(1600);
      openingRef.current = false;
    }

    const onData = () => matchStage(f, rootRef.current);
    // Começa quando o primeiro quadro já pode ser mostrado, para o close não abrir vazio.
    const go = () => {
      if (started || !alive) return;
      started = true;
      clearTimeout(timer);
      if (f.readyState >= 2) onData(); else f.addEventListener('loadeddata', onData, { once: true });
      opening();
    };
    if (f.readyState >= 2) go();
    else {
      f.addEventListener('loadeddata', go, { once: true });
      timer = setTimeout(go, 2500);
    }

    return () => {
      alive = false;
      clearTimeout(timer);
      f.removeEventListener('loadeddata', go);
      f.removeEventListener('loadeddata', onData);
      io.disconnect();
      document.removeEventListener('visibilitychange', sync);
      player.destroy();
      playerRef.current = null;
      openingRef.current = false;
    };
  }, [motion, rootRef]);

  function onTickle() {
    const player = playerRef.current;
    if (!player || player.busy || openingRef.current) return;
    poke(bearInRef.current);
    player.play('cocegas');
  }

  const video = { muted: true, playsInline: true, disablePictureInPicture: true, preload: 'auto', 'aria-hidden': 'true' };
  return (
    <header ref={cardRef} className={`lp-card${intro ? ' is-intro' : ''}${shown ? ' is-shown' : ''}`}>
      <svg className="lp-lines" viewBox="0 0 1200 800" preserveAspectRatio="none" aria-hidden="true">
        <path d="M-40 520 C 160 120, 520 40, 760 210 S 1140 640, 1260 300" />
        <path d="M180 900 C 260 560, 520 520, 640 640 S 980 980, 1180 120" />
      </svg>

      <div
        ref={bearRef}
        className="lp-bear"
        role="img"
        aria-label={`${MASCOT_NAME}, o urso do ${APP_NAME}. Toque para fazer cócegas.`}
        onClick={motion ? onTickle : undefined}
      >
        <div ref={bearInRef} className="lp-bear-in">
          {motion ? (
            <>
              <video ref={fwdRef} src={`${CLIP_PATH}repouso.mp4`} poster={`${CLIP_PATH}repouso.webp`} {...video} />
              <video ref={revRef} className="lp-v-hidden" src={`${CLIP_PATH}repouso-re.mp4`} {...video} />
              <video ref={tickleRef} className="lp-v-hidden" src={`${CLIP_PATH}cocegas.mp4`} {...video} />
            </>
          ) : (
            <img src={`${CLIP_PATH}repouso.webp`} alt="" decoding="async" />
          )}
        </div>
      </div>

      <nav className="lp-nav" aria-label="Principal">
        <Link className="lp-logo" to="/" aria-label={`${APP_NAME}, início`}>
          <span className="lp-logo-icon"><BrotoHead size={40} /></span>{APP_NAME}
        </Link>
        <div className="lp-pills">
          <a href="#funcionalidades">Funcionalidades</a>
          <a href="#broto">O {MASCOT_NAME}</a>
          <a href="#sobre">Sobre</a>
        </div>
        <div className="lp-right">
          <Link to="/entrar" className="lp-entrar">Entrar</Link>
          <Link to="/entrar?modo=criar" className="lp-btn lp-nav-cta">Criar conta</Link>
        </div>
      </nav>

      <Title />

      <div className="lp-side">
        <p className="lp-lead">Cada objetivo com a sua sequência e amigos para celebrar cada passo. O {MASCOT_NAME} comemora com você.</p>
        <div className="lp-ctas"><Link to="/entrar?modo=criar" className="lp-btn lp-side-cta">Criar conta grátis</Link></div>
        <div className="lp-plat" role="note" aria-label="Funciona no navegador do celular e do computador">
          <span className="lp-badge"><PhoneIcon /><span><small>Use no</small>celular</span></span>
          <span className="lp-badge"><LaptopIcon /><span><small>Use no</small>computador</span></span>
        </div>
      </div>

      <PhonePreview />
    </header>
  );
}

// Expressão do Broto em vídeo: vaivém sem salto (o pulinho repete com uma pausa); só toca na tela.
function MoodClip({ name, still }) {
  const motion = useMascotMotion();
  const tileRef = useRef(null);
  const fwdRef = useRef(null);
  const revRef = useRef(null);
  const bounce = name !== 'pulinho';

  useEffect(() => {
    if (!motion) return undefined;
    const f = fwdRef.current;
    const r = revRef.current;
    const vids = r ? [f, r] : [f];
    let cur = 0;
    let on = false;
    let alive = true;
    let timer = 0;
    const onEnd = async (e) => {
      if (!on || !alive) return;
      if (!r) {
        timer = setTimeout(() => { if (on && alive) { f.currentTime = 0; f.play().catch(() => {}); } }, 1400);
        return;
      }
      const from = e.target;
      const to = from === f ? r : f;
      await seek(to, 0);
      if (!alive || !on) return;
      show(to, true); show(from, false);
      cur = vids.indexOf(to);
      to.play().catch(() => {});
    };
    vids.forEach((v) => v.addEventListener('ended', onEnd));
    const io = new IntersectionObserver(([e]) => {
      on = e.isIntersecting;
      if (on) {
        vids.forEach((v) => { v.preload = 'auto'; });
        vids[cur].play().catch(() => {});
      } else {
        clearTimeout(timer);
        vids.forEach((v) => v.pause());
      }
    }, { threshold: 0.2 });
    io.observe(tileRef.current);
    return () => {
      alive = false;
      clearTimeout(timer);
      io.disconnect();
      vids.forEach((v) => { v.removeEventListener('ended', onEnd); v.pause(); });
    };
  }, [motion, name]);

  const video = { muted: true, playsInline: true, disablePictureInPicture: true, preload: 'metadata', 'aria-hidden': 'true' };
  return (
    <div ref={tileRef} className="lp-tile">
      {motion ? (
        <>
          <video ref={fwdRef} src={`${CLIP_PATH}${name}.mp4`} poster={`${CLIP_PATH}${still || name}.webp`} {...video} />
          {bounce && <video ref={revRef} className="lp-v-hidden" src={`${CLIP_PATH}${name}-re.mp4`} {...video} />}
        </>
      ) : (
        <img src={`${CLIP_PATH}${still || name}.webp`} alt="" loading="lazy" decoding="async" />
      )}
    </div>
  );
}

const MOODS = [
  { clip: 'pulinho', still: 'comemorando', title: 'Comemora', text: 'cada conquista sua' },
  { clip: 'livro', title: 'Foca', text: 'com você nos desafios' },
  { clip: 'cochilo', title: 'Descansa', text: 'nos dias de folga' },
  { clip: 'saudade', title: 'Sente saudade', text: 'sem cobrar nada' },
];

const PRINCIPLES = [
  {
    title: 'Sem culpa', color: 'var(--nobi-brasa)',
    text: 'Perdeu a sequência? Nada de aviso vermelho. Seu nível e suas conquistas ficam.',
    icon: <path d="M12 21s-7-4.5-9.5-9A5.5 5.5 0 0 1 12 6a5.5 5.5 0 0 1 9.5 6c-2.5 4.5-9.5 9-9.5 9Z" />,
  },
  {
    title: 'Privado por padrão', color: 'var(--nobi-orbita)',
    text: 'Um objetivo que você nunca postou é só seu. Você escolhe quem vê seu perfil.',
    icon: <><rect x="5" y="10.5" width="14" height="10" rx="2.5" /><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" /></>,
  },
  {
    title: 'Lembretes com respeito', color: 'var(--nobi-cat-estudo)',
    text: 'No máximo um por dia, no horário que você escolher, e só se faltar algo.',
    icon: <><path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15Z" /><path d="M10 21h4" /></>,
  },
];

function Features() {
  return (
    <section className="lp-sec" id="funcionalidades" aria-labelledby="lp-f">
      <span className="lp-kicker lp-rv">Funcionalidades</span>
      <h2 className="lp-h2 lp-rv" id="lp-f">Pequenos passos, todo dia, do seu jeito.</h2>
      <div className="lp-grid3">
        <article className="lp-feat lp-rv">
          <div className="lp-vis" aria-hidden="true">
            <div className="lp-mini"><i style={{ background: 'var(--nobi-cat-leitura)' }} />Ler 20 min<b>21<small>dias</small></b></div>
            <div className="lp-mini"><i style={{ background: 'var(--nobi-cat-habito)' }} />Beber 2 L de água<b>12<small>dias</small></b></div>
            <div className="lp-mini"><i style={{ background: 'var(--nobi-cat-treino)' }} />Treinar 4x<b>6<small>sem.</small></b></div>
          </div>
          <span className="lp-n">01</span>
          <h3>Cada objetivo com a sua sequência</h3>
          <p>Treino, leitura, estudo, hábitos ou projetos. Dias de descanso não quebram nada, e pular um objetivo não derruba os outros.</p>
        </article>
        <article className="lp-feat lp-rv">
          <div className="lp-vis" aria-hidden="true">
            <div className="lp-mini">Publicar no feed<span className="lp-tog" /></div>
            <span className="lp-hint">Não vai pro feed. Conta normalmente nas suas sequências e estatísticas.</span>
          </div>
          <span className="lp-n">02</span>
          <h3>Você decide o que posta</h3>
          <p>Registrar leva um toque. Compartilhar é sempre uma escolha do momento, para amigos ou para todos. Nada vai pro feed sozinho.</p>
        </article>
        <article className="lp-feat lp-rv">
          <div className="lp-vis" aria-hidden="true">
            <div className="lp-rank is-first"><em>1</em>Júlia<b>325</b></div>
            <div className="lp-rank is-me"><em>2</em>Você<b>270</b></div>
            <div className="lp-rank"><em>3</em>Caio<b>255</b></div>
          </div>
          <span className="lp-n">03</span>
          <h3>Desafios com amigos</h3>
          <p>No modo Juntos, o grupo mantém uma sequência só e ninguém é punido por uma pessoa. Na Disputa, um ranking semanal que zera todo domingo.</p>
        </article>
      </div>
    </section>
  );
}

function MeetBroto() {
  return (
    <section className="lp-sec" id="broto" aria-labelledby="lp-b">
      <span className="lp-kicker lp-rv">O {MASCOT_NAME}</span>
      <h2 className="lp-h2 lp-rv" id="lp-b">Ele sente junto com você.</h2>
      <p className="lp-sub lp-rv">O {MASCOT_NAME} acompanha o seu dia: comemora quando você cumpre, foca nos desafios e, se você some, só diz “que bom te ver”.</p>
      <div className="lp-moods">
        {MOODS.map((m) => (
          <figure key={m.clip} className="lp-mood lp-rv">
            <MoodClip name={m.clip} still={m.still} />
            <figcaption>{m.title}<span>{m.text}</span></figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}

function About() {
  return (
    <section className="lp-sec" id="sobre" aria-labelledby="lp-s">
      <span className="lp-kicker lp-rv">Sobre</span>
      <h2 className="lp-h2 lp-rv" id="lp-s">Feito para você continuar.</h2>
      <div className="lp-about">
        <div className="lp-story lp-rv">
          <p>O {APP_NAME} é uma <strong>rede social de evolução pessoal</strong>. Você acompanha os seus objetivos, registra o que fez em um toque e divide os avanços com quem torce por você.</p>
          <p>Sem ranking de quem é melhor, sem aviso vermelho quando a vida aperta. A ideia é simples: <strong>evoluir fica melhor quando é junto.</strong></p>
          <span className="lp-sig">{APP_NAME}.</span>
        </div>
        <ul className="lp-princ">
          {PRINCIPLES.map((p) => (
            <li key={p.title} className="lp-rv">
              <span className="lp-princ-ic" aria-hidden="true">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" style={{ color: p.color }}>{p.icon}</svg>
              </span>
              <div><h3>{p.title}</h3><p>{p.text}</p></div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export default function Landing() {
  const rootRef = useRef(null);
  useStatusBar('#F7F5F0'); // a landing ainda não tem o céu no topo

  // Seções aparecem ao rolar.
  useEffect(() => {
    const io = new IntersectionObserver((entries) => entries.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
    }), { threshold: 0.15 });
    rootRef.current.querySelectorAll('.lp-rv').forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  return (
    <div ref={rootRef} className="lp">
      <Hero rootRef={rootRef} />
      <main>
        <Features />
        <MeetBroto />
        <About />
        <section className="lp-final lp-rv" aria-labelledby="lp-c">
          <span className="lp-app-icon"><BrotoHead size={112} title={`Ícone do ${APP_NAME}`} /></span>
          <h2 id="lp-c">Comece hoje.</h2>
          <p>Seu primeiro objetivo leva menos de um minuto.</p>
          <Link to="/entrar?modo=criar" className="lp-btn">Criar conta grátis</Link>
        </section>
      </main>

      <footer className="lp-foot">
        <span>© {new Date().getFullYear()} {APP_NAME}</span>
        <nav aria-label="Rodapé">
          <Link to="/termos">Termos de uso</Link>
          <Link to="/privacidade">Privacidade</Link>
        </nav>
      </footer>
    </div>
  );
}
