import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Carregando, Icone } from '../componentes/base'
import { api } from '../data/api'
import { dataCurta, PLATAFORMAS, STATUS } from '../data/dominio'
import type { Metricas as M, Status } from '../data/tipos'

const USO: Record<string, string> = {
  abriu: 'Aberturas do site', aceitou_termos: 'Aceites do teste', criou_candidatura: 'Candidaturas criadas',
  mudou_status: 'Mudanças de etapa', enviou_print: 'Prints enviados', leu_aviso: 'Avisos lidos',
  abriu_link: 'Vagas abertas pelo link', copiou_endereco: 'Endereços copiados', copiou_filtro: 'Filtros copiados',
  copiou_followup: 'Follow-ups copiados', respondeu_semana: 'Respostas da semana',
  relatou_problema: 'Problemas relatados', marcou_preparo: 'Itens de preparação marcados', arquivou: 'Arquivamentos', copiou_agradecimento: 'Agradecimentos copiados',
  ligou_lembretes: 'Ligaram lembretes', desligou_lembretes: 'Desligaram lembretes',
  baixou_evento: 'Eventos levados ao calendário', baixou_planilha: 'Planilhas baixadas', aviso_recebido: 'Avisos recebidos', print_lido: 'Prints lidos pela IA',
}
const ORIGEM: Record<string, string> = { manual: 'Digitada', link: 'Link colado', email: 'E-mail encaminhado', print: 'Print' }

/** Só a equipe (tabela admins) acessa. Mostra números somados, nunca o conteúdo das candidaturas. */
export function Metricas() {
  const [m, setM] = useState<M | null>(null)
  const [erro, setErro] = useState<string | null>(null)

  useEffect(() => {
    api.metricas().then(setM).catch((e) => setErro(e instanceof Error ? e.message : 'Sem acesso.'))
  }, [])

  if (erro) return <main className="tela"><Link to="/perfil" className="voltar"><Icone.voltar />Perfil</Link><div className="erro" role="alert">{erro}</div></main>
  if (!m) return <main className="tela"><Carregando /></main>

  const maxDia = Math.max(1, ...m.ativos_por_dia.map((d) => d.pessoas))
  const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : '—')

  return (
    <main className="tela">
      <Link to="/perfil" className="voltar"><Icone.voltar />Perfil</Link>
      <h1 className="titulo">Métricas do teste</h1>
      {api.modo === 'demo' && <p className="apoio">Na demonstração, estes números são de exemplo.</p>}

      <div className="numeros">
        <div className="numero"><b>{m.entraram}<small style={{ fontSize: 16, color: 'var(--cinza)' }}>/{m.convidados}</small></b><span>entraram ({pct(m.entraram, m.convidados)})</span></div>
        <div className="numero"><b>{m.ativos_7d}</b><span>ativas nos últimos 7 dias</span></div>
        <div className="numero"><b>{m.ativos_hoje}</b><span>ativas hoje</span></div>
        <div className="numero"><b>{m.candidaturas}</b><span>candidaturas ({m.media_por_pessoa != null ? Number(m.media_por_pessoa).toLocaleString('pt-BR') : '—'} por pessoa)</span></div>
        <div className="numero"><b>{m.pessoas_com_encaminhamento}</b><span>com e-mail encaminhado ({pct(m.pessoas_com_encaminhamento, m.entraram)})</span></div>
        <div className="numero"><b>{m.avisos_recebidos}</b><span>avisos recebidos</span></div>
      </div>

      <div className="numeros">
        <div className="numero"><b>{m.lembretes_enviados ?? 0}</b><span>lembretes enviados ({m.lembretes_desligados ?? 0} desligaram)</span></div>
        <div className="numero"><b>{m.avisos_com_alerta ?? 0}</b><span>avisos com sinal de golpe</span></div>
      </div>

      <h2 className="rotulo">Problemas relatados ({m.problemas?.length ?? 0})</h2>
      {m.problemas?.length ? (
        <ul className="pilha" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
          {m.problemas.map((p, i) => (
            <li key={i} className="cartao">
              <span className="apoio" style={{ fontSize: 13 }}>{dataCurta(p.quando, true)} · {p.tela ?? 'tela não informada'}</span>
              <span>{p.texto}</span>
              {p.navegador && <span className="apoio" style={{ fontSize: 12 }}>{p.navegador}</span>}
            </li>
          ))}
        </ul>
      ) : <p className="apoio">Nenhum problema relatado até agora.</p>}

      <h2 className="rotulo">Pessoas ativas por dia</h2>
      <div className="barras" role="img" aria-label={`Pessoas ativas por dia, máximo de ${maxDia}`}>
        {m.ativos_por_dia.map((d) => <div key={d.dia} title={`${dataCurta(d.dia + 'T12:00:00')}: ${d.pessoas}`} style={{ height: `${(d.pessoas / maxDia) * 100}%` }} />)}
      </div>

      <h2 className="rotulo">De onde vieram as candidaturas</h2>
      <table className="tabela"><tbody>
        {Object.entries(m.candidaturas_por_origem).map(([k, v]) => <tr key={k}><td>{ORIGEM[k] ?? k}</td><td>{v}</td></tr>)}
      </tbody></table>

      <h2 className="rotulo">Etapas</h2>
      <table className="tabela"><tbody>
        {Object.entries(m.candidaturas_por_status).map(([k, v]) => <tr key={k}><td>{STATUS[k as Status]?.rotulo ?? k}</td><td>{v}</td></tr>)}
      </tbody></table>

      <h2 className="rotulo">O que as pessoas fazem</h2>
      <table className="tabela"><tbody>
        {Object.entries(m.uso_por_tipo).sort((a, b) => b[1] - a[1]).map(([k, v]) => <tr key={k}><td>{USO[k] ?? k}</td><td>{v}</td></tr>)}
      </tbody></table>

      <h2 className="rotulo">Pergunta da semana</h2>
      <table className="tabela"><tbody>
        {m.respostas_semanais.map((r) => <tr key={r.semana}><td>{r.semana} · {r.respostas} respostas</td><td>{Number(r.nota_media).toLocaleString('pt-BR')}/5</td></tr>)}
      </tbody></table>
      {m.comentarios_semanais.length > 0 && (
        <ul className="pilha" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
          {m.comentarios_semanais.map((c, i) => (
            <li key={i} className="cartao"><span className="apoio" style={{ fontSize: 13 }}>{c.semana} · nota {c.nota ?? '—'}</span><span>{c.texto}</span></li>
          ))}
        </ul>
      )}
      <p className="apoio" style={{ fontSize: 13 }}>Plataformas acompanhadas: {Object.values(PLATAFORMAS).join(', ')}.</p>
    </main>
  )
}
