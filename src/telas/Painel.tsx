import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Esqueleto, Icone, Logo, Monograma, StatusLinha, Trilha } from '../componentes/base'
import { PrimeirosPassos } from '../componentes/PrimeirosPassos'
import { useToast } from '../componentes/Toast'
import { api } from '../data/api'
import { avisosPorCandidatura, diasDesde, linhaDeApoio, motivoAguarda, PLATAFORMAS, STATUS } from '../data/dominio'
import { busca } from '../data/extras'
import type { Status } from '../data/tipos'
import { useDados } from '../estado'

type Filtro = 'todas' | 'analise' | 'entrevista' | 'salvas' | 'encerradas' | 'aguardam'
type Ordem = 'novidade' | 'etapa' | 'empresa' | 'data'
const FILTROS: { id: Exclude<Filtro, 'aguardam'>; rotulo: string; status?: Status[] }[] = [
  { id: 'todas', rotulo: 'Todas' },
  { id: 'analise', rotulo: 'Em análise', status: ['enviada', 'em_analise', 'teste', 'aguardando_retorno'] },
  { id: 'entrevista', rotulo: 'Entrevista', status: ['entrevista', 'proposta'] },
  { id: 'salvas', rotulo: 'Salvas', status: ['salva'] },
  { id: 'encerradas', rotulo: 'Encerradas', status: ['encerrada'] },
]
const ORIGEM: Record<string, string> = { email: 'E-mail', print: 'Print', link: 'Link', manual: '' }

function saudacao() {
  const h = new Date().getHours()
  return h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'
}

