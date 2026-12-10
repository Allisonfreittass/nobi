import { useId, useState } from 'react';
import Icon from '../../components/Icon.jsx';
import { Block } from '../../components/Garden.jsx';
import { shortDate } from '../../lib/format.js';

/** 42,5 kg · 1.250 kg. Zero vira "peso do corpo". */
export function kg(n) {
  if (!n) return 'peso do corpo';
  return `${Number(n).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} kg`;
}
export const kgShort = (n) => Number(n || 0).toLocaleString('pt-BR', { maximumFractionDigits: 1 });
export const volume = (n) => `${Math.round(n || 0).toLocaleString('pt-BR')} kg`;

/** "12 de 36 treinos" */
export const progressText = (p) => `${p.done} de ${p.total} ${p.total === 1 ? 'treino' : 'treinos'}`;

/** Resumo de um exercício planejado: 3 séries de 10 · 40 kg */
export const plannedText = (ex) => `${ex.sets} ${Number(ex.sets) === 1 ? 'série' : 'séries'} de ${ex.reps}${ex.load ? ` · ${kg(ex.load)}` : ''}`;

/** Resumo das séries feitas: 10 · 10 · 8 com 40 kg (ou cargas diferentes por série). */
export function setsText(sets) {
  const done = (sets || []).filter((s) => s.done !== false && s.reps > 0);
  if (!done.length) return 'sem séries feitas';
  const loads = [...new Set(done.map((s) => s.load))];
  if (loads.length === 1) return `${done.map((s) => s.reps).join(' · ')} com ${kg(loads[0])}`;
  return done.map((s) => `${s.reps}×${kgShort(s.load)}`).join(' · ');
}

/** Mesmo nome que o servidor usa para casar o exercício entre programas. */
export const exerciseSlug = (name) => String(name || '')
  .normalize('NFD').replace(/[̀-ͯ]/g, '')
  .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** Diferença de carga, sem vermelho: subir é verde, igual ou menos fica neutro (DESIGN.md §8, regra 5). */
export function Delta({ from, to, big = false }) {
  const d = Math.round(((to || 0) - (from || 0)) * 10) / 10;
  if (!d) return <span className={big ? 't-15 muted' : 't-13 muted'}>igual</span>;
  return (
    <span className={`${big ? 'num t-20' : 't-13 strong'} ${d > 0 ? 'delta-up' : 'secondary'}`} style={{ whiteSpace: 'nowrap' }}>
      {d > 0 ? '+' : '−'}{kgShort(Math.abs(d))} kg
    </span>
  );
}

/** Campo numérico compacto para séries, repetições e carga. */
export function NumField({ label, value, onChange, step = 1, min = 0, max = 2000, suffix, decimal = false }) {
  return (
    <label className="num-field">
      <span className="num-field-label">{label}</span>
      <span className="num-field-box">
        <input
          type="number" inputMode={decimal ? 'decimal' : 'numeric'} step={step} min={min} max={max}
          value={value === '' || value == null ? '' : value}
          onChange={(e) => onChange(e.target.value === '' ? '' : Number(e.target.value))}
          onFocus={(e) => e.target.select()}
        />
        {suffix && <span aria-hidden="true">{suffix}</span>}
      </span>
    </label>
  );
}

const dayMonth = (iso) => { const [, m, d] = iso.split('-'); return `${Number(d)}/${Number(m)}`; };

