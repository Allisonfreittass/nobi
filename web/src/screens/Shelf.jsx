// Estante: lendo agora, quero ler, lidos; meta de livros no ano; leitura em dupla.
import { useEffect, useState } from 'react';
import Icon from '../components/Icon.jsx';
import { Block, GardenScreen, GroupTitle } from '../components/Garden.jsx';
import { Avatar, ErrorNote, ProgressBar, Segmented, Sheet, Skeleton } from '../components/ui.jsx';
import { api } from '../lib/api.js';
import { useLoad, invalidateLoad } from '../lib/useLoad.js';
import { useSession } from '../lib/session.jsx';
import { useToast } from '../lib/toast.jsx';
import { useConfirm } from '../lib/confirm.jsx';
import { useCelebrate } from '../lib/celebrate.jsx';
import { CATEGORIES, firstName, goalBar } from '../lib/format.js';

const COVER_TONES = ['clay', 'sage', 'blue', 'teal', 'mustard', 'sand'];
const READING_BAR = goalBar(CATEGORIES.leitura.color);

/** Capa do livro. Sem imagem, vira um bloco de cor com o título (ou o ícone, quando pequena). */
export function Cover({ book, size = 56 }) {
  const h = Math.round(size * 1.45);
  const box = { width: size, height: h, borderRadius: size > 60 ? 12 : 9 };
  if (book.cover) return <img src={book.cover} alt="" width={size} height={h} loading="lazy" className="pf-cover" style={box} />;
  const tone = COVER_TONES[[...(book.title || '')].reduce((n, c) => n + c.charCodeAt(0), 0) % COVER_TONES.length];
  return (
    <span aria-hidden="true" className={`pf-cover tone-${tone}`} style={box}>
      {size > 60 ? <span className="title" style={{ fontSize: `${size / 6.5 / 16}rem` }}>{book.title}</span> : <Icon name="book" size={size / 2.4} style={{ margin: 'auto' }} />}
    </span>
  );
}

function AddBookSheet({ open, onClose, onAdded }) {
  const toast = useToast();
  const [q, setQ] = useState('');
  const [results, setResults] = useState(null);
  const [manual, setManual] = useState(false);
  const [f, setF] = useState({ title: '', author: '', pages: '' });
  const [status, setStatus] = useState('reading');
  useEffect(() => { if (open) { setQ(''); setResults(null); setManual(false); setF({ title: '', author: '', pages: '' }); } }, [open]);
  useEffect(() => {
    if (q.trim().length < 2) { setResults(null); return undefined; }
    const t = setTimeout(() => api(`/books/search?q=${encodeURIComponent(q.trim())}`).then(setResults).catch(() => setResults([])), 350);
    return () => clearTimeout(t);
  }, [q]);
  async function add(book) {
    try {
      const b = await api('/books', { method: 'POST', body: { ...book, status } });
      toast(status === 'want' ? 'Na lista de quero ler.' : status === 'done' ? 'Marcado como lido.' : 'Na estante. Boa leitura.');
      onAdded(b);
      onClose();
    } catch (e) { toast(e.message); }
  }
  return (
    <Sheet open={open} onClose={onClose} title="Adicionar livro">
      <Segmented label="Situação" value={status} onChange={setStatus} options={[['reading', 'Lendo'], ['want', 'Quero ler'], ['done', 'Já li']]} />
      {!manual ? (
        <>
          <label className="field">Buscar<input className="input" autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Título ou autor" /></label>
          {results === null && q.trim().length >= 2 && <Skeleton height={120} />}
          {results?.length === 0 && <p className="t-14 muted">Nada encontrado. Que tal adicionar à mão?</p>}
          {results?.length > 0 && (
            <div className="list-card">
              {results.map((r) => (
                <button key={r.olKey || r.title} type="button" className="list-row" onClick={() => add(r)}>
                  <Cover book={r} size={40} />
                  <span className="grow stack" style={{ gap: 1, minWidth: 0 }}>
                    <span className="t-15 strong ellipsis">{r.title}</span>
                    <span className="t-13 secondary ellipsis">{[r.author, r.pages ? `${r.pages} páginas` : null].filter(Boolean).join(' · ')}</span>
                  </span>
                  <Icon name="plus" size={18} />
                </button>
              ))}
            </div>
          )}
          <button type="button" className="btn btn-ghost sm" onClick={() => { setManual(true); setF({ ...f, title: q }); }}>Adicionar à mão</button>
          <p className="t-13 muted">Busca e capas do Open Library.</p>
        </>
      ) : (
        <>
          <label className="field">Título<input className="input" value={f.title} maxLength={160} onChange={(e) => setF({ ...f, title: e.target.value })} /></label>
          <label className="field">Autor (opcional)<input className="input" value={f.author} maxLength={120} onChange={(e) => setF({ ...f, author: e.target.value })} /></label>
          <label className="field">Páginas (opcional)<input className="input" inputMode="numeric" value={f.pages} onChange={(e) => setF({ ...f, pages: e.target.value.replace(/\D/g, '') })} /></label>
          <button type="button" className="btn btn-dark" disabled={!f.title.trim()} onClick={() => add({ ...f, pages: Number(f.pages) || 0 })}>Adicionar</button>
        </>
      )}
    </Sheet>
  );
}

