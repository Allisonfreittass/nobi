// "Ano no Nobi": retrospectiva do ano com card de story (como o Year in Sport do Strava).
import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import Icon from '../components/Icon.jsx';
import { Block, GardenScreen, GroupTitle, PlantTile } from '../components/Garden.jsx';
import { Avatar, ErrorNote, Skeleton } from '../components/ui.jsx';
import { DetailRow, StepNav, StoryCard } from './Weekly.jsx';
import { api } from '../lib/api.js';
import { useLoad, afterPost } from '../lib/useLoad.js';
import { useSession } from '../lib/session.jsx';
import { useToast } from '../lib/toast.jsx';
import { drawYearStory, canvasToBlob } from '../lib/storyCard.js';
import { APP_NAME } from '../config.js';
import { CATEGORIES, capitalize, firstName, goalTone } from '../lib/format.js';

const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const fmt = (n) => Number(n).toLocaleString('pt-BR', { maximumFractionDigits: 1 });

export default function Year() {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const { me } = useSession();
  const toast = useToast();
  const yParam = params.get('ano');
  const { data: y, error, reload } = useLoad(`/me/year${yParam ? `?year=${yParam}` : ''}`);
  const canvasRef = useRef(null);
  const [preview, setPreview] = useState(null);
  const [busy, setBusy] = useState(null);
  const [audience, setAudience] = useState('friends');
  const thisYear = new Date().getFullYear();

  useEffect(() => {
    if (!y?.activeDays) { setPreview(null); return undefined; }
    let alive = true;
    drawYearStory(y, me).then((c) => { if (alive) { canvasRef.current = c; setPreview(c.toDataURL('image/jpeg', 0.92)); } });
    return () => { alive = false; };
  }, [y, me]);

  const fileName = y ? `nobi-${y.year}.png` : 'nobi-ano.png';
  async function download(blob) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob || await canvasToBlob(canvasRef.current));
    a.download = fileName;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
  async function share() {
    setBusy('share');
    try {
      const blob = await canvasToBlob(canvasRef.current);
      const file = new File([blob], fileName, { type: 'image/png' });
      if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: `Meu ${y.year} no ${APP_NAME}`, text: `${y.activeDays} dias de evolução em ${y.year}` });
      else { await download(blob); toast('Imagem salva. Abra o Instagram e poste nos Stories.'); }
    } catch (e) { if (e?.name !== 'AbortError') toast('Não deu para compartilhar. Use Baixar imagem.'); } finally { setBusy(null); }
  }
  async function publish() {
    setBusy('post');
    try {
      const { url } = await api('/uploads', { method: 'POST', body: { purpose: 'post', data: canvasRef.current.toDataURL('image/jpeg', 0.88) } });
      await api('/posts', { method: 'POST', body: { audience, year: { year: y.year, bestStreak: y.longestRun }, photo: { url, w: 1080, h: 1920 } } });
      afterPost();
      toast(audience === 'public' ? 'Publicado para todo mundo.' : 'Publicado para seus amigos.');
      navigate('/');
    } catch (e) { toast(e.message); } finally { setBusy(null); }
  }
  const go = (delta) => setParams({ ano: String(y.year + delta) }, { replace: true });

  const empty = y?.activeDays === 0;
  const totals = y && [y.km > 0 && `${fmt(y.km)} km`, y.pages > 0 && `${fmt(y.pages)} páginas`, y.minutes > 0 && `${fmt(Math.round(y.minutes / 6) / 10)} h de foco`].filter(Boolean).join(', ');

  return (
    <GardenScreen
      title="Seu ano"
      back
      nav={false}
      pose={empty ? 'sad' : undefined}
      poseTitle="Broto esperando o seu ano começar"
      actions={y && !empty ? <button type="button" className="icon-btn" aria-label="Compartilhar" onClick={share} disabled={!preview || busy}><Icon name="share" size={21} /></button> : undefined}
    >
      <ErrorNote error={error} onRetry={reload} />
      {!y && !error && <Skeleton height={520} />}
      {y && (
        <>
          <StepNav label={y.year} hint={y.complete ? 'Ano completo' : 'Ano em andamento'} prevLabel="Ano anterior" nextLabel="Próximo ano" onPrev={() => go(-1)} onNext={() => go(1)} atEnd={y.year >= thisYear} />
          {empty ? (
            <Block tone="mustard">
              <h2 className="title t-22" style={{ fontWeight: 800 }}>Nenhum registro em {y.year}</h2>
              <p className="t-15">Todo ano começa com um dia. O próximo registro já conta.</p>
            </Block>
          ) : (
            <>
              <StoryCard preview={preview} alt={`Card do ano: ${y.activeDays} dias de evolução em ${y.year}`} busy={busy} audience={audience} setAudience={setAudience} onShare={share} onPublish={publish} onDownload={() => download()} />
              <section className="stack gap-8" aria-label={`Detalhes de ${y.year}`}>
                <div className="block-pair">
                  <Block tone="sage" as="div" style={{ gap: 4 }}><span className="num t-40" style={{ lineHeight: 1 }}>{fmt(y.checkins)}</span><span className="t-14 strong">{y.checkins === 1 ? 'registro' : 'registros'}</span></Block>
                  <Block tone="blue" as="div" style={{ gap: 4 }}><span className="num t-40" style={{ lineHeight: 1 }}>{fmt(y.activeDays)}</span><span className="t-14 strong">{y.activeDays === 1 ? 'dia ativo' : 'dias ativos'}</span></Block>
                </div>
                {(y.longestRun > 1 || y.bestMonth != null || totals || y.achievements.length > 0 || y.accessories.length > 0) && (
                  <div className="list-card">
                    {y.longestRun > 1 && <DetailRow tone="mustard" icon="flame" label="Maior sequência do ano" value={`${y.longestRun} dias seguidos`} />}
                    {y.bestMonth != null && <DetailRow tone="sage" icon="calendar" label="Seu melhor mês" value={`${capitalize(MONTHS[y.bestMonth])}, ${y.months[y.bestMonth]} ${y.months[y.bestMonth] === 1 ? 'dia' : 'dias'}`} />}
                    {totals && <DetailRow tone="blue" icon="timer" label="No total" value={totals} />}
                    {y.achievements.length > 0 && <DetailRow tone="clay" icon="medal" label="Conquistas" value={y.achievements.join(', ')} />}
                    {y.accessories.length > 0 && <DetailRow tone="teal" icon="user" label="Acessórios do Broto" value={y.accessories.map((a) => a.name).join(', ')} />}
                  </div>
                )}
                {y.topCheer && (
                  <Block tone="teal" as="div" className="row-block">
                    <Avatar user={y.topCheer} size={46} />
                    <p className="grow t-15"><strong>{firstName(y.topCheer.name)}</strong> foi sua maior torcida: {y.topCheer.count} “Boa!”</p>
                  </Block>
                )}
                {y.topGoals.length > 0 && (
                  <>
                    <GroupTitle>Mais presentes</GroupTitle>
                    <div className="list-card">
                      {y.topGoals.map((g) => (
                        <div key={g.title} className="list-row">
                          <PlantTile tone={goalTone(CATEGORIES[g.category]?.color)} kind="tree" />
                          <span className="grow t-16" style={{ fontWeight: 600 }}>{g.title}</span>
                          <span className="t-14 muted" style={{ whiteSpace: 'nowrap' }}>{g.days} {g.days === 1 ? 'dia' : 'dias'}</span>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </section>
            </>
          )}
        </>
      )}
    </GardenScreen>
  );
}
