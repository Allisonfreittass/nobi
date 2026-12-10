// Volta ao app depois de dias sem registrar.
// Sem culpa e sem vermelho: recebe a pessoa e lembra que nível e conquistas ficaram.
// Quem decide quando aparecer é o servidor (me.comeback); a tela aparece uma vez por ausência.
import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Block, Dot, GardenScreen } from '../components/Garden.jsx';
import { api } from '../lib/api.js';
import { brotoOf, useSession } from '../lib/session.jsx';

const STAGE_NAME = { broto: 'Broto', muda: 'Muda', botao: 'Botão', flor: 'Flor' };

export default function Comeback() {
  const { me, patchMe } = useSession();
  const navigate = useNavigate();
  const location = useLocation();
  // Guarda os dados antes de marcar como vista (me.comeback vira null)
  const [info] = useState(() => me?.comeback || null);
  const from = location.state?.from?.pathname || '/';

  useEffect(() => {
    if (!info) { navigate('/', { replace: true }); return; }
    api('/me/comeback/seen', { method: 'POST' }).catch(() => {});
    patchMe({ comeback: null });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (!info) return null;
  const { stage } = brotoOf(me);

  const kept = me.maxActiveDays || 0;
  const { available = 0, max = 0 } = me.shields || {};

  return (
    <GardenScreen
      nav={false}
      hero
      className="account-screen"
      title={'Ah, você\nexiste.'}
      pose="still"
      poseSize={260}
      poseTitle="Broto de pé, esperando você"
      plants={[['sprout', 54, 9], ['seedling', 84, 80]]}
      foot={(
        <>
          <button type="button" className="btn btn-primary" onClick={() => navigate('/registrar', { replace: true, state: { backgroundLocation: { pathname: '/', search: '', hash: '', state: null, key: 'feed' } } })}>
            Registrar algo hoje
          </button>
          <button type="button" className="btn btn-soft" onClick={() => navigate('/metas', { replace: true })}>Ver minhas metas</button>
          <button type="button" className="btn btn-ghost" onClick={() => navigate(from, { replace: true })}>Agora não</button>
        </>
      )}
    >
      <Block tone="blue">
        <p className="title t-28 account-lead">
          {info.streakKept
            ? <>{kept > 1 ? `Segurei seus ${kept} dias.` : 'Segurei sua sequência.'}<br />De nada.</>
            : 'A sequência recomeça hoje, sem drama.'}
        </p>
        <p className="t-16">Faz {info.days} dias desde o seu último registro.{info.streakKept && ' Um registro hoje e ela continua.'}</p>
        {info.streakKept && max > 0 && (
          <div className="row gap-8 comeback-shields" role="img" aria-label={`Escudos: ${available} de ${max}`}>
            {Array.from({ length: max }, (_, i) => <span key={i} className={i < available ? 'on' : ''}><Dot tone="blue" icon="shield" /></span>)}
          </div>
        )}
      </Block>
      <Block tone="card" className="row-block">
        <Dot><span className="num t-18">{me.level}</span></Dot>
        <span className="grow stack" style={{ gap: 2 }}>
          <span className="strong t-16">Continuo na forma {STAGE_NAME[stage]}</span>
          <span className="t-14 muted">Nível {me.level}. Nível e conquistas nunca regridem.</span>
        </span>
      </Block>
    </GardenScreen>
  );
}