function PagesSheet({ book, open, onClose, onSaved }) {
  const [v, setV] = useState('');
  useEffect(() => { if (open) setV(String(book?.pagesRead || '')); }, [open, book]);
  if (!book) return null;
  return (
    <Sheet open={open} onClose={onClose} title="Em que página você está?">
      <p className="t-14 secondary">{book.title}{book.pages ? ` · ${book.pages} páginas` : ''}</p>
      <label className="field">Página<input className="input" inputMode="numeric" autoFocus value={v} onChange={(e) => setV(e.target.value.replace(/\D/g, ''))} /></label>
      <p className="t-13 muted">Dica: registrando a leitura com o livro escolhido, as páginas sobem sozinhas.</p>
      <button type="button" className="btn btn-dark" onClick={() => onSaved(Number(v) || 0)}>Salvar</button>
    </Sheet>
  );
}

function BuddySheet({ book, open, onClose }) {
  const { me } = useSession();
  const toast = useToast();
  const [friends, setFriends] = useState(null);
  useEffect(() => {
    if (open) api(`/users/${me.username}/following`).then((r) => setFriends(r.people.filter((p) => p.relation?.friends))).catch(() => setFriends([]));
  }, [open, me.username]);
  async function invite(f) {
    try {
      await api(`/books/${book.id}/buddy`, { method: 'POST', body: { userId: f.id } });
      toast(`Convite enviado para ${firstName(f.name)}.`);
      onClose();
    } catch (e) { toast(e.message); }
  }
  return (
    <Sheet open={open} onClose={onClose} title="Ler junto">
      <p className="t-14 secondary">Cada um lê no seu ritmo e vê o progresso do outro em “{book?.title}”.</p>
      {!friends && <Skeleton height={80} />}
      {friends?.length === 0 && <p className="t-14 muted">Leitura em dupla é com amigos (vocês se seguem).</p>}
      {friends?.length > 0 && (
        <div className="list-card">
          {friends.map((f) => (
            <button key={f.id} type="button" className="list-row" onClick={() => invite(f)}>
              <Avatar user={f} size={32} /><span className="t-15 strong grow ellipsis">{f.name}</span><Icon name="plus" size={18} />
            </button>
          ))}
        </div>
      )}
    </Sheet>
  );
}

function buddyLine(b) {
  const name = firstName(b.user.name);
  if (b.status === 'invited') return `Esperando ${name}`;
  if (b.status === 'done') return `${name} já terminou`;
  return b.pct != null ? `${name} está em ${Math.round(b.pct * 100)}%` : `Lendo junto com ${name}`;
}