export function Painel() {
  const { perfil, candidaturas, avisos, erro, recarregar } = useDados()
  const toast = useToast()
  const [filtro, setFiltro] = useState<Filtro>('todas')
  const [termo, setTermo] = useState('')
  const [ordem, setOrdem] = useState<Ordem>('novidade')

  const lista = useMemo(() => {
    if (!candidaturas) return null
    const naoLidos = avisosPorCandidatura(avisos ?? [])
    return candidaturas.map((c) => ({ c, motivo: motivoAguarda(c, naoLidos.get(c.id) ?? 0) }))
  }, [candidaturas, avisos])

  if (erro) return <main className="tela"><div className="erro" role="alert">{erro}</div></main>

  const aguardam = lista?.filter((x) => x.motivo) ?? []
  const paradas = (lista ?? []).filter(({ c }) => ['enviada', 'em_analise', 'aguardando_retorno'].includes(c.status) && diasDesde(c.ultimo_evento_em) >= 30)

  async function arquivarParadas() {
    const antes = paradas.map(({ c }) => ({ id: c.id, status: c.status }))
    for (const { c } of paradas) {
      await api.atualizarCandidatura(c.id, { status: 'encerrada', desfecho: 'sem_retorno' }, { tipo: 'status', titulo: 'Arquivada sem retorno' })
    }
    api.registrarUso('arquivou')
    await recarregar()
    toast({
      texto: antes.length === 1 ? '1 vaga arquivada' : `${antes.length} vagas arquivadas`,
      desfazer: async () => {
        for (const a of antes) await api.atualizarCandidatura(a.id, { status: a.status, desfecho: null }, { tipo: 'status', titulo: 'Voltou da lista de encerradas' })
        await recarregar()
      },
    })
  }
  const ativas = lista?.filter(({ c }) => c.status !== 'encerrada' && c.status !== 'salva').length ?? 0
  const emEntrevista = lista?.filter(({ c }) => ['entrevista', 'aguardando_retorno', 'proposta'].includes(c.status)).length ?? 0
  const f = FILTROS.find((x) => x.id === filtro)
  const visiveis = (lista ?? [])
    .filter(({ c, motivo }) => {
      if (!busca(c, termo)) return false
      if (filtro === 'aguardam') return !!motivo
      if (filtro === 'todas') return c.status !== 'encerrada'
      return f?.status?.includes(c.status)
    })
    .sort((a, b) => {
      if (ordem === 'etapa') return STATUS[b.c.status].ordem - STATUS[a.c.status].ordem
      if (ordem === 'empresa') return a.c.empresa.localeCompare(b.c.empresa, 'pt-BR')
      if (ordem === 'data') return (b.c.candidatou_em ?? '').localeCompare(a.c.candidatou_em ?? '')
      return Number(!!b.motivo) - Number(!!a.motivo) || b.c.ultimo_evento_em.localeCompare(a.c.ultimo_evento_em)
    })

  return (
    <main className="tela">
      <div className="topo">
        <span className="so-celular"><Logo altura={35} /></span>
        <span className="apoio">{saudacao()}{perfil?.nome ? `, ${perfil.nome.split(' ')[0]}` : ''}</span>
      </div>
      <h1 className="titulo">Suas candidaturas</h1>

      <PrimeirosPassos />

      <div className="resumo">
        <button type="button" aria-pressed={filtro === 'todas'} onClick={() => setFiltro('todas')}><b>{lista ? ativas : '–'}</b><span>em andamento</span></button>
        <button type="button" aria-pressed={filtro === 'entrevista'} onClick={() => setFiltro('entrevista')}><b>{lista ? emEntrevista : '–'}</b><span>em entrevista</span></button>
        <button type="button" className={aguardam.length ? 'quente' : ''} aria-pressed={filtro === 'aguardam'} onClick={() => setFiltro(filtro === 'aguardam' ? 'todas' : 'aguardam')}>
          <b>{lista ? aguardam.length : '–'}</b><span>{aguardam.length === 1 ? 'aguarda você' : 'aguardam você'}</span>
        </button>
      </div>

      {paradas.length > 0 && (
        <div className="cartao linha" style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' }}>
          <span style={{ fontSize: 15 }}>
            {paradas.length === 1 ? '1 vaga está' : `${paradas.length} vagas estão`} sem resposta há mais de 30 dias.
          </span>
          <button type="button" className="btn btn-preto btn-p" onClick={arquivarParadas}>Arquivar {paradas.length === 1 ? 'ela' : 'todas'}</button>
        </div>
      )}

      <div className="busca">
        <Icone.busca />
        <label htmlFor="busca" className="so-leitor">Buscar candidatura</label>
        <input id="busca" className="entrada" type="search" placeholder="Buscar cargo ou empresa" value={termo} onChange={(e) => setTermo(e.target.value)} />
      </div>

      <div className="chips" role="group" aria-label="Filtrar candidaturas">
        {FILTROS.map((x) => (
          <button key={x.id} type="button" className="chip" aria-pressed={filtro === x.id} onClick={() => setFiltro(x.id)}>{x.rotulo}</button>
        ))}
      </div>

      <div className="barra-lista">
        <span className="apoio" style={{ fontSize: 14 }} aria-live="polite">
          {lista ? `${visiveis.length} ${visiveis.length === 1 ? 'candidatura' : 'candidaturas'}${filtro === 'aguardam' ? ' que aguardam você' : ''}` : ''}
        </span>
        <label className="ordem">
          Ordem:{' '}
          <select value={ordem} onChange={(e) => setOrdem(e.target.value as Ordem)}>
            <option value="novidade">Novidades</option>
            <option value="etapa">Etapa</option>
            <option value="data">Data</option>
            <option value="empresa">Empresa</option>
          </select>
        </label>
      </div>

      {!lista ? <Esqueleto /> : visiveis.length === 0 ? (
        <div className="vazio">
          {candidaturas!.length === 0 ? (
            <>
              <strong style={{ color: 'var(--preto)', fontSize: 18 }}>Nenhuma candidatura ainda.</strong>
              <span>Cole o link de uma vaga, digite os dados ou mande um print da sua lista de candidaturas.</span>
              <Link to="/nova" className="btn btn-azul">Adicionar a primeira</Link>
            </>
          ) : termo ? (
            <span>Nada encontrado para "{termo}".</span>
          ) : (
            <span>Nada neste filtro por enquanto.</span>
          )}
        </div>
      ) : (
        <ul className="pilha lista-cartoes" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
          {visiveis.map(({ c, motivo }) => (
            <li key={c.id}>
              <Link to={`/vaga/${c.id}`} className={`cartao ${motivo ? 'destaque' : ''}`} style={{ height: '100%' }}>
                <span className="topo-cartao">
                  <Monograma nome={c.empresa} />
                  <span className="cresce" style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                    <h3>{c.cargo}</h3>
                    <span className="emp">{c.empresa} · {PLATAFORMAS[c.plataforma]}</span>
                  </span>
                </span>
                <StatusLinha status={c.status} />
                <Trilha status={c.status} />
                <span className="rodape">
                  <span>{linhaDeApoio(c)}</span>
                  {ORIGEM[c.origem] && <span className="etiqueta">{ORIGEM[c.origem]}</span>}
                </span>
                {motivo && <span className="motivo">{motivo}</span>}
              </Link>
            </li>
          ))}
        </ul>
      )}

      <Link to="/nova" className="fab" aria-label="Adicionar candidatura"><Icone.mais /></Link>
    </main>
  )
}
