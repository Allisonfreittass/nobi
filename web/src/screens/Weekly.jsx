import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import Icon from '../components/Icon.jsx';
import { Block, Dot, GardenScreen } from '../components/Garden.jsx';
import { ErrorNote, Segmented, Skeleton } from '../components/ui.jsx';
import { api } from '../lib/api.js';
import { useLoad, afterPost } from '../lib/useLoad.js';
import { useSession } from '../lib/session.jsx';
import { useToast } from '../lib/toast.jsx';
import { drawWeeklyStory, canvasToBlob } from '../lib/storyCard.js';
import { APP_NAME } from '../config.js';

const addDays = (iso, n) => { const d = new Date(`${iso}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

/** Trocar de período: anterior, rótulo e próximo. Também usado em "Seu ano". */
export function StepNav({ label, hint, prevLabel, nextLabel, onPrev, onNext, atEnd }) {
  return (
    <Block tone="card" as="div" className="row-block" style={{ padding: 10 }}>
      <button type="button" className="icon-btn pf-step" aria-label={prevLabel} onClick={onPrev}><Icon name="back" /></button>
      <span className="grow stack center" aria-live="polite">
        <span className="title t-18" style={{ fontWeight: 800 }}>{label}</span>
        <span className="t-13 muted">{hint}</span>
      </span>
      <button type="button" className="icon-btn pf-step" aria-label={nextLabel} onClick={onNext} disabled={atEnd}><Icon name="chevron" /></button>
    </Block>
  );
}

/** Imagem do card e as ações: compartilhar, publicar no feed e baixar. */
export function StoryCard({ preview, alt, busy, audience, setAudience, onShare, onPublish, onDownload }) {
  return (
    <>
      {preview ? <img className="pf-story" src={preview} alt={alt} /> : <Skeleton height="auto" style={{ width: 'min(100%, 366px)', aspectRatio: '9 / 16', alignSelf: 'center' }} />}
      <button type="button" className="btn btn-primary" onClick={onShare} disabled={!preview || busy}>
        <Icon name="share" size={19} /> {busy === 'share' ? 'Abrindo…' : 'Compartilhar no Instagram'}
      </button>
      <button type="button" className="btn btn-ghost" onClick={onDownload} disabled={!preview}><Icon name="download" size={18} /> Baixar imagem</button>
      <Block tone="card" aria-label={`Publicar no ${APP_NAME}`}>
        <h2 className="title t-20" style={{ fontWeight: 800 }}>Publicar no {APP_NAME}</h2>
        <div className="pf-seg"><Segmented label="Para quem" value={audience} onChange={setAudience} options={[['friends', 'Amigos'], ['public', 'Todo mundo']]} /></div>
        <button type="button" className="btn btn-soft" onClick={onPublish} disabled={!preview || busy}>{busy === 'post' ? 'Publicando…' : 'Publicar no feed'}</button>
      </Block>
    </>
  );
}

/** Linha de detalhe: rótulo pequeno em cima, valor embaixo. */
export function DetailRow({ tone, icon, label, value }) {
  return (
    <div className="list-row">
      <Dot tone={tone} icon={icon} />
      <span className="grow stack" style={{ gap: 1 }}><span className="t-14 muted">{label}</span><span className="t-16" style={{ fontWeight: 600, overflowWrap: 'anywhere' }}>{value}</span></span>
    </div>
  );
}

export default function Weekly() {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const { me } = useSession();
  const toast = useToast();
  const start = params.get('inicio');
  const { data: s, error, reload } = useLoad(`/me/weekly${start ? `?start=${start}` : ''}`);
  const latest = useLoad('/me/weekly');
  const canvasRef = useRef(null);
  const [preview, setPreview] = useState(null);
  const [busy, setBusy] = useState(null);
  const [audience, setAudience] = useState('friends');

  useEffect(() => {
    if (!s || !s.activeDays) { setPreview(null); return; }
    let alive = true;
    drawWeeklyStory(s, me).then((c) => {
      if (!alive) return;
      canvasRef.current = c;
      setPreview(c.toDataURL('image/jpeg', 0.92));
    });
    return () => { alive = false; };
  }, [s, me]);

  const fileName = s ? `nobi-semana-${s.start}.png` : 'nobi-semana.png';
  async function download(blob) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob || await canvasToBlob(canvasRef.current));
    a.download = fileName;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }

  // Compartilhar abre a folha do celular com a imagem: o Instagram aparece e oferece Story
  async function share() {
    setBusy('share');
    try {
      const blob = await canvasToBlob(canvasRef.current);
      const file = new File([blob], fileName, { type: 'image/png' });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: `Minha semana no ${APP_NAME}`, text: `${s.activeDays} de 7 dias ativos no ${APP_NAME}` });
      } else {
        await download(blob);
        toast('Imagem salva. Abra o Instagram e poste nos Stories.');
      }
    } catch (e) {
      if (e?.name !== 'AbortError') toast('Não deu para compartilhar. Use Baixar imagem.');
    } finally { setBusy(null); }
  }

  async function publish() {
    setBusy('post');
    try {
      const { url } = await api('/uploads', { method: 'POST', body: { purpose: 'post', data: canvasRef.current.toDataURL('image/jpeg', 0.88) } });
      await api('/posts', { method: 'POST', body: { audience, weekly: { label: s.label, bestStreak: s.bestStreak }, photo: { url, w: 1080, h: 1920 } } });
      afterPost();
      toast(audience === 'public' ? 'Publicado para todo mundo.' : 'Publicado para seus amigos.');
      navigate('/');
    } catch (e) { toast(e.message); } finally { setBusy(null); }
  }

  const isLatest = !s || !latest.data || s.start >= latest.data.start;
  const go = (delta) => setParams(delta ? { inicio: addDays(s.start, delta * 7) } : {}, { replace: true });

  const empty = s?.activeDays === 0;

  return (
    <GardenScreen
      title="Sua semana"
      back
      nav={false}
      pose={empty ? 'sad' : undefined}
      poseTitle="Broto com saudade, guardando o seu lugar"
      actions={s && !empty ? <button type="button" className="icon-btn" aria-label="Compartilhar" onClick={share} disabled={!preview || busy}><Icon name="share" size={21} /></button> : undefined}
    >
      <ErrorNote error={error} onRetry={reload} />
      {!s && !error && <Skeleton height={520} />}
      {s && (
        <>
          <StepNav label={s.label} hint={s.complete ? 'Semana completa' : 'Semana em andamento'} prevLabel="Semana anterior" nextLabel="Próxima semana" onPrev={() => go(-1)} onNext={() => go(1)} atEnd={isLatest} />

          {empty ? (
            <Block tone="blue">
              <h2 className="title t-22" style={{ fontWeight: 800 }}>Nenhum registro nesta semana</h2>
              <p className="t-15">Sem problema, guardei seu lugar. A próxima pode render um belo story.</p>
            </Block>
          ) : (
            <>
              <StoryCard preview={preview} alt={`Card da semana: ${s.activeDays} de 7 dias ativos`} busy={busy} audience={audience} setAudience={setAudience} onShare={share} onPublish={publish} onDownload={() => download()} />
              <p className="t-14 secondary center" style={{ padding: '0 12px' }}>Compartilhar abre o menu do celular. Escolha Instagram e depois Story.</p>
              <section className="stack gap-8" aria-label="Detalhes da semana">
                <div className="block-pair">
                  <Block tone="sage" as="div" style={{ gap: 4 }}><span className="num t-40" style={{ lineHeight: 1 }}>{s.checkins}</span><span className="t-14 strong">{s.checkins === 1 ? 'registro' : 'registros'}</span></Block>
                  <Block tone="mustard" as="div" style={{ gap: 4 }}><span className="num t-40" style={{ lineHeight: 1 }}>{s.activeDays}</span><span className="t-14 strong">{s.activeDays === 1 ? 'dia ativo' : 'dias ativos'}</span></Block>
                </div>
                {(s.topGoal || s.bestStreak > 1 || s.xp > 0 || s.achievements.length > 0) && (
                  <div className="list-card">
                    {s.topGoal && <DetailRow tone="teal" icon="target" label="Mais presente" value={`${s.topGoal.title}, ${s.topGoal.days} ${s.topGoal.days === 1 ? 'dia' : 'dias'}`} />}
                    {s.bestStreak > 1 && <DetailRow tone="mustard" icon="flame" label="Maior sequência" value={`${s.bestStreak} dias${s.bestStreakGoal ? ` em ${s.bestStreakGoal}` : ''}`} />}
                    {s.xp > 0 && <DetailRow tone="sage" icon="spark" label="XP ganho" value={`+${s.xp}`} />}
                    {s.achievements.length > 0 && <DetailRow tone="clay" icon="medal" label="Conquistas" value={s.achievements.join(', ')} />}
                  </div>
                )}
              </section>
            </>
          )}
        </>
      )}
    </GardenScreen>
  );
}
