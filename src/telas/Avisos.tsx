import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Carregando, Icone, Ponto } from '../componentes/base'
import { api } from '../data/api'
import { AlertaGolpe } from '../componentes/AlertaGolpe'
import { dataCurta, PLATAFORMAS, sinaisDoAviso } from '../data/dominio'
import { useDados } from '../estado'

export function Avisos() {
  const { avisos, candidaturas, recarregar } = useDados()
  const [soNaoLidos, setSoNaoLidos] = useState(false)

  if (!avisos || !candidaturas) return <main className="tela"><Carregando /></main>
  const naoLidos = avisos.filter((a) => !a.lido).length
  const lista = soNaoLidos ? avisos.filter((a) => !a.lido) : avisos
  const nomeVaga = (id: string | null) => candidaturas.find((c) => c.id === id)

  async function lido(id: string) {
    await api.marcarAvisoLido(id)
    await recarregar()
  }

  return (
    <main className="tela">
      <h1 className="titulo">Avisos</h1>
      <p className="apoio">O que chega das plataformas pelos e-mails que você encaminha. A conversa completa continua na plataforma.</p>

      <div className="chips" role="group" aria-label="Filtrar avisos">
        <button type="button" className="chip" aria-pressed={!soNaoLidos} onClick={() => setSoNaoLidos(false)}>Todos</button>
        <button type="button" className="chip" aria-pressed={soNaoLidos} onClick={() => setSoNaoLidos(true)}>Não lidos · {naoLidos}</button>
      </div>

      {avisos.length === 0 ? (
        <div className="vazio">
          <strong style={{ color: 'var(--preto)', fontSize: 18 }}>Nenhum aviso ainda.</strong>
          <span>Quando você encaminhar os e-mails das plataformas para o seu endereço do Hig, eles aparecem aqui e entram na linha do tempo da vaga.</span>
          <Link to="/perfil#encaminhar" className="btn btn-azul">Ver como encaminhar</Link>
        </div>
      ) : lista.length === 0 ? (
        <div className="vazio"><span>Tudo lido por aqui.</span></div>
      ) : (
        <ul className="pilha" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
          {lista.map((a) => {
            const vaga = nomeVaga(a.candidatura_id)
            return (
              <li key={a.id} className={`cartao ${a.lido ? '' : 'destaque'}`}>
                <span className="linha" style={{ gap: 9 }}>
                  <Ponto tipo={a.lido ? 'anel' : 'preto'} />
                  <span className="origem">{PLATAFORMAS[a.plataforma]}</span>
                  <span className="cresce" style={{ fontWeight: 800, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{a.remetente ?? 'Plataforma'}</span>
                  <span className="apoio" style={{ fontSize: 13 }}>{dataCurta(a.recebido_em)}</span>
                </span>
                <AlertaGolpe sinais={sinaisDoAviso(a)} />
                {a.assunto && <strong>{a.assunto}</strong>}
                {a.trecho && <span style={{ fontSize: 15 }}>{a.trecho}</span>}
                {vaga ? (
                  <Link to={`/vaga/${vaga.id}`} className="apoio" style={{ fontSize: 14 }}>{vaga.cargo} · {vaga.empresa}</Link>
                ) : (
                  <label className="campo" style={{ gap: 4 }}>
                    <span className="dica">Não consegui ligar este aviso a uma vaga. Qual é?</span>
                    <select className="entrada" defaultValue="" onChange={async (e) => { await api.vincularAviso(a.id, e.target.value || null); await recarregar() }}>
                      <option value="">Escolher vaga</option>
                      {candidaturas.filter((c) => c.status !== 'encerrada').map((c) => <option key={c.id} value={c.id}>{c.cargo} · {c.empresa}</option>)}
                    </select>
                  </label>
                )}
                <span className="linha" style={{ gap: 7, flexWrap: 'wrap' }}>
                  {a.link && (
                    <a className="btn btn-borda btn-p" href={a.link} target="_blank" rel="noopener noreferrer" onClick={() => !a.lido && void lido(a.id)}>
                      Abrir em {PLATAFORMAS[a.plataforma]} <Icone.externo />
                    </a>
                  )}
                  {a.tipo === 'recusa' && vaga && vaga.status !== 'encerrada' && (
                    <button type="button" className="btn btn-borda btn-p" onClick={async () => {
                      await api.atualizarCandidatura(vaga.id, { status: 'encerrada', desfecho: 'recusa', proxima_acao: null, proxima_data: null },
                        { tipo: 'status', titulo: 'Processo encerrado', detalhe: 'Recebi um não' })
                      await lido(a.id)
                    }}>Encerrar esta vaga</button>
                  )}
                  {!a.lido && <button type="button" className="btn btn-texto btn-p" onClick={() => lido(a.id)}>Marcar como lido</button>}
                </span>
              </li>
            )
          })}
        </ul>
      )}
    </main>
  )
}
