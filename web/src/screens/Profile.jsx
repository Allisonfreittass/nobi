import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import Icon from '../components/Icon.jsx';
import PostCard from '../components/PostCard.jsx';
import { ShieldsItem } from '../components/Shields.jsx';
import { Block, Dot, GardenScreen, GroupTitle, Plant } from '../components/Garden.jsx';
import { ErrorNote, ProgressBar, Sheet, Skeleton } from '../components/ui.jsx';
import { useLoad } from '../lib/useLoad.js';
import { brotoOf, useSession } from '../lib/session.jsx';
import { useToast } from '../lib/toast.jsx';
import { api } from '../lib/api.js';
import { firstName, monthName, signed, weekOrder } from '../lib/format.js';
import ReportSheet from '../components/ReportSheet.jsx';
import BrotoCloset from '../components/BrotoCloset.jsx';
import { useConfirm } from '../lib/confirm.jsx';

const STAGE_NAME = { broto: 'Broto', muda: 'Muda', botao: 'Botão', flor: 'Flor' };
const NEXT_STAGE = { broto: ['muda', 10], muda: ['botao', 25], botao: ['flor', 50] };
// Fala do Broto sobre o próximo estágio, só no próprio perfil
const STAGE_LINE = {
  broto: 'No nível 10 eu viro muda. Estou me preparando parado.',
  muda: 'No nível 25 meu capacete ganha botões de flor. Eu espero.',
  botao: 'No nível 50 chego à forma final. Sem pressa.',
  flor: 'Forma final. Daqui para cima é só vista.',
};
const PLANT_OF = [null, 'sprout', 'seedling', 'tree'];
const PLANT_H = { sprout: 24, seedling: 32, tree: 37 };

/** Nome comprido precisa de letra menor para caber ao lado do Broto. */
function titleSize(name) {
  const longest = Math.max(...name.split(/\s+/).map((w) => w.length));
  if (longest > 10 || name.length > 24) return 'sm';
  return longest > 8 ? 'md' : 'lg';
}

function Stat({ tone, value, label }) {
  return <Block tone={tone} as="div" style={{ gap: 4 }}><span className="num t-40" style={{ lineHeight: 1 }}>{value}</span><span className="t-14 strong">{label}</span></Block>;
}

function MonthGarden({ month, weekStart, audience }) {
  const [y, m] = month.key.split('-').map(Number);
  const order = weekOrder(weekStart);
  const lead = order.findIndex((w) => w.d === month.firstWeekday);
  const prev = monthName((m + 10) % 12);
  const planted = month.days.filter((d) => d.count > 0).length;
  return (
    <Block tone="card" aria-label="Mapa do mês" style={{ padding: '20px 16px' }}>
      <div className="stack gap-4">
        <h2 className="title t-20" style={{ fontWeight: 800 }}>Jardim de {monthName(m - 1)}{y !== new Date().getFullYear() ? ` de ${y}` : ''}</h2>
        <span className="row gap-6 t-13 muted"><Icon name={audience === 'public' ? 'globe' : 'users'} size={14} />Visível para {audience === 'public' ? 'todos' : 'amigos'}</span>
      </div>
      <div className="pf-month" role="img" aria-label={`Dias com registro em ${monthName(m - 1)}: ${planted}`}>
        {order.map((w) => <b key={w.d} aria-hidden="true">{w.short}</b>)}
        {Array.from({ length: lead }, (_, i) => <i key={`b${i}`} />)}
        {month.days.map((d) => {
          const kind = PLANT_OF[d.level || 0];
          return (
            <span key={d.date} className={kind ? 'grown' : d.level == null ? 'future' : ''} title={`${Number(d.date.slice(8))}: ${d.count} ${d.count === 1 ? 'objetivo' : 'objetivos'}`}>
              {kind && <Plant kind={kind} height={PLANT_H[kind]} />}
            </span>
          );
        })}
      </div>
      <div className="row wrap t-13 muted" style={{ gap: '4px 14px' }}>
        <span className="sr-only">Objetivos com registro no dia:</span>
        {[['sprout', '1'], ['seedling', '2'], ['tree', '3 ou mais']].map(([kind, text]) => (
          <span key={kind} className="row gap-4" style={{ alignItems: 'flex-end' }}><Plant kind={kind} height={20} />{text}</span>
        ))}
        {month.delta != null && <span className="strong" style={{ color: 'var(--nobi-text)', marginLeft: 'auto' }}>{signed(month.delta)} vs. {prev}</span>}
      </div>
    </Block>
  );
}

