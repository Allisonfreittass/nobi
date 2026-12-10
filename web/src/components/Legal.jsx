import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import Icon from './Icon.jsx';
import { Block, GardenScreen } from './Garden.jsx';
import { LEGAL_UPDATED } from '../config.js';

const DOCS = [['/termos', 'Termos'], ['/privacidade', 'Privacidade']];

/** Layout das páginas legais: título, sumário e seções numeradas, fácil de ler no celular. */
export default function Legal({ title, intro, sections, other }) {
  // Trocar de documento começa do topo; link direto para uma seção (#s3) continua valendo
  useEffect(() => { if (!window.location.hash) window.scrollTo(0, 0); }, []);
  return (
    <GardenScreen
      nav={false}
      className="legal-screen"
      title={title}
      sub={`Última atualização: ${LEGAL_UPDATED}`}
      back
      actions={<Link to="/" className="icon-btn" aria-label="Início"><Icon name="home" size={21} /></Link>}
      plants={[['sprout', 44, 90]]}
    >
      <nav className="legal-tabs" aria-label="Documentos">
        {DOCS.map(([to, label]) => <Link key={to} to={to} replace aria-current={to === other?.to ? undefined : 'page'}>{label}</Link>)}
      </nav>
      <Block tone="card" as="div" className="legal-doc">
        {intro && <p className="t-16">{intro}</p>}
        <nav aria-label="Sumário">
          <details className="legal-index">
            <summary className="t-16 strong">Sumário <Icon name="chevron" size={18} /></summary>
            <ol className="t-15">
              {sections.map((s, i) => <li key={i}><a href={`#s${i + 1}`}>{i + 1}. {s.title}</a></li>)}
            </ol>
          </details>
        </nav>
        <article className="stack gap-24 legal-text">
          {sections.map((s, i) => (
            <section key={i} id={`s${i + 1}`} className="stack gap-10">
              <h2 className="title t-22">{i + 1}. {s.title}</h2>
              {s.body}
            </section>
          ))}
        </article>
        {other && <p className="t-15 legal-other">Veja também: <Link to={other.to}>{other.label}</Link>.</p>}
      </Block>
    </GardenScreen>
  );
}
