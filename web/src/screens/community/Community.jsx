// Pessoas: busca, clubes, desafios abertos, encontros e gente para seguir. "Novo clube" e "Desafios abertos"
// são a mesma rota com ?novo=clube e ?aba=desafios, para o voltar do celular funcionar.
import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import Icon from '../../components/Icon.jsx';
import PersonRow from '../../components/PersonRow.jsx';
import { Block, Dot, GardenScreen, GroupTitle } from '../../components/Garden.jsx';
import { Chip, ErrorNote, Segmented, Skeleton, SwitchRow } from '../../components/ui.jsx';
import { api } from '../../lib/api.js';
import { useLoad, invalidateLoad } from '../../lib/useLoad.js';
import { CommunityEvents } from './events.jsx';
import { useSession } from '../../lib/session.jsx';
import { useToast } from '../../lib/toast.jsx';
import { CATEGORIES, CATEGORY_ORDER, goalColor } from '../../lib/format.js';
import { ChallengeBlock, ChallengeRow, ClubRow, FriendPick, clubIcon, clubTone, plural } from './parts.jsx';

const CLUBS_SHOWN = 4;
const CHALLENGES_SHOWN = 3;
const Swatch = ({ category }) => <span aria-hidden="true" style={{ width: 10, height: 10, borderRadius: 4, background: goalColor(CATEGORIES[category]?.color) }} />;

function MyClubCard({ club }) {
  const sub = club.newMessages ? plural(club.newMessages, 'mensagem nova', 'mensagens novas')
    : club.newPosts ? plural(club.newPosts, 'post novo', 'posts novos') : club.activeChallenge ? 'Desafio ativo' : plural(club.membersCount, 'membro', 'membros');
  return (
    <Block as={Link} to={`/clubes/${club.slug}`} tone={clubTone(club)} className="club-card">
      <span className="row between">
        <Icon name={clubIcon(club)} size={26} stroke={2.2} />
        {club.kind === 'private' && <><Icon name="lock" size={18} /><span className="sr-only">Grupo privado</span></>}
      </span>
      <span className="stack" style={{ gap: 3, minWidth: 0 }}>
        <span className="title t-20" style={{ fontWeight: 800, lineHeight: 1.05, overflowWrap: 'anywhere' }}>{club.name}</span>
        <span className="t-14" style={{ fontWeight: 500 }}>{sub}</span>
      </span>
    </Block>
  );
}

const INTEREST_HINTS = {
  treino: ['Corrida', 'Musculação', 'Ciclismo', 'Yoga'], leitura: ['Leitura', 'Clube do livro'], estudo: ['Idiomas', 'Concursos', 'Faculdade'],
  habito: ['Hábitos', 'Acordar cedo', 'Meditação'], projeto: ['Carreira', 'Projetos pessoais'], objetivo: ['Fé e devocional', 'Finanças'],
};

