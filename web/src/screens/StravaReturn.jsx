// Volta do Strava depois de autorizar: troca o código pela conexão e já sincroniza.
import { useEffect, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Block, GardenScreen } from '../components/Garden.jsx';
import { api } from '../lib/api.js';
import { invalidateLoad } from '../lib/useLoad.js';
import { useToast } from '../lib/toast.jsx';

export default function StravaReturn() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const toast = useToast();
  const ran = useRef(false);
  useEffect(() => {
    if (ran.current) return;
    ran.current = true;
    (async () => {
      if (params.get('error')) { toast('Conexão com o Strava cancelada.'); navigate('/configuracoes', { replace: true }); return; }
      try {
        await api('/strava/exchange', { method: 'POST', body: { code: params.get('code'), state: params.get('state'), scope: params.get('scope') } });
        invalidateLoad('/strava');
        const r = await api('/strava/sync', { method: 'POST' }).catch(() => null);
        invalidateLoad('/goals', '/home');
        toast(r?.imported ? `Strava conectado. ${r.imported} ${r.imported === 1 ? 'treino importado' : 'treinos importados'}.` : 'Strava conectado.');
      } catch (e) { toast(e.message); }
      navigate('/configuracoes', { replace: true });
    })();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <GardenScreen nav={false} hero titleSize="lg" title="Ligando o Strava…" pose="still" poseSize={260} plants={[['seedling', 80, 8], ['tree', 96, 79]]}>
      <Block tone="clay" role="status">
        <p className="title t-22 account-lead">Buscando seus treinos</p>
        <div className="bar account-wait" aria-hidden="true"><span /></div>
        <p className="t-15">Já volto. Não mexe em nada.</p>
      </Block>
    </GardenScreen>
  );
}
