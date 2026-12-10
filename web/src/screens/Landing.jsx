import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { BrotoHead, poseSrc } from '../components/Broto.jsx';
import { Plant } from '../components/Garden.jsx';
import Icon from '../components/Icon.jsx';
import { useMascotMotion } from '../lib/session.jsx';
import { useStatusBar } from '../lib/statusBar.js';
import { APP_NAME, MASCOT_NAME } from '../config.js';
import '../styles/landing.css';

// Landing no estilo "Jardim em blocos" (dez/2026): começa de dia, com o Broto em pé sobre os blocos
// do app, e termina de noite. Os números e nomes dos blocos são de exemplo.

const SIGN_UP = '/entrar?modo=criar';
const LINKS = [['#como-funciona', 'Como funciona'], ['#broto', `O ${MASCOT_NAME}`], ['#sobre', 'Sobre']];

/** Duas colinas que se misturam com o fundo da página. */
function Hills({ className = '' }) {
  return (
    <svg className={`lp-hills ${className}`} viewBox="0 0 390 300" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id={`lp-hill${className}`} x1="0" y1="60" x2="0" y2="300" gradientUnits="userSpaceOnUse">
          <stop style={{ stopColor: 'var(--lp-hill-near)' }} />
          <stop offset="1" style={{ stopColor: 'var(--lp-hill-end)' }} />
        </linearGradient>
      </defs>
      <path d="M0 62C70 20 130 46 210 38S340 4 390 30V300H0Z" style={{ fill: 'var(--lp-hill-far)' }} />
      <path d="M0 108C90 66 170 64 240 74S350 96 390 82V300H0Z" fill={`url(#lp-hill${className})`} />
    </svg>
  );
}

function Nav() {
  const [open, setOpen] = useState(false);
  const buttonRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') { setOpen(false); buttonRef.current?.focus(); } };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <nav className="lp-nav" aria-label="Principal">
      <Link className="lp-logo" to="/" aria-label={`${APP_NAME}, início`}><BrotoHead size={44} /><span>{APP_NAME}.</span></Link>
      <div className="lp-links">{LINKS.map(([to, label]) => <a key={to} href={to}>{label}</a>)}</div>
      <Link to="/entrar" className="lp-signin">Entrar</Link>
      <Link to={SIGN_UP} className="lp-btn sm">Criar conta</Link>
      <button ref={buttonRef} type="button" className="lp-menu-btn" aria-label={open ? 'Fechar menu' : 'Abrir menu'} aria-expanded={open} aria-controls="lp-menu" onClick={() => setOpen(!open)}>
        <Icon name={open ? 'close' : 'menu'} size={24} />
      </button>
      <div id="lp-menu" className="lp-menu" hidden={!open}>
        {LINKS.map(([to, label]) => <a key={to} href={to} onClick={() => setOpen(false)}>{label}</a>)}
        <Link to="/entrar">Entrar</Link>
      </div>
    </nav>
  );
}

// O Broto do topo: um toque e ele dá risada.
function HeroBroto() {
  const [laughing, setLaughing] = useState(false);
  useEffect(() => {
    if (!laughing) return undefined;
    const t = setTimeout(() => setLaughing(false), 1400);
    return () => clearTimeout(t);
  }, [laughing]);
  return (
    <div className="lp-star">
      <p className="lp-bubble" aria-hidden="true"><span>Faltam 2.</span> Tô de olho.</p>
      <button type="button" aria-label={`${MASCOT_NAME}, o urso do ${APP_NAME}. Toque para fazer cócegas.`} onClick={() => setLaughing(true)}>
        {/* As duas poses ficam carregadas: trocar não pisca */}
        <img className={`broto-calm ${laughing ? 'is-off' : ''}`} src={poseSrc('wave')} width="574" height="720" alt="" fetchPriority="high" decoding="sync" draggable={false} />
        <img className={`broto-calm ${laughing ? '' : 'is-off'}`} src={poseSrc('laugh')} width="572" height="720" alt="" draggable={false} />
      </button>
    </div>
  );
}