function Achievements({ data }) {
  const [all, setAll] = useState(false);
  const items = all ? data.items : [...data.items].sort((a, b) => Boolean(b.earnedAt) - Boolean(a.earnedAt)).slice(0, 6);
  const tones = ['teal', 'clay', 'sage'];
  const toneOf = (a, i) => (a.seasonal ? 'blue' : a.code.startsWith('sequencia') ? 'mustard' : tones[i % tones.length]);
  return (
    <section className="stack gap-8" aria-label="Conquistas">
      <GroupTitle right={(
        <button type="button" className="pf-title-btn" aria-expanded={all} onClick={() => setAll((v) => !v)}>{data.earned} de {data.total} · {all ? 'ver menos' : 'ver todas'}</button>
      )}
      >
        Conquistas
      </GroupTitle>
      <ul className="pf-awards">
        {items.map((a, i) => (
          <Block key={a.code} as="li" tone={a.earnedAt ? toneOf(a, i) : 'card'} title={a.desc}>
            <span className="pf-award-art" aria-hidden="true">{a.earnedAt ? <Plant kind="tree" height={50} /> : <Icon name="lock" size={22} stroke={2.2} />}</span>
            <span className={`t-13 strong ${a.earnedAt ? '' : 'muted'}`}>{a.title}</span>
            <span className="sr-only">{a.earnedAt ? 'conquistada' : 'ainda não'}: {a.desc}</span>
          </Block>
        ))}
      </ul>
    </section>
  );
}

function pairLine(pair) {
  if (pair.meToday && pair.partnerToday) return 'Hoje os dois já registraram. Estou sem função.';
  if (pair.partnerToday) return 'Só conta quando os dois registram. Hoje falta você.';
  if (pair.meToday) return `Só conta quando os dois registram. Hoje falta ${firstName(pair.partner.name)}.`;
  return 'Só conta quando os dois registram. Hoje ainda ninguém.';
}

/** Bloco da sequência a dois com esta pessoa: ativa ou esperando resposta. */
function PairBlock({ pair }) {
  if (pair.status !== 'active') {
    return (
      <Block tone="teal" aria-label="Sequência a dois">
        <h2 className="t-14 strong">Sequência a dois</h2>
        <p className="title t-20" style={{ fontWeight: 800 }}>{pair.invitedByMe ? `Esperando ${firstName(pair.partner.name)} aceitar` : `${firstName(pair.partner.name)} chamou você. Responda nos Avisos.`}</p>
      </Block>
    );
  }
  return (
    <Block tone="teal" aria-label="Sequência a dois" style={{ gap: 8 }}>
      <h2 className="t-14 strong">Sequência a dois</h2>
      <p className="row gap-10" style={{ alignItems: 'flex-end' }}>
        <span className="big-num">{pair.streak}</span>
        <span className="title t-20" style={{ fontWeight: 800 }}>{pair.streak === 1 ? 'dia' : 'dias'}<br />a dois</span>
      </p>
      <p className="t-14" style={{ fontWeight: 500 }}>{pairLine(pair)}</p>
    </Block>
  );
}

function FollowButton({ profile, onChange }) {
  const toast = useToast();
  const rel = profile.relation;
  const label = rel.following === 'accepted' ? (rel.friends ? 'Amigos' : 'Seguindo') : rel.following === 'pending' ? 'Pedido enviado' : rel.followsMe ? 'Seguir de volta' : 'Seguir';
  async function click() {
    try {
      const r = await api(`/users/${profile.id}/follow`, { method: rel.following === 'none' ? 'POST' : 'DELETE' });
      onChange(r.relation);
    } catch (e) { toast(e.message); }
  }
  return (
    <button type="button" className={`btn ${rel.following === 'none' ? 'btn-dark' : 'pf-btn-card'}`} aria-pressed={rel.following !== 'none'} onClick={click}>
      {rel.following === 'accepted' && <Icon name="check" size={18} stroke={2.4} />}{label}
    </button>
  );
}

function About({ p }) {
  if (!p.bio && !p.interests?.length && !p.season) return null;
  return (
    <Block tone="card" aria-label="Sobre">
      {p.bio && <p className="t-15" style={{ overflowWrap: 'anywhere' }}>{p.bio}</p>}
      {p.interests?.length > 0 && <div className="row gap-6 wrap">{p.interests.map((i) => <span key={i} className="pf-tag">{i}</span>)}</div>}
      {p.season && <p className="row gap-8 t-14 muted"><Icon name="sun" size={17} />Temporada {p.season.name}, semana {p.season.week} de {p.season.weeks}</p>}
    </Block>
  );
}

