import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useDados } from '../estado'
import { Folha, Icone } from './base'

const ESCONDIDO = 'hig-primeiros-escondido'
export const PASSO = { email: 'hig-passo-email', instalar: 'hig-passo-instalar', etapa: 'hig-passo-etapa' }

const ler = (k: string) => { try { return localStorage.getItem(k) === '1' } catch { return false } }
export const marcarPasso = (k: string) => { try { localStorage.setItem(k, '1') } catch { /* ok */ } }

interface EventoInstalar extends Event { prompt: () => Promise<void> }

/** Lista de primeiros passos para quem acabou de entrar no teste. Some quando tudo é feito ou a pessoa esconde. */
export function PrimeirosPassos() {
  const { candidaturas, avisos } = useDados()
  const [escondido, setEscondido] = useState(() => ler(ESCONDIDO))
  const [instalar, setInstalar] = useState(false)
  const [eventoInstalar, setEvento] = useState<EventoInstalar | null>(null)
  const [, forcar] = useState(0)

  useEffect(() => {
    const pegar = (e: Event) => { e.preventDefault(); setEvento(e as EventoInstalar) }
    window.addEventListener('beforeinstallprompt', pegar)
    return () => window.removeEventListener('beforeinstallprompt', pegar)
  }, [])

  const instalado = window.matchMedia?.('(display-mode: standalone)').matches || ler(PASSO.instalar)
  const passos = [
    { feito: (candidaturas?.length ?? 0) > 0, texto: 'Adicionar suas candidaturas', para: '/nova' },
    { feito: (avisos?.length ?? 0) > 0 || ler(PASSO.email), texto: 'Encaminhar os e-mails das plataformas', para: '/perfil#encaminhar' },
    { feito: ler(PASSO.etapa), texto: 'Atualizar a etapa de uma vaga', para: '/' },
    { feito: instalado, texto: 'Pôr o Hig na tela inicial do celular', acao: () => setInstalar(true) },
  ]
  const feitos = passos.filter((p) => p.feito).length
  if (escondido || feitos === passos.length || candidaturas === null) return null

  return (
    <section className="primeiros" aria-labelledby="primeiros-titulo">
      <div className="linha" style={{ justifyContent: 'space-between' }}>
        <h2 id="primeiros-titulo">Primeiros passos <span style={{ opacity: 0.6 }}>{feitos}/{passos.length}</span></h2>
        <button type="button" className="btn btn-texto btn-p" style={{ color: '#a3a6ae' }} onClick={() => { marcarPasso(ESCONDIDO); setEscondido(true) }}>Esconder</button>
      </div>
      <div className="barra"><i style={{ width: `${(feitos / passos.length) * 100}%` }} /></div>
      {passos.map((p) => {
        const conteudo = <><span className="caixa">{p.feito && <Icone.check />}</span>{p.texto}</>
        return p.para
          ? <Link key={p.texto} to={p.para} className={`passo ${p.feito ? 'ok' : ''}`}>{conteudo}</Link>
          : <button key={p.texto} type="button" className={`passo ${p.feito ? 'ok' : ''}`} onClick={p.acao}>{conteudo}</button>
      })}

      {instalar && (
        <Folha titulo="Pôr o Hig na tela inicial" aoFechar={() => setInstalar(false)}>
          {eventoInstalar ? (
            <button type="button" className="btn btn-azul btn-cheio" onClick={async () => {
              await eventoInstalar.prompt(); marcarPasso(PASSO.instalar); setInstalar(false); forcar((n) => n + 1)
            }}>Instalar agora</button>
          ) : (
            <ol className="passos">
              <li><strong>iPhone:</strong> no Safari, toque em Compartilhar (o quadrado com a seta) e depois em Adicionar à Tela de Início.</li>
              <li><strong>Android:</strong> no Chrome, toque nos três pontos e depois em Instalar app ou Adicionar à tela inicial.</li>
            </ol>
          )}
          <p className="apoio">Assim o Hig abre como um app, em tela cheia, sem procurar o link.</p>
          <button type="button" className="btn btn-borda btn-cheio" onClick={() => { marcarPasso(PASSO.instalar); setInstalar(false); forcar((n) => n + 1) }}>Já coloquei</button>
        </Folha>
      )}
    </section>
  )
}
