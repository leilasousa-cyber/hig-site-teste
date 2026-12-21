import { useEffect, useState } from 'react'
import { api } from '../data/api'
import { diasDesde, semanaISO } from '../data/dominio'
import { useDados } from '../estado'
import { Folha } from './base'

const ADIADA = 'hig-pergunta-adiada'

/** Uma pergunta por semana, a partir do 3º dia de uso. "Agora não" adia até o dia seguinte. */
export function PerguntaSemanal() {
  const { perfil } = useDados()
  const [pergunta, setPergunta] = useState<string | null>(null)
  const [nota, setNota] = useState<number | null>(null)
  const [texto, setTexto] = useState('')
  const [enviado, setEnviado] = useState(false)
  const semana = semanaISO()

  useEffect(() => {
    if (!perfil?.aceitou_termos_em || diasDesde(perfil.aceitou_termos_em) < 3) return
    let adiada: string | null = null
    try { adiada = localStorage.getItem(ADIADA) } catch { /* sem armazenamento */ }
    if (adiada === new Date().toISOString().slice(0, 10)) return
    let vivo = true
    void (async () => {
      const ja = await api.respostaDaSemana(semana)
      if (ja || !vivo) return
      const p = await api.perguntaDaSemana(semana)
      if (vivo) setPergunta(p)
    })()
    return () => { vivo = false }
  }, [perfil, semana])

  if (!pergunta) return null

  const fechar = () => {
    if (!enviado) {
      try { localStorage.setItem(ADIADA, new Date().toISOString().slice(0, 10)) } catch { /* ok */ }
    }
    setPergunta(null)
  }

  return (
    <Folha titulo="Pergunta da semana" aoFechar={fechar}>
      {enviado ? (
        <>
          <p style={{ margin: 0 }}>Valeu. A equipe lê cada resposta.</p>
          <button type="button" className="btn btn-azul btn-cheio" onClick={() => setPergunta(null)}>Voltar</button>
        </>
      ) : (
        <form className="pilha" onSubmit={async (e) => {
          e.preventDefault()
          if (nota === null) return
          await api.responderSemana({ semana, pergunta, nota, texto: texto.trim() || null })
          setEnviado(true)
        }}>
          <p style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>{pergunta}</p>
          <div className="notas" role="group" aria-label="Nota de 1 a 5">
            {[1, 2, 3, 4, 5].map((n) => (
              <button key={n} type="button" aria-pressed={nota === n} aria-label={`${n} de 5`} onClick={() => setNota(n)}>{n}</button>
            ))}
          </div>
          <div className="linha apoio" style={{ justifyContent: 'space-between', fontSize: 13, marginTop: -7 }}><span>Nada</span><span>Muito</span></div>
          <div className="campo">
            <label htmlFor="pq">Quer contar mais? <span className="dica">(opcional)</span></label>
            <textarea id="pq" className="entrada" value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="O que ajudou, o que atrapalhou, o que faltou…" />
          </div>
          <button className="btn btn-azul btn-cheio" disabled={nota === null}>Enviar</button>
          <button type="button" className="btn btn-texto" onClick={fechar}>Agora não</button>
        </form>
      )}
    </Folha>
  )
}
