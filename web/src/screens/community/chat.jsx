// Conversa do clube: mensagens dos membros, atualiza sozinha enquanto está aberta.
// Moderação: denunciar (vai para a fila do clube), apagar (autor ou moderação).
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from '../../components/Icon.jsx';
import { Block } from '../../components/Garden.jsx';
import ReportSheet from '../../components/ReportSheet.jsx';
import { Avatar, ErrorNote, Sheet, Skeleton } from '../../components/ui.jsx';
import { api } from '../../lib/api.js';
import { useToast } from '../../lib/toast.jsx';
import { useConfirm } from '../../lib/confirm.jsx';
import { firstName } from '../../lib/format.js';
import { SheetItem } from './parts.jsx';

const POLL_MS = 8000;
const sameDay = (a, b) => new Date(a).toDateString() === new Date(b).toDateString();
const dayLabel = (d) => {
  const t = new Date(); const y = new Date(Date.now() - 86400000);
  if (sameDay(d, t)) return 'Hoje';
  if (sameDay(d, y)) return 'Ontem';
  return new Date(d).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' });
};
const clock = (d) => { const t = new Date(d); return `${t.getHours()}h${String(t.getMinutes()).padStart(2, '0')}`; };

export default function ClubChat({ club, onSeen }) {
  const toast = useToast();
  const confirm = useConfirm();
  const [list, setList] = useState(null);
  const [more, setMore] = useState(false);
  const [mod, setMod] = useState(false);
  const [error, setError] = useState(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [acting, setActing] = useState(null);
  const [reporting, setReporting] = useState(null);
  const bottom = useRef(null);
  const latest = useRef(null);

  const scrollDown = () => requestAnimationFrame(() => bottom.current?.scrollIntoView({ block: 'end' }));
  useEffect(() => {
    let alive = true;
    api(`/clubs/${club.slug}/messages`).then((r) => {
      if (!alive) return;
      setList(r.messages); setMore(r.more); setMod(r.canModerate);
      latest.current = r.messages.at(-1)?.createdAt || null;
      onSeen?.();
      scrollDown();
    }).catch(setError);
    // Enquanto a aba está aberta, busca as novas a cada 8 s (sem tempo real no servidor)
    const t = setInterval(async () => {
      if (document.hidden) return;
      try {
        const r = await api(`/clubs/${club.slug}/messages${latest.current ? `?after=${encodeURIComponent(latest.current)}` : ''}`);
        if (!alive || !r.messages.length) return;
        latest.current = r.messages.at(-1).createdAt;
        setList((l) => { const ids = new Set(l.map((m) => m.id)); return [...l, ...r.messages.filter((m) => !ids.has(m.id))]; });
        scrollDown();
      } catch { /* tenta de novo no próximo ciclo */ }
    }, POLL_MS);
    return () => { alive = false; clearInterval(t); };
  }, [club.slug]); // eslint-disable-line react-hooks/exhaustive-deps

  async function older() {
    const r = await api(`/clubs/${club.slug}/messages?before=${encodeURIComponent(list[0].createdAt)}`);
    setList((l) => [...r.messages, ...l]);
    setMore(r.more);
  }
  async function send(e) {
    e.preventDefault();
    if (!text.trim() || busy) return;
    setBusy(true);
    try {
      const m = await api(`/clubs/${club.slug}/messages`, { method: 'POST', body: { text } });
      setList((l) => [...l, m]);
      latest.current = m.createdAt;
      setText('');
      scrollDown();
    } catch (err) { toast(err.message); } finally { setBusy(false); }
  }
  async function remove(m) {
    setActing(null);
    if (!(await confirm({ title: 'Apagar a mensagem?', message: 'Some da conversa para todo mundo.', confirmLabel: 'Apagar', danger: true }))) return;
    try {
      await api(`/clubs/${club.slug}/messages/${m.id}`, { method: 'DELETE' });
      setList((l) => l.map((x) => (x.id === m.id ? { ...x, deleted: true, text: '' } : x)));
    } catch (err) { toast(err.message); }
  }

  if (error) return <ErrorNote error={error} />;
  if (!list) return <Skeleton height={240} />;
  return (
    <section className="stack gap-8 talk" aria-label="Conversa do clube">
      {more && <button type="button" className="btn btn-soft on-garden sm" style={{ alignSelf: 'center' }} onClick={older}>Ver mensagens anteriores</button>}
      {list.length === 0 && (
        <Block tone="teal">
          <h2 className="title t-22" style={{ fontWeight: 800 }}>Silêncio total</h2>
          <p className="t-15">Ninguém falou nada ainda. Um “oi” resolve.</p>
        </Block>
      )}
      <ol className="talk-list" aria-live="polite">
        {list.map((m, i) => {
          const prev = list[i - 1];
          const newDay = !prev || !sameDay(prev.createdAt, m.createdAt);
          const grouped = prev && !newDay && prev.user.id === m.user.id;
          return (
            <li key={m.id}>
              {newDay && <span className="talk-day">{dayLabel(m.createdAt)}</span>}
              <div className={`talk-row${m.mine ? ' mine' : ''}`}>
                {!m.mine && (grouped ? <span style={{ width: 36, flexShrink: 0 }} /> : <Link to={`/u/${m.user.username}`} aria-label={m.user.name}><Avatar user={m.user} size={36} /></Link>)}
                <button type="button" className={`talk-bubble${m.deleted ? ' deleted' : ''}`} onClick={() => !m.deleted && setActing(m)} aria-label={m.deleted ? 'Mensagem apagada' : `Mensagem de ${m.mine ? 'você' : m.user.name}: ${m.text}. Toque para opções`}>
                  <span className="talk-who">{[!grouped && (m.mine ? 'Você' : firstName(m.user.name)), clock(m.createdAt)].filter(Boolean).join(' · ')}</span>
                  {m.deleted ? <em className="t-15">Mensagem apagada</em> : <span className="t-16" style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{m.text}</span>}
                </button>
              </div>
            </li>
          );
        })}
      </ol>
      <div ref={bottom} className="talk-end" />
      <form className="talk-input" onSubmit={send}>
        <label className="grow"><span className="sr-only">Mensagem</span>
          <input value={text} maxLength={500} onChange={(e) => setText(e.target.value)} placeholder="Mensagem para o clube" enterKeyHint="send" autoComplete="off" />
        </label>
        <button type="submit" className="log-btn" disabled={!text.trim() || busy} aria-label="Enviar"><Icon name="send" size={20} /></button>
      </form>
      <p className="t-13 secondary center">Respeito acima de tudo. Toque numa mensagem para denunciar.</p>
      <Sheet open={Boolean(acting)} onClose={() => setActing(null)} title="Mensagem">
        <div className="list-card">
          {acting && !acting.mine && <SheetItem icon="flag" label="Denunciar mensagem" danger onClick={() => { setReporting(acting.id); setActing(null); }} />}
          {acting && (acting.mine || mod) && <SheetItem icon="trash" label="Apagar mensagem" desc={acting.mine ? null : 'moderação'} onClick={() => remove(acting)} />}
          {acting && !acting.mine && <SheetItem icon="user" label={`Ver perfil de ${firstName(acting.user.name)}`} to={`/u/${acting.user.username}`} />}
        </div>
      </Sheet>
      <ReportSheet open={Boolean(reporting)} onClose={() => setReporting(null)} targetType="message" targetId={reporting} clubSlug={club.slug} />
    </section>
  );
}
