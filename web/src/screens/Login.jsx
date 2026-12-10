import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Block, GardenScreen } from '../components/Garden.jsx';
import { Field, ErrorNote } from '../components/ui.jsx';
import { api } from '../lib/api.js';
import { useSession } from '../lib/session.jsx';
import { APP_NAME, BRAND_LINE, GOOGLE_CLIENT_ID } from '../config.js';

function GoogleButton({ onCredential, text = 'continue_with' }) {
  const ref = useRef(null);
  useEffect(() => {
    if (!GOOGLE_CLIENT_ID) return undefined;
    const render = () => {
      window.google.accounts.id.initialize({ client_id: GOOGLE_CLIENT_ID, callback: (r) => onCredential(r.credential) });
      const dark = document.documentElement.dataset.theme === 'dark';
      window.google.accounts.id.renderButton(ref.current, {
        theme: dark ? 'filled_black' : 'outline', size: 'large', shape: 'pill', text, locale: 'pt-BR',
        width: Math.min(400, ref.current.offsetWidth || 320), // o Google aceita no máximo 400 px
      });
    };
    if (window.google?.accounts) { render(); return undefined; }
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.async = true;
    s.onload = render;
    document.head.appendChild(s);
    return () => s.remove();
  }, [onCredential, text]);
  // Botão oficial do Google (Google Identity Services)
  // colorScheme 'normal': sem isso o navegador pinta um fundo branco atrás do iframe do Google
  return <div ref={ref} style={{ minHeight: 44, display: 'flex', justifyContent: 'center', colorScheme: 'normal' }} />;
}

// Sign in with Apple JS (web). O botão segue o padrão da Apple: preto, logo e "Continuar com Apple".
const APPLE_SDK = 'https://appleid.cdn-apple.com/appleauth/static/jsapi/appleid/1/pt_BR/appleid.auth.js';
async function sha256Hex(s) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
function AppleButton({ clientId, onToken, onError }) {
  const [ready, setReady] = useState(Boolean(window.AppleID));
  useEffect(() => {
    if (window.AppleID) return undefined;
    const s = document.createElement('script');
    s.src = APPLE_SDK;
    s.async = true;
    s.onload = () => setReady(true);
    document.head.appendChild(s);
    return () => s.remove();
  }, []);
  async function signIn() {
    try {
      const nonce = crypto.randomUUID();
      window.AppleID.auth.init({ clientId, scope: 'name email', redirectURI: `${window.location.origin}/entrar`, usePopup: true, nonce: await sha256Hex(nonce) });
      const r = await window.AppleID.auth.signIn();
      onToken({ idToken: r.authorization.id_token, nonce, user: r.user });
    } catch (e) {
      if (e?.error !== 'popup_closed_by_user' && e?.error !== 'user_cancelled_authorize') onError(new Error('Não deu para entrar com a Apple. Tente de novo.'));
    }
  }
  return (
    <button type="button" className="btn btn-dark lg account-btn apple-btn" disabled={!ready} onClick={signIn}>
      <svg width="18" height="22" viewBox="0 0 17 21" aria-hidden="true" fill="currentColor"><path d="M14.2 11.1c0-2.6 2.1-3.8 2.2-3.9-1.2-1.8-3.1-2-3.7-2-1.6-.2-3.1.9-3.9.9-.8 0-2-.9-3.4-.9C3.7 5.3 2 6.4 1.1 8c-1.9 3.2-.5 8 1.3 10.6.9 1.3 1.9 2.7 3.3 2.6 1.3-.1 1.8-.9 3.4-.9s2 .9 3.4.8c1.4 0 2.3-1.3 3.2-2.6 1-1.5 1.4-2.9 1.4-3-.1 0-2.8-1.1-2.9-4.4zM11.6 3.4c.7-.9 1.2-2.1 1.1-3.4-1 0-2.3.7-3.1 1.6-.7.8-1.3 2-1.1 3.2 1.2.1 2.4-.6 3.1-1.4z" /></svg>
      Continuar com Apple
    </button>
  );
}

/** Campo de senha com "Mostrar" dentro dele. Também usado em Nova senha. */
export function PasswordInput({ id, ...rest }) {
  const [shown, setShown] = useState(false);
  return (
    <span className="password-box">
      <input id={id} className="input" type={shown ? 'text' : 'password'} autoCapitalize="none" autoCorrect="off" spellCheck={false} {...rest} />
      <button type="button" aria-label={shown ? 'Ocultar senha' : 'Mostrar senha'} aria-controls={id} onClick={() => setShown((v) => !v)}>{shown ? 'Ocultar' : 'Mostrar'}</button>
    </span>
  );
}

const SCREENS = {
  email: { title: 'Ah, é\nvocê.', sub: 'Entrar com e-mail', pose: 'wave' },
  signup: { title: 'Plante a\nprimeira', sub: 'Criar conta', pose: 'happy' },
  forgot: { title: 'Esqueceu\na senha?', pose: 'still' },
};

