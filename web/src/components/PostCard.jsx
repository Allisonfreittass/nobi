import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from './Icon.jsx';
import { Avatar, Sheet, StreakPill } from './ui.jsx';
import ReportSheet from './ReportSheet.jsx';
import { MentionInput, MentionText } from './Mentions.jsx';
import { api } from '../lib/api.js';
import { CATEGORIES, goalColor, goalTone, timeAgo, fmtNum, signed, unitShort } from '../lib/format.js';
import { Plant, plantOfStreak } from './Garden.jsx';
import { useToast } from '../lib/toast.jsx';
import { useConfirm } from '../lib/confirm.jsx';
import { patchCachedPost } from '../lib/useLoad.js';

/** Número principal do registro (distância, páginas ou tempo) e o que sobra para a linha de baixo. */
function mainMetric(m) {
  const min = m.minutes ? `${fmtNum(m.minutes)} min` : null;
  const pages = m.pages ? `${fmtNum(m.pages)} ${m.pages === 1 ? 'página' : 'páginas'}` : null;
  const all = [m.km ? `${fmtNum(m.km)} km` : null, pages, min].filter(Boolean);
  return { big: all[0] || null, rest: all.slice(1) };
}

const LABEL = { record: ['trophy', 'Recorde'], milestone: ['medal', null], start: ['sprout', null] };

/** Bloco colorido do post: o que a pessoa fez, com a planta da sequência. */
function PostBlock({ post, compact }) {
  const m = post.metrics || {};
  const { big, rest } = mainMetric(m);
  const heading = post.kind === 'record' ? null : post.title;
  const lead = heading || big || post.goalTitle;
  if (!lead) return null;
  const [icon, label] = LABEL[post.kind] || [];
  const goal = post.goalTitle && lead !== post.goalTitle && !heading?.includes(post.goalTitle) ? post.goalTitle : null;
  const delta = m.deltaVsLastMonth != null && !compact ? `${signed(m.deltaVsLastMonth)} vs. mês passado` : null;
  const sub = [goal, heading && big, ...rest, delta].filter(Boolean).join(' · ');
  const kind = post.kind === 'milestone' ? 'tree' : plantOfStreak({ current: m.streak || 0, unit: m.streakUnit });
  return (
    <div className={`post-block tone-${goalTone(CATEGORIES[post.category]?.color)}`}>
      <div className="grow stack" style={{ gap: 3 }}>
        {(icon && label) && <span className="row gap-6 t-14 strong"><Icon name={icon} size={17} stroke={2.2} />{label}</span>}
        <span className={`title ${!heading && big ? 't-30' : 't-22'} row gap-8`} style={{ fontWeight: 800 }}>
          {(icon && !label) && <Icon name={icon} size={22} stroke={2.2} style={{ flexShrink: 0 }} />}
          <span style={{ minWidth: 0, overflowWrap: 'anywhere' }}>{lead}</span>
        </span>
        {sub && <span className="t-14" style={{ fontWeight: 500 }}>{sub}</span>}
      </div>
      <Plant kind={kind} height={compact ? 46 : 58} />
    </div>
  );
}

