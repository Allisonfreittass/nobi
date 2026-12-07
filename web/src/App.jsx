import { Suspense, lazy } from 'react';
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import Layout from './components/Layout.jsx';
import Broto, { preloadBroto, BrotoHero } from './components/Broto.jsx';
import { brotoOf, useSession } from './lib/session.jsx';
import { useStatusBar } from './lib/statusBar.js';
import Login from './screens/Login.jsx';
import Landing from './screens/Landing.jsx';
import { useEffect, useRef } from 'react';

// Telas menos usadas baixam sob demanda; depois que o app abre, baixam em segundo plano
const loadResetPassword = () => import('./screens/ResetPassword.jsx');
const loadTerms = () => import('./screens/Terms.jsx');
const loadPrivacy = () => import('./screens/Privacy.jsx');
const loadCommunity = () => import('./screens/community/Community.jsx');
const loadClub = () => import('./screens/community/Club.jsx');
const loadModeration = () => import('./screens/Moderation.jsx');
const loadAchievement = () => import('./screens/Achievement.jsx');
const loadNewGoal = () => import('./screens/NewGoal.jsx');
const loadGoalDetail = () => import('./screens/GoalDetail.jsx');
const loadProfile = () => import('./screens/Profile.jsx');
const loadEditProfile = () => import('./screens/EditProfile.jsx');
const loadSettings = () => import('./screens/Settings.jsx');
const loadChallenge = () => import('./screens/Challenge.jsx');
const loadChallenges = () => import('./screens/Challenges.jsx');
const loadNotifications = () => import('./screens/Notifications.jsx');
const loadInvite = () => import('./screens/Invite.jsx');
const loadGroupInvite = () => import('./screens/GroupInvite.jsx');
const loadYear = () => import('./screens/Year.jsx');
const loadShelf = () => import('./screens/Shelf.jsx');
const loadStravaReturn = () => import('./screens/StravaReturn.jsx');
const loadStarted = () => import('./screens/Started.jsx');
const loadConnections = () => import('./screens/Connections.jsx');
const loadWeekly = () => import('./screens/Weekly.jsx');
const loadComeback = () => import('./screens/Comeback.jsx');
const loadTreinos = () => import('./screens/treinos/Treinos.jsx');
const loadTreino = () => import('./screens/treinos/Treino.jsx');
const loadNovoTreino = () => import('./screens/treinos/NovoTreino.jsx');
const loadSessao = () => import('./screens/treinos/Sessao.jsx');
const loadHistorico = () => import('./screens/treinos/Historico.jsx');
const ResetPassword = lazy(loadResetPassword);
const Terms = lazy(loadTerms);
const Privacy = lazy(loadPrivacy);
const Community = lazy(loadCommunity);
const Club = lazy(loadClub);
const Moderation = lazy(loadModeration);
const Achievement = lazy(loadAchievement);
const NewGoal = lazy(loadNewGoal);
const GoalDetail = lazy(loadGoalDetail);
const Profile = lazy(loadProfile);
const EditProfile = lazy(loadEditProfile);
const Settings = lazy(loadSettings);
const Challenge = lazy(loadChallenge);
const Challenges = lazy(loadChallenges);
const Notifications = lazy(loadNotifications);
const Invite = lazy(loadInvite);
const GroupInvite = lazy(loadGroupInvite);
const Year = lazy(loadYear);
const Shelf = lazy(loadShelf);
const StravaReturn = lazy(loadStravaReturn);
const Started = lazy(loadStarted);
const Connections = lazy(loadConnections);
const Weekly = lazy(loadWeekly);
const Comeback = lazy(loadComeback);
const Treinos = lazy(loadTreinos);
const Treino = lazy(loadTreino);
const NovoTreino = lazy(loadNovoTreino);
const Sessao = lazy(loadSessao);
const Historico = lazy(loadHistorico);
const LAZY = [loadResetPassword, loadTerms, loadCommunity, loadClub, loadAchievement, loadNewGoal, loadGoalDetail, loadProfile, loadEditProfile, loadSettings, loadChallenge, loadChallenges, loadNotifications, loadInvite, loadStarted, loadPrivacy, loadConnections, loadWeekly, loadComeback, loadTreinos, loadTreino, loadNovoTreino, loadSessao, loadHistorico];
function usePrefetch() {
  useEffect(() => {
    const go = () => LAZY.forEach((l) => l().catch(() => {}));
    const id = 'requestIdleCallback' in window ? window.requestIdleCallback(go, { timeout: 4000 }) : setTimeout(go, 2500);
    return () => ('cancelIdleCallback' in window ? window.cancelIdleCallback(id) : clearTimeout(id));
  }, []);
}
import { acceptPendingInvite, acceptPendingGroupInvite } from './lib/invite.js';
import { StravaAutoSync } from './components/StravaSettings.jsx';
import { invalidateLoad } from './lib/useLoad.js';
import { isStandalone } from './lib/install.js';
import StatusBarShield from './components/StatusBarShield.jsx';
import OpeningCurtain from './components/OpeningCurtain.jsx';
import { useToast } from './lib/toast.jsx';
import Feed from './screens/Feed.jsx';
import Register from './screens/Register.jsx';
import Goals from './screens/Goals.jsx';

