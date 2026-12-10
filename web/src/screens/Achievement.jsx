import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Block, GardenScreen, Plant } from '../components/Garden.jsx';
import { useWearAccessory } from '../components/BrotoCloset.jsx';
import Icon from '../components/Icon.jsx';
import { useSession } from '../lib/session.jsx';
import { useShare } from '../lib/share.jsx';
import { useToast } from '../lib/toast.jsx';
import { api } from '../lib/api.js';
import { afterPost } from '../lib/useLoad.js';
import { CATEGORIES, WEEK, goalTone, weekOrder } from '../lib/format.js';

const CONFETTI = [
  { left: '9%', top: 150, w: 14, h: 14, r: 4, c: 'var(--nobi-mustard)', rot: 20 },
  { right: '12%', top: 128, w: 16, h: 16, r: 8, c: 'var(--nobi-clay)' },
  { right: '8%', top: 270, w: 10, h: 22, r: 5, c: 'var(--nobi-blue)', rot: -30 },
  { left: '7%', top: 290, w: 12, h: 12, r: 6, c: 'var(--nobi-sage)' },
  { left: '22%', top: 214, w: 8, h: 18, r: 4, c: 'var(--nobi-teal)', rot: 40 },
];
const PLANTS = [['tree', 112, 4], ['seedling', 78, 20], ['tree', 70, 72], ['tree', 96, 82]];

function texts(c) {
  if (c.kind === 'milestone') {
    return c.finished
      ? { title: 'Entregue.', sub: `“${c.goalTitle}”, do começo ao fim. Reparei.`, label: 'Projeto completo', head: c.goalTitle, share: `Marco: ${c.title}` }
      : { title: 'Nada mal.', sub: `Um passo a mais em “${c.goalTitle}”.`, label: 'Marco feito', head: c.title, share: `Marco: ${c.title}` };
  }
  const unit = c.unit === 'weeks' ? 'semanas' : 'dias';
  return {
    title: 'Nada mal.',
    sub: c.becameGolden ? `“${c.goalTitle}” em dia. Agora eu fico dourado.` : `“${c.goalTitle}” em dia. Eu contei.`,
    unit,
    share: `${c.count} ${unit} ${c.unit === 'weeks' ? 'seguidas' : 'seguidos'} · ${c.goalTitle}`,
  };
}

/** Acessório novo junto com a conquista: o Broto já aparece vestindo; dá para manter ou tirar. */
function NewAccessory({ item }) {
  const { me } = useSession();
  const wear = useWearAccessory();
  const [state, setState] = useState(me?.brotoAccessory === item.id ? 'on' : 'off');
  async function toggle() {
    if (await wear(state === 'on' ? null : item.id)) setState(state === 'on' ? 'off' : 'on');
  }
  return (
    <Block tone="sand" as="div" className="row-block">
      <span className="grow stack" style={{ gap: 1 }}>
        <span className="t-14 strong">Acessório novo</span>
        <span className="title t-20" style={{ fontWeight: 800 }}>{item.name}</span>
      </span>
      <button type="button" className="btn sm btn-dark" onClick={toggle}>{state === 'on' ? 'Tirar' : 'Vestir'}</button>
    </Block>
  );
}

export default function Achievement() {
  const { state } = useLocation();
  const navigate = useNavigate();
  const { me } = useSession();
  const share = useShare();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const c = state?.celebration;
  if (!c) return <Navigate to="/" replace />;
  const t = texts(c);
  const week = c.week || [];
  const order = weekOrder(me?.prefs?.weekStart);
  const done = () => navigate('/', { replace: true });
  const body = { goalId: c.goalId, checkinId: c.checkinId, celebration: c };

  async function onShare() {
    if (state.audience) {
      // A pessoa já escolheu o público ao registrar
      setBusy(true);
      try {
        await api('/posts', { method: 'POST', body: { ...body, audience: state.audience, text: state.text || '', photo: state.photo } });
        afterPost();
        toast('Compartilhado no feed.');
        done();
      } catch (e) { toast(e.message); setBusy(false); }
      return;
    }
    share({ ...body, title: t.share }, done);
  }

  const showWeek = c.kind === 'streak' && c.unit === 'days' && week.length === 7;
  const dayText = (d) => (d.state === 'done' ? 'feito' : d.state === 'rest' ? 'descanso' : d.state === 'future' ? 'ainda não chegou' : 'sem registro');

  return (
    <div className="achievement">
      {CONFETTI.map((p, i) => (
        <span key={i} aria-hidden="true" className="nobi-pop confetti" style={{ left: p.left, right: p.right, top: p.top, width: p.w, height: p.h, borderRadius: p.r, background: p.c, rotate: p.rot ? `${p.rot}deg` : undefined, animationDelay: `${i * 80}ms` }} />
      ))}
      <GardenScreen
        hero
        nav={false}
        title={t.title}
        sub={t.sub}
        pose="still"
        poseSize={260}
        poseTitle="Broto de pé, de olho na sua conquista"
        plants={PLANTS}
        foot={(
          <>
            <button type="button" className="btn btn-dark lg" onClick={onShare} disabled={busy}>Mostrar para os amigos</button>
            <button type="button" className="btn btn-ghost" onClick={done}>Voltar ao jardim</button>
          </>
        )}
      >
        <Block tone={goalTone(CATEGORIES[c.category]?.color)} aria-label="Nova conquista" style={{ gap: 18 }}>
          {t.unit ? (
            <p className="row gap-12 nobi-pop" style={{ alignItems: 'center' }}>
              <span className="big-num" style={{ fontSize: '5.5rem' }}>{c.count}</span>
              <span className="title t-28" style={{ fontWeight: 800, lineHeight: 1.04 }}>{t.unit}<br />{c.unit === 'weeks' ? 'seguidas' : 'seguidos'}</span>
            </p>
          ) : (
            <div className="row between gap-12" style={{ alignItems: 'flex-end' }}>
              <span className="stack grow" style={{ gap: 2 }}>
                <span className="t-14 strong">{t.label}</span>
                <span className="title t-28" style={{ fontWeight: 800, overflowWrap: 'anywhere' }}>{t.head}</span>
              </span>
              <span style={{ marginBottom: -20 }}><Plant kind="tree" height={84} /></span>
            </div>
          )}
          {showWeek && (
            <div className="week-marks" role="img" aria-label={`Esta semana. ${week.map((d, i) => `${order[i]?.full || WEEK[i].full}: ${dayText(d)}`).join(', ')}`}>
              {week.map((d, i) => (
                <span key={d.date} className={`${d.state === 'done' ? 'on' : d.state === 'rest' ? 'off' : ''} ${d.today ? 'today' : ''}`} aria-hidden="true">
                  <i>{d.state === 'done' && <Icon name="check" size={17} stroke={3} />}</i>{order[i]?.short || WEEK[i].short}
                </span>
              ))}
            </div>
          )}
        </Block>
        {c.accessory && <NewAccessory item={c.accessory} />}
      </GardenScreen>
    </div>
  );
}