/** Linha da melhor carga por treino: uma série, um eixo, crosshair com tooltip ao passar o dedo/mouse. */
export function LoadChart({ points, height = 180 }) {
  const [hover, setHover] = useState(null);
  const W = 340; const H = height; const P = { l: 36, r: 12, t: 14, b: 26 };
  const loads = points.map((p) => p.bestLoad);
  const lo = Math.max(0, Math.floor((Math.min(...loads) * 0.9) / 5) * 5);
  const hi = Math.ceil((Math.max(...loads) * 1.05 + 1) / 5) * 5;
  const x = (i) => P.l + (points.length === 1 ? (W - P.l - P.r) / 2 : (i * (W - P.l - P.r)) / (points.length - 1));
  const y = (v) => P.t + (H - P.t - P.b) * (1 - (v - lo) / (hi - lo || 1));
  const ticks = [lo, Math.round((lo + hi) / 2), hi];
  const path = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.bestLoad).toFixed(1)}`).join(' ');
  // Troca de programa: linha vertical tracejada, para ver onde um treino novo começou
  const switches = points.map((p, i) => (i && p.planId !== points[i - 1].planId ? i : null)).filter((i) => i != null);
  const hp = hover != null ? points[hover] : null;

  const onMove = (e) => {
    const box = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - box.left) / box.width) * W;
    let best = 0;
    points.forEach((_, i) => { if (Math.abs(x(i) - px) < Math.abs(x(best) - px)) best = i; });
    setHover(best);
  };

  return (
    <div className="chart-wrap">
      <svg viewBox={`0 0 ${W} ${H}`} className="load-chart" role="img" aria-label={`Melhor carga por treino, de ${kg(loads[0])} a ${kg(loads.at(-1))}`}
        onPointerMove={onMove} onPointerDown={onMove} onPointerLeave={() => setHover(null)}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={P.l} x2={W - P.r} y1={y(t)} y2={y(t)} className="chart-grid" />
            <text x={P.l - 6} y={y(t) + 4} textAnchor="end" className="chart-axis">{t}</text>
          </g>
        ))}
        {switches.map((i) => <line key={i} x1={(x(i) + x(i - 1)) / 2} x2={(x(i) + x(i - 1)) / 2} y1={P.t} y2={H - P.b} className="chart-switch" />)}
        <text x={P.l} y={H - 6} className="chart-axis">{dayMonth(points[0].date)}</text>
        {points.length > 1 && <text x={W - P.r} y={H - 6} textAnchor="end" className="chart-axis">{dayMonth(points.at(-1).date)}</text>}
        {hp && <line x1={x(hover)} x2={x(hover)} y1={P.t} y2={H - P.b} className="chart-cross" />}
        <path d={path} className="chart-line" />
        {points.map((p, i) => <circle key={i} cx={x(i)} cy={y(p.bestLoad)} r={hover === i ? 5.5 : 4} className="chart-dot" />)}
      </svg>
      {hp && (
        <div className="chart-tip" style={{ left: `${Math.min(80, Math.max(20, (x(hover) / W) * 100))}%` }} role="status">
          <strong>{kg(hp.bestLoad)}</strong>
          <span>{shortDate(hp.date)} · {hp.planName}</span>
          <span>{setsText(hp.sets)}</span>
        </div>
      )}
    </div>
  );
}

/** Linha de lista que abre o seletor nativo. options: [[valor, texto], ...]. */
export function PickRow({ lead, label, hint, value, options, onChange }) {
  const id = useId();
  const current = options.find(([v]) => String(v) === String(value));
  return (
    <div className="list-row pick">
      {lead}
      <label htmlFor={id} className="grow stack" style={{ gap: 1, minWidth: 0 }}>
        <span className="t-16" style={{ fontWeight: 600 }}>{label}</span>
        {hint && <span className="t-14 muted">{hint}</span>}
      </label>
      <span className="t-14 strong secondary ellipsis pick-value" aria-hidden="true">{current?.[1]}</span>
      <Icon name="chevron" size={18} style={{ transform: 'rotate(90deg)' }} />
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
      </select>
    </div>
  );
}

export function EmptyTreinos({ onCreate }) {
  return (
    <Block tone="sage">
      <h2 className="title t-28" style={{ fontWeight: 800 }}>Monte seu primeiro treino</h2>
      <p className="t-15">
        Dê um nome, diga quantos treinos ele dura e cadastre as divisões com exercícios, séries e carga. Cada treino feito avança o progresso.
      </p>
      <button type="button" className="btn btn-dark" style={{ alignSelf: 'flex-start' }} onClick={onCreate}><Icon name="plus" size={18} /> Criar treino</button>
    </Block>
  );
}
