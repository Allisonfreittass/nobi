import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Icon from '../components/Icon.jsx';
import { Dot, GardenScreen, GroupTitle } from '../components/Garden.jsx';
import { Avatar, ErrorNote, Segmented, Sheet, Toggle, SelectRow } from '../components/ui.jsx';
import { useSession } from '../lib/session.jsx';
import { useToast } from '../lib/toast.jsx';
import { useLoad } from '../lib/useLoad.js';
import { api } from '../lib/api.js';
import { APP_NAME, APP_VERSION } from '../config.js';
import { useInstallAction } from '../components/InstallPrompt.jsx';
import InviteSheet from '../components/InviteSheet.jsx';
import StravaSettings from '../components/StravaSettings.jsx';
import { shareInvite } from '../lib/invite.js';
import { usePush } from '../lib/push.js';

function Group({ title, children }) {
  return (
    <section className="stack gap-8" aria-label={title}>
      <GroupTitle>{title}</GroupTitle>
      <div className="list-card">{children}</div>
    </section>
  );
}

function Row({ icon, tone, label, desc, children, as: As = 'div', ...rest }) {
  return (
    <As className="list-row" {...rest}>
      <Dot tone={tone} icon={icon} />
      <span className="grow stack" style={{ gap: 1 }}>
        <span className="t-16" style={{ fontWeight: 600, lineHeight: 1.25 }}>{label}</span>
        {desc && <span className="t-14 muted" style={{ overflowWrap: 'anywhere' }}>{desc}</span>}
      </span>
      {children}
    </As>
  );
}

/** Linha com símbolo que abre o seletor nativo do sistema. */
function PickRow({ icon, tone, ...select }) {
  return <div className="list-row pf-pick"><Dot tone={tone} icon={icon} /><div className="grow"><SelectRow {...select} /></div></div>;
}

const Go = () => <Icon name="chevron" size={20} />;

function AccountSheet({ open, onClose }) {
  const { me, setMe } = useSession();
  const toast = useToast();
  const [f, setF] = useState({ email: me.email || '', currentPassword: '', newPassword: '' });
  const [error, setError] = useState(null);
  async function save(e) {
    e.preventDefault();
    try {
      const body = { email: f.email, currentPassword: f.currentPassword };
      if (f.newPassword) body.newPassword = f.newPassword;
      setMe(await api('/me/account', { method: 'PATCH', body }));
      toast('Conta atualizada.');
      onClose();
    } catch (err) { setError(err); }
  }
  return (
    <Sheet open={open} onClose={onClose} title="E-mail e senha">
      <form className="stack gap-12" onSubmit={save}>
        <label className="field">E-mail<input className="input" type="email" autoComplete="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></label>
        {me.hasPassword && <label className="field">Senha atual<input className="input" type="password" autoComplete="current-password" value={f.currentPassword} onChange={(e) => setF({ ...f, currentPassword: e.target.value })} /></label>}
        <label className="field">{me.hasPassword ? 'Nova senha (opcional)' : 'Criar senha'}<input className="input" type="password" autoComplete="new-password" value={f.newPassword} onChange={(e) => setF({ ...f, newPassword: e.target.value })} /></label>
        <ErrorNote error={error} />
        <button type="submit" className="btn btn-primary">Salvar</button>
      </form>
    </Sheet>
  );
}

function DeleteSheet({ open, onClose }) {
  const { me, signOut } = useSession();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState(null);
  async function remove(e) {
    e.preventDefault();
    try {
      await api('/me', { method: 'DELETE', body: { password } });
      signOut();
      navigate('/entrar', { replace: true });
    } catch (err) { setError(err); }
  }
  return (
    <Sheet open={open} onClose={onClose} title="Excluir conta">
      <form className="stack gap-12" onSubmit={remove}>
        <p className="t-14 secondary">Isso apaga seu perfil, objetivos, registros, posts, comentários e fotos. Não dá para desfazer. Se quiser guardar uma cópia, exporte seus dados antes.</p>
        {me.hasPassword && <label className="field">Sua senha<input className="input" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} /></label>}
        <label className="field">Digite EXCLUIR para confirmar<input className="input" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoCapitalize="characters" /></label>
        <ErrorNote error={error} />
        <button type="submit" className="btn pf-btn-danger" disabled={confirm.trim().toUpperCase() !== 'EXCLUIR'}>Excluir minha conta</button>
      </form>
    </Sheet>
  );
}