function Comments({ post, onCount }) {
  const [list, setList] = useState(null);
  const [reporting, setReporting] = useState(null);
  const [text, setText] = useState('');
  const field = useRef(null);
  const toast = useToast();
  useEffect(() => {
    api(`/posts/${post.id}/comments`).then(setList).catch(() => setList([]));
  }, [post.id]);
  if (list === null) return <p className="t-13 muted">Carregando comentários…</p>;
  async function send(e) {
    e.preventDefault();
    if (!text.trim()) return;
    try {
      const c = await api(`/posts/${post.id}/comments`, { method: 'POST', body: { text } });
      setList((l) => [...l, c]);
      setText('');
      onCount(1);
    } catch (err) { toast(err.message); }
  }
  async function remove(c) {
    await api(`/posts/${post.id}/comments/${c.id}`, { method: 'DELETE' });
    setList((l) => l.filter((x) => x.id !== c.id));
    onCount(-1);
  }
  return (
    <div className="stack gap-4">
      {list.map((c) => (
        <div key={c.id} className="comment-row">
          <Link to={`/u/${c.user.username}`} tabIndex={-1} aria-hidden="true"><Avatar user={c.user} size={40} /></Link>
          <div className="grow stack" style={{ gap: 1 }}>
            <span className="row gap-8 between">
              <Link to={`/u/${c.user.username}`} className="t-15 ellipsis" style={{ fontWeight: 600 }}>{c.user.name.split(' ')[0]}</Link>
              <span className="t-13 muted" style={{ flexShrink: 0 }}>{timeAgo(c.createdAt)}</span>
            </span>
            <span className="t-14" style={{ overflowWrap: 'anywhere' }}><MentionText text={c.text} mentions={c.mentions} /></span>
            {!c.mine && <button type="button" className="comment-reply t-13 strong" onClick={() => field.current?.insertMention(c.user.username)}>Responder</button>}
          </div>
          {(c.mine || post.mine) && (
            <button type="button" className="icon-btn plain comment-tool" aria-label="Apagar comentário" onClick={() => remove(c)}><Icon name="trash" size={16} /></button>
          )}
          {!c.mine && !post.mine && (
            <button type="button" className="icon-btn plain comment-tool" aria-label={`Denunciar comentário de ${c.user.name}`} onClick={() => setReporting(c.id)}><Icon name="flag" size={15} /></button>
          )}
        </div>
      ))}
      <form className="comment-form" onSubmit={send}>
        <label className="sr-only" htmlFor={`c-${post.id}`}>Comentar</label>
        <MentionInput ref={field} postId={post.id} id={`c-${post.id}`} value={text} onChange={setText} placeholder="Comente ou marque com @" />
        <button type="submit" className="log-btn" aria-label="Enviar comentário" disabled={!text.trim()}><Icon name="send" size={20} stroke={2.2} /></button>
      </form>
      <ReportSheet open={Boolean(reporting)} onClose={() => setReporting(null)} targetType="comment" targetId={reporting} />
    </div>
  );
}

/** Editar o próprio post: texto, público e (se tiver) tirar a foto. */
function EditPostSheet({ post, open, onClose, onSaved }) {
  const toast = useToast();
  const [text, setText] = useState(post.text || '');
  const [audience, setAudience] = useState(post.audience);
  const [dropPhoto, setDropPhoto] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (open) { setText(post.text || ''); setAudience(post.audience); setDropPhoto(false); } }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  async function save() {
    setBusy(true);
    try {
      const v = await api(`/posts/${post.id}`, { method: 'PATCH', body: { text, audience, ...(dropPhoto ? { photo: null } : {}) } });
      onSaved(v);
      toast('Post atualizado.');
      onClose();
    } catch (e) { toast(e.message); } finally { setBusy(false); }
  }
  return (
    <Sheet open={open} onClose={onClose} title="Editar post">
      <div className="field">
        <label htmlFor={`edit-${post.id}`}>Texto</label>
        <MentionInput id={`edit-${post.id}`} rows={4} maxLength={500} value={text} onChange={setText} placeholder="Conte como foi"
          suggestUrl={(q) => `/posts/mentionable/new?audience=${audience}&q=${encodeURIComponent(q)}`} />
      </div>
      <div className="stack gap-8">
        <span className="t-14 strong">Quem vê</span>
        <div className="segmented" role="group" aria-label="Quem vê">
          <button type="button" aria-pressed={audience === 'friends'} onClick={() => setAudience('friends')}>Amigos</button>
          <button type="button" aria-pressed={audience === 'public'} onClick={() => setAudience('public')}>Público</button>
        </div>
        <span className="t-13 muted">{audience === 'public' ? 'Público também aparece nos clubes da categoria em que você está.' : 'Só seus amigos veem. Não aparece nos clubes.'}</span>
      </div>
      {post.photo && !['weekly', 'year'].includes(post.kind) && (
        <label className="select-row" style={{ padding: 0 }}>
          <span className="grow t-15">Tirar a foto do post</span>
          <span className="switch"><input type="checkbox" role="switch" checked={dropPhoto} onChange={(e) => setDropPhoto(e.target.checked)} aria-label="Tirar a foto do post" /></span>
        </label>
      )}
      <button type="button" className="btn btn-dark" disabled={busy} onClick={save}>{busy ? 'Salvando…' : 'Salvar'}</button>
    </Sheet>
  );
}