function Splash() {
  const { bootError, refresh } = useSession();
  useStatusBar('#FF5B2E'); // topo coral também na abertura do app
  return (
    <div className="block-brasa stack center gap-16" style={{ minHeight: '100dvh', justifyContent: 'center', padding: 24 }} aria-busy={!bootError}>
      {bootError ? (
        <span className="broto-plate round"><Broto size={110} expression="saudade" title="Broto com saudade: sem conexão" priority /></span>
      ) : (
        <div style={{ width: 160, height: 160, borderRadius: '28%', overflow: 'hidden' }}>
          <BrotoHero variant="saudando" title="Carregando" priority className="broto-calm blink" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
        </div>
      )}
      {bootError && (
        <>
          <p className="title t-20" style={{ textAlign: 'center' }}>Não deu para conectar.</p>
          <button type="button" className="btn btn-dark" style={{ background: 'var(--nobi-tinta)', color: '#FFFFFF' }} onClick={refresh}>Tentar de novo</button>
        </>
      )}
    </div>
  );
}

function Private({ children }) {
  const { me } = useSession();
  const loc = useLocation();
  if (me === undefined) return <Splash />;
  // Na raiz, visitante vê a landing. Aberto como app instalado, vai direto para o login.
  if (!me) return loc.pathname === '/' && !isStandalone() ? <Landing /> : <Navigate to="/entrar" replace state={{ from: loc.pathname }} />;
  return children;
}

function PublicOnly({ children }) {
  const { me, next } = useSession();
  const loc = useLocation();
  if (me === undefined) return <Splash />;
  return me ? <Navigate to={next || loc.state?.from || '/'} replace /> : children;
}

