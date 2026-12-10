import { BrotoHead } from './Broto.jsx';
import { APP_NAME } from '../config.js';

/** Ícone do app: só a cabeça do Broto (PNG oficial em /icon/). */
export function AppIcon({ size = 34 }) {
  return (
    <span style={{ display: 'inline-flex', flexShrink: 0 }}>
      <BrotoHead size={size} title={APP_NAME} />
    </span>
  );
}

/** Marca do app no menu e nos cabeçalhos: só o ícone, o rosto do Broto. */
export function Logo({ size = 34 }) {
  return <AppIcon size={size} />;
}