const LINKS = [
  ['/semana', 'blue', 'share', 'Resumo da semana', 'Card pronto para o Instagram'],
  ['/estante', 'mustard', 'book', 'Estante', 'Livros, meta do ano e leitura em dupla'],
  ['/ano', 'sage', 'calendar', 'Seu ano no Nobi', 'Retrospectiva com card para os Stories'],
];

export default function Profile() {
  const params = useParams();
  const navigate = useNavigate();
  const { me } = useSession();
  const toast = useToast();
  const [sheet, setSheet] = useState(null); // more | report | closet
  const username = params.username || me.username;
  const isMe = username === me.username;
  const { data: p, error, reload, setData } = useLoad(`/users/${username}`);
  const posts = useLoad(`/users/${username}/posts`);
  const pairs = useLoad(isMe ? null : '/pairs');
  const confirm = useConfirm();

  if (error || !p) {
    return (
      <GardenScreen title={isMe ? me.name : `@${username}`} titleSize={titleSize(isMe ? me.name : username)} back={!isMe} pose={isMe ? 'still' : 'wave'} poseSize={146}>
        {error ? <ErrorNote error={error} onRetry={reload} /> : <><Skeleton height={120} /><Skeleton height={110} /><Skeleton height={260} /></>}
      </GardenScreen>
    );
  }

  const s = p.stats;
  const level = isMe ? me.level : p.level;
  const { stage, golden } = brotoOf(isMe ? me : p);
  const xpPct = isMe ? me.levelProgress : null;
  const friends = !isMe && p.relation?.friends && !p.relation.self;
  const pair = friends ? pairs.data?.find((x) => x.partner.id === p.id) : null;

  async function block() {
    setSheet(null);
    if (!(await confirm({ title: `Bloquear ${p.name}?`, message: 'Vocês deixam de se seguir e não veem os posts um do outro.', confirmLabel: 'Bloquear', danger: true }))) return;
    await api(`/users/${p.id}/block`, { method: 'POST' });
    toast('Conta bloqueada.');
    navigate('/', { replace: true });
  }

  async function startPair() {
    try {
      await api('/pairs', { method: 'POST', body: { userId: p.id } });
      toast(`Convite enviado. Quando ${firstName(p.name)} topar, a sequência começa.`);
      pairs.reload();
    } catch (e) { toast(e.message); }
  }

  const levelBlock = (
    <Block tone="sage" aria-label={`${STAGE_NAME[stage]}, nível ${level}`} style={{ gap: 10 }}>
      <div className="row between gap-12" style={{ alignItems: 'baseline' }}>
        <h2 className="title t-22" style={{ fontWeight: 800 }}>Nível {level}, {STAGE_NAME[stage]}</h2>
        {xpPct != null && <span className="t-14 strong" style={{ whiteSpace: 'nowrap' }}>{Math.round(xpPct * 100)} de 100 XP</span>}
      </div>
      {xpPct != null && <ProgressBar value={xpPct} height={10} label="Progresso até o próximo nível" />}
      <p className="t-14" style={{ fontWeight: 500 }}>
        {isMe ? STAGE_LINE[stage] : NEXT_STAGE[stage] ? `Vira ${STAGE_NAME[NEXT_STAGE[stage][0]]} no nível ${NEXT_STAGE[stage][1]}.` : 'A forma final.'}
        {golden ? ' O dourado é da sequência de 7 dias ou mais.' : ''}
      </p>
    </Block>
  );

  return (
    <GardenScreen
      title={p.name}
      titleSize={titleSize(p.name)}
      sub={`@${p.username}`}
      extra={(
        <span className="pf-follows t-14">
          <Link to={`/u/${p.username}/seguidores`}><strong>{p.followers}</strong> {p.followers === 1 ? 'seguidor' : 'seguidores'}</Link>
          <Link to={`/u/${p.username}/seguindo`}><strong>{p.following}</strong> seguindo</Link>
        </span>
      )}
      back={!isMe}
      pose={isMe ? 'still' : 'wave'}
      poseSize={146}
      golden={golden}
      actions={isMe ? (
        <>
          <Link to="/perfil/editar" className="icon-btn" aria-label="Editar perfil"><Icon name="edit" size={21} /></Link>
          <Link to="/configuracoes" className="icon-btn" aria-label="Configurações"><Icon name="gear" size={21} /></Link>
        </>
      ) : (
        <button type="button" className="icon-btn" aria-label={`Mais opções de ${p.name}`} onClick={() => setSheet('more')}><Icon name="more" size={21} /></button>
      )}
    >
      {isMe ? levelBlock : (
        <div className="pf-actions">
          <FollowButton profile={p} onChange={(relation) => { setData({ ...p, relation }); reload(); posts.reload(); }} />
          {friends && pairs.data && !pair && <button type="button" className="btn btn-dark" onClick={startPair}>Sequência a dois</button>}
        </div>
      )}

      {pair && <PairBlock pair={pair} />}
      <About p={p} />
      {!isMe && levelBlock}

      {!p.canSeeProfile && (
        <Block tone="card" as="div" className="row-block"><Dot icon="lock" /><p className="t-15 grow">Perfil visível só para amigos.</p></Block>
      )}
      {p.canSeeProfile && !p.canSeeStats && (
        <Block tone="card" as="div" className="row-block"><Dot icon="lock" /><p className="t-15 grow">Estatísticas visíveis só para amigos.</p></Block>
      )}

      {s && (
        <>
          <div className="block-pair">
            <Stat tone="mustard" value={s.streak} label={s.streak === 1 ? 'dia seguido' : 'dias seguidos'} />
            <Stat tone="blue" value={s.consistency != null ? `${s.consistency}%` : '–'} label="consistência" />
          </div>
          <Block tone="clay" as="div" className="row-block" style={{ padding: '14px 20px' }}>
            <span className="num t-28" style={{ lineHeight: 1 }}>{s.challenges}</span><span className="t-14 strong">{s.challenges === 1 ? 'desafio' : 'desafios'}</span>
          </Block>
          <MonthGarden month={s.month} weekStart={me.prefs.weekStart} audience={p.statsAudience} />
          {p.achievements && <Achievements data={p.achievements} />}
          {isMe && <ShieldsItem />}
        </>
      )}

      {isMe && (
        <nav className="list-card" aria-label="Mais do seu perfil">
          {LINKS.map(([to, tone, icon, title, text]) => (
            <Link key={to} to={to} className="list-row">
              <Dot tone={tone} icon={icon} />
              <span className="grow stack" style={{ gap: 1 }}><span className="t-16" style={{ fontWeight: 600 }}>{title}</span><span className="t-14 muted">{text}</span></span>
              <Icon name="chevron" size={20} />
            </Link>
          ))}
          <button type="button" className="list-row" onClick={() => setSheet('closet')}>
            <Dot tone="clay" icon="user" />
            <span className="grow stack" style={{ gap: 1 }}><span className="t-16" style={{ fontWeight: 600 }}>Acessórios do Broto</span><span className="t-14 muted">A coleção que você ganhou</span></span>
            <Icon name="chevron" size={20} />
          </button>
        </nav>
      )}

      {p.canSeeProfile && (
        <section className="stack gap-8" aria-label="Posts">
          <GroupTitle>Posts</GroupTitle>
          {posts.data?.length === 0 && <Block tone="card" as="p"><span className="t-15">{isMe ? 'Você ainda não postou. Seus registros ficam só com você até você escolher compartilhar.' : 'Nenhum post visível.'}</span></Block>}
          {(posts.data || []).map((post) => <PostCard key={post.id} post={post} onDelete={(id) => posts.setData((l) => l.filter((x) => x.id !== id))} />)}
        </section>
      )}

      {isMe && <BrotoCloset open={sheet === 'closet'} onClose={() => setSheet(null)} />}
      {!isMe && (
        <>
          <Sheet open={sheet === 'more'} onClose={() => setSheet(null)} title={p.name}>
            <div className="list-card">
              <button type="button" className="list-row" onClick={() => setSheet('report')}><Dot icon="flag" /><span className="t-16 grow" style={{ fontWeight: 600 }}>Denunciar conta</span></button>
              <button type="button" className="list-row pf-danger" onClick={block}><Dot icon="ban" /><span className="t-16 grow" style={{ fontWeight: 600 }}>Bloquear conta</span></button>
            </div>
          </Sheet>
          <ReportSheet open={sheet === 'report'} onClose={() => setSheet(null)} targetType="user" targetId={p.id} />
        </>
      )}
    </GardenScreen>
  );
}
