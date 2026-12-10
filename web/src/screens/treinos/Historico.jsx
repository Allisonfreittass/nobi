import { useId, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import Icon from '../../components/Icon.jsx';
import { Block, Dot, GardenScreen, GroupTitle, PlantTile, plantFor } from '../../components/Garden.jsx';
import { Chip, ErrorNote, Segmented, Skeleton } from '../../components/ui.jsx';
import { useLoad, invalidateLoad } from '../../lib/useLoad.js';
import { api } from '../../lib/api.js';
import { useToast } from '../../lib/toast.jsx';
import { useConfirm } from '../../lib/confirm.jsx';
import { fmtNum, shortDate } from '../../lib/format.js';
import { Delta, LoadChart, PickRow, kg, kgShort, progressText, setsText, volume } from './parts.jsx';

const TABS = [['exercicios', 'Evolução'], ['comparar', 'Comparar'], ['programas', 'Arquivo']];
const MAX_CHIPS = 8; // acima disso, o seletor nativo é mais rápido que rolar botões
const spanDays = (a, b) => (a && b ? Math.round((new Date(b) - new Date(a)) / 86400000) + 1 : 0);

function Empty({ title, children }) {
  return (
    <Block tone="sage">
      <h2 className="title t-22" style={{ fontWeight: 800 }}>{title}</h2>
      <p className="t-15">{children}</p>
    </Block>
  );
}

// ——— Programas arquivados ———

function Programas({ plans, onChange }) {
  const toast = useToast();
  const confirm = useConfirm();
  const archived = plans.filter((p) => p.archivedAt);
  if (!archived.length) {
    return <Empty title="Nada arquivado ainda">Quando você terminar um treino e arquivar, ele fica aqui com as cargas, para comparar com os próximos.</Empty>;
  }
  async function restore(p) {
    try {
      await api(`/treinos/${p.id}/restaurar`, { method: 'POST' });
      invalidateLoad('/treinos');
      onChange();
      toast('Treino de volta aos ativos.');
    } catch (e) { toast(e.message); }
  }
  async function destroy(p) {
    if (!(await confirm({ title: `Excluir “${p.name}” de vez?`, message: 'Apaga o programa e todas as cargas registradas nele. Não dá para desfazer.', confirmLabel: 'Excluir de vez', danger: true }))) return;
    try {
      await api(`/treinos/${p.id}`, { method: 'DELETE' });
      invalidateLoad('/treinos/exercicios');
      onChange();
      toast('Treino excluído.');
    } catch (e) { toast(e.message); }
  }
  return archived.map((p) => {
    const s = p.summary;
    return (
      <Block key={p.id} tone="card" as="article" aria-label={p.name}>
        <Link to={`/treinos/${p.id}`} className="row gap-12">
          <PlantTile tone="sage" kind={plantFor(p.progress.pct)} />
          <span className="grow stack" style={{ gap: 2, minWidth: 0 }}>
            <span className="title t-20 anywhere" style={{ fontWeight: 800 }}>{p.name}</span>
            <span className="t-14 muted">{s.firstDate ? `${shortDate(s.firstDate)} a ${shortDate(s.lastDate)}` : 'Sem sessões'} · {progressText(p.progress)}</span>
          </span>
          <Icon name="chevron" size={20} className="muted" />
        </Link>
        <div className="stat-row">
          <div><span className="num t-20">{s.sessions}</span><span className="t-13 muted">treinos</span></div>
          <div><span className="num t-20">{Math.round(s.volume / 1000).toLocaleString('pt-BR')} t</span><span className="t-13 muted">volume</span></div>
          <div><span className="num t-20">{s.sessions ? Math.round(s.volume / s.sessions).toLocaleString('pt-BR') : 0}</span><span className="t-13 muted">kg por treino</span></div>
        </div>
        {s.exercises.length > 0 && (
          <div className="stack gap-6">
            {s.exercises.slice(0, 3).map((e) => (
              <div key={e.slug} className="row between gap-8 t-14">
                <span className="ellipsis">{e.name}</span>
                <span className="muted" style={{ whiteSpace: 'nowrap' }}>{kg(e.firstLoad)} → <strong>{kg(e.bestLoad)}</strong></span>
              </div>
            ))}
          </div>
        )}
        <div className="row between gap-8">
          <button type="button" className="btn btn-soft sm" onClick={() => restore(p)}>Restaurar</button>
          <button type="button" className="icon-btn plain" aria-label={`Excluir ${p.name} de vez`} onClick={() => destroy(p)}><Icon name="trash" size={18} /></button>
        </div>
      </Block>
    );
  });
}

// ——— Um programa contra o outro ———

/** Bloco inteiro que abre o seletor nativo para trocar o programa. */
function PlanPick({ tone, label, value, options, onChange }) {
  const id = useId();
  const current = options.find(([v]) => v === value);
  return (
    <Block tone={tone} as="div" className="pick plan-pick">
      <label htmlFor={id} className="row between gap-8 t-14" style={{ fontWeight: 500 }}>{label}<Icon name="chevron" size={18} style={{ transform: 'rotate(90deg)' }} /></label>
      <span className="title t-22 anywhere" style={{ fontWeight: 800 }} aria-hidden="true">{current?.[1]}</span>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
      </select>
    </Block>
  );
}

function Comparar({ plans }) {
  // Do mais antigo para o mais novo: "Antes" é o penúltimo, "Depois" o último
  const withData = plans.filter((p) => p.summary.sessions > 0).sort((x, y) => (x.summary.firstDate < y.summary.firstDate ? -1 : 1));
  const [aId, setA] = useState(withData.at(-2)?.id || '');
  const [bId, setB] = useState(withData.at(-1)?.id || '');
  const a = withData.find((p) => p.id === aId);
  const b = withData.find((p) => p.id === bId);

  const rows = useMemo(() => {
    if (!a || !b) return [];
    const byA = new Map(a.summary.exercises.map((e) => [e.slug, e]));
    const byB = new Map(b.summary.exercises.map((e) => [e.slug, e]));
    const slugs = [...new Set([...byA.keys(), ...byB.keys()])];
    return slugs.map((s) => ({ slug: s, name: (byB.get(s) || byA.get(s)).name, a: byA.get(s), b: byB.get(s) }))
      .sort((x, y) => Number(Boolean(y.a && y.b)) - Number(Boolean(x.a && x.b)) || (y.b?.volume || 0) - (x.b?.volume || 0));
  }, [a, b]);

  if (withData.length < 2) {
    return <Empty title="Precisa de dois treinos com sessões">Faça pelo menos um treino em dois programas diferentes para comparar as cargas entre eles.</Empty>;
  }
  const label = (p) => `${p.name}${p.archivedAt ? '' : ' (ativo)'}`;
  const options = withData.map((p) => [p.id, label(p)]);
  const perSession = (p) => (p.summary.sessions ? p.summary.volume / p.summary.sessions : 0);
  const stats = a && b ? [
    ['Treinos feitos', a.summary.sessions, b.summary.sessions, (n) => n],
    ['Duração (dias)', spanDays(a.summary.firstDate, a.summary.lastDate), spanDays(b.summary.firstDate, b.summary.lastDate), (n) => n],
    ['Volume por treino', perSession(a), perSession(b), (n) => volume(n)],
    ['Volume total', a.summary.volume, b.summary.volume, (n) => volume(n)],
  ] : [];
  const both = rows.filter((r) => r.a && r.b);
  const gain = both.length ? Math.round((both.reduce((t, r) => t + r.b.bestLoad - r.a.bestLoad, 0) / both.length) * 10) / 10 : 0;

  return (
    <>
      <div className="block-pair">
        <PlanPick tone="clay" label="Antes" value={aId} options={options} onChange={setA} />
        <PlanPick tone="sage" label="Depois" value={bId} options={options} onChange={setB} />
      </div>

      {a && b && a.id === b.id && <p className="t-15 secondary" style={{ padding: '0 12px' }}>Escolha dois treinos diferentes.</p>}
      {a && b && a.id !== b.id && (
        <>
          <section className="stack gap-8" aria-label="Melhor carga por exercício">
            <GroupTitle>Melhor carga</GroupTitle>
            <div className="list-card">
              {rows.map((r) => (
                <Link key={r.slug} to={`?aba=exercicios&ex=${r.slug}`} className="list-row">
                  <Dot tone="sage" icon="dumbbell" />
                  <span className="grow stack" style={{ gap: 1, minWidth: 0 }}>
                    <span className="t-16 anywhere" style={{ fontWeight: 600, lineHeight: 1.25 }}>{r.name}</span>
                    <span className="t-14 muted">{r.a && r.b ? `${kgShort(r.a.bestLoad)} para ${kgShort(r.b.bestLoad)} kg` : kg((r.a || r.b).bestLoad)}</span>
                  </span>
                  {r.a && r.b ? <Delta big from={r.a.bestLoad} to={r.b.bestLoad} /> : <span className="t-14 muted">{r.a ? 'só antes' : 'novo'}</span>}
                </Link>
              ))}
            </div>
            <p className="area-hint">Exercícios com o mesmo nome são o mesmo exercício nos dois treinos.</p>
          </section>

          {gain > 0 && (
            <Block tone="mustard" as="p">
              <span className="title t-22" style={{ fontWeight: 800 }}>Em média, {fmtNum(gain)} kg a mais por exercício. Reparei.</span>
            </Block>
          )}

          <section className="stack gap-8" aria-label="Resumo dos dois treinos">
            <GroupTitle>Resumo</GroupTitle>
            <div className="list-card">
              <table className="compare-table">
                <thead><tr><th scope="col"><span className="sr-only">Medida</span></th><th scope="col">{a.name}</th><th scope="col">{b.name}</th></tr></thead>
                <tbody>
                  {stats.map(([name, va, vb, f]) => (
                    <tr key={name}><th scope="row">{name}</th><td>{f(va)}</td><td>{f(vb)}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </>
  );
}

// ——— Evolução de um exercício ———

function Exercicio({ slug }) {
  const { data, error } = useLoad(`/treinos/exercicios/${slug}`);
  if (error) return <ErrorNote error={error} />;
  if (!data) return <Skeleton height={260} />;
  const pts = data.points;
  const first = pts[0].bestLoad;
  const best = Math.max(...pts.map((p) => p.bestLoad));
  const switched = pts.some((p, i) => i && p.planId !== pts[i - 1].planId);
  return (
    <>
      <Block tone="sage" aria-label={`Evolução de ${data.name}`} style={{ gap: 14 }}>
        <div className="row between gap-12" style={{ alignItems: 'flex-start' }}>
          <div className="stack" style={{ gap: 2, minWidth: 0 }}>
            <h2 className="title t-22 anywhere" style={{ fontWeight: 800 }}>{data.name}</h2>
            <span className="t-14">Melhor carga por treino, {pts.length} {pts.length === 1 ? 'treino' : 'treinos'}</span>
          </div>
          <div className="stack" style={{ gap: 2, alignItems: 'flex-end', flexShrink: 0 }}>
            <span className="num t-22">{kgShort(best)} kg</span>
            <Delta from={first} to={best} />
          </div>
        </div>
        <LoadChart points={pts} />
        {switched && <p className="t-14" style={{ fontWeight: 500 }}>A linha tracejada marca a troca de programa.</p>}
      </Block>
      <section className="stack gap-8" aria-label="Todos os registros">
        <GroupTitle>Todos os registros</GroupTitle>
        <div className="list-card">
          {[...pts].reverse().map((p, i) => (
            <div key={i} className="list-row">
              <Dot tone="sage" icon="dumbbell" />
              <span className="grow stack" style={{ gap: 1, minWidth: 0 }}>
                <span className="t-16" style={{ fontWeight: 600 }}>{kg(p.bestLoad)}</span>
                <span className="t-14 muted anywhere">{shortDate(p.date)} · {p.planName}</span>
                <span className="t-14 muted anywhere">{setsText(p.sets)}</span>
              </span>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}

function Exercicios({ slug, onPick }) {
  const { data, error } = useLoad('/treinos/exercicios');
  if (error) return <ErrorNote error={error} />;
  if (!data) return <Skeleton height={200} />;
  if (!data.length) return <Empty title="Nenhuma carga registrada">Faça um treino para ver a evolução de cada exercício aqui.</Empty>;
  const current = slug && data.some((e) => e.slug === slug) ? slug : data[0].slug;
  return (
    <>
      {data.length > MAX_CHIPS ? (
        <div className="list-card">
          <PickRow label="Exercício" value={current} options={data.map((e) => [e.slug, e.name])} onChange={onPick} />
        </div>
      ) : data.length > 1 && (
        <div className="chips" role="group" aria-label="Exercício">
          {data.map((e) => <Chip key={e.slug} on={e.slug === current} onClick={() => onPick(e.slug)}>{e.name}</Chip>)}
        </div>
      )}
      <Exercicio key={current} slug={current} />
    </>
  );
}

export default function Historico() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const tab = TABS.some(([t]) => t === params.get('aba')) ? params.get('aba') : 'exercicios';
  const { data, error, reload } = useLoad('/treinos/historico');
  const go = (next) => setParams(next, { replace: true });

  return (
    <GardenScreen
      title="Histórico"
      back={() => (window.history.length > 1 ? window.history.back() : navigate('/treinos'))}
      plants={[['seedling', 48, 70], ['tree', 64, 80]]}
    >
      <Segmented label="Visão" value={tab} options={TABS} onChange={(t) => go({ aba: t })} />
      <ErrorNote error={error} onRetry={reload} />
      {tab === 'exercicios' ? <Exercicios slug={params.get('ex')} onPick={(s) => go({ aba: 'exercicios', ex: s })} />
        : !data ? !error && <Skeleton height={200} />
          : tab === 'comparar' ? <Comparar plans={data} />
            : <Programas plans={data} onChange={reload} />}
    </GardenScreen>
  );
}
