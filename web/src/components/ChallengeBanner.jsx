import { Link } from 'react-router-dom';
import { Block } from './Garden.jsx';
import { ProgressBar } from './ui.jsx';
import { goalTone } from '../lib/format.js';

const points = (n) => `${n} ${n === 1 ? 'ponto' : 'pontos'}`;

/** Desafio ativo: a posição (disputa) ou o grupo (juntos), com o andamento dos dias. */
export default function ChallengeBanner({ c }) {
  const versus = Boolean(c.position);
  const title = !versus ? c.title : c.ahead ? `Você está em ${c.position}º em ${c.title}` : `Você lidera ${c.title}`;
  const sub = !versus
    ? `${c.doneTodayCount} de ${c.participantsCount} já fizeram hoje. Sequência do grupo: ${c.groupStreak}.`
    : !c.ahead ? 'Aproveita a vista.'
      : c.ahead.gap > 0 ? `${c.ahead.gap === 1 ? 'Falta' : 'Faltam'} ${points(c.ahead.gap)} para alcançar ${c.ahead.name}.` : `Empate com ${c.ahead.name}.`;
  return (
    <Block as={Link} to={`/desafios/${c.id}`} tone={goalTone(c.color)} style={{ gap: 10 }}>
      <span className="row between gap-12 t-14 strong"><span>Desafio</span><span>dia {c.day} de {c.totalDays}</span></span>
      <span className="title t-22" style={{ fontWeight: 800 }}>{title}</span>
      <ProgressBar value={c.day / c.totalDays} height={10} label="Dias do desafio" />
      <span className="t-14" style={{ fontWeight: 500 }}>{sub}</span>
    </Block>
  );
}