function Hero() {
  return (
    <header className="lp-hero">
      <Hills className="day" />
      <div className="lp-wrap">
        <Nav />
        <div className="lp-intro">
          <h1>Evoluir fica melhor quando é junto.</h1>
          <p>Cada meta vira uma planta, com a sua sequência e amigos para celebrar cada passo.</p>
          <div className="lp-ctas">
            <Link to={SIGN_UP} className="lp-btn">Criar conta grátis</Link>
            <Link to="/entrar" className="lp-btn light lp-only-wide">Já tenho conta</Link>
          </div>
        </div>
        <div className="lp-demo">
          <div className="lp-block tone-mustard lp-read">
            <span className="lp-on-top sprout" aria-hidden="true"><Plant kind="sprout" /></span>
            <span className="lp-on-top tree" aria-hidden="true"><Plant kind="tree" /></span>
            <HeroBroto />
            <div aria-hidden="true">
              <span className="lp-tag">Leitura</span><b>12 de 20</b><small>páginas lidas hoje</small>
              <span className="lp-in-block"><Plant kind="seedling" /></span><i className="lp-round dark"><Icon name="plus" size={26} stroke={2.6} /></i>
            </div>
          </div>
          <div className="lp-block tone-blue" aria-hidden="true">
            <span className="lp-tag">Água</span><b>1,2 L</b><small>de 2 litros</small>
            <span className="lp-in-block"><Plant kind="sprout" /></span><i className="lp-round light"><Icon name="plus" size={22} stroke={2.6} /></i>
          </div>
          <div className="lp-block tone-sage" aria-hidden="true">
            <span className="lp-tag">Treino</span><b>Feito</b><small>às 7h10</small>
            <span className="lp-in-block tree"><Plant kind="tree" /></span><i className="lp-round dark"><Icon name="check" size={22} stroke={2.8} /></i>
          </div>
        </div>
      </div>
    </header>
  );
}

const GROWTH = [['sprout', '1 dia'], ['seedling', '7 dias'], ['tree', '30 dias']];
const TEAM = [['C', 'Caio', 'mustard', true], ['J', 'Júlia', 'sage', true], ['V', 'Falta você', 'white', false]];
const RANKING = [['Júlia', 325], ['Você', 270], ['Caio', 255]];

function Features() {
  return (
    <section className="lp-wrap lp-sec" id="como-funciona" aria-labelledby="lp-f">
      <h2 id="lp-f">Pequenos passos, <span>todo dia, do seu jeito.</span></h2>
      <div className="lp-bento">
        <article className="lp-block tone-sage lp-growth lp-rv">
          <h3>Cada meta com a sua sequência</h3>
          <p>Treino, leitura, estudo ou hábito. Pular uma não derruba as outras, e dia de descanso não quebra nada.</p>
          <div className="lp-plants" aria-hidden="true">
            {GROWTH.map(([kind, label]) => <span key={kind} className={kind}><em>{label}</em><Plant kind={kind} /></span>)}
          </div>
        </article>
        <article className="lp-block tone-teal lp-share lp-rv">
          <h3>Você decide o que posta</h3>
          <p>Registrar leva um toque. Nada vai para o feed sozinho.</p>
          <div className="lp-choice" aria-hidden="true"><strong>Postar para os amigos</strong><i /><span>Desligado. A sequência conta igual.</span></div>
        </article>
        <article className="lp-block tone-blue lp-team lp-rv">
          <h3>Juntos, a sequência é uma só</h3>
          <p>O grupo cuida dela em equipe. Ninguém é punido pelo dia ruim de outra pessoa.</p>
          <div className="lp-people" aria-hidden="true">
            {TEAM.map(([letter, name, tone, done]) => (
              <span key={name}><b className={`tone-${tone}`}>{letter}<i className={done ? 'done' : ''}><Icon name={done ? 'check' : 'plus'} size={16} stroke={3} /></i></b>{name}</span>
            ))}
          </div>
        </article>
        <article className="lp-block tone-mustard lp-race lp-rv">
          <h3>Na disputa, vale ponto</h3>
          <p>O ranking é da semana e zera todo domingo.</p>
          <div className="lp-ranking" aria-hidden="true">
            {RANKING.map(([name, points], i) => <span key={name} style={{ '--w': `${(points / RANKING[0][1]) * 100}%` }}><b>{i + 1}</b>{name}<b>{points}</b></span>)}
          </div>
        </article>
      </div>
    </section>
  );
}

const MOODS = [
  { pose: 'laugh', tone: 'mustard', title: 'Comemora', says: 'Nada mal. Vou fingir que nem me emocionei.' },
  { pose: 'read', tone: 'teal', title: 'Foca', says: 'Pode estudar. Eu viro a página.' },
  { pose: 'sleep', tone: 'blue', title: 'Descansa', says: 'Fim de semana livre. Eu também durmo.' },
  { pose: 'sad', tone: 'clay', title: 'Sente saudade', says: 'Sumiu, hein? Guardei seu lugar.' },
];

