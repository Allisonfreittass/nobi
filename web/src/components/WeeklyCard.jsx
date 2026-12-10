import { Link } from 'react-router-dom';
import { useState } from 'react';
import { BrotoPose } from './Broto.jsx';
import { Block } from './Garden.jsx';
import Icon from './Icon.jsx';
import { useLoad } from '../lib/useLoad.js';
import { brotoOf, useSession } from '../lib/session.jsx';

const KEY = 'nobi.weekly.seen';
// Domingo a partir das 18h, segunda e terça (para quem não abriu no domingo)
function inWindow(d = new Date()) {
  const day = d.getDay();
  return (day === 0 && d.getHours() >= 18) || day === 1 || day === 2;
}
const seen = () => { try { return localStorage.getItem(KEY); } catch { return null; } };

/** Cartão no Feed: "Sua semana virou story". */
export default function WeeklyCard() {
  const { me } = useSession();
  const show = inWindow();
  const { data } = useLoad(show ? '/me/weekly' : null);
  const [hidden, setHidden] = useState(false);
  if (!show || hidden || !data?.activeDays || seen() === data.start) return null;
  const dismiss = () => { try { localStorage.setItem(KEY, data.start); } catch { /* ok */ } setHidden(true); };
  return (
    <Block tone="mustard" className="recap-card" aria-label="Resumo da semana">
      <Link to="/semana" onClick={dismiss} className="recap-link">
        <span className="t-14 strong">{data.label}</span>
        <span className="title t-22" style={{ fontWeight: 800 }}>Sua semana virou story</span>
        <span className="t-14" style={{ fontWeight: 500 }}>{data.activeDays} de 7 dias ativos. Pronto pra postar.</span>
      </Link>
      <BrotoPose pose="laugh" height={88} golden={brotoOf(me).golden} className="recap-broto" />
      <button type="button" className="icon-btn plain recap-close" aria-label="Dispensar" onClick={dismiss}><Icon name="close" size={18} /></button>
    </Block>
  );
}