export default function Login() {
  const { signIn } = useSession();
  const [params] = useSearchParams();
  const [providers, setProviders] = useState({ google: false, apple: false });
  const social = providers.google || providers.apple;
  const [mode, setMode] = useState(params.get('modo') === 'criar' ? 'signup' : 'social');
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  // Broto grande na entrada, sem empurrar os botões para fora em telas baixas
  const [heroSize] = useState(() => Math.round(Math.max(190, Math.min(300, window.innerHeight * 0.35))));

  useEffect(() => {
    // Sem Google nem Apple, a primeira tela já é a do e-mail
    const onlyEmail = () => setMode((m) => (m === 'social' ? 'email' : m));
    api('/auth/providers').then((p) => {
      setProviders(p);
      if (!p.google && !p.apple) onlyEmail();
    }).catch(onlyEmail);
  }, []);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const go = (m) => { setMode(m); setError(null); setSent(false); window.scrollTo(0, 0); };

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      if (mode === 'forgot') {
        await api('/auth/forgot', { method: 'POST', body: { email: form.email } });
        setSent(true);
        return;
      }
      const path = mode === 'signup' ? '/auth/signup' : '/auth/login';
      const r = await api(path, { method: 'POST', body: form });
      // A rota pública manda para `next` assim que a sessão existe
      signIn(r.token, r.me, mode === 'signup' ? '/metas/novo?primeiro=1' : undefined);
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  async function apple(body) {
    try {
      const r = await api('/auth/apple', { method: 'POST', body });
      signIn(r.token, r.me, r.created ? '/metas/novo?primeiro=1' : undefined);
    } catch (err) { setError(err); }
  }

  async function google(credential) {
    try {
      const r = await api('/auth/google', { method: 'POST', body: { credential } });
      // Conta nova pelo Google segue o mesmo caminho do cadastro: criar o primeiro objetivo
      signIn(r.token, r.me, r.created ? '/metas/novo?primeiro=1' : undefined);
    } catch (err) { setError(err); }
  }

  const entry = social ? 'social' : 'email';
  const terms = (
    <p className="t-13 secondary center account-terms">
      Ao continuar, você concorda com os <Link to="/termos">Termos de Uso</Link> e a <Link to="/privacidade">Política de Privacidade</Link>.
    </p>
  );

  if (mode === 'social') {
    return (
      <GardenScreen
        nav={false}
        hero
        className="account-screen account-entry"
        title={`${APP_NAME}.`}
        pose="wave"
        poseSize={heroSize}
        poseTitle={`${APP_NAME}: o Broto acenando`}
        plants={[['tree', 104, 7], ['sprout', 56, 21], ['seedling', 80, 81]]}
      >
        <Block tone="mustard" as="div" className="account-brand">
          <p className="display">{BRAND_LINE[0]}<br />{BRAND_LINE[1]}</p>
        </Block>
        <ErrorNote error={error} />
        {providers.apple && <AppleButton clientId={providers.appleClientId} onToken={apple} onError={setError} />}
        {providers.google && <GoogleButton onCredential={google} />}
        <button type="button" className="btn btn-ghost account-btn" onClick={() => go('email')}>Entrar com e-mail</button>
        <button type="button" className="btn btn-ghost account-btn" onClick={() => go('signup')}>Ainda não tenho conta</button>
        {terms}
      </GardenScreen>
    );
  }

  const { title, sub, pose } = SCREENS[mode];
  const back = mode === 'forgot' ? () => go('email') : mode === 'signup' || social ? () => go(entry) : undefined;
  return (
    <GardenScreen nav={false} className="account-screen" title={title} sub={sub} back={back} pose={pose} poseSize={150}>
      <form className="stack gap-8" onSubmit={submit} noValidate>
        <Block tone="card" as="div" className="account-fields">
          {mode === 'forgot' && <p className="t-16">Acontece. Mando um link para você criar outra.</p>}
          {mode === 'signup' && providers.google && (
            <>
              <GoogleButton onCredential={google} text="signup_with" />
              <div className="row gap-10 t-13 muted account-or" aria-hidden="true">ou com e-mail</div>
            </>
          )}
          {mode === 'signup' && (
            <Field label="Nome">
              {(id) => <input id={id} className="input" autoComplete="name" value={form.name} onChange={set('name')} placeholder="Como chamar você" required />}
            </Field>
          )}
          <Field label="E-mail">
            {(id) => <input id={id} className="input" type="email" inputMode="email" autoComplete="email" value={form.email} onChange={set('email')} placeholder="voce@exemplo.com" required />}
          </Field>
          {mode !== 'forgot' && (
            <Field label="Senha" hint={mode === 'signup' ? 'Pelo menos 8 caracteres.' : undefined}>
              {(id) => <PasswordInput key={mode} id={id} autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} value={form.password} onChange={set('password')} placeholder={mode === 'signup' ? 'Crie uma senha' : 'Sua senha'} required />}
            </Field>
          )}
          <ErrorNote error={error} />
          {sent && <p className="t-15 secondary" role="status">Se houver uma conta com esse e-mail, enviamos um link para criar uma nova senha.</p>}
          {mode === 'email' && <button type="button" className="btn btn-ghost account-forgot" onClick={() => go('forgot')}>Esqueci a senha</button>}
        </Block>
        <button type="submit" className="btn btn-primary account-btn" disabled={busy}>
          {busy ? 'Só um instante…' : mode === 'signup' ? 'Criar conta' : mode === 'forgot' ? 'Enviar link' : 'Entrar'}
        </button>
        {mode === 'signup'
          ? <button type="button" className="btn btn-ghost account-btn" onClick={() => go(entry)}>Já tenho conta</button>
          : <button type="button" className="btn btn-ghost account-btn" onClick={() => go('signup')}>Ainda não tenho conta</button>}
      </form>
      {terms}
    </GardenScreen>
  );
}
