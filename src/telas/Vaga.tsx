import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Esqueleto, Folha, Icone, Monograma, Ponto, StatusLinha } from '../componentes/base'
import { marcarPasso, PASSO } from '../componentes/PrimeirosPassos'
import { useToast } from '../componentes/Toast'
import { api } from '../data/api'
import { AlertaGolpe } from '../componentes/AlertaGolpe'
import { Preparacao } from '../componentes/Preparacao'
import { dataCurta, DESFECHOS, diasDesde, ETAPAS, motivoAguarda, PLATAFORMAS, sinaisDeGolpe, sinaisDoAviso, STATUS } from '../data/dominio'
import { baixarEvento } from '../data/extras'
import type { Candidatura, Desfecho, Evento, Plataforma, Status } from '../data/tipos'
import { useDados } from '../estado'

type Painel = null | 'etapa' | 'encerrar' | 'proximo' | 'nota' | 'apagar' | 'editar'
const ORIGEM: Record<string, string> = { email: 'E-mail', print: 'Print', link: 'Link', manual: 'Você', sistema: 'Hig' }
const SUGESTAO: Partial<Record<Status, string>> = { teste: 'Teste online', entrevista: 'Entrevista' }

/** Converte ISO para o valor de <input type="datetime-local"> e vice-versa. */
const paraLocal = (iso: string | null) => {
  if (!iso) return ''
  const d = new Date(iso)
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
}
const deLocal = (v: string) => (v ? new Date(v).toISOString() : null)