/** Aceita um convite guardado assim que a pessoa entra (por login, cadastro ou Google). */
function PendingInvite() {
  const { me } = useSession();
  const toast = useToast();
  const navigate = useNavigate();
  useEffect(() => {
    if (!me) return;
    acceptPendingInvite().then((inviter) => inviter && toast(`Agora você e ${inviter.name.split(' ')[0]} são amigos.`));
    // Veio pelo link de um grupo e tocou em criar conta/entrar: já entra no grupo que escolheu
    acceptPendingGroupInvite().then((c) => {
      if (!c) return;
      invalidateLoad('/community');
      toast(`Você entrou em ${c.name}.`);
      navigate(`/clubes/${c.slug}`);
    });
  }, [me?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

// Telas em que a volta não interrompe: fluxos cheios e páginas públicas
const NO_COMEBACK = ['/que-bom-te-ver', '/registrar', '/conquista', '/comecou', '/entrar', '/convite', '/grupo/', '/redefinir-senha', '/termos', '/privacidade'];

/** Leva para "Que bom te ver" uma vez, quando o servidor avisa que a pessoa voltou depois de dias. */
function ComebackGate() {
  const { me } = useSession();
  const location = useLocation();
  const navigate = useNavigate();
  const shown = useRef(false);
  const comeback = me?.comeback;
  useEffect(() => {
    if (!comeback || shown.current || NO_COMEBACK.some((p) => location.pathname.startsWith(p))) return;
    shown.current = true;
    preloadBroto([{ expression: 'saudade', stage: brotoOf(me).stage }]);
    navigate('/que-bom-te-ver', { state: { from: location } });
  }, [comeback, location.pathname]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

export default function App() {
  usePrefetch();
  const location = useLocation();
  // Registrar é uma folha com rota própria por cima da tela de baixo; abrindo direto, a de baixo é o Feed
  let background = location.state?.backgroundLocation;
  if (location.pathname === '/registrar' && !background) background = { pathname: '/', search: '', hash: '', state: null, key: 'feed' };
  return (
    <>
    <StatusBarShield />
    <PendingInvite />
    <StravaAutoSync />
    <ComebackGate />
    <OpeningCurtain />
    <Suspense fallback={<div style={{ minHeight: '100dvh', background: 'var(--nobi-bg)' }} aria-busy="true" />}>
    {background && (
      <Routes>
        <Route path="/registrar" element={<Private><Register /></Private>} />
      </Routes>
    )}
    <Routes location={background || location}>
      <Route path="/entrar" element={<PublicOnly><Login /></PublicOnly>} />
      <Route path="/redefinir-senha" element={<ResetPassword />} />
      <Route path="/termos" element={<Terms />} />
      <Route path="/privacidade" element={<Privacy />} />
      <Route path="/convite/:username" element={<Invite />} />
      <Route path="/grupo/:code" element={<GroupInvite />} />

      {/* Telas cheias, sem menu */}
      <Route path="/conquista" element={<Private><Achievement /></Private>} />
      <Route path="/comecou/:id" element={<Private><Started /></Private>} />
      <Route path="/que-bom-te-ver" element={<Private><Comeback /></Private>} />

      {/* Com menu lateral no PC e barra inferior no celular */}
      <Route element={<Private><Layout /></Private>}>
        <Route index element={<Feed />} />
        <Route path="/comunidade" element={<Community />} />
        <Route path="/clubes/:slug" element={<Club />} />
        <Route path="/explorar" element={<Navigate to="/comunidade" replace />} />
        <Route path="/metas" element={<Goals />} />
        <Route path="/perfil" element={<Profile />} />
        <Route path="/u/:username" element={<Profile />} />
        <Route path="/u/:username/:tab" element={<Connections />} />
        <Route path="/desafios" element={<Challenges />} />
        <Route path="/desafios/:id" element={<Challenge />} />
        <Route path="/notificacoes" element={<Notifications />} />
        <Route path="/treinos" element={<Treinos />} />
        <Route path="/treinos/historico" element={<Historico />} />
      </Route>
      <Route element={<Private><Layout nav={false} /></Private>}>
        <Route path="/metas/novo" element={<NewGoal />} />
        <Route path="/metas/:id" element={<GoalDetail />} />
        <Route path="/perfil/editar" element={<EditProfile />} />
        <Route path="/configuracoes" element={<Settings />} />
        <Route path="/semana" element={<Weekly />} />
        <Route path="/ano" element={<Year />} />
        <Route path="/estante" element={<Shelf />} />
        <Route path="/strava/retorno" element={<StravaReturn />} />
        <Route path="/moderacao" element={<Moderation />} />
        <Route path="/treinos/novo" element={<NovoTreino />} />
        <Route path="/treinos/:id" element={<Treino />} />
        <Route path="/treinos/:id/editar" element={<NovoTreino />} />
        <Route path="/treinos/:id/sessao" element={<Sessao />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
    </Suspense>
    </>
  );
}
