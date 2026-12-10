import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Field, ErrorNote } from '../components/ui.jsx';
import { Block, GardenScreen } from '../components/Garden.jsx';
import { PasswordInput } from './Login.jsx';
import { api } from '../lib/api.js';
import { useSession } from '../lib/session.jsx';

export default function ResetPassword() {
  const [params] = useSearchParams();
  const { signIn } = useSession();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [error, setError] = useState(null);
  async function submit(e) {
    e.preventDefault();
    try {
      const r = await api('/auth/reset', { method: 'POST', body: { token: params.get('token'), password } });
      signIn(r.token, r.me);
      navigate('/', { replace: true });
    } catch (err) { setError(err); }
  }
  return (
    <GardenScreen nav={false} className="account-screen" title={'Nova\nsenha'} back pose="happy" poseSize={150}>
      <form className="stack gap-8" onSubmit={submit}>
        <Block tone="card" as="div" className="account-fields">
          <Field label="Nova senha" hint="Pelo menos 8 caracteres.">
            {(id) => <PasswordInput id={id} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Crie uma senha" />}
          </Field>
          <ErrorNote error={error} />
        </Block>
        <button type="submit" className="btn btn-primary account-btn">Salvar e entrar</button>
      </form>
    </GardenScreen>
  );
}
