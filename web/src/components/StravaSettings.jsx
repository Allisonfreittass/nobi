// Configurações → Strava: conectar, escolher o objetivo de treino, sincronizar e desconectar.
// Só aparece quando o servidor tem as chaves do Strava.
import { useEffect, useRef, useState } from 'react';
import { Block, GroupTitle } from './Garden.jsx';
import { SelectRow } from './ui.jsx';
import { api } from '../lib/api.js';
import { useLoad, invalidateLoad } from '../lib/useLoad.js';
import { useToast } from '../lib/toast.jsx';
import { useConfirm } from '../lib/confirm.jsx';
import { useSession } from '../lib/session.jsx';

const STRAVA_ORANGE = '#FC4C02'; // exigido pelas diretrizes de marca do Strava

export default function StravaSettings() {
  const toast = useToast();
  const confirm = useConfirm();
  const { data, setData } = useLoad('/strava');
  const goals = useLoad(data?.connected ? '/goals' : null);
  const [busy, setBusy] = useState(false);
  if (!data?.available) return null;
  const options = (goals.data || []).filter((g) => g.kind !== 'project' && !g.shared?.tasks?.length && g.category === 'treino');
  async function connect() {
    setBusy(true);
    try { window.location.href = (await api('/strava/connect')).url; } catch (e) { toast(e.message); setBusy(false); }
  }
  async function sync() {
    setBusy(true);
    try {
      const r = await api('/strava/sync', { method: 'POST' });
      setData(r);
      invalidateLoad('/goals', '/home', '/metas?view=hoje');
      toast(r.imported ? `${r.imported} ${r.imported === 1 ? 'treino importado' : 'treinos importados'} do Strava.` : 'Tudo em dia com o Strava.');
    } catch (e) { toast(e.message); } finally { setBusy(false); }
  }
  async function pick(goalId) {
    try { setData(await api('/strava/goal', { method: 'PUT', body: { goalId } })); } catch (e) { toast(e.message); }
  }
  async function disconnect() {
    if (!(await confirm({ title: 'Desconectar o Strava?', message: 'Os treinos já importados continuam no Nobi.', confirmLabel: 'Desconectar', danger: true }))) return;
    setData(await api('/strava/disconnect', { method: 'POST' }));
  }
  return (
    <section className="stack gap-8" aria-label="Strava">
      <GroupTitle>Strava</GroupTitle>
      {!data.connected ? (
        <Block tone="clay" as="div">
          <h3 className="title t-20" style={{ fontWeight: 800 }}>Seus treinos do Strava entram sozinhos</h3>
          <p className="t-14" style={{ fontWeight: 500 }}>Minutos, km e a sequência do dia vão para o seu objetivo de treino.</p>
          <button type="button" className="btn" style={{ background: STRAVA_ORANGE, color: '#FFFFFF' }} disabled={busy} onClick={connect}>Conectar com o Strava</button>
          <span className="t-13">Powered by Strava</span>
        </Block>
      ) : (
        <Block tone="clay" as="div">
          <h3 className="title t-20" style={{ fontWeight: 800 }}>Treinos do Strava entram sozinhos</h3>
          <p className="t-14" style={{ fontWeight: 500 }}>Conectado{data.name ? ` como ${data.name}` : ''}.{data.lastSyncAt ? ` Última sincronização: ${new Date(data.lastSyncAt).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}.` : ''}</p>
          {options.length > 0
            ? <div className="block-inner pf-long" style={{ padding: '2px 16px' }}><SelectRow label="Objetivo que recebe os treinos" value={data.goalId || ''} onChange={pick} options={[...(data.goalId ? [] : [['', 'Escolha']]), ...options.map((g) => [g.id, g.title])]} /></div>
            : <p className="t-14">Crie um objetivo de Treino para receber as atividades.</p>}
          <div className="row gap-8 wrap">
            <button type="button" className="btn sm btn-dark" disabled={busy || !data.goalId} onClick={sync}>{busy ? 'Sincronizando…' : 'Sincronizar'}</button>
            <button type="button" className="btn sm btn-soft" onClick={disconnect}>Desconectar</button>
          </div>
          <span className="t-13">Powered by Strava</span>
        </Block>
      )}
    </section>
  );
}

/** Uma sincronização silenciosa por abertura do app (se conectado há mais de 1 h da última). */
export function StravaAutoSync() {
  const { me } = useSession();
  const done = useRef(false);
  useEffect(() => {
    if (!me || done.current) return;
    done.current = true;
    api('/strava').then((s) => {
      if (!s.connected || !s.goalId || (s.lastSyncAt && Date.now() - new Date(s.lastSyncAt).getTime() < 3600000)) return;
      api('/strava/sync', { method: 'POST' }).then((r) => { if (r.imported) invalidateLoad('/goals', '/home', '/metas?view=hoje'); }).catch(() => {});
    }).catch(() => {});
  }, [me?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}