/** Um livro da estante. O formato muda com a situação: cartão (lendo), capa (quero ler) ou linha (lido). */
function BookItem({ book, onChange, onRemove }) {
  const toast = useToast();
  const confirm = useConfirm();
  const celebrate = useCelebrate();
  const [sheet, setSheet] = useState(null); // pages | buddy | menu
  async function save(body) {
    try {
      const r = await api(`/books/${book.id}`, { method: 'PATCH', body });
      onChange(r.book);
      if (r.finished) celebrate(null, { title: 'Livro lido!', text: `“${book.title}” está na conta do ano.` });
    } catch (e) { toast(e.message); }
  }
  async function remove() {
    setSheet(null);
    if (!(await confirm({ title: 'Tirar da estante?', message: book.title, confirmLabel: 'Tirar', danger: true }))) return;
    await api(`/books/${book.id}`, { method: 'DELETE' });
    onRemove(book.id);
  }
  const move = (status) => { setSheet(null); save({ status }); };
  const more = <button type="button" className="icon-btn plain pf-more" aria-label={`Mais opções de ${book.title}`} onClick={() => setSheet('menu')}><Icon name="more" size={20} /></button>;
  const buddy = book.buddy && <span className="row gap-6 t-14 muted"><Avatar user={book.buddy.user} size={22} />{buddyLine(book.buddy)}</span>;

  return (
    <>
      {book.status === 'reading' && (
        <Block tone="card" as="article" className="pf-book" aria-label={book.title}>
          <Cover book={book} size={84} />
          <div className="stack grow gap-6">
            <div className="row" style={{ alignItems: 'flex-start' }}><h3 className="title t-20 grow" style={{ fontWeight: 800, overflowWrap: 'anywhere' }}>{book.title}</h3>{more}</div>
            {book.author && <span className="t-14 muted ellipsis">{book.author}</span>}
            {book.pct != null && <ProgressBar value={book.pct} color={READING_BAR} label={`Progresso em ${book.title}`} />}
            <span className="t-14" style={{ fontWeight: 500 }}>{book.pages ? `Página ${book.pagesRead} de ${book.pages}, ${Math.round(book.pct * 100)}%` : `${book.pagesRead} ${book.pagesRead === 1 ? 'página lida' : 'páginas lidas'}`}</span>
            {buddy}
            <div className="row gap-6 wrap" style={{ marginTop: 4 }}>
              <button type="button" className="btn sm btn-soft" onClick={() => setSheet('pages')}>Atualizar página</button>
              {!book.buddy && <button type="button" className="btn sm btn-ghost" onClick={() => setSheet('buddy')}>Ler junto</button>}
            </div>
          </div>
        </Block>
      )}
      {book.status === 'want' && (
        <button type="button" className="pf-want" aria-label={`${book.title}: começar a ler e mais opções`} onClick={() => setSheet('menu')}>
          <Cover book={book} size={104} />
          <span className="t-13 strong">{book.title}</span>
        </button>
      )}
      {book.status === 'done' && (
        <div className="list-row">
          <Cover book={book} size={40} />
          <span className="grow stack" style={{ gap: 1 }}>
            <span className="t-16" style={{ fontWeight: 600, lineHeight: 1.25, overflowWrap: 'anywhere' }}>{book.title}</span>
            {book.author && <span className="t-14 muted ellipsis">{book.author}</span>}
            {book.finishedAt && <span className="t-14 muted">Lido em {book.finishedAt.split('-').reverse().join('/')}</span>}
            {buddy}
          </span>
          {more}
        </div>
      )}
      <PagesSheet book={book} open={sheet === 'pages'} onClose={() => setSheet(null)} onSaved={(n) => { setSheet(null); save({ pagesRead: n }); }} />
      <BuddySheet book={book} open={sheet === 'buddy'} onClose={() => setSheet(null)} />
      <Sheet open={sheet === 'menu'} onClose={() => setSheet(null)} title={book.title}>
        {book.status === 'want' && (book.author || book.buddy) && <div className="stack gap-6">{book.author && <span className="t-14 muted">{book.author}</span>}{buddy}</div>}
        <div className="list-card pf-menu">
          {book.status === 'want' && <button type="button" className="list-row" onClick={() => move('reading')}><Icon name="book" size={20} /><span className="grow">Começar a ler</span></button>}
          {book.status !== 'done' && <button type="button" className="list-row" onClick={() => move('done')}><Icon name="check" size={20} /><span className="grow">Marcar como lido</span></button>}
          {book.status !== 'want' && <button type="button" className="list-row" onClick={() => move('want')}><Icon name="calendar" size={20} /><span className="grow">Mover para quero ler</span></button>}
          {book.status === 'done' && <button type="button" className="list-row" onClick={() => move('reading')}><Icon name="book" size={20} /><span className="grow">Ler de novo</span></button>}
          <button type="button" className="list-row pf-danger" onClick={remove}><Icon name="trash" size={20} /><span className="grow">Tirar da estante</span></button>
        </div>
      </Sheet>
    </>
  );
}

function YearGoal({ data, onSaved }) {
  const toast = useToast();
  const [n, setN] = useState(data.goal?.books || 12);
  const [editing, setEditing] = useState(false);
  async function save() {
    try { await api('/books/goal', { method: 'PUT', body: { books: n } }); setEditing(false); onSaved(); } catch (e) { toast(e.message); }
  }
  const g = data.goal;
  const left = g ? g.books - g.done : 0;
  return (
    <Block tone="mustard" aria-label={`Meta de livros em ${data.year}`}>
      {g && !editing ? (
        <>
          <p className="row gap-10" style={{ alignItems: 'flex-end' }}>
            <span className="big-num">{g.done}</span>
            <span className="title t-20" style={{ fontWeight: 800 }}>de {g.books} {g.books === 1 ? 'livro' : 'livros'}<br />em {data.year}</span>
          </p>
          <ProgressBar value={Math.min(1, g.done / g.books)} height={10} label="Livros lidos no ano" />
          <div className="row between gap-12">
            <p className="t-14" style={{ fontWeight: 500 }}>{left <= 0 ? 'Meta batida. Daqui para frente é exibição.' : `${left === 1 ? 'Falta 1' : `Faltam ${left}`}. Já separei a poltrona.`}</p>
            <button type="button" className="btn sm btn-soft" aria-label="Mudar a meta de livros" onClick={() => setEditing(true)}>Mudar</button>
          </div>
        </>
      ) : (
        <>
          <h2 className="title t-22" style={{ fontWeight: 800 }}>Quantos livros em {data.year}?</h2>
          <div className="row gap-10 wrap">
            <button type="button" className="icon-btn" aria-label="Menos" onClick={() => setN((x) => Math.max(1, x - 1))}><Icon name="minus" /></button>
            <span className="num t-40" style={{ minWidth: 64, textAlign: 'center', lineHeight: 1 }} aria-live="polite">{n}</span>
            <button type="button" className="icon-btn" aria-label="Mais" onClick={() => setN((x) => Math.min(500, x + 1))}><Icon name="plus" /></button>
            <button type="button" className="btn btn-dark grow" onClick={save}>Definir meta</button>
          </div>
          <p className="t-14" style={{ fontWeight: 500 }}>{data.doneThisYear} {data.doneThisYear === 1 ? 'livro lido' : 'livros lidos'} este ano até agora.</p>
        </>
      )}
    </Block>
  );
}

