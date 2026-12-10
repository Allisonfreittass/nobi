import { Link } from 'react-router-dom';
import { Avatar } from './ui.jsx';
import { api } from '../lib/api.js';
import { useToast } from '../lib/toast.jsx';

/** Pessoa numa lista (Pessoas, seguidores, seguindo, membros de clube), com o botão de seguir certo para a relação. Vai dentro de .list-card. */
export default function PersonRow({ u, onRelation, extra }) {
  const toast = useToast();
  const rel = u.relation;
  const none = rel.following === 'none';
  // O rótulo inteiro fica para o leitor de tela; na linha, a versão curta cabe em 360 px
  const [label, full] = rel.following === 'accepted' ? (rel.friends ? ['Amigos', 'Amigos'] : ['Seguindo', 'Seguindo'])
    : rel.following === 'pending' ? ['Pedido feito', 'Pedido feito, esperando resposta'] : ['Seguir', rel.followsMe ? 'Seguir de volta' : 'Seguir'];
  const sub = [none && rel.followsMe && 'segue você', u.bio].filter(Boolean).join(' · ');
  async function click() {
    try {
      const r = await api(`/users/${u.id}/follow`, { method: none ? 'POST' : 'DELETE' });
      onRelation?.(r.relation);
    } catch (e) { toast(e.message); }
  }
  return (
    <div className="list-row">
      <Link to={`/u/${u.username}`} className="row grow person-link">
        <Avatar user={u} size={46} />
        <span className="stack grow" style={{ gap: 1, minWidth: 0 }}>
          <span className="t-16 ellipsis" style={{ fontWeight: 600 }}>{u.name}</span>
          <span className="t-14 muted ellipsis">@{u.username}</span>
          {sub && <span className="t-14 muted ellipsis">{sub}</span>}
        </span>
      </Link>
      {!rel.self && (
        <button type="button" className={`btn sm ${none ? 'btn-dark' : 'btn-soft'}`} aria-pressed={!none} aria-label={`${full}: ${u.name}`} onClick={click}>{label}</button>
      )}
      {extra}
    </div>
  );
}
