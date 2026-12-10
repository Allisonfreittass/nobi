// Clube: Posts · Conversa · Desafios (com o ranking) · Agenda. Conversa e Membros abrem em tela própria,
// na mesma rota (?aba=), com o voltar levando de volta aos posts.
import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import Icon from '../../components/Icon.jsx';
import PostCard from '../../components/PostCard.jsx';
import PersonRow from '../../components/PersonRow.jsx';
import ReportSheet from '../../components/ReportSheet.jsx';
import { Block, Dot, GardenScreen, GroupTitle } from '../../components/Garden.jsx';
import { Avatar, ErrorNote, Segmented, Sheet, Skeleton, SwitchRow } from '../../components/ui.jsx';
import { api } from '../../lib/api.js';
import { useLoad, invalidateLoad } from '../../lib/useLoad.js';
import { useSession } from '../../lib/session.jsx';
import { useToast } from '../../lib/toast.jsx';
import { useConfirm } from '../../lib/confirm.jsx';
import { CATEGORIES, firstName } from '../../lib/format.js';
import { groupInviteUrl, shareGroupLink } from '../../lib/invite.js';
import { AvatarStack, ChallengeBlock, ChallengeRow, FriendPick, RankRow, SheetItem, clubIcon, clubTone, gapLine, people, plural, useJoin } from './parts.jsx';
import { ClubAgenda, NextEvent } from './events.jsx';
import ClubChat from './chat.jsx';

const TABS = [['feed', 'Posts'], ['conversa', 'Conversa'], ['desafios', 'Desafios'], ['agenda', 'Agenda']];
const tabsFor = (club) => TABS.filter(([v]) => v !== 'conversa' || (club?.member && club.chatEnabled));
const FULL = ['conversa', 'membros']; // abas que ocupam a tela, sem o seletor
const ROLE = { admin: 'Admin', moderator: 'Moderação' };

function friendsLine(club) {
  const names = club.friendsInside.slice(0, 2).map((u) => firstName(u.name));
  const rest = club.friendsIn - names.length;
  if (!names.length) return null;
  if (rest <= 0) return names.join(' e ');
  return `${names.join(', ')} e mais ${rest} ${rest === 1 ? 'amigo' : 'amigos'}`;
}

/** Faixa de quem está no clube: abre os membros e traz Entrar ou Convidar. */
function MembersBar({ club, onOpen, onJoin, joining, onInvite }) {
  const count = plural(club.membersCount, 'membro', 'membros');
  const line = friendsLine(club) || (club.member ? 'Você faz parte' : null);
  return (
    <div className="pill-row">
      <button type="button" className="members-btn" onClick={onOpen} aria-label={`Ver membros: ${count}${line ? `, ${line}` : ''}`}>
        {club.friendsInside.length > 0 ? <AvatarStack users={club.friendsInside} max={3} size={34} /> : <Dot icon="users" size={38} />}
        <span className="stack grow" style={{ gap: 0, minWidth: 0 }}>
          <span className="t-15 ellipsis" style={{ fontWeight: 600 }}>{count}</span>
          {line && <span className="t-13 muted ellipsis">{line}</span>}
        </span>
      </button>
      {club.member
        ? <button type="button" className="btn btn-soft sm" onClick={onInvite}>Convidar</button>
        : <button type="button" className="btn btn-dark sm" disabled={joining || club.banned} onClick={onJoin}>{club.banned ? 'Indisponível' : 'Entrar'}</button>}
    </div>
  );
}

