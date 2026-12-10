// Link de convite de grupo privado (/grupo/:code): prévia e "Entrar no grupo".
// Ninguém entra sem tocar no botão; sem conta, o convite fica guardado até o cadastro.
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import Icon from '../components/Icon.jsx';
import { Block, GardenScreen } from '../components/Garden.jsx';
import { Skeleton } from '../components/ui.jsx';
import { api } from '../lib/api.js';
import { useSession } from '../lib/session.jsx';
import { useToast } from '../lib/toast.jsx';
import { invalidateLoad } from '../lib/useLoad.js';
import { savePendingGroupInvite } from '../lib/invite.js';
import { APP_NAME } from '../config.js';
import { CATEGORIES } from '../lib/format.js';

export default function GroupInvite() {
  const { code } = useParams();
  const { me } = useSession();
  const navigate = useNavigate();
  const toast = useToast();
  const [group, setGroup] = useState(undefined);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api(`/auth/group-invite/${encodeURIComponent(code)}`).then(setGroup).catch(() => setGroup(null));
  }, [code]);

  // Sem conta: guarda só quando a pessoa escolhe seguir, e entra no grupo logo depois do cadastro ou login
  const keep = () => savePendingGroupInvite(code);

  async function join() {
    setBusy(true);
    try {
      const c = await api(`/clubs/link/${encodeURIComponent(code)}/join`, { method: 'POST' });
      invalidateLoad('/community');
      toast(c.already ? 'Você já está nesse grupo.' : `Você entrou em ${c.name}.`);
      navigate(`/clubes/${c.slug}`, { replace: true });
    } catch (e) { toast(e.message); setBusy(false); }
  }

  const cat = group && CATEGORIES[group.category];
  let foot = null;
  if (group === null) foot = <Link to="/" className="btn btn-primary">Ir para o {APP_NAME}</Link>;
  else if (group && me) {
    foot = (
      <>
        <button type="button" className="btn btn-primary" disabled={busy} onClick={join}>{busy ? 'Entrando…' : 'Entrar no grupo'}</button>
        <Link to="/" className="btn btn-ghost">Agora não</Link>
      </>
    );
  } else if (group) {
    foot = (
      <>
        <Link to="/entrar?modo=criar" className="btn btn-primary" onClick={keep}>Criar conta</Link>
        <Link to="/entrar" className="btn btn-soft" onClick={keep}>Já tenho conta</Link>
      </>
    );
  }

  return (
    <GardenScreen
      nav={false}
      hero
      titleSize="lg"
      className="account-screen"
      eyebrow={`Convite no ${APP_NAME}`}
      title={group === null ? 'Convite não vale mais' : group?.name}
      sub={group ? `Grupo privado, ${group.membersCount} ${group.membersCount === 1 ? 'pessoa' : 'pessoas'}` : undefined}
      pose={group === null ? 'still' : 'laugh'}
      poseSize={230}
      plants={[['tree', 96, 6], ['seedling', 70, 81]]}
      foot={foot}
    >
      {group === undefined && <div aria-busy="true"><Skeleton height={150} /></div>}
      {group === null && <Block tone="card"><p className="t-16">O link pode ter sido trocado por alguém do grupo. Peça um novo.</p></Block>}
      {group && (
        <Block tone="clay">
          <p className="title t-22 account-lead">Te chamaram para o grupo</p>
          <p className="t-16">Feed, ranking da semana e desafios só de vocês.{!me && ' Crie sua conta ou entre para participar.'}</p>
          {cat && <span className="row gap-8 t-15 strong"><Icon name={cat.icon} size={18} />{cat.label}</span>}
        </Block>
      )}
    </GardenScreen>
  );
}
