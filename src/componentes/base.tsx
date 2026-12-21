import { useEffect, useRef, type ReactNode } from 'react'
import { NavLink } from 'react-router-dom'
import { STATUS, type Ponto as TPonto } from '../data/dominio'
import type { Status } from '../data/tipos'
import { ContarProblema } from './ContarProblema'

/** Logo do Hig, desenhado na malha de 63 × 77 com traço 7 (código oficial da marca). */
export function Logo({ altura = 42, tinta = 'var(--preto)', ponto = 'var(--ponto-logo)' }: { altura?: number; tinta?: string; ponto?: string }) {
  return (
    <svg role="img" aria-label="Hig" height={altura} viewBox="-4 -4 71 85" style={{ display: 'block' }}>
      <g fill="none" style={{ stroke: tinta }} strokeWidth={7} strokeLinecap="round" strokeLinejoin="round">
        <path d="M3.5 3.5V52.5" />
        <path d="M3.5 38.5H24.5" />
        <path d="M24.5 24.5V52.5" />
        <circle cx="45.5" cy="38.5" r="14" />
        <path d="M59.5 24.5V59.5A14 14 0 0 1 45.5 73.5H31.5" />
      </g>
      <circle cx="24.5" cy="7" r="7" style={{ fill: ponto }} />
    </svg>
  )
}

export function Ponto({ tipo }: { tipo: TPonto }) {
  return <span className={`ponto ${tipo}`} aria-hidden="true" />
}

export function StatusLinha({ status }: { status: Status }) {
  const s = STATUS[status]
  const cor = s.ponto === 'cinza' ? 'cinza' : ''
  return (
    <span className={`status-linha ${cor}`}>
      <Ponto tipo={s.ponto} />
      {s.rotulo}
    </span>
  )
}

export function Carregando() {
  return (
    <div className="carregando" role="status">
      <div className="giro" />
      <span className="so-leitor">Carregando</span>
    </div>
  )
}

/** Folha que sobe de baixo, com foco preso dentro e Esc para fechar. */
export function Folha({ titulo, aoFechar, children }: { titulo: string; aoFechar: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const anterior = document.activeElement as HTMLElement | null
    const el = ref.current
    el?.querySelector<HTMLElement>('button, input, textarea, select, a[href]')?.focus()
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') aoFechar()
      if (e.key === 'Tab' && el) {
        const f = Array.from(el.querySelectorAll<HTMLElement>('button:not([disabled]), input, textarea, select, a[href]'))
        if (!f.length) return
        const primeiro = f[0], ultimo = f[f.length - 1]
        if (e.shiftKey && document.activeElement === primeiro) { e.preventDefault(); ultimo.focus() }
        else if (!e.shiftKey && document.activeElement === ultimo) { e.preventDefault(); primeiro.focus() }
      }
    }
    document.addEventListener('keydown', tecla)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', tecla)
      document.body.style.overflow = ''
      anterior?.focus()
    }
  }, [aoFechar])
  return (
    <div className="fundo-folha" onMouseDown={(e) => e.target === e.currentTarget && aoFechar()}>
      <div className="folha" role="dialog" aria-modal="true" aria-label={titulo} ref={ref}>
        <div className="linha">
          <h2 className="cresce">{titulo}</h2>
          <button type="button" className="btn btn-texto" onClick={aoFechar}>Fechar</button>
        </div>
        {children}
      </div>
    </div>
  )
}