function Feed({ club }) {
  const { me } = useSession();
  const navigate = useNavigate();
  const location = useLocation();
  const { data, error, reload, setData } = useLoad(`/clubs/${club.slug}/feed`);
  const [more, setMore] = useState(false);
  const cat = CATEGORIES[club.category];
  const mod = { slug: club.slug, canModerate: club.canModerate };
  const remove = (id) => setData({ ...data, posts: data.posts.filter((p) => p.id !== id) });
  async function loadMore() {
    setMore(true);
    try {
      const r = await api(`/clubs/${club.slug}/feed?before=${encodeURIComponent(data.next)}`);
      setData({ posts: [...data.posts, ...r.posts], next: r.next });
    } finally { setMore(false); }
  }
  return (
    <>
      {club.pinned && (
        <Block tone={clubTone(club)} as="aside" aria-label="Recado fixado" className="row-block" style={{ alignItems: 'flex-start' }}>
          <Icon name="flag" size={22} />
          <div className="stack grow" style={{ gap: 2, minWidth: 0 }}>
            <span className="title t-20" style={{ fontWeight: 800 }}>Recado do clube</span>
            <span className="t-15" style={{ whiteSpace: 'pre-line', overflowWrap: 'anywhere' }}>{club.pinned}</span>
          </div>
        </Block>
      )}
      <NextEvent club={club} />
      {club.member && (
        <button type="button" className="pill-row"
          onClick={() => navigate('/registrar', { state: { backgroundLocation: location, preset: { category: club.category, share: true, audience: 'public' } } })}>
          <Avatar user={me} size={38} />
          <span className="grow t-15 muted">Compartilhe {club.category === 'leitura' ? 'sua leitura' : club.category === 'treino' ? 'seu treino' : 'seu avanço'} de hoje</span>
          <span className="pill-tag">Público</span>
        </button>
      )}
      <ErrorNote error={error} onRetry={reload} />
      {!data && !error && <><Skeleton height={180} /><Skeleton height={140} /></>}
      {data?.posts.length === 0 && (
        <Block tone="sand">
          <h2 className="title t-22" style={{ fontWeight: 800 }}>Nenhum post ainda</h2>
          <p className="t-15">Posts <strong>Públicos</strong> de {cat?.label.toLowerCase()} dos membros aparecem aqui.{club.member ? ' O primeiro pode ser o seu.' : ''}</p>
        </Block>
      )}
      {data?.posts.map((p) => (
        <PostCard key={p.id} post={p} club={mod} onRemoved={remove} onDelete={remove}
          note={!p.mine && !p.isFriend ? 'fora dos seus amigos' : null} />
      ))}
      {data?.next && <button type="button" className="btn btn-soft on-garden block" disabled={more} onClick={loadMore}>{more ? 'Carregando…' : 'Ver mais'}</button>}
    </>
  );
}

function Challenges({ club }) {
  const { data, error, reload, setData } = useLoad(`/clubs/${club.slug}/challenges`);
  if (error) return <ErrorNote error={error} onRetry={reload} />;
  if (!data) return <Skeleton height={190} />;
  const [first, ...rest] = data;
  const joined = (id) => setData(data.map((c) => (c.id === id ? { ...c, joined: true, participants: c.participants + 1 } : c)));
  return (
    <>
      {first
        ? <ChallengeBlock ch={first} label="Desafio do clube" canJoin={club.member} onJoined={joined} />
        : (
          <Block tone="sage">
            <h2 className="title t-22" style={{ fontWeight: 800 }}>Nenhum desafio agora</h2>
            <p className="t-15">{club.canModerate ? 'Crie um: todo membro pode entrar, e o ranking zera no domingo.' : 'A moderação cria desafios de tempos em tempos.'}</p>
          </Block>
        )}
      {rest.length > 0 && <div className="list-card">{rest.map((ch) => <ChallengeRow key={ch.id} ch={ch} canJoin={club.member} onJoined={joined} />)}</div>}
      {club.canModerate && (
        <Link to={`/metas/novo?clube=${club.slug}`} className="btn btn-soft on-garden block"><Icon name="plus" size={18} /> Criar desafio do clube</Link>
      )}
    </>
  );
}