function MeetBroto() {
  return (
    <section className="lp-sec lp-meet" id="broto" aria-labelledby="lp-b">
      <Hills className="meet" />
      <div className="lp-wrap">
        <h2 id="lp-b">Este é o {MASCOT_NAME}. <span>Ele sente junto com você.</span></h2>
        <p className="lp-lead">Comemora quando você cumpre, foca quando você foca e fala pouco. O que fala, fala na lata.</p>
        <div className="lp-moods">
          {MOODS.map((m) => (
            <figure key={m.pose} className="lp-rv">
              <img src={poseSrc(m.pose)} width="560" height="720" alt="" loading="lazy" decoding="async" draggable={false} />
              <figcaption className={`lp-block tone-${m.tone}`}><h3>{m.title}</h3><p>“{m.says}”</p></figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}

const PRINCIPLES = [
  { icon: 'heart', tone: 'mustard', title: 'Sem culpa', text: 'Perdeu a sequência? Nada de aviso vermelho. Seu nível e suas conquistas ficam.' },
  { icon: 'lock', tone: 'blue', title: 'Privado por padrão', text: 'Uma meta que você nunca postou é só sua. Você escolhe quem vê seu perfil.' },
  { icon: 'bell', tone: 'sage', title: 'Lembretes com respeito', text: 'No máximo um por dia, no horário que você escolher, e só se faltar algo.' },
];

function About() {
  return (
    <section className="lp-wrap lp-sec lp-about" id="sobre" aria-labelledby="lp-s">
      <div>
        <h2 id="lp-s">Feito para você continuar.</h2>
        <p className="lp-lead">O {APP_NAME} é uma rede social de evolução pessoal. Você acompanha as suas metas, registra o que fez em um toque e divide os avanços com quem torce por você.</p>
      </div>
      <ul>
        {PRINCIPLES.map((p) => (
          <li key={p.title} className="lp-rv">
            <i className={`tone-${p.tone}`} aria-hidden="true"><Icon name={p.icon} size={28} stroke={2.2} /></i>
            <div><h3>{p.title}</h3><p>{p.text}</p></div>
          </li>
        ))}
      </ul>
    </section>
  );
}

// Estrelas: posição em % da largura e em px da altura.
const STARS = [[6, 120], [15, 60], [23, 210], [31, 90], [12, 330], [49, 50], [70, 70], [78, 200], [87, 90], [94, 260], [83, 380], [5, 460], [97, 430]];

function Night() {
  return (
    <div className="lp-night">
      <div aria-hidden="true">{STARS.map(([x, y], i) => <i key={x} className="lp-dot" style={{ left: `${x}%`, top: y, opacity: i % 2 ? 0.6 : 0.9 }} />)}</div>
      <Hills className="night" />
      <section className="lp-wrap lp-final" aria-labelledby="lp-c">
        <h2 id="lp-c">Comece hoje.</h2>
        <p>Sua primeira meta leva menos de um minuto.</p>
        <Link to={SIGN_UP} className="lp-btn light">Criar conta grátis</Link>
        <div className="lp-sleeper" aria-hidden="true">
          <span className="seedling"><Plant kind="seedling" /></span><span className="sprout"><Plant kind="sprout" /></span><span className="tree"><Plant kind="tree" /></span>
          <div><p className="lp-bubble">Amanhã eu cobro.</p><img className="broto-calm" src={poseSrc('sleep')} width="543" height="720" alt="" loading="lazy" decoding="async" draggable={false} /></div>
        </div>
      </section>
      <footer className="lp-wrap lp-foot">
        <span>© {new Date().getFullYear()} {APP_NAME}</span>
        <nav aria-label="Rodapé"><Link to="/termos">Termos de uso</Link><Link to="/privacidade">Privacidade</Link></nav>
      </footer>
    </div>
  );
}

export default function Landing() {
  const rootRef = useRef(null);
  const motion = useMascotMotion();
  useStatusBar('#A9DCF5'); // a landing abre de dia mesmo com o aparelho no tema escuro

  // Blocos sobem e plantas crescem ao aparecer. Sem animação, tudo já está no lugar.
  useEffect(() => {
    if (!motion) return undefined;
    const root = rootRef.current;
    const io = new IntersectionObserver((entries) => entries.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
    }), { threshold: 0.15 });
    root.classList.add('is-moving');
    root.querySelectorAll('.lp-rv').forEach((el) => io.observe(el));
    return () => { io.disconnect(); root.classList.remove('is-moving'); };
  }, [motion]);

  return (
    <div ref={rootRef} className={`lp ${motion ? '' : 'no-mascot-motion'}`}>
      <Hero />
      <main><Features /><MeetBroto /><About /></main>
      <Night />
    </div>
  );
}
