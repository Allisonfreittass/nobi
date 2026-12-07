import { BrotoHead } from './Broto.jsx';
import { APP_NAME } from '../config.js';

/** Ícone do app: só a cabeça do Broto, fundo coral (PNG oficial em /icon/). */
export function AppIcon({ size = 34 }) {
  return (
    <span style={{ display: 'inline-flex', flexShrink: 0 }}>
      <BrotoHead size={size} title={APP_NAME} />
    </span>
  );
}

export function Wordmark({ size = 26, dotColor = 'var(--nobi-brasa)' }) {
  return (
    <span className="display" style={{ fontSize: `${size / 16}rem`, letterSpacing: '-0.03em', lineHeight: 1 }}>
      {APP_NAME}<span style={{ color: dotColor }}>.</span>
    </span>
  );
}

/** Marca do app: só o ícone (rebrand dez/2026). O wordmark "Nobi." segue existindo
 * como texto em momentos de marca (ex.: tela de Entrar), mas o cabeçalho e o menu
 * usam o ícone novo — rosto grande do Broto em fundo coral. */
export function Logo({ size = 34 }) {
  return <AppIcon size={size} />;
}