function Ranking({ club }) {
  const { data, error, reload } = useLoad(`/clubs/${club.slug}/ranking`);
  if (error) return <ErrorNote error={error} onRetry={reload} />;
  if (!data) return <Skeleton height={160} />;
  const byMinutes = data.some((r) => r.minutes > 0);
  const word = CATEGORIES[club.category]?.label.toLowerCase();
  const score = (r) => (byMinutes ? r.minutes : r.posts);
  const gap = (i) => (i > 0 ? gapLine(score(data[i - 1]) - score(data[i]), byMinutes ? 'min' : 'post', byMinutes ? 'min' : 'posts', data[i - 1].user.name) : null);
  return (
    <section className="stack gap-8" aria-label="Ranking da semana">
      <GroupTitle right="zera domingo">Ranking da semana</GroupTitle>
      {data.length === 0
        ? <p className="t-15 secondary" style={{ padding: '0 12px' }}>Ninguém postou no clube nesta semana ainda. O primeiro post Público já entra no ranking.</p>
        : (
          <>
            <ol className="list-card rank-list" aria-label="Ranking da semana">
              {data.map((r, i) => (
                <RankRow key={r.user.id} position={r.position} user={r.user} name={r.me ? 'Você' : r.user.name} me={r.me} sub={r.me ? gap(i) : null}
                  value={byMinutes ? `${people(r.minutes)} min` : plural(r.posts, 'post', 'posts')} />
              ))}
            </ol>
            <span className="t-14 secondary" style={{ padding: '0 12px' }}>{byMinutes ? `Minutos de ${word} postados no clube nesta semana.` : 'Posts no clube nesta semana.'}</span>
          </>
        )}
    </section>
  );
}

function MemberActions({ club, member, open, onClose, onChanged }) {
  const toast = useToast();
  const confirm = useConfirm();
  async function act(action) {
    if (action === 'ban' && !(await confirm({ title: `Banir ${member.name}?`, message: 'A pessoa sai do clube, os posts dela somem do feed do clube e ela não pode voltar.', confirmLabel: 'Banir', danger: true }))) return;
    try {
      await api(`/clubs/${club.slug}/members/${member.id}/${action}`, { method: 'POST' });
      toast(action === 'ban' ? 'Pessoa banida do clube.' : action === 'unban' ? 'Banimento desfeito.' : 'Papel atualizado.');
      onChanged();
      onClose();
    } catch (e) { toast(e.message); }
  }
  const isAdmin = club.role === 'admin';
  return (
    <Sheet open={open} onClose={onClose} title={member.name}>
      <div className="list-card">
        {member.status === 'banned'
          ? <SheetItem icon="check" label="Desfazer banimento" onClick={() => act('unban')} />
          : (
            <>
              {isAdmin && member.role === 'member' && <SheetItem icon="shield" label="Dar moderação" desc="pode fixar recado, resolver denúncias e banir" onClick={() => act('moderator')} />}
              {isAdmin && member.role === 'moderator' && <SheetItem icon="user" label="Tirar moderação" onClick={() => act('member')} />}
              {member.role !== 'admin' && <SheetItem icon="ban" label="Banir do clube" danger onClick={() => act('ban')} />}
            </>
          )}
      </div>
    </Sheet>
  );
}

function Members({ club, onInvite }) {
  const [banned, setBanned] = useState(false);
  const { data, error, reload, setData } = useLoad(`/clubs/${club.slug}/members${banned ? '?banned=1' : ''}`);
  const [acting, setActing] = useState(null);
  if (error) return <ErrorNote error={error} onRetry={reload} />;
  return (
    <>
      {club.kind === 'private' && club.member && (
        <button type="button" className="btn btn-soft on-garden block" onClick={onInvite}><Icon name="plus" size={18} /> Convidar para o grupo</button>
      )}
      {club.canModerate && (
        <Segmented label="Lista" value={banned ? 'banidos' : 'membros'} onChange={(v) => setBanned(v === 'banidos')} options={[['membros', 'Membros'], ['banidos', 'Banidos']]} />
      )}
      {!data ? <Skeleton height={200} /> : data.length === 0 ? <p className="t-15 secondary" style={{ padding: '8px 12px' }}>{banned ? 'Ninguém banido.' : 'Ninguém por aqui ainda.'}</p> : (
        <div className="list-card">
          {data.map((u) => (
            <PersonRow key={u.id} u={{ ...u, bio: [ROLE[u.role], u.relation.friends && !u.relation.self ? 'amizade' : ''].filter(Boolean).join(' · ') }}
              onRelation={(relation) => setData(data.map((x) => (x.id === u.id ? { ...x, relation } : x)))}
              extra={(
                <>
                  {club.canModerate && !u.relation.self && u.role !== 'admin' && (
                    <button type="button" className="more-btn" aria-label={`Moderar ${u.name}`} onClick={() => setActing(u)}><Icon name="more" size={18} /></button>
                  )}
                </>
              )} />
          ))}
        </div>
      )}
      {acting && <MemberActions club={club} member={acting} open={Boolean(acting)} onClose={() => setActing(null)} onChanged={reload} />}
    </>
  );
}