/** Criar clube: Aberto (qualquer pessoa entra, você vira admin) ou Só amigos (grupo privado). */
function NewClub({ onClose, onCreated }) {
  const { me } = useSession();
  const toast = useToast();
  const [kind, setKind] = useState('open');
  const [name, setName] = useState('');
  const [category, setCategory] = useState('treino');
  const [interest, setInterest] = useState('');
  const [online, setOnline] = useState(!me.city);
  const [city, setCity] = useState(me.city || '');
  const [description, setDescription] = useState('');
  const [picked, setPicked] = useState([]);
  const [friends, setFriends] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const isOpen = kind === 'open';
  useEffect(() => {
    if (isOpen || friends) return;
    api(`/users/${me.username}/following`).then((r) => setFriends(r.people.filter((p) => p.relation?.friends))).catch(() => setFriends([]));
  }, [isOpen, friends, me.username]);
  const flip = (id) => setPicked((l) => (l.includes(id) ? l.filter((x) => x !== id) : [...l, id]));
  async function create() {
    setBusy(true);
    setError(null);
    try {
      const body = isOpen
        ? { kind: 'open', name, category, interest, city: online ? '' : city, description }
        : { kind: 'private', name, category, invite: picked };
      const c = await api('/clubs', { method: 'POST', body });
      invalidateLoad('/community');
      toast(isOpen ? 'Clube criado. Você é admin dele.' : picked.length ? `Grupo criado. ${picked.length === 1 ? 'Convite enviado' : 'Convites enviados'}.` : 'Grupo criado. Chame a galera pelo link.');
      onCreated(c);
    } catch (e) { setError(e); } finally { setBusy(false); }
  }
  const ready = name.trim().length >= 3 && (isOpen ? (online || city.trim()) : true);
  return (
    <GardenScreen
      title="Novo clube"
      onClose={onClose}
      plants={[['sprout', 48, 60], ['seedling', 60, 74]]}
      className="club-form"
      foot={(
        <>
          <ErrorNote error={error} />
          <button type="button" className="btn btn-dark lg" disabled={busy || !ready} onClick={create}>{busy ? 'Criando…' : isOpen ? 'Criar clube' : 'Criar grupo'}</button>
        </>
      )}
    >
      <Segmented label="Tipo de clube" value={kind} onChange={setKind} options={[['open', 'Aberto'], ['private', 'Só amigos']]} />
      <p className="t-14 secondary" style={{ padding: '4px 12px' }}>
        {isOpen
          ? 'Qualquer pessoa encontra e entra. Você vira admin: fixa recado, escreve as regras e modera o que aparece.'
          : 'Um grupo só de vocês: posts, ranking da semana e desafios. Ninguém de fora vê.'}
      </p>
      <Block tone="clay" as="div">
        <label className="field">{isOpen ? 'Nome do clube' : 'Nome do grupo'}
          <input className="input club-name-input" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} placeholder={isOpen ? 'Corredores de Lavras' : 'Corredores do prédio'} />
        </label>
      </Block>
      <Block tone="card" as="div" style={{ gap: 16 }}>
        <div className="stack gap-8">
          <span className="t-14 strong">Categoria</span>
          <span className="t-14 muted">Posts Públicos dessa categoria dos membros aparecem no clube.</span>
          <div className="row gap-6 wrap" role="group" aria-label="Categoria">
            {CATEGORY_ORDER.map((c) => (
              <Chip key={c} on={category === c} onClick={() => { setCategory(c); setInterest(''); }}><Swatch category={c} />{CATEGORIES[c].label}</Chip>
            ))}
          </div>
        </div>
        {isOpen && (
          <>
            <div className="stack gap-8">
              <label className="field">Interesse (opcional)
                <input className="input" value={interest} maxLength={30} onChange={(e) => setInterest(e.target.value)} placeholder={INTEREST_HINTS[category][0]} />
              </label>
              <div className="row gap-6 wrap">
                {INTEREST_HINTS[category].map((i) => <Chip key={i} on={interest === i} onClick={() => setInterest(interest === i ? '' : i)}>{i}</Chip>)}
              </div>
            </div>
            <div>
              <SwitchRow label="Clube online" hint="sem cidade, para gente de qualquer lugar" checked={online} onChange={setOnline} />
              {!online && <label className="field">Cidade<input className="input" value={city} maxLength={60} onChange={(e) => setCity(e.target.value)} placeholder="Lavras, MG" /></label>}
            </div>
            <label className="field">Sobre o clube (opcional)<textarea className="textarea" rows={3} maxLength={300} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Treinos de rua no fim de semana, todo ritmo é bem-vindo." /></label>
          </>
        )}
      </Block>
      {!isOpen && (
        <section className="stack gap-8" aria-label="Convidar amigos">
          <GroupTitle right={picked.length > 0 ? `${picked.length} ${picked.length === 1 ? 'pessoa' : 'pessoas'}` : 'opcional'}>Convidar amigos</GroupTitle>
          {!friends && <Skeleton height={120} />}
          {friends?.length > 0 && (
            <div className="list-card">
              {friends.map((f) => <FriendPick key={f.id} user={f} picked={picked.includes(f.id)} onFlip={() => flip(f.id)} />)}
            </div>
          )}
          <p className="t-14 secondary" style={{ padding: '4px 12px' }}>
            {friends?.length === 0
              ? 'Você ainda não tem amigos no app. Sem problema: mande o link do grupo depois de criar.'
              : 'Eles recebem um convite e decidem se entram. Depois de criar, você também ganha um link do grupo para mandar a quem quiser.'}
          </p>
        </section>
      )}
    </GardenScreen>
  );
}

function Suggestions() {
  const { data, setData } = useLoad('/users/suggestions');
  if (!data?.length) return null;
  return (
    <section className="stack gap-8" aria-label="Pessoas para seguir">
      <GroupTitle>Pessoas para seguir</GroupTitle>
      <div className="list-card">
        {data.slice(0, 5).map((u) => <PersonRow key={u.id} u={u} onRelation={(relation) => setData(data.map((x) => (x.id === u.id ? { ...x, relation } : x)))} />)}
      </div>
    </section>
  );
}

