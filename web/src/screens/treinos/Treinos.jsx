import { Link, useNavigate } from 'react-router-dom';
import Icon from '../../components/Icon.jsx';
import { Block, Dot, GardenScreen, GroupTitle, PlantTile, plantFor } from '../../components/Garden.jsx';
import { ErrorNote, ProgressBar, Skeleton } from '../../components/ui.jsx';
import { useLoad, invalidateLoad } from '../../lib/useLoad.js';
import { api } from '../../lib/api.js';
import { useToast } from '../../lib/toast.jsx';
import { EmptyTreinos, progressText } from './parts.jsx';

const count = (n) => `${n} ${n === 1 ? 'exercício' : 'exercícios'}`;

/** O treino da vez: a divisão de hoje e, logo abaixo, o programa dela. */
function NextPlan({ plan }) {
  const navigate = useNavigate();
  const { next, progress } = plan;
  const doneToday = Boolean(plan.todaySessionId);
  return (
    <>
      {next && (
        <Block tone="sage" aria-label={doneToday ? 'Feito hoje' : 'Próximo treino'} style={{ gap: 8 }}>
          <span className="t-15 strong">{doneToday ? 'Feito hoje' : 'Próximo treino'}</span>
          <h2 className="title workout-name">{next.name}</h2>
          <span className="t-15" style={{ fontWeight: 500 }}>{count(next.exercises.length)}{next.exercises.length > 0 && `: ${next.exercises.slice(0, 3).map((e) => e.name).join(', ')}${next.exercises.length > 3 ? '…' : ''}`}</span>
          <div className="row gap-8 wrap" style={{ marginTop: 6 }}>
            {doneToday
              ? <button type="button" className="btn btn-dark" onClick={() => navigate(`/treinos/${plan.id}/sessao`)}><Icon name="edit" size={18} /> Ajustar</button>
              : (
                <>
                  <button type="button" className="btn btn-dark" onClick={() => navigate(`/treinos/${plan.id}/sessao?dia=${next.key}`)}><Icon name="dumbbell" size={20} /> Treinar</button>
                  <Link to={`/treinos/${plan.id}`} className="btn btn-soft" aria-label={`Ajustar o programa ${plan.name}`}>Ajustar</Link>
                </>
              )}
          </div>
        </Block>
      )}
      <Link to={`/treinos/${plan.id}`} className="block tone-card">
        <span className="row gap-12">
          <span className="grow stack" style={{ gap: 2, minWidth: 0 }}>
            <span className="title t-20 anywhere" style={{ fontWeight: 800 }}>{plan.name}</span>
            <span className="t-14 muted">{progressText(progress)}{plan.goal ? ` · conta em “${plan.goal.title}”` : ''}</span>
          </span>
          <PlantTile tone="sage" kind={plantFor(progress.pct)} size={56} />
        </span>
        <ProgressBar value={progress.pct} height={10} label={`Progresso de ${plan.name}`} />
      </Link>
    </>
  );
}

/** Linha de um programa da biblioteca, com o atalho que cabe agora: treinar, ajustar ou arquivar. */
function PlanRow({ plan, onArchived }) {
  const navigate = useNavigate();
  const toast = useToast();
  const { completed } = plan.progress;
  const doneToday = Boolean(plan.todaySessionId);

  async function archive() {
    try {
      await api(`/treinos/${plan.id}/arquivar`, { method: 'POST' });
      invalidateLoad('/treinos', '/treinos/historico');
      onArchived?.(plan);
      toast(`“${plan.name}” foi para o histórico.`);
    } catch (e) { toast(e.message); }
  }

  const line = completed ? 'Concluído, pronto para arquivar'
    : `${progressText(plan.progress)}${plan.next ? ` · ${doneToday ? 'feito hoje' : 'próximo'}: ${plan.next.name}` : ''}`;
  return (
    <div className="list-row">
      <PlantTile tone="sage" kind={plantFor(plan.progress.pct)} />
      <Link to={`/treinos/${plan.id}`} className="grow stack" style={{ gap: 1, minWidth: 0 }}>
        <span className="t-16 anywhere" style={{ fontWeight: 600, lineHeight: 1.25 }}>{plan.name}</span>
        <span className="t-14 muted anywhere">{line}</span>
      </Link>
      {completed
        ? <button type="button" className="btn btn-soft sm" aria-label={`Arquivar ${plan.name} no histórico`} onClick={archive}>Arquivar</button>
        : plan.next && (doneToday
          ? <button type="button" className="btn btn-soft sm" aria-label={`Ajustar o treino de hoje de ${plan.name}`} onClick={() => navigate(`/treinos/${plan.id}/sessao`)}>Ajustar</button>
          : <button type="button" className="btn btn-dark sm" aria-label={`Treinar ${plan.next.name}, ${plan.name}`} onClick={() => navigate(`/treinos/${plan.id}/sessao?dia=${plan.next.key}`)}>Treinar</button>)}
    </div>
  );
}

export default function Treinos() {
  const navigate = useNavigate();
  const { data, error, reload, setData } = useLoad('/treinos');
  const main = data?.find((p) => !p.progress.completed);
  const others = (data || []).filter((p) => p !== main);

  return (
    <GardenScreen
      title="Treinos"
      back={() => navigate('/metas')}
      pose="wave"
      poseSize={140}
      actions={<Link to="/treinos/novo" className="icon-btn" aria-label="Novo treino" title="Novo treino"><Icon name="plus" size={21} /></Link>}
    >
      <ErrorNote error={error} onRetry={reload} />
      {!data && !error && <><Skeleton height={190} /><Skeleton height={120} /></>}
      {data?.length === 0 && <EmptyTreinos onCreate={() => navigate('/treinos/novo')} />}
      {main && <NextPlan plan={main} />}

      <section aria-label="Sua biblioteca" className="stack gap-8">
        <GroupTitle>Sua biblioteca</GroupTitle>
        <div className="list-card">
          {others.map((p) => <PlanRow key={p.id} plan={p} onArchived={() => setData((l) => l.filter((x) => x.id !== p.id))} />)}
          <Link to="/treinos/historico" className="list-row">
            <Dot icon="calendar" />
            <span className="grow stack" style={{ gap: 1, minWidth: 0 }}>
              <span className="t-16" style={{ fontWeight: 600 }}>Histórico e comparações</span>
              <span className="t-14 muted">Evolução das suas cargas</span>
            </span>
            <Icon name="chevron" size={20} className="muted" />
          </Link>
        </div>
      </section>
    </GardenScreen>
  );
}