export default function Shelf() {
  const toast = useToast();
  const { data, error, reload, setData } = useLoad('/books');
  const [adding, setAdding] = useState(false);
  const replace = (b) => setData((d) => {
    const all = [...d.reading, ...d.want, ...d.done].map((x) => (x.id === b.id ? b : x));
    return { ...d, reading: all.filter((x) => x.status === 'reading'), want: all.filter((x) => x.status === 'want'), done: all.filter((x) => x.status === 'done') };
  });
  const changed = (b) => { replace(b); reload(); invalidateLoad('/me/year'); };
  const removed = (id) => setData((d) => ({ ...d, reading: d.reading.filter((x) => x.id !== id), want: d.want.filter((x) => x.id !== id), done: d.done.filter((x) => x.id !== id) }));
  async function answer(b, yes) {
    try {
      if (yes) await api(`/books/${b.id}/accept`, { method: 'POST' });
      else await api(`/books/${b.id}`, { method: 'DELETE' });
      reload();
    } catch (e) { toast(e.message); }
  }
  const empty = data && !data.reading.length && !data.want.length && !data.done.length;
  const items = (k) => data[k].map((b) => <BookItem key={b.id} book={b} onChange={changed} onRemove={removed} />);
  return (
    <GardenScreen
      title="Estante"
      back
      nav={false}
      pose="read"
      poseSize={150}
      actions={<button type="button" className="icon-btn" aria-label="Adicionar livro" onClick={() => setAdding(true)}><Icon name="plus" size={21} /></button>}
    >
      <ErrorNote error={error} onRetry={reload} />
      {!data && !error && <><Skeleton height={170} /><Skeleton height={160} /></>}
      {data && <YearGoal data={data} onSaved={reload} />}
      {data?.invites.map((b) => (
        <Block key={b.id} tone="teal" as="div">
          <div className="row gap-12">
            <Cover book={b} size={46} />
            <p className="grow t-15"><strong>{firstName(b.invitedBy?.name)}</strong> chamou você para ler <strong>{b.title}</strong> junto</p>
          </div>
          <div className="row gap-8">
            <button type="button" className="btn btn-dark" onClick={() => answer(b, true)}>Topar</button>
            <button type="button" className="btn btn-soft" onClick={() => answer(b, false)}>Agora não</button>
          </div>
        </Block>
      ))}
      {empty && (
        <Block tone="card">
          <h2 className="title t-22" style={{ fontWeight: 800 }}>Nenhum livro ainda</h2>
          <p className="t-15 muted">Adicione o que está lendo. Quando você registra a leitura com ele, as páginas sobem sozinhas.</p>
          <button type="button" className="btn btn-dark" style={{ alignSelf: 'flex-start' }} onClick={() => setAdding(true)}>Adicionar livro</button>
        </Block>
      )}
      {data?.reading.length > 0 && (
        <section className="stack gap-8" aria-label="Lendo agora"><GroupTitle>Lendo agora</GroupTitle>{items('reading')}</section>
      )}
      {data?.want.length > 0 && (
        <section className="stack gap-8" aria-label="Quero ler"><GroupTitle right={data.want.length}>Quero ler</GroupTitle><div className="pf-covers">{items('want')}</div></section>
      )}
      {data?.done.length > 0 && (
        <section className="stack gap-8" aria-label="Lidos"><GroupTitle right={data.done.length}>Lidos</GroupTitle><div className="list-card">{items('done')}</div></section>
      )}
      <AddBookSheet open={adding} onClose={() => setAdding(false)} onAdded={() => reload()} />
    </GardenScreen>
  );
}
