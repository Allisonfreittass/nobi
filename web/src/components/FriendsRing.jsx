import { Link, useLocation } from 'react-router-dom';
import Icon from './Icon.jsx';
import { Avatar } from './ui.jsx';
import { firstName } from '../lib/format.js';

const RING_LABEL = { golden: 'em sequência de 7+ dias', posted: 'postou hoje', none: 'ainda não postou hoje' };

/** Anel dos amigos (DESIGN.md §8.7): dourado = sequência ≥ 7; verde = postou hoje; cinza = não postou. */
export default function FriendsRing({ ring }) {
  const location = useLocation();
  return (
    <ul className="friends-strip" aria-label="Amigos">
      <li>
        <Link to="/registrar" state={{ backgroundLocation: location }} aria-label="Você: registrar">
          <span className="friends-add"><Icon name="plus" size={22} stroke={2.4} /></span>
          <span className="t-13">Você</span>
        </Link>
      </li>
      {ring.map((f) => (
        <li key={f.id}>
          <Link to={`/u/${f.username}`} aria-label={`${f.name}, ${RING_LABEL[f.ring]}`}>
            <Avatar user={f} size={46} ring={f.ring} />
            <span className="t-13 ellipsis">{firstName(f.name)}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
