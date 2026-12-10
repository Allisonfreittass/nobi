import { Link, useNavigate } from 'react-router-dom';
import Icon from '../components/Icon.jsx';
import { Block, Dot, GardenScreen, GroupTitle } from '../components/Garden.jsx';
import { ErrorNote, ProgressBar, Skeleton } from '../components/ui.jsx';
import { AvatarStack } from './community/parts.jsx';
import { useLoad, invalidateLoad } from '../lib/useLoad.js';
import { useSession } from '../lib/session.jsx';
import { useToast } from '../lib/toast.jsx';
import { api } from '../lib/api.js';
import { firstName, goalTone, unitWord } from '../lib/format.js';

const CREATE = '/metas/novo?amigos=1';
const modeName = (mode) => (mode === 'together' ? 'Juntos' : 'Disputa');

/** "Bia e Léo", "Bia, Léo e mais 3": quem está junto, sem contar a própria pessoa. */
function withWhom(participants, meId) {
  const others = participants.filter((p) => p.id !== meId);
  const names = others.slice(0, 2).map((p) => firstName(p.name));
  if (!names.length) return null;
  return others.length > 2 ? `${names.join(', ')} e mais ${others.length - 2}` : names.join(' e ');
}

function ChallengeCard({ g }) {
  const s = g.shared;
  const me = s.ranking?.find((r) => r.me);
  const total = s.participants.length;
  const streak = s.groupStreak?.current || 0;
  const today = `${s.doneTodayCount} de ${total} ${s.doneTodayCount === 1 ? 'já fez' : 'já fizeram'} hoje.`;
  return (
    <Block as={Link} to={`/desafios/${g.id}`} tone={goalTone(g.color)}>
      <span className="row between gap-12 t-14 strong">
        <span>{s.endsAt ? `Dia ${s.day} de ${s.totalDays}` : 'Sem data para acabar'}</span>
        <span>{modeName(s.mode)}</span>
      </span>
      <span className="title t-28" style={{ fontWeight: 800, lineHeight: 1.05, overflowWrap: 'anywhere' }}>{g.title}</span>
      {s.totalDays > 0 && <ProgressBar value={s.day / s.totalDays} height={10} label={`Progresso de ${g.title}`} />}
      <span className="row gap-10">
        <AvatarStack users={s.participants} max={4} size={36} />
        <span className="grow stack t-15" style={{ gap: 1, fontWeight: 500, minWidth: 0 }}>
          {me && <strong>Você está em {me.position}º</strong>}
          <span>{today}{!me && streak > 0 ? ` A sequência do grupo está em ${streak} ${unitWord(s.groupStreak.unit, streak)}.` : ''}</span>
        </span>
      </span>
    </Block>
  );
}

function Invites({ onJoined }) {
  const { data, setData } = useLoad('/goals/invites');
  const toast = useToast();
  const navigate = useNavigate();
  async function answer(inv, yes) {
    try {
      await api(`/goals/${inv.id}/${yes ? 'join' : 'decline'}`, { method: 'POST' });
      setData((l) => l.filter((x) => x.id !== inv.id));
      if (!yes) return;
      invalidateLoad('/home', '/goals', '/home/challenges', '/metas?view=hoje');
      onJoined();
      navigate(`/desafios/${inv.id}`);
    } catch (e) { toast(e.message); }
  }
  return (data || []).map((inv) => (
    <Block key={inv.id} tone="teal" aria-label={`Convite: ${inv.title}`} style={{ gap: 10 }}>
      <span className="row between gap-12 t-14 strong">
        <span>{inv.owner ? `${firstName(inv.owner.name)} chamou você` : 'Chamaram você'}</span>
        <span>{modeName(inv.mode)}</span>
      </span>
      <h2 className="title t-28" style={{ fontWeight: 800, lineHeight: 1.05, overflowWrap: 'anywhere' }}>{inv.title}</h2>
      <div className="row gap-8 wrap">
        <button type="button" className="btn btn-dark" onClick={() => answer(inv, true)}>Topar</button>
        <button type="button" className="btn btn-soft" onClick={() => answer(inv, false)}>Agora não</button>
      </div>
    </Block>
  ));
}

export default function Challenges() {
  const { me } = useSession();
  const { data, error, reload } = useLoad('/home/challenges');
  const open = (data || []).filter((g) => !g.shared.ended);
  const ended = (data || []).filter((g) => g.shared.ended);
  return (
    <GardenScreen
      title="Desafios"
      back
      pose="laugh"
      poseSize={142}
      actions={<Link to={CREATE} className="icon-btn" aria-label="Criar com amigos" title="Criar com amigos"><Icon name="plus" size={21} /></Link>}
    >
      <ErrorNote error={error} onRetry={reload} />
      {!data && !error && <><Skeleton height={170} /><Skeleton height={170} /></>}
      {open.map((g) => <ChallengeCard key={g.id} g={g} />)}
      <Invites onJoined={reload} />
      {data && open.length === 0 && (
        <Block tone="mustard">
          <h2 className="title t-22" style={{ fontWeight: 800 }}>Evoluir junto é mais leve</h2>
          <p className="t-15">Crie uma meta com amigos: Juntos, sem competição, ou Disputa, com ranking semanal. Eu só assisto.</p>
        </Block>
      )}
      {ended.length > 0 && (
        <section className="stack gap-8" aria-label="Encerrados">
          <GroupTitle>Encerrados</GroupTitle>
          <div className="list-card">
            {ended.map((g) => {
              const who = withWhom(g.shared.participants, me.id);
              return (
                <Link key={g.id} to={`/desafios/${g.id}`} className="list-row">
                  <Dot tone={goalTone(g.color)} icon="trophy" />
                  <span className="grow stack" style={{ gap: 1, minWidth: 0 }}>
                    <span className="t-16" style={{ fontWeight: 600, lineHeight: 1.25, overflowWrap: 'anywhere' }}>{g.title}</span>
                    <span className="t-14 muted">{g.shared.totalDays} dias{who ? ` com ${who}` : ''}</span>
                  </span>
                  <Icon name="chevron" size={20} />
                </Link>
              );
            })}
          </div>
        </section>
      )}
      {data && <Link to={CREATE} className="btn btn-soft on-garden block"><Icon name="plus" size={18} /> Criar com amigos</Link>}
    </GardenScreen>
  );
}