/** Desafios abertos: o destaque, os outros e o atalho para os desafios com amigos. `all` mostra a lista inteira. */
function OpenChallenges({ all = false, onSeeAll }) {
  const { data, error, reload, setData } = useLoad('/community/challenges');
  if (error) return <ErrorNote error={error} onRetry={reload} />;
  if (!data) return <Skeleton height={190} />;
  const onJoined = (id) => setData({
    featured: data.featured?.id === id ? { ...data.featured, joined: true, participants: data.featured.participants + 1 } : data.featured,
    list: data.list.map((c) => (c.id === id ? { ...c, joined: true, participants: c.participants + 1 } : c)),
  });
  const f = data.featured;
  const list = all ? data.list : data.list.slice(0, CHALLENGES_SHOWN);
  return (
    <section className="stack gap-8" aria-label="Desafios abertos">
      {f && <ChallengeBlock ch={f} label="Desafio da comunidade" onJoined={onJoined} />}
      {all && !f && data.list.length === 0 && (
        <Block tone="sage">
          <h2 className="title t-22" style={{ fontWeight: 800 }}>Nenhum desafio aberto agora</h2>
          <p className="t-15">Entre em clubes para ver os desafios deles.</p>
        </Block>
      )}
      {!all && (list.length > 0 || !f) && (
        <GroupTitle right={data.list.length > CHALLENGES_SHOWN && <button type="button" className="text-btn" onClick={onSeeAll}>Ver todos</button>}>Desafios</GroupTitle>
      )}
      <div className="list-card">
        {list.map((ch) => <ChallengeRow key={ch.id} ch={ch} canJoin={!ch.club || ch.club.member} onJoined={onJoined} />)}
        <Link to="/desafios" className="list-row">
          <Dot icon="users" />
          <span className="grow stack" style={{ gap: 1 }}><span className="t-16" style={{ fontWeight: 600 }}>Seus desafios com amigos</span><span className="t-14 muted">Criados por você ou em que chamaram você</span></span>
          <Icon name="chevron" size={20} />
        </Link>
      </div>
    </section>
  );
}

function Overview({ onNewClub, onSeeChallenges }) {
  const { data, error, reload, setData } = useLoad('/community');
  const [allClubs, setAllClubs] = useState(false);
  const [interest, setInterest] = useState(null);
  const [byInterest, setByInterest] = useState(null);
  useEffect(() => {
    setByInterest(null);
    if (!interest) return undefined;
    let alive = true;
    api(`/clubs?interest=${encodeURIComponent(interest)}`).then((r) => alive && setByInterest(r)).catch(() => alive && setByInterest([]));
    return () => { alive = false; };
  }, [interest]);

  if (error) return <ErrorNote error={error} onRetry={reload} />;
  if (!data) return <><Skeleton height={160} /><Skeleton height={190} /><Skeleton height={200} /></>;

  const joined = (c) => {
    const mark = (list) => list.map((x) => (x.id === c.id ? { ...x, ...c } : x));
    setData({ ...data, myClubs: [...data.myClubs, { ...c, newPosts: 0 }], nearby: { ...data.nearby, clubs: mark(data.nearby.clubs) } });
    setByInterest((l) => (l ? mark(l) : l));
  };
  const mine = allClubs ? data.myClubs : data.myClubs.slice(0, CLUBS_SHOWN);

  return (
    <>
      <section className="stack gap-8" aria-label="Seus clubes">
        <GroupTitle right={data.myClubs.length > CLUBS_SHOWN && <button type="button" className="text-btn" aria-expanded={allClubs} onClick={() => setAllClubs((v) => !v)}>{allClubs ? 'Ver menos' : 'Ver todos'}</button>}>Seus clubes</GroupTitle>
        {mine.length > 0
          ? <div className="block-pair">{mine.map((c) => <MyClubCard key={c.id} club={c} />)}</div>
          : (
            <Block tone="mustard">
              <h3 className="title t-22" style={{ fontWeight: 800 }}>Nenhum clube ainda</h3>
              <p className="t-15">Clube junta gente com o mesmo objetivo: seus posts Públicos da categoria aparecem lá. Não achou o seu? Crie um.</p>
              <button type="button" className="btn btn-dark" style={{ alignSelf: 'flex-start' }} onClick={onNewClub}>Criar clube</button>
            </Block>
          )}
      </section>

      <OpenChallenges onSeeAll={onSeeChallenges} />
      <CommunityEvents />

      <section className="stack gap-8" aria-label="Perto de você">
        <GroupTitle right={data.nearby.label}>Perto de você</GroupTitle>
        {data.needsCity && (
          <Block as={Link} to="/perfil/editar" tone="clay" className="row-block">
            <span className="grow t-15" style={{ fontWeight: 500 }}>Diga sua cidade para ver os clubes da sua região.</span>
            <span className="btn btn-dark">Adicionar</span>
          </Block>
        )}
        {!data.needsCity && data.nearby.clubs.length === 0 && <p className="t-15 secondary" style={{ padding: '0 12px' }}>Ainda não tem clube na sua região. Que tal criar o primeiro?</p>}
        {data.nearby.clubs.length > 0 && (
          <div className="list-card">{data.nearby.clubs.map((c) => <ClubRow key={c.id} club={c} onJoined={joined} />)}</div>
        )}
      </section>

      {data.interests.length > 0 && (
        <section className="stack gap-8" aria-label="Por interesse">
          <GroupTitle>Por interesse</GroupTitle>
          <div className="row gap-6 wrap">
            {data.interests.map((i) => (
              <Chip key={`${i.interest}-${i.category}`} on={interest === i.interest} onClick={() => setInterest(interest === i.interest ? null : i.interest)}>
                <Swatch category={i.category} />{i.interest}
              </Chip>
            ))}
          </div>
          {interest && !byInterest && <Skeleton height={160} />}
          {byInterest?.length > 0 && (
            <div className="list-card">{byInterest.map((c) => <ClubRow key={c.id} club={c} onJoined={joined} />)}</div>
          )}
        </section>
      )}
      <Suggestions />
    </>
  );
}

