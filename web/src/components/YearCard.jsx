// Cartão no Feed em dezembro e no começo de janeiro: "Seu ano no Nobi está pronto".
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { BrotoPose } from './Broto.jsx';
import { Block } from './Garden.jsx';
import Icon from './Icon.jsx';
import { useLoad } from '../lib/useLoad.js';
import { brotoOf, useSession } from '../lib/session.jsx';
import { APP_NAME } from '../config.js';

const KEY = 'nobi.year.seen';
const inWindow = (d = new Date()) => d.getMonth() === 11 || (d.getMonth() === 0 && d.getDate() <= 15);
const seen = () => { try { return localStorage.getItem(KEY); } catch { return null; } };

export default function YearCard() {
  const { me } = useSession();
  const show = inWindow();
  const { data } = useLoad(show ? '/me/year' : null);
  const [hidden, setHidden] = useState(false);
  if (!show || hidden || !data?.activeDays || seen() === String(data.year)) return null;
  const dismiss = () => { try { localStorage.setItem(KEY, String(data.year)); } catch { /* ok */ } setHidden(true); };
  return (
    <Block tone="clay" className="recap-card" aria-label="Retrospectiva do ano">
      <Link to="/ano" onClick={dismiss} className="recap-link">
        <span className="t-14 strong">Retrospectiva {data.year}</span>
        <span className="title t-22" style={{ fontWeight: 800 }}>Seu ano no {APP_NAME}</span>
        <span className="t-14" style={{ fontWeight: 500 }}>{data.activeDays} {data.activeDays === 1 ? 'dia' : 'dias'} de evolução. Eu contei.</span>
      </Link>
      <BrotoPose pose="happy" height={88} golden={brotoOf(me).golden} className="recap-broto" />
      <button type="button" className="icon-btn plain recap-close" aria-label="Dispensar" onClick={dismiss}><Icon name="close" size={18} /></button>
    </Block>
  );
}