/**
 * club = { slug, canModerate } quando o post aparece num clube; note = texto extra na linha de cima
 * ("fora dos seus amigos"). O ⋯ junta apagar (meu), denunciar (dos outros) e remover do clube (moderação).
 */
export default function PostCard({ post: initial, compact = false, onDelete, club, note, onRemoved }) {
  const [post, setPostState] = useState(initial);
  // Dados novos do servidor (feed recarregado) substituem a cópia local
  useEffect(() => { setPostState(initial); }, [initial]);
  // Mudança local (reação, comentário) vai também para as listas guardadas
  const setPost = (next) => setPostState((prev) => {
    const v = typeof next === 'function' ? next(prev) : next;
    queueMicrotask(() => patchCachedPost(v));
    return v;
  });
  const [open, setOpen] = useState(false);
  const [menu, setMenu] = useState(false);
  const [report, setReport] = useState(false);
  const [editing, setEditing] = useState(false);
  const [pop, setPop] = useState(false);
  const confirm = useConfirm();
  const toast = useToast();
  const cat = CATEGORIES[post.category] || CATEGORIES.objetivo;
  const m = post.metrics || {};

  async function react() {
    const optimistic = { ...post, reacted: !post.reacted, reactionsCount: post.reactionsCount + (post.reacted ? -1 : 1) };
    setPost(optimistic);
    if (!post.reacted) { setPop(true); setTimeout(() => setPop(false), 450); }
    try { setPost(await api(`/posts/${post.id}/react`, { method: 'POST' })); } catch (e) { setPost(post); toast(e.message); }
  }
  async function remove() {
    if (!(await confirm({ title: 'Apagar este post?', message: 'O registro continua nas suas sequências.', confirmLabel: 'Apagar', danger: true }))) return;
    await api(`/posts/${post.id}`, { method: 'DELETE' });
    onDelete?.(post.id);
  }
  async function removeFromClub() {
    setMenu(false);
    if (!(await confirm({ title: 'Remover do clube?', message: 'O post sai do feed do clube. Continua no perfil da pessoa.', confirmLabel: 'Remover', danger: true }))) return;
    try {
      await api(`/clubs/${club.slug}/posts/${post.id}/remove`, { method: 'POST' });
      toast('Post removido do clube.');
      onRemoved?.(post.id);
    } catch (e) { toast(e.message); }
  }
  const canDelete = post.mine && onDelete;
  const canEdit = post.mine;
  const canReport = !post.mine;
  const canRemove = club?.canModerate;
  const hasMenu = canDelete || canEdit || canReport || canRemove;

  const recap = ['weekly', 'year'].includes(post.kind);

  const reactors = post.reactorNames?.length
    ? `${post.reactorNames[0]}${post.reactionsCount - (post.reacted ? 1 : 0) > 1 ? ` e +${post.reactionsCount - (post.reacted ? 1 : 0) - 1}` : ''} reagi${post.reactionsCount - (post.reacted ? 1 : 0) > 1 ? 'ram' : 'u'}`
    : null;

  return (
    <article className="card post-card stack gap-12" aria-label={`Post de ${post.user.name}`}>
      <header className="row gap-12">
        <Link to={`/u/${post.user.username}`} aria-label={`Perfil de ${post.user.name}`}><Avatar user={post.user} size={44} /></Link>
        <div className="grow stack" style={{ gap: 2 }}>
          <Link to={`/u/${post.user.username}`} className="t-16 ellipsis" style={{ fontWeight: 600 }}>{post.user.name}</Link>
          <span className="row gap-6 t-13 muted" style={{ flexWrap: 'wrap', rowGap: 0, whiteSpace: 'nowrap' }}>
            <span style={{ width: 8, height: 8, flexShrink: 0, borderRadius: 3, background: goalColor(cat.color) }} aria-hidden="true" />
            {post.kind === 'weekly' ? 'Resumo da semana' : post.kind === 'year' ? 'Retrospectiva' : cat.label}<span aria-hidden="true">·</span>{timeAgo(post.createdAt)}
            {post.audience === 'public' ? <Icon name="globe" size={13} /> : <Icon name="users" size={13} />}
            <span className="sr-only">{post.audience === 'public' ? 'Público' : 'Amigos'}</span>
            {post.edited && <><span aria-hidden="true">·</span>editado</>}
            {note && <><span aria-hidden="true">·</span>{note}</>}
          </span>
        </div>
        {m.streak > 1 && <StreakPill value={m.streak} unit={unitShort(m.streakUnit, m.streak)} active />}
        {hasMenu && <button type="button" className="icon-btn plain" aria-label="Mais opções do post" onClick={() => setMenu(true)} style={{ margin: '0 -10px 0 -6px' }}><Icon name="more" size={20} /></button>}
      </header>

      {recap ? post.title && <span className="title t-20" style={{ fontWeight: 800 }}>{post.title}</span> : <PostBlock post={post} compact={compact} />}
      {post.text && <p className={compact ? 't-14' : 't-15'} style={{ lineHeight: 1.5 }}><MentionText text={post.text} mentions={post.tags} /></p>}

      {post.photo && (
        <img src={post.photo.url} alt={post.text || `Foto de ${post.user.name}`} loading="lazy" decoding="async" width={post.photo.w} height={post.photo.h}
          style={recap
            ? { width: compact ? 'min(100%, 200px)' : 'min(100%, 300px)', height: 'auto', aspectRatio: '9 / 16', alignSelf: 'center', borderRadius: 24, background: 'var(--nobi-track)' }
            : { width: '100%', height: 'auto', aspectRatio: `${post.photo.w} / ${post.photo.h}`, maxHeight: compact ? 260 : 520, objectFit: 'cover', borderRadius: 24, background: 'var(--nobi-track)' }} />
      )}
      <footer className="row gap-8 wrap">
        <button type="button" className={`btn sm ${post.reacted ? 'btn-dark' : 'btn-soft'}`} aria-pressed={post.reacted} onClick={react}>
          <span className={pop ? 'nobi-bump' : ''} style={{ display: 'inline-flex' }}><Icon name="clap" size={18} /></span>
          Boa! {post.reactionsCount > 0 && <span>{post.reactionsCount}</span>}
        </button>
        <button type="button" className="btn btn-soft sm" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
          <Icon name="comment" size={18} /> {post.commentsCount > 0 ? post.commentsCount : 'Comentar'}
          <span className="sr-only">comentários</span>
        </button>
        {reactors && !compact && <span className="t-13 muted grow ellipsis" style={{ textAlign: 'right', minWidth: 72 }}>{reactors}</span>}
      </footer>
      {open && <Comments post={post} onCount={(d) => setPost((p) => ({ ...p, commentsCount: p.commentsCount + d }))} />}
      {hasMenu && (
        <Sheet open={menu} onClose={() => setMenu(false)} title="Post">
          <div className="list-card">
            {canEdit && <button type="button" className="list-row" onClick={() => { setMenu(false); setEditing(true); }}><Icon name="edit" size={20} /><span className="t-15 strong grow">Editar post</span></button>}
            {canDelete && <button type="button" className="list-row" onClick={() => { setMenu(false); remove(); }}><Icon name="trash" size={20} /><span className="t-15 strong grow">Apagar post</span></button>}
            {canRemove && !post.mine && <button type="button" className="list-row" onClick={removeFromClub}><Icon name="close" size={20} /><span className="grow stack" style={{ gap: 1 }}><span className="t-15 strong">Remover do clube</span><span className="t-13 muted">moderação</span></span></button>}
            {canReport && <button type="button" className="list-row danger-row" onClick={() => { setMenu(false); setReport(true); }}><Icon name="flag" size={20} /><span className="t-15 strong grow">Denunciar</span></button>}
          </div>
        </Sheet>
      )}
      {canEdit && <EditPostSheet post={post} open={editing} onClose={() => setEditing(false)} onSaved={(v) => setPost((p) => ({ ...p, ...v }))} />}
      {canReport && <ReportSheet open={report} onClose={() => setReport(false)} targetType="post" targetId={post.id} clubSlug={club?.slug} />}
    </article>
  );
}