function SearchResults({ q }) {
  const [r, setR] = useState(null);
  useEffect(() => {
    setR(null);
    let alive = true;
    const t = setTimeout(() => api(`/community/search?q=${encodeURIComponent(q)}`).then((v) => alive && setR(v)).catch(() => alive && setR({ clubs: [], challenges: [], people: [] })), 300);
    return () => { alive = false; clearTimeout(t); };
  }, [q]);
  if (!r) return <><Skeleton height={160} /><span className="sr-only" role="status">Procurando…</span></>;
  const none = !r.clubs.length && !r.challenges.length && !r.people.length;
  return (
    <section className="stack gap-8" aria-label="Resultados">
      {none && (
        <Block tone="sand" role="status">
          <h2 className="title t-22" style={{ fontWeight: 800, overflowWrap: 'anywhere' }}>Nada para “{q}”</h2>
          <p className="t-15">Olhei em tudo. Tente outra palavra, o nome de um clube ou um @usuário.</p>
        </Block>
      )}
      {r.clubs.length > 0 && (
        <>
          <GroupTitle>Clubes</GroupTitle>
          <div className="list-card">
            {r.clubs.map((c) => <ClubRow key={c.id} club={c} onJoined={(x) => setR({ ...r, clubs: r.clubs.map((y) => (y.id === x.id ? x : y)) })} />)}
          </div>
        </>
      )}
      {r.challenges.length > 0 && (
        <>
          <GroupTitle>Desafios</GroupTitle>
          <div className="list-card">
            {r.challenges.map((ch) => <ChallengeRow key={ch.id} ch={ch} canJoin={!ch.clubId} onJoined={() => setR({ ...r, challenges: r.challenges.map((y) => (y.id === ch.id ? { ...y, joined: true } : y)) })} />)}
          </div>
        </>
      )}
      {r.people.length > 0 && (
        <>
          <GroupTitle>Pessoas</GroupTitle>
          <div className="list-card">
            {r.people.map((u) => <PersonRow key={u.id} u={u} onRelation={(relation) => setR({ ...r, people: r.people.map((x) => (x.id === u.id ? { ...x, relation } : x)) })} />)}
          </div>
        </>
      )}
    </section>
  );
}

export default function Community() {
  const navigate = useNavigate();
  const location = useLocation();
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState('');
  const view = params.get('novo') === 'clube' ? 'new' : params.get('aba') === 'desafios' ? 'challenges' : 'home';
  const open = (p) => setParams(p, { state: { inside: true } });
  const back = () => (location.state?.inside ? navigate(-1) : setParams({}, { replace: true }));
  useEffect(() => { window.scrollTo(0, 0); }, [view]);

  if (view === 'new') return <NewClub key="new" onClose={back} onCreated={(c) => navigate(`/clubes/${c.slug}`, { replace: true })} />;
  if (view === 'challenges') {
    return (
      <GardenScreen key="challenges" title="Desafios abertos" back={back} pose="laugh" poseSize={142}>
        <OpenChallenges all />
      </GardenScreen>
    );
  }
  const term = q.trim().replace(/^@+/, ''); // o servidor busca pelo nome de usuário sem o @
  const searching = term.length >= 2;
  return (
    <GardenScreen
      key="home"
      title="Pessoas"
      pose={searching ? 'read' : 'wave'}
      poseSize={136}
      actions={<button type="button" className="icon-btn" aria-label="Criar clube" title="Criar clube" onClick={() => open({ novo: 'clube' })}><Icon name="plus" size={21} /></button>}
    >
      <div className="people-search" role="search">
        <Icon name="search" size={21} stroke={2.2} />
        <input type="search" aria-label="Buscar clubes, desafios e pessoas" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Clubes, desafios ou @pessoas" autoComplete="off" />
        {q && <button type="button" className="more-btn" style={{ width: 44 }} aria-label="Limpar busca" onClick={() => setQ('')}><Icon name="close" size={18} /></button>}
      </div>
      {searching ? <SearchResults q={term} /> : <Overview onNewClub={() => open({ novo: 'clube' })} onSeeChallenges={() => open({ aba: 'desafios' })} />}
    </GardenScreen>
  );
}
