import { useState } from 'react'
import { api } from '../data/api'
import { diasDesde } from '../data/dominio'
import type { Candidatura } from '../data/tipos'
import { Icone } from './base'
import { useToast } from './Toast'

const ITENS: [string, string][] = [
  ['vaga', 'Reler a descrição da vaga e marcar o que você já fez de parecido'],
  ['empresa', 'Pesquisar a empresa: site, LinkedIn e notícias recentes'],
  ['exemplos', 'Separar 3 exemplos do seu trabalho: a situação, o que você fez e o resultado'],
  ['apresentacao', 'Ensaiar uma apresentação de 1 minuto sobre você'],
  ['perguntas', 'Anotar 2 perguntas para fazer no fim'],
  ['salario', 'Pensar numa faixa salarial, caso perguntem'],
  ['logistica', 'Testar câmera e link, ou ver o trajeto se for presencial'],
]

/** Roteiro de preparação (etapa Entrevista) e agradecimento (logo depois). */
export function Preparacao({ c, aoMudar }: { c: Candidatura; aoMudar: () => Promise<void> }) {
  const toast = useToast()
  const feitos = new Set(c.preparo?.feitos ?? [])
  const [notas, setNotas] = useState(c.preparo?.notas ?? '')
  const [copiado, setCopiado] = useState(false)

  async function guardar(preparo: NonNullable<Candidatura['preparo']>) {
    await api.atualizarCandidatura(c.id, { preparo })
    await aoMudar()
  }

  if (c.status === 'aguardando_retorno') {
    if (diasDesde(c.ultimo_evento_em) > 3) return null
    const texto = `Olá! Agradeço a conversa sobre a vaga de ${c.cargo}. Gostei de conhecer mais sobre a ${c.empresa} e sigo com muito interesse. Fico à disposição para o que precisarem.`
    return (
      <section className="cartao" aria-labelledby="agradecer">
        <h2 id="agradecer" style={{ margin: 0, fontSize: 18 }}>Mandar um agradecimento?</h2>
        <span className="apoio">Uma mensagem curta até um dia depois da entrevista ajuda a lembrarem de você. Ajuste do seu jeito:</span>
        <p style={{ margin: 0, background: 'var(--palido)', borderRadius: 10, padding: '10px 12px', fontSize: 15 }}>{texto}</p>
        <button type="button" className="btn btn-borda btn-p" style={{ alignSelf: 'flex-start' }} onClick={async () => {
          try { await navigator.clipboard.writeText(texto); setCopiado(true); api.registrarUso('copiou_agradecimento') } catch { setCopiado(false) }
        }}>{copiado ? 'Copiado' : 'Copiar texto'}</button>
      </section>
    )
  }

  if (c.status !== 'entrevista') return null
  const total = ITENS.length
  const n = ITENS.filter(([k]) => feitos.has(k)).length

  return (
    <section className="cartao" style={{ gap: 12 }} aria-labelledby="preparo">
      <div className="linha" style={{ justifyContent: 'space-between' }}>
        <h2 id="preparo" style={{ margin: 0, fontSize: 18 }}>Preparação para a entrevista</h2>
        <span className="etiqueta">{n}/{total}</span>
      </div>
      <div className="trilha" aria-hidden="true">
        <span className="seg feito" style={{ flex: n || 0.001 }} /><span className="seg" style={{ flex: total - n || 0.001 }} />
      </div>
      {ITENS.map(([k, texto]) => (
        <label key={k} className="linha" style={{ alignItems: 'flex-start', cursor: 'pointer', minHeight: 32 }}>
          <input type="checkbox" checked={feitos.has(k)} style={{ width: 22, height: 22, accentColor: 'var(--azul)', flex: 'none', marginTop: 1 }}
            onChange={(e) => {
              const novo = new Set(feitos)
              if (e.target.checked) { novo.add(k) } else { novo.delete(k) }
              void guardar({ ...c.preparo, feitos: [...novo] })
              if (e.target.checked) api.registrarUso('marcou_preparo')
              if (novo.size === total) toast({ texto: 'Tudo pronto. Boa entrevista!' })
            }} />
          <span style={{ fontSize: 15, textDecoration: feitos.has(k) ? 'line-through' : undefined, color: feitos.has(k) ? 'var(--cinza)' : undefined }}>{texto}</span>
        </label>
      ))}
      <div className="campo">
        <label htmlFor="notas-entrevista">Anotações para a entrevista</label>
        <textarea id="notas-entrevista" className="entrada" value={notas} onChange={(e) => setNotas(e.target.value)}
          onBlur={() => notas !== (c.preparo?.notas ?? '') && void guardar({ ...c.preparo, notas })}
          placeholder="Exemplos que você quer contar, nomes de quem vai entrevistar, perguntas…" />
      </div>
      <button type="button" className="btn btn-preto" onClick={async () => {
        await api.atualizarCandidatura(c.id, { status: 'aguardando_retorno', proxima_acao: null, proxima_data: null },
          { tipo: 'status', titulo: 'Entrevista realizada', detalhe: null })
        await aoMudar()
        toast({ texto: 'Entrevista registrada. Agora é aguardar o retorno.' })
      }}><Icone.check />Já fiz a entrevista</button>
    </section>
  )
}
