import { useState } from 'react';
import Icon from './Icon.jsx';
import { Sheet } from './ui.jsx';
import { Block, Dot } from './Garden.jsx';
import { AppIcon } from './Logo.jsx';
import { useInstall } from '../lib/install.js';
import { APP_NAME } from '../config.js';

export function IOSInstructions({ open, onClose }) {
  return (
    <Sheet open={open} onClose={onClose} title="Adicionar à Tela de Início">
      <ol className="stack gap-14" style={{ margin: 0, paddingLeft: 0, listStyle: 'none' }}>
        {[
          <>Toque em <strong>Compartilhar</strong> <Icon name="share" size={17} style={{ verticalAlign: '-3px' }} /> na barra do Safari.</>,
          <>Role e toque em <strong>Adicionar à Tela de Início</strong>.</>,
          <>Toque em <strong>Adicionar</strong>. O {APP_NAME} abre em tela cheia, como um app.</>,
        ].map((t, i) => (
          <li key={i} className="row gap-12" style={{ alignItems: 'flex-start' }}>
            <Dot size={36}><span className="num t-16">{i + 1}</span></Dot>
            <span className="t-16 grow" style={{ paddingTop: 6 }}>{t}</span>
          </li>
        ))}
      </ol>
      <p className="t-13 muted">No iPhone, isso funciona pelo Safari.</p>
      <button type="button" className="btn btn-primary account-btn" onClick={onClose}>Entendi</button>
    </Sheet>
  );
}

/** Hook para disparar a instalação (Android) ou abrir o passo a passo (iPhone). */
export function useInstallAction() {
  const install = useInstall();
  const [ios, setIos] = useState(false);
  const run = async () => {
    if (install.canPrompt) return install.prompt();
    if (install.isIOS) setIos(true);
    return null;
  };
  return { install, run, sheet: <IOSInstructions open={ios} onClose={() => setIos(false)} /> };
}

/** Cartão discreto no Feed. Aparece no máximo a partir da 2ª visita e some por 60 dias se fechar. */
export default function InstallCard() {
  const { install, run, sheet } = useInstallAction();
  if (!install.showCard) return null;
  return (
    <Block tone="card" className="row-block install-card" aria-label={`Instalar o ${APP_NAME}`}>
      <AppIcon size={40} />
      <div className="grow stack" style={{ gap: 1 }}>
        <span className="strong t-16">Instalar o {APP_NAME}</span>
        <span className="t-14 muted">Na tela de início, como app.</span>
      </div>
      <button type="button" className="btn btn-dark sm" onClick={run}>Adicionar</button>
      <button type="button" className="icon-btn plain" aria-label="Agora não" onClick={install.dismiss}><Icon name="close" size={18} /></button>
      {sheet}
    </Block>
  );
}