/** Grupo privado: link do grupo para mandar a qualquer pessoa e convite para amigos. Ninguém entra sem aceitar. */
function InviteSheet({ club, open, onClose }) {
  const toast = useToast();
  const confirm = useConfirm();
  const [friends, setFriends] = useState(null);
  const [code, setCode] = useState(null);
  const [picked, setPicked] = useState([]);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!open) return;
    setPicked([]);
    setFriends(null);
    api(`/clubs/${club.slug}/invitable`).then(setFriends).catch(() => setFriends([]));
    api(`/clubs/${club.slug}/link`).then((r) => setCode(r.code)).catch(() => setCode(null));
  }, [open, club.slug]);
  const flip = (id) => setPicked((l) => (l.includes(id) ? l.filter((x) => x !== id) : [...l, id]));
  const outside = friends?.filter((f) => f.state !== 'active') || [];
  async function shareLink() {
    const r = await shareGroupLink(club.name, code);
    if (r === 'copied') toast('Link copiado.');
    else if (r === 'failed') toast('Não deu para copiar o link.');
  }
  async function resetLink() {
    if (!(await confirm({ title: 'Trocar o link do grupo?', message: 'O link antigo para de funcionar. Quem já entrou continua no grupo.', confirmLabel: 'Trocar link' }))) return;
    try {
      const r = await api(`/clubs/${club.slug}/link/reset`, { method: 'POST' });
      setCode(r.code);
      toast('Link novo pronto.');
    } catch (e) { toast(e.message); }
  }
  async function send() {
    setBusy(true);
    try {
      const r = await api(`/clubs/${club.slug}/invite`, { method: 'POST', body: { invite: picked } });
      toast(r.invited === 1 ? 'Convite enviado.' : `${r.invited} convites enviados.`);
      setFriends((l) => l.map((f) => (picked.includes(f.id) ? { ...f, state: 'invited' } : f)));
      setPicked([]);
    } catch (e) { toast(e.message); } finally { setBusy(false); }
  }
  return (
    <Sheet open={open} onClose={onClose} title="Convidar para o grupo">
      <div className="sheet-panel stack gap-10">
        <span className="t-16 strong">Link do grupo</span>
        <span className="t-14 secondary">Qualquer pessoa com o link vê o nome do grupo e escolhe se quer entrar.</span>
        {code
          ? <span className="t-14 strong ellipsis link-box">{groupInviteUrl(code).replace(/^https?:\/\//, '')}</span>
          : <Skeleton height={40} />}
        <div className="row gap-8 wrap">
          <button type="button" className="btn btn-dark sm" disabled={!code} onClick={shareLink}><Icon name="share" size={16} /> Compartilhar link</button>
          {club.canModerate && <button type="button" className="btn btn-ghost sm" disabled={!code} onClick={resetLink}>Trocar link</button>}
        </div>
      </div>
      <div className="stack gap-8">
        <span className="t-14 strong">Amigos {picked.length > 0 && <span className="muted">· {picked.length}</span>}</span>
        <span className="t-14 muted">Eles recebem um convite nos avisos e decidem se entram.</span>
        {!friends && <Skeleton height={60} />}
        {friends && outside.length === 0 && <p className="t-14 muted">{friends.length ? 'Todos os seus amigos já estão no grupo.' : 'Você ainda não tem amigos no app. Mande o link do grupo.'}</p>}
        {outside.length > 0 && (
          <div className="list-card" style={{ padding: 0 }}>
            {outside.map((f) => <FriendPick key={f.id} user={f} state={f.state} picked={picked.includes(f.id)} onFlip={() => flip(f.id)} />)}
          </div>
        )}
      </div>
      {outside.some((f) => f.state !== 'invited') && (
        <button type="button" className="btn btn-dark block" disabled={busy || !picked.length} onClick={send}>
          {busy ? 'Enviando…' : picked.length ? `Enviar ${picked.length === 1 ? 'convite' : `${picked.length} convites`}` : 'Escolha amigos para convidar'}
        </button>
      )}
    </Sheet>
  );
}

/** Denúncias abertas do clube, para a moderação resolver. */
function ReportsSheet({ club, open, onClose, onChanged }) {
  const toast = useToast();
  const [list, setList] = useState(null);
  useEffect(() => { if (open) api(`/clubs/${club.slug}/reports`).then(setList).catch(() => setList([])); }, [open, club.slug]);
  const REASON = { spam: 'Spam', assedio: 'Assédio', improprio: 'Impróprio', falso: 'Falso', outro: 'Outro' };
  async function resolve(r, how) {
    try {
      if (how === 'remover') await api(`/clubs/${club.slug}/posts/${r.targetId}/remove`, { method: 'POST' });
      else if (how === 'banir') await api(`/clubs/${club.slug}/members/${r.targetId}/ban`, { method: 'POST' });
      else if (how === 'apagar-msg') await api(`/clubs/${club.slug}/messages/${r.targetId}`, { method: 'DELETE' });
      else await api(`/reports/${r.id}/resolve`, { method: 'POST', body: { resolution: 'mantido' } });
      setList((l) => l.filter((x) => x.id !== r.id));
      onChanged();
      toast('Denúncia resolvida.');
    } catch (e) { toast(e.message); }
  }
  return (
    <Sheet open={open} onClose={onClose} title="Denúncias">
      {!list && <Skeleton height={120} />}
      {list?.length === 0 && <p className="t-14 secondary">Nenhuma denúncia aberta.</p>}
      {list?.map((r) => (
        <div key={r.id} className="sheet-panel stack gap-10">
          <span className="t-14 strong">{REASON[r.reason]}{r.details ? ` · ${r.details}` : ''}</span>
          {r.post && <span className="t-14 secondary">Post de {r.post.user.name}: “{r.post.text || r.post.title}”</span>}
          {r.user && <span className="t-14 secondary">Conta: {r.user.name} (@{r.user.username})</span>}
          {r.message && <span className="t-14 secondary">Mensagem de {r.message.user?.name}: “{r.message.text}”</span>}
          {!r.post && !r.user && !r.message && <span className="t-14 muted">O conteúdo já foi apagado.</span>}
          <div className="row gap-8 wrap">
            {r.targetType === 'post' && r.post && <button type="button" className="btn sm btn-dark" onClick={() => resolve(r, 'remover')}>Remover do clube</button>}
            {r.targetType === 'user' && r.user && <button type="button" className="btn sm btn-dark" onClick={() => resolve(r, 'banir')}>Banir</button>}
            {r.targetType === 'message' && r.message && <button type="button" className="btn sm btn-dark" onClick={() => resolve(r, 'apagar-msg')}>Apagar mensagem</button>}
            <button type="button" className="btn sm btn-soft" onClick={() => resolve(r, 'manter')}>Manter</button>
          </div>
        </div>
      ))}
    </Sheet>
  );
}

function EditSheet({ club, open, onClose, onSaved }) {
  const toast = useToast();
  const [pinned, setPinned] = useState(club.pinned || '');
  const [rules, setRules] = useState(club.rules || '');
  const [chat, setChat] = useState(club.chatEnabled !== false);
  const [busy, setBusy] = useState(false);
  async function save() {
    setBusy(true);
    try {
      await api(`/clubs/${club.slug}`, { method: 'PATCH', body: { pinned, rules, ...(club.role === 'admin' ? { chatEnabled: chat } : {}) } });
      toast('Clube atualizado.');
      onSaved();
      onClose();
    } catch (e) { toast(e.message); } finally { setBusy(false); }
  }
  return (
    <Sheet open={open} onClose={onClose} title="Recado e regras">
      <label className="field">Recado fixado<textarea className="textarea" rows={2} maxLength={280} value={pinned} onChange={(e) => setPinned(e.target.value)} placeholder="Livro de novembro: …" /></label>
      <label className="field">Regras<textarea className="textarea" rows={6} maxLength={1500} value={rules} onChange={(e) => setRules(e.target.value)} placeholder="Uma regra por linha" /></label>
      {club.role === 'admin' && (
        <div className="row-group">
          <SwitchRow label="Conversa do clube" hint="membros conversam entre si; a moderação apaga e resolve denúncias" checked={chat} onChange={setChat} />
        </div>
      )}
      <button type="button" className="btn btn-dark block" disabled={busy} onClick={save}>{busy ? 'Salvando…' : 'Salvar'}</button>
    </Sheet>
  );
}

export default function Club() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const confirm = useConfirm();
  const [params, setParams] = useSearchParams();
  const { data: club, error, reload, setData } = useLoad(`/clubs/${slug}`);
  const tabs = tabsFor(club);
  const asked = params.get('aba') === 'ranking' ? 'desafios' : params.get('aba'); // links antigos: o ranking agora fica em Desafios
  const tab = asked === 'membros' || tabs.some(([v]) => v === asked) ? asked : 'feed';
  const full = FULL.includes(tab) ? tab : null;
  const [sheet, setSheet] = useState(null); // menu | rules | report | reports | edit | invite
  const { join, busy } = useJoin((c) => { setData({ ...club, ...c }); invalidateLoad(`/clubs/${slug}/feed`); });
  useEffect(() => { if (full !== 'conversa') window.scrollTo(0, 0); }, [full]); // a conversa rola sozinha até a última mensagem

  const leaveScreen = () => (window.history.length > 1 ? navigate(-1) : navigate('/comunidade'));
  if (error) {
    return (
      <GardenScreen title="Clube" back={leaveScreen} plants={[['sprout', 48, 78]]}>
        <ErrorNote error={error} onRetry={reload} />
        <Link to="/comunidade" className="btn btn-soft on-garden block">Voltar para Pessoas</Link>
      </GardenScreen>
    );
  }
  if (!club) return <GardenScreen title="Clube" back={leaveScreen} pose="still" poseSize={150}><Skeleton height={60} /><Skeleton height={54} /><Skeleton height={300} /></GardenScreen>;

  // Tela cheia entra no histórico (o voltar do celular funciona); as outras abas só trocam a atual
  const go = (v) => (FULL.includes(v) ? setParams({ aba: v }, { state: { inside: true } }) : setParams(v === 'feed' ? {} : { aba: v }, { replace: true }));
  const closeFull = () => (location.state?.inside ? navigate(-1) : setParams({}, { replace: true }));

  async function share() {
    const url = `${window.location.origin}/clubes/${club.slug}`;
    try {
      if (navigator.share) await navigator.share({ title: club.name, text: `Bora evoluir junto no clube ${club.name} do Nobi`, url });
      else { await navigator.clipboard.writeText(url); toast('Link copiado.'); }
    } catch { /* cancelou */ }
  }
  async function leave() {
    setSheet(null);
    if (!(await confirm({ title: `Sair de ${club.name}?`, message: 'Seus posts continuam no seu perfil. Dá para voltar quando quiser.', confirmLabel: 'Sair do clube', danger: true }))) return;
    try {
      const r = await api(`/clubs/${club.slug}/membership`, { method: 'DELETE' });
      invalidateLoad('/community');
      toast(r.deleted ? 'Você era a última pessoa do clube, então ele foi encerrado.' : 'Você saiu do clube.');
      if (club.kind === 'private' || r.deleted) navigate('/comunidade', { replace: true });
      else reload();
    } catch (e) { toast(e.message); }
  }
  const isPrivate = club.kind === 'private';
  const invite = isPrivate ? () => setSheet('invite') : share;
  const studious = ['leitura', 'estudo'].includes(club.category);
  const pose = { feed: studious ? 'read' : 'wave', desafios: 'still', agenda: 'happy' }[tab];
  const head = full
    ? { title: full === 'conversa' ? 'Conversa' : 'Membros', sub: club.name, back: closeFull, plants: [['sprout', 44, 74], ['tree', 60, 84]], className: 'club-full' }
    : {
      title: club.name,
      titleSize: club.name.length > 26 ? 'sm' : 'md',
      eyebrow: (
        <span className="club-eyebrow">
          <Dot tone={clubTone(club)} icon={clubIcon(club)} size={36} />
          <span>{isPrivate ? 'Grupo privado' : club.interest}</span>
        </span>
      ),
      sub: club.city || null,
      back: leaveScreen,
      pose,
      poseSize: 150,
    };

  return (
    <>
      <GardenScreen
        {...head}
        actions={(
          <>
            {full !== 'conversa' && <button type="button" className="icon-btn" aria-label={isPrivate ? 'Convidar para o grupo' : 'Compartilhar clube'} onClick={invite}><Icon name="share" /></button>}
            <button type="button" className="icon-btn" aria-label="Mais opções: regras, denunciar, sair do clube" onClick={() => setSheet('menu')}><Icon name="more" /></button>
          </>
        )}
      >
        {!full && (
          <>
            <MembersBar club={club} onOpen={() => go('membros')} onJoin={() => join(club)} joining={busy} onInvite={invite} />
            <div role="tablist" aria-label="Seção do clube" className="segmented club-seg">
              {tabs.map(([v, label]) => (
                <button key={v} type="button" role="tab" aria-selected={tab === v} aria-pressed={tab === v} onClick={() => go(v)}>
                  {label}{v === 'conversa' && club.newMessages > 0 && <span className="count-badge">{club.newMessages > 9 ? '9+' : club.newMessages}<span className="sr-only"> novas</span></span>}
                </button>
              ))}
            </div>
          </>
        )}
        {tab === 'feed' && <Feed club={club} />}
        {tab === 'conversa' && <ClubChat club={club} onSeen={() => { setData({ ...club, newMessages: 0 }); invalidateLoad('/community'); }} />}
        {tab === 'desafios' && <><Challenges club={club} /><Ranking club={club} /></>}
        {tab === 'agenda' && <ClubAgenda club={club} />}
        {tab === 'membros' && <Members club={club} onInvite={() => setSheet('invite')} />}
      </GardenScreen>

      <Sheet open={sheet === 'menu'} onClose={() => setSheet(null)} title={club.name}>
        <div className="list-card">
          {isPrivate && club.member && <SheetItem icon="plus" label="Convidar para o grupo" desc="link ou convite para amigos" onClick={() => setSheet('invite')} />}
          <SheetItem icon="help" label="Regras" desc="o combinado do clube" onClick={() => setSheet('rules')} />
          {club.canModerate && <SheetItem icon="edit" label="Recado e regras" desc="moderação" onClick={() => setSheet('edit')} />}
          {club.canModerate && <SheetItem icon="shield" label={`Denúncias${club.openReports ? ` (${club.openReports})` : ''}`} desc="moderação" onClick={() => setSheet('reports')} />}
          {!isPrivate && <SheetItem icon="flag" label="Denunciar clube" onClick={() => setSheet('report')} />}
          {club.member && <SheetItem icon="logout" label="Sair do clube" danger onClick={leave} />}
        </div>
      </Sheet>
      <Sheet open={sheet === 'rules'} onClose={() => setSheet(null)} title="Regras do clube">
        {club.description && <p className="t-15">{club.description}</p>}
        <ul className="stack gap-8" style={{ paddingLeft: 18, margin: 0, listStyle: 'disc' }}>
          {(club.rules || 'Respeito acima de tudo.\nSem spam nem propaganda.\nSó posts sobre o tema do clube.').split('\n').filter(Boolean).map((r, i) => <li key={i} className="t-15">{r}</li>)}
        </ul>
        <p className="t-14 muted">Viu algo fora das regras? Use “Denunciar” no ⋯ do post. A moderação do clube resolve.</p>
      </Sheet>
      {isPrivate && club.member && (
        <InviteSheet club={club} open={sheet === 'invite'} onClose={() => setSheet(null)} />
      )}
      <ReportSheet open={sheet === 'report'} onClose={() => setSheet(null)} targetType="club" targetId={club.id} />
      {club.canModerate && <ReportsSheet club={club} open={sheet === 'reports'} onClose={() => setSheet(null)} onChanged={() => { reload(); invalidateLoad(`/clubs/${slug}/feed`); }} />}
      {club.canModerate && sheet === 'edit' && <EditSheet club={club} open onClose={() => setSheet(null)} onSaved={reload} />}
    </>
  );
}
