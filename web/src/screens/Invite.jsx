import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Block, GardenScreen } from '../components/Garden.jsx';
import { Avatar, Skeleton } from '../components/ui.jsx';
import { api } from '../lib/api.js';
import { useSession } from '../lib/session.jsx';
import { useToast } from '../lib/toast.jsx';
import { savePendingInvite } from '../lib/invite.js';
import { APP_NAME, BRAND_LINE } from '../config.js';
import { firstName } from '../lib/format.js';

export default function Invite() {
  const { username } = useParams();
  const { me } = useSession();
  const navigate = useNavigate();
  const toast = useToast();
  const [inviter, setInviter] = useState(undefined);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api(`/auth/invite/${encodeURIComponent(username)}`).then(setInviter).catch(() => setInviter(null));
  }, [username]);

  // Guarda o convite para aceitar logo depois do login ou cadastro
  useEffect(() => { if (inviter && !me) savePendingInvite(inviter.username); }, [inviter, me]);

  async function accept() {
    setBusy(true);
    try {
      await api(`/users/${inviter.username}/invite`, { method: 'POST' });
      toast(`Agora você e ${firstName(inviter.name)} se acompanham.`);
      navigate(`/u/${inviter.username}`, { replace: true });
    } catch (e) { toast(e.message); setBusy(false); }
  }

  const isSelf = me && inviter && me.username === inviter.username;
  const name = inviter && firstName(inviter.name);
  const title = inviter === null ? 'Convite não encontrado' : isSelf ? 'Seu convite' : inviter ? `${name} chamou você` : null;
  let foot = null;
  if (inviter === null || isSelf) foot = <Link to="/" className="btn btn-primary">Ir para o {APP_NAME}</Link>;
  else if (inviter && me) foot = <button type="button" className="btn btn-primary" disabled={busy} onClick={accept}>Aceitar convite</button>;
  else if (inviter) {
    foot = (
      <>
        <Link to="/entrar?modo=criar" className="btn btn-primary">Criar conta</Link>
        <Link to="/entrar" className="btn btn-soft">Já tenho conta</Link>
      </>
    );
  }

  return (
    <GardenScreen
      nav={false}
      hero
      titleSize="lg"
      className="account-screen"
      eyebrow={`Convite para o ${APP_NAME}`}
      title={title}
      sub={BRAND_LINE.join(' ')}
      pose={inviter === null ? 'still' : 'wave'}
      poseSize={240}
      plants={[['tree', 96, 6], ['seedling', 70, 81]]}
      foot={foot}
    >
      {inviter === undefined && <div aria-busy="true"><Skeleton height={132} /></div>}
      {inviter === null && <Block tone="card"><p className="t-16">Confira o link ou peça um novo para quem convidou você.</p></Block>}
      {inviter && (
        <Block tone="mustard">
          <div className="row gap-12">
            <Avatar user={inviter} size={56} />
            <p className="title t-22 grow account-lead">{isSelf ? 'Este é o seu link de convite.' : 'Um fica de olho no outro. Eu, nos dois.'}</p>
          </div>
          <p className="t-16">{isSelf ? 'Mande para quem você quer chamar.' : me ? 'Aceite e vocês já se acompanham.' : 'Crie sua conta e vocês já se acompanham.'}</p>
        </Block>
      )}
    </GardenScreen>
  );
}