export default function Settings() {
  const { me, setMe, signOut } = useSession();
  const navigate = useNavigate();
  const toast = useToast();
  const blocked = useLoad('/me/blocked');
  const requests = useLoad('/users/follow-requests');
  const [sheet, setSheet] = useState(null);
  const installer = useInstallAction();
  const push = usePush();
  async function togglePush(on) {
    try {
      if (on) { if (await push.enable()) toast('Avisos ligados neste aparelho.'); } else await push.disable();
    } catch (e) { toast(e.message); }
  }
  async function testPush() {
    try { await push.test(); toast('Enviado. Deve chegar em instantes.'); } catch (e) { toast(e.message); }
  }
  async function invite() {
    if ((await shareInvite(me.username)) === 'unavailable') setSheet('invite');
  }

  async function patch(body, optimistic) {
    const prev = me;
    setMe({ ...me, ...optimistic });
    try { setMe(await api('/me', { method: 'PATCH', body })); } catch (e) { setMe(prev); toast(e.message); }
  }
  const prefs = (p) => patch({ prefs: p }, { prefs: { ...me.prefs, ...p, notify: { ...me.prefs.notify, ...(p.notify || {}) } } });
  const privacy = (p) => patch({ privacy: p }, { privacy: { ...me.privacy, ...p } });

  async function exportData() {
    try {
      const res = await api('/me/export', { raw: true });
      const blob = await res.blob();
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `nobi-${me.username}.json`;
      a.click();
      URL.revokeObjectURL(a.href);
    } catch (e) { toast(e.message); }
  }
  async function answer(r, action) {
    await api(`/users/follow-requests/${r.id}/${action}`, { method: 'POST' });
    requests.setData((l) => l.filter((x) => x.id !== r.id));
  }
  async function unblock(u) {
    await api(`/me/blocked/${u.id}`, { method: 'DELETE' });
    blocked.setData((l) => l.filter((x) => x.id !== u.id));
  }

  const n = me.prefs.notify;
  return (
    <GardenScreen title="Configurações" back nav={false} plants={[['seedling', 52, 84]]}>
      <Link to="/perfil/editar" className="list-card">
        <span className="list-row">
          <Avatar user={me} size={46} />
          <span className="grow stack" style={{ gap: 1 }}><span className="t-16 ellipsis" style={{ fontWeight: 600 }}>{me.name}</span><span className="t-14 muted ellipsis">@{me.username}</span></span>
          <span className="btn btn-soft sm">Editar<span className="sr-only"> perfil</span></span>
        </span>
      </Link>

      <Group title="Avisos">
        {push.state === 'install' ? (
          <Row as="button" type="button" tone="blue" icon="bell" label="Avisos no celular" desc="No iPhone, primeiro adicione o app à tela de início" onClick={installer.run}><Go /></Row>
        ) : push.state === 'denied' ? (
          <Row tone="blue" icon="bell" label="Avisos no celular" desc="Bloqueados neste aparelho. Libere nas configurações do navegador ou do celular." />
        ) : push.state === 'unsupported' ? (
          <Row tone="blue" icon="bell" label="Avisos no celular" desc="Este navegador não oferece avisos" />
        ) : (
          <>
            <Row tone="blue" icon="bell" label="Avisos no celular" desc={push.state === 'on' ? 'Ligados neste aparelho' : 'Chegam mesmo com o app fechado'}>
              <Toggle checked={push.state === 'on'} onChange={togglePush} label="Avisos no celular" disabled={push.busy} />
            </Row>
            {push.state === 'on' && (
              <Row tone="blue" icon="send" label="Testar o aviso" desc="Chega em instantes neste aparelho"><button type="button" className="btn btn-soft sm" onClick={testPush}>Testar</button></Row>
            )}
          </>
        )}
        <Row tone="mustard" icon="timer" label="Lembrete de registro" desc="Um por dia, só se faltar algo"><Toggle checked={n.checkin} onChange={(v) => prefs({ notify: { checkin: v } })} label="Lembrete de registro" /></Row>
        <Row tone="mustard" icon="timer" label="Horário do lembrete">
          <label><span className="sr-only">Horário do lembrete</span>
            <input type="time" className="input pf-time" value={me.prefs.reminderTime} disabled={!n.checkin} onChange={(e) => e.target.value && prefs({ reminderTime: e.target.value })} />
          </label>
        </Row>
        <Row tone="teal" icon="comment" label="Reações e comentários" desc="Quando alguém reage ao seu post"><Toggle checked={n.social} onChange={(v) => prefs({ notify: { social: v } })} label="Reações e comentários" /></Row>
        <Row tone="sage" icon="trophy" label="Desafios e ranking" desc="Convites e fim de semana do ranking"><Toggle checked={n.challenges} onChange={(v) => prefs({ notify: { challenges: v } })} label="Desafios e ranking" /></Row>
      </Group>

      <Group title="Privacidade">
        <PickRow tone="clay" icon="lock" label="Quem vê seu perfil" hint="Seus posts e estatísticas" value={me.privacy.profile} onChange={(v) => privacy({ profile: v })} options={[['friends', 'Amigos'], ['public', 'Público']]} />
        <Row tone="blue" icon="users" label="Aprovar novos seguidores" desc="Antes de seguirem você"><Toggle checked={me.privacy.approveFollowers} onChange={(v) => privacy({ approveFollowers: v })} label="Aprovar novos seguidores" /></Row>
        {(requests.data || []).map((r) => (
          <div key={r.id} className="list-row">
            <Avatar user={r.user} size={46} />
            <div className="grow stack gap-8">
              <span className="t-15"><strong>{r.user.name}</strong> quer seguir você</span>
              <div className="row gap-8 wrap">
                <button type="button" className="btn btn-dark sm" onClick={() => answer(r, 'accept')}>Aceitar</button>
                <button type="button" className="btn btn-soft sm" aria-label={`Recusar ${r.user.name}`} onClick={() => answer(r, 'decline')}>Recusar</button>
              </div>
            </div>
          </div>
        ))}
        <Row tone="teal" icon="ban" label="Contas bloqueadas" desc={blocked.data?.length ? `${blocked.data.length} ${blocked.data.length === 1 ? 'conta' : 'contas'}` : 'Nenhuma'} />
        {(blocked.data || []).map((u) => (
          <div key={u.id} className="list-row">
            <Avatar user={u} size={40} /><span className="grow t-15 strong ellipsis">{u.name}</span>
            <button type="button" className="btn btn-soft sm" onClick={() => unblock(u)}>Desbloquear</button>
          </div>
        ))}
      </Group>

      <Group title="Preferências">
        <PickRow tone="mustard" icon="calendar" label="Semana começa" value={me.prefs.weekStart} onChange={(v) => prefs({ weekStart: v })} options={[['mon', 'Segunda'], ['sun', 'Domingo']]} />
        <Row tone="sage" icon="sprout" label="Animações do Broto" desc="Pulos e reações ao concluir algo"><Toggle checked={me.prefs.mascotMotion} onChange={(v) => prefs({ mascotMotion: v })} label="Animações do Broto" /></Row>
      </Group>
      <Segmented label="Tema" value={me.prefs.theme} onChange={(v) => prefs({ theme: v })} options={[['light', 'Dia'], ['dark', 'Noite'], ['system', 'Como o celular']]} />

      <StravaSettings />

      <Group title="App">
        <Row as="button" type="button" tone="teal" icon="share" label="Convidar amigos" desc="Quem entrar pelo seu link vira seu amigo" onClick={invite}><Go /></Row>
        {installer.install.available && (
          <Row as="button" type="button" tone="sage" icon="download" label="Adicionar à tela de início" desc="Abre em tela cheia, como app" onClick={installer.run}><Go /></Row>
        )}
      </Group>

      {me.staff && (
        <Group title="Equipe Nobi">
          <Row as={Link} to="/moderacao" icon="shield" label="Moderação" desc="Denúncias, clubes novos e contas suspensas"><Go /></Row>
        </Group>
      )}

      <Group title="Conta">
        <Row as="button" type="button" icon="mail" label="E-mail e senha" desc={me.hasPassword ? me.email || undefined : `${me.email || ''} · entra com ${me.signInWith || 'Google'}, sem senha no Nobi`} onClick={() => setSheet('account')}><Go /></Row>
        <Row as="button" type="button" icon="download" label="Exportar meus dados" desc="Arquivo com tudo que é seu" onClick={exportData}><Go /></Row>
        <Row as={Link} to="/termos" icon="lines" label="Termos de uso"><Go /></Row>
        <Row as={Link} to="/privacidade" icon="shield" label="Política de privacidade"><Go /></Row>
      </Group>

      <div className="stack gap-6" style={{ paddingTop: 8 }}>
        <button type="button" className="btn pf-btn-card" onClick={() => { signOut(); navigate('/entrar', { replace: true }); }}><Icon name="logout" size={18} /> Sair</button>
        <button type="button" className="btn btn-danger" onClick={() => setSheet('delete')}>Excluir conta</button>
        <p className="t-13 muted center">{APP_NAME} · versão {APP_VERSION}</p>
      </div>

      {sheet === 'account' && <AccountSheet open onClose={() => setSheet(null)} />}
      {sheet === 'delete' && <DeleteSheet open onClose={() => setSheet(null)} />}
      <InviteSheet open={sheet === 'invite'} onClose={() => setSheet(null)} username={me.username} />
      {installer.sheet}
    </GardenScreen>
  );
}