const ic = { fill: 'none', stroke: 'currentColor', strokeWidth: 2.2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const }
export const Icone = {
  vagas: () => (<svg viewBox="0 0 24 24" aria-hidden="true" {...ic}><rect x="3" y="7" width="18" height="13" rx="3" /><path d="M9 7V5.5A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5V7" /></svg>),
  avisos: () => (<svg viewBox="0 0 24 24" aria-hidden="true" {...ic}><path d="M4 5h16v11H8l-4 4z" /></svg>),
  perfil: () => (<svg viewBox="0 0 24 24" aria-hidden="true" {...ic}><circle cx="12" cy="8" r="4" /><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" /></svg>),
  mais: () => (<svg viewBox="0 0 24 24" aria-hidden="true" {...ic} strokeWidth={2.6}><path d="M12 5v14M5 12h14" /></svg>),
  voltar: () => (<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" {...ic}><path d="M15 5l-7 7 7 7" /></svg>),
  externo: () => (<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" {...ic}><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" /></svg>),
  agenda: () => (<svg viewBox="0 0 24 24" aria-hidden="true" {...ic}><rect x="3.5" y="5" width="17" height="15" rx="3" /><path d="M3.5 10h17M8 3v4M16 3v4" /></svg>),
  busca: () => (<svg viewBox="0 0 24 24" aria-hidden="true" {...ic}><circle cx="11" cy="11" r="6.5" /><path d="M16 16l4.5 4.5" /></svg>),
  check: () => (<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" {...ic} strokeWidth={3}><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>),
  baixar: () => (<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" {...ic}><path d="M12 4v11M7 10.5l5 5 5-5M5 20h14" /></svg>),
  editar: () => (<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" {...ic}><path d="M4 20h4L19 9l-4-4L4 16z" /></svg>),
}

/** Trilha de etapas da candidatura (padrão "Andamento" da marca). */
export function Trilha({ status }: { status: Status }) {
  const etapas: Status[] = ['enviada', 'em_analise', 'teste', 'entrevista', 'proposta']
  const fechada = status === 'encerrada'
  const ordem = STATUS[status].ordem
  const atual = fechada ? -1 : etapas.findIndex((e) => e === status || (status === 'aguardando_retorno' && e === 'entrevista'))
  const idx = atual >= 0 ? atual : etapas.filter((e) => STATUS[e].ordem <= ordem).length - 1
  return (
    <div className={`trilha ${fechada ? 'fechada' : ''}`} aria-hidden="true">
      {etapas.map((e, i) => (
        <span key={e} style={{ display: 'contents' }}>
          {i > 0 && <span className={`seg ${i <= idx ? 'feito' : ''}`} />}
          <span className={`marco ${i < idx ? 'feito' : i === idx ? (fechada ? 'feito' : 'atual') : ''}`} />
        </span>
      ))}
    </div>
  )
}

export function Monograma({ nome }: { nome: string }) {
  const letras = nome.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join('')
  return <span className="monograma" aria-hidden="true">{letras || '?'}</span>
}

export function Esqueleto({ linhas = 3 }: { linhas?: number }) {
  return (
    <div className="pilha" role="status" aria-label="Carregando">
      {Array.from({ length: linhas }, (_, i) => <div key={i} className="esqueleto" style={{ height: 112 }} />)}
    </div>
  )
}

export function Nav({ naoLidos }: { naoLidos: number }) {
  const cls = ({ isActive }: { isActive: boolean }) => (isActive ? 'ativo' : '')
  const badge = naoLidos > 0 && <span className="badge" aria-label={`${naoLidos} não lidos`}>{naoLidos}</span>
  return (
    <>
      <nav className="nav" aria-label="Principal">
        <div className="nav-dentro">
          <NavLink to="/" end className={cls}><Icone.vagas />Vagas</NavLink>
          <NavLink to="/agenda" className={cls}><Icone.agenda />Agenda</NavLink>
          <NavLink to="/avisos" className={cls}><Icone.avisos />Avisos{badge}</NavLink>
          <NavLink to="/perfil" className={cls}><Icone.perfil />Você</NavLink>
        </div>
      </nav>
      <nav className="lateral" aria-label="Principal">
        <div style={{ padding: '0 14px 21px' }}><Logo altura={42} /></div>
        <NavLink to="/" end className={({ isActive }) => `item ${isActive ? 'ativo' : ''}`}><Icone.vagas />Candidaturas</NavLink>
        <NavLink to="/agenda" className={({ isActive }) => `item ${isActive ? 'ativo' : ''}`}><Icone.agenda />Agenda</NavLink>
        <NavLink to="/avisos" className={({ isActive }) => `item ${isActive ? 'ativo' : ''}`}><Icone.avisos />Avisos{badge}</NavLink>
        <NavLink to="/perfil" className={({ isActive }) => `item ${isActive ? 'ativo' : ''}`}><Icone.perfil />Você</NavLink>
        <NavLink to="/nova" className="btn btn-azul novo"><Icone.mais />Adicionar</NavLink>
        <div style={{ marginTop: 'auto' }}><ContarProblema className="btn btn-texto btn-p" /></div>
      </nav>
    </>
  )
}