export function Vaga() {
  const { id = '' } = useParams()
  const nav = useNavigate()
  const { avisos, recarregar } = useDados()
  const [c, setC] = useState<Candidatura | null | undefined>(undefined)
  const [eventos, setEventos] = useState<Evento[]>([])
  const [painel, setPainel] = useState<Painel>(null)
  const [ocupado, setOcupado] = useState(false)
  const [copiado, setCopiado] = useState(false)
  // campos das folhas
  const [acao, setAcao] = useState('')
  const [quando, setQuando] = useState('')
  const [nota, setNota] = useState('')
  const [edicao, setEdicao] = useState<Partial<Candidatura>>({})
  const toast = useToast()

  const carregar = useCallback(async () => {
    const [cc, ev] = await Promise.all([api.candidatura(id), api.eventos(id)])
    setC(cc); setEventos(ev)
  }, [id])
  useEffect(() => { void carregar() }, [carregar])

  const fechar = useCallback(() => setPainel(null), [])

  if (c === undefined) return <main className="tela"><Esqueleto linhas={4} /></main>
  if (c === null) {
    return (
      <main className="tela">
        <Link to="/" className="voltar"><Icone.voltar />Candidaturas</Link>
        <p className="apoio">Esta candidatura não existe mais.</p>
      </main>
    )
  }

  const meus = (avisos ?? []).filter((a) => a.candidatura_id === c.id)
  const naoLidos = meus.filter((a) => !a.lido).length
  const motivo = motivoAguarda(c, naoLidos)
  const silencio = ['enviada', 'em_analise', 'aguardando_retorno'].includes(c.status) && diasDesde(c.ultimo_evento_em) >= 7

  async function salvar(mudancas: Partial<Candidatura>, titulo?: string, detalhe?: string | null, tipo = 'status', aviso?: string) {
    setOcupado(true)
    try {
      await api.atualizarCandidatura(c!.id, mudancas, titulo ? { tipo, titulo, detalhe } : undefined)
      await Promise.all([carregar(), recarregar()])
      setPainel(null)
      if (aviso) toast({ texto: aviso })
    } finally {
      setOcupado(false)
    }
  }

  function escolherEtapa(s: Status) {
    if (s === c!.status) return
    const antes = { status: c!.status, desfecho: c!.desfecho }
    marcarPasso(PASSO.etapa)
    void salvar({ status: s, desfecho: null }, `Etapa: ${STATUS[s].rotulo}`).then(() => {
      toast({
        texto: `Etapa: ${STATUS[s].rotulo}`,
        desfazer: async () => {
          await api.atualizarCandidatura(c!.id, antes, { tipo: 'status', titulo: `Etapa voltou para ${STATUS[antes.status].rotulo}` })
          await Promise.all([carregar(), recarregar()])
        },
      })
      if (SUGESTAO[s] && !c!.proxima_data) {
        setAcao(SUGESTAO[s]!); setQuando(''); setPainel('proximo')
      }
    })
  }

  function abrirEdicao() {
    setEdicao({ cargo: c!.cargo, empresa: c!.empresa, plataforma: c!.plataforma, link: c!.link, local: c!.local, candidatou_em: c!.candidatou_em })
    setPainel('editar')
  }

  function abrirProximo() {
    setAcao(c!.proxima_acao ?? ''); setQuando(paraLocal(c!.proxima_data)); setPainel('proximo')
  }

  const follow = `Olá! Me candidatei à vaga de ${c.cargo} em ${c.candidatou_em ? dataCurta(c.candidatou_em + 'T12:00:00') : 'algumas semanas'} e continuo com interesse. Há alguma novidade sobre o processo? Agradeço a atenção.`

  return (
    <main className="tela">
      <Link to="/" className="voltar"><Icone.voltar />Candidaturas</Link>

      <div className="topo-cartao" style={{ display: 'flex', gap: 14, alignItems: 'flex-start' }}>
        <Monograma nome={c.empresa} />
        <div className="pilha cresce" style={{ gap: 4 }}>
          <h1 className="titulo">{c.cargo}</h1>
          <p className="apoio" style={{ fontSize: 16 }}>
            {c.empresa} · {PLATAFORMAS[c.plataforma]}{c.local ? ` · ${c.local}` : ''}
          </p>
          <p className="apoio" style={{ fontSize: 14 }}>
            {c.candidatou_em ? `Candidatura em ${dataCurta(c.candidatou_em + 'T12:00:00')}` : 'Ainda não se candidatou'}
            {c.status === 'encerrada' && c.desfecho ? ` · ${DESFECHOS[c.desfecho]}` : ''}
          </p>
        </div>
        <button type="button" className="btn btn-borda btn-p" onClick={abrirEdicao} aria-label="Editar dados da vaga"><Icone.editar /></button>
      </div>

      {c.status === 'encerrada' ? (
        <div className="cartao linha" style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <StatusLinha status={c.status} />
          <button type="button" className="btn btn-borda btn-p" disabled={ocupado} onClick={() => escolherEtapa('enviada')}>Reabrir</button>
        </div>
      ) : (
        <div>
          <h2 className="rotulo" style={{ marginBottom: 7 }}>Etapa · toque para mudar</h2>
          <div className="etapas" role="group" aria-label="Etapa da candidatura">
            {ETAPAS.map((s) => (
              <button key={s} type="button" className={`etapa ${STATUS[s].ordem < STATUS[c.status].ordem ? 'passou' : ''}`}
                aria-current={c.status === s ? 'step' : undefined} disabled={ocupado} onClick={() => escolherEtapa(s)}>
                <Ponto tipo={STATUS[s].ponto} />{STATUS[s].rotulo}
              </button>
            ))}
            <button type="button" className="etapa" onClick={() => setPainel('encerrar')}><Ponto tipo="cinza" />Encerrar…</button>
          </div>
        </div>
      )}

      {c.proxima_acao && (
        <div className="proximo">
          <span className="k">PRÓXIMO PASSO</span>
          <strong style={{ fontSize: 18 }}>{c.proxima_acao}</strong>
          {c.proxima_data && <span>{dataCurta(c.proxima_data, true)}</span>}
          <div className="linha" style={{ marginTop: 7, flexWrap: 'wrap', gap: 7 }}>
            <button type="button" className="btn btn-p" style={{ background: 'var(--branco)', color: 'var(--preto)' }} disabled={ocupado}
              onClick={() => salvar({ proxima_acao: null, proxima_data: null }, `${c.proxima_acao}: feito`, null, 'tarefa', 'Próximo passo concluído')}>
              Feito
            </button>
            <button type="button" className="btn btn-texto" style={{ color: 'var(--branco)' }} onClick={abrirProximo}>Mudar</button>
            {c.proxima_data && (
              <button type="button" className="btn btn-texto" style={{ color: 'inherit', textDecoration: 'underline' }}
                onClick={() => { baixarEvento(c); api.registrarUso('baixou_evento') }}>
                <Icone.agenda />Pôr no calendário
              </button>
            )}
          </div>
        </div>
      )}

      <AlertaGolpe sinais={[...new Set([...meus.flatMap(sinaisDoAviso),...sinaisDeGolpe(c.link)])]} />

      {motivo && !c.proxima_acao &&<div className="motivo" style={{ background: 'var(--branco)', padding: '12px 14px' }}>{motivo}</div>}

      <div className="duas">
        {c.link &&<a className="btn btn-borda" href={c.link} target="_blank" rel="noopener noreferrer" onClick={() => api.registrarUso('abriu_link')}>Abrir vaga <Icone.externo /></a>}
        {!c.proxima_acao && <button type="button" className="btn btn-borda" onClick={abrirProximo}>Próximo passo</button>}
        <button type="button" className="btn btn-borda" onClick={() => { setNota(''); setPainel('nota') }}>Anotar</button>
      </div>

      <Preparacao c={c} aoMudar={async () => { await Promise.all([carregar(), recarregar()]) }} />

      {silencio && (
        <div className="cartao">
          <strong>Faz {diasDesde(c.ultimo_evento_em)} dias sem novidade.</strong>
          <span className="apoio">Um follow-up curto costuma ajudar. Se quiser, copie este texto e ajuste do seu jeito:</span>
          <p style={{ margin: 0, background: 'var(--palido)', borderRadius: 10, padding: '10px 12px', fontSize: 15 }}>{follow}</p>
          <div className="linha" style={{ flexWrap: 'wrap', gap: 7 }}>
            <button type="button" className="btn btn-borda btn-p"
              onClick={async () => {
                try { await navigator.clipboard.writeText(follow); setCopiado(true); api.registrarUso('copiou_followup') } catch { setCopiado(false) }
              }}>
              {copiado ? 'Copiado' : 'Copiar texto'}
            </button>
            <button type="button" className={`btn btn-p ${diasDesde(c.ultimo_evento_em) >= 30 ? 'btn-preto' : 'btn-texto'}`} disabled={ocupado}
              onClick={() => {
                const antes = { status: c.status, desfecho: c.desfecho }
                void salvar({ status: 'encerrada', desfecho: 'sem_retorno', proxima_acao: null, proxima_data: null }, 'Arquivada sem retorno').then(() => {
                  api.registrarUso('arquivou')
                  toast({
                    texto: 'Vaga arquivada em Encerradas',
                    desfazer: async () => {
                      await api.atualizarCandidatura(c.id, antes, { tipo: 'status', titulo: 'Voltou da lista de encerradas' })
                      await Promise.all([carregar(), recarregar()])
                    },
                  })
                })
              }}>
              Arquivar sem retorno
            </button>
          </div>
        </div>
      )}

      {meus.length > 0 && (
        <>
          <h2 className="rotulo">Avisos desta vaga</h2>
          {meus.map((a) => (
            <Link key={a.id} to="/avisos" className="cartao">
              <span className="linha"><Ponto tipo={a.lido ? 'anel' : 'preto'} /><strong className="cresce">{a.assunto ?? 'Aviso'}</strong><span className="apoio" style={{ fontSize: 13 }}>{dataCurta(a.recebido_em)}</span></span>
              {a.trecho && <span className="apoio">{a.trecho}</span>}
            </Link>
          ))}
        </>
      )}

      {c.notas && (
        <>
          <h2 className="rotulo">Suas anotações</h2>
          <div className="cartao" style={{ whiteSpace: 'pre-wrap' }}>{c.notas}</div>
        </>
      )}

      <h2 className="rotulo">Linha do tempo</h2>
      <div className="tempo">
        {eventos.map((e, i) => (
          <div key={e.id} className="tempo-item">
            <div className="tempo-trilho">
              <Ponto tipo={i === 0 ? 'cheio' : 'anel'} />
              {i < eventos.length - 1 && <div className="fio" />}
            </div>
            <div className="tempo-texto">
              <span className="linha" style={{ justifyContent: 'space-between', gap: 7 }}>
                <span className="t">{e.titulo}</span>
                <span className="d">{dataCurta(e.ocorrido_em)}</span>
              </span>
              {e.detalhe && <span className="d">{e.detalhe}</span>}
              {e.origem !== 'manual' && <span className="origem">{ORIGEM[e.origem] ?? e.origem}</span>}
            </div>
          </div>
        ))}
        {eventos.length === 0 && <p className="apoio" style={{ paddingBottom: 14 }}>Ainda sem eventos.</p>}
      </div>

      <button type="button" className="btn btn-texto" style={{ color: 'var(--cinza)', alignSelf: 'center' }} onClick={() => setPainel('apagar')}>
        Apagar esta candidatura
      </button>

      {painel === 'etapa' && (
        <Folha titulo="Em que etapa está?" aoFechar={fechar}>
          <div className="opcoes">
            {ETAPAS.map((s) => (
              <button key={s} type="button" className="opcao" aria-pressed={c.status === s} disabled={ocupado} onClick={() => escolherEtapa(s)}>
                <Ponto tipo={STATUS[s].ponto} />{STATUS[s].rotulo}
              </button>
            ))}
            <button type="button" className="opcao" onClick={() => setPainel('encerrar')}>
              <Ponto tipo="cinza" />Encerrar processo…
            </button>
          </div>
        </Folha>
      )}

      {painel === 'encerrar' && (
        <Folha titulo="Como terminou?" aoFechar={fechar}>
          <div className="opcoes">
            {(Object.keys(DESFECHOS) as Desfecho[]).map((d) => (
              <button key={d} type="button" className="opcao" disabled={ocupado}
                onClick={() => salvar({ status: 'encerrada', desfecho: d, proxima_acao: null, proxima_data: null }, 'Processo encerrado', DESFECHOS[d])}>
                {DESFECHOS[d]}
              </button>
            ))}
          </div>
          <p className="apoio">Recusa é recusa: não diz nada sobre o seu valor. A vaga sai da lista e fica em Encerradas.</p>
        </Folha>
      )}

      {painel === 'proximo' && (
        <Folha titulo="Próximo passo" aoFechar={fechar}>
          <form className="pilha" onSubmit={(e) => {
            e.preventDefault()
            if (!acao.trim()) return
            void salvar({ proxima_acao: acao.trim(), proxima_data: deLocal(quando) }, `Próximo passo: ${acao.trim()}`, quando ? dataCurta(deLocal(quando)!, true) : null, 'tarefa', 'Próximo passo salvo')
          }}>
            <div className="campo">
              <label htmlFor="acao">O que precisa acontecer</label>
              <input id="acao" className="entrada" value={acao} onChange={(e) => setAcao(e.target.value)} placeholder="Ex.: Entrevista com RH, enviar documentos" />
            </div>
            <div className="campo">
              <label htmlFor="quando">Quando</label>
              <input id="quando" className="entrada" type="datetime-local" value={quando} onChange={(e) => setQuando(e.target.value)} />
              <span className="dica">O Hig avisa no painel 3 dias antes.</span>
            </div>
            <button className="btn btn-azul btn-cheio" disabled={ocupado || !acao.trim()}>Salvar</button>
          </form>
        </Folha>
      )}

      {painel === 'nota' && (
        <Folha titulo="Anotar" aoFechar={fechar}>
          <form className="pilha" onSubmit={(e) => {
            e.preventDefault()
            if (!nota.trim()) return
            const junta = [c.notas, `${dataCurta(new Date().toISOString())}: ${nota.trim()}`].filter(Boolean).join('\n')
            void salvar({ notas: junta }, 'Anotação', nota.trim(), 'nota', 'Anotação salva')
          }}>
            <div className="campo">
              <label htmlFor="nota">Sua anotação</label>
              <textarea id="nota" className="entrada" value={nota} onChange={(e) => setNota(e.target.value)} placeholder="Faixa salarial, nome de quem entrevistou, perguntas que fizeram…" />
            </div>
            <button className="btn btn-azul btn-cheio" disabled={ocupado || !nota.trim()}>Salvar anotação</button>
          </form>
        </Folha>
      )}

      {painel === 'apagar' && (
        <Folha titulo="Apagar esta candidatura?" aoFechar={fechar}>
          <p className="apoio">A linha do tempo e as anotações somem junto. Não dá para desfazer.</p>
          <button type="button" className="btn btn-perigo btn-cheio" disabled={ocupado}
            onClick={async () => { setOcupado(true); await api.apagarCandidatura(c.id); await recarregar(); nav('/'); toast({ texto: 'Candidatura apagada' }) }}>
            Apagar
          </button>
        </Folha>
      )}

      {painel === 'editar' && (
        <Folha titulo="Editar dados da vaga" aoFechar={fechar}>
          <form className="pilha" onSubmit={(e) => {
            e.preventDefault()
            if (!edicao.cargo?.trim() || !edicao.empresa?.trim()) return
            void salvar({
              cargo: edicao.cargo.trim(), empresa: edicao.empresa.trim(), plataforma: edicao.plataforma,
              link: edicao.link?.trim() || null, local: edicao.local?.trim() || null, candidatou_em: edicao.candidatou_em || null,
            }, undefined, undefined, undefined, 'Dados atualizados')
          }}>
            <div className="campo"><label htmlFor="e-cargo">Cargo</label>
              <input id="e-cargo" className="entrada" value={edicao.cargo ?? ''} onChange={(e) => setEdicao({ ...edicao, cargo: e.target.value })} /></div>
            <div className="campo"><label htmlFor="e-emp">Empresa</label>
              <input id="e-emp" className="entrada" value={edicao.empresa ?? ''} onChange={(e) => setEdicao({ ...edicao, empresa: e.target.value })} /></div>
            <div className="duas">
              <div className="campo"><label htmlFor="e-plat">Plataforma</label>
                <select id="e-plat" className="entrada" value={edicao.plataforma} onChange={(e) => setEdicao({ ...edicao, plataforma: e.target.value as Plataforma })}>
                  {(Object.keys(PLATAFORMAS) as Plataforma[]).map((p) => <option key={p} value={p}>{PLATAFORMAS[p]}</option>)}
                </select></div>
              <div className="campo"><label htmlFor="e-data">Data da candidatura</label>
                <input id="e-data" className="entrada" type="date" value={edicao.candidatou_em ?? ''} onChange={(e) => setEdicao({ ...edicao, candidatou_em: e.target.value })} /></div>
            </div>
            <div className="campo"><label htmlFor="e-local">Local</label>
              <input id="e-local" className="entrada" value={edicao.local ?? ''} onChange={(e) => setEdicao({ ...edicao, local: e.target.value })} placeholder="Remoto, São Paulo…" /></div>
            <div className="campo"><label htmlFor="e-link">Link da vaga</label>
              <input id="e-link" className="entrada" inputMode="url" value={edicao.link ?? ''} onChange={(e) => setEdicao({ ...edicao, link: e.target.value })} /></div>
            <button className="btn btn-azul btn-cheio" disabled={ocupado}>Salvar</button>
          </form>
        </Folha>
      )}
    </main>
  )
}
