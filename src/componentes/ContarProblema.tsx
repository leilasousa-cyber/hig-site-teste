import { useState } from 'react'
import { useLocation } from 'react-router-dom'
import { api } from '../data/api'
import { Folha } from './base'
import { useToast } from './Toast'

const TELAS: Record<string, string> = { '/': 'Candidaturas', '/agenda': 'Agenda', '/avisos': 'Avisos', '/perfil': 'Você', '/nova': 'Adicionar' }

/** Relato de problema a qualquer momento. Vai para a equipe com a tela e o navegador, sem dados das candidaturas. */
export function ContarProblema({ className = 'btn btn-borda' }: { className?: string }) {
  const local = useLocation()
  const toast = useToast()
  const [aberto, setAberto] = useState(false)
  const [texto, setTexto] = useState('')
  const [enviando, setEnviando] = useState(false)
  const tela = local.pathname.startsWith('/vaga') ? 'Detalhe da vaga' : TELAS[local.pathname] ?? local.pathname

  return (
    <>
      <button type="button" className={className} onClick={() => setAberto(true)}>Contar um problema</button>
      {aberto && (
        <Folha titulo="Contar um problema" aoFechar={() => setAberto(false)}>
          <form className="pilha" onSubmit={async (e) => {
            e.preventDefault()
            if (texto.trim().length < 3) return
            setEnviando(true)
            try {
              await api.reportarProblema(texto.trim(), tela)
              setTexto(''); setAberto(false)
              toast({ texto: 'Recebido. Obrigado por avisar.' })
            } finally {
              setEnviando(false)
            }
          }}>
            <p className="apoio" style={{ margin: 0 }}>Algo travou, sumiu ou ficou confuso? Conte do seu jeito. A equipe recebe junto o nome da tela ({tela}) e o tipo de aparelho, nada das suas candidaturas.</p>
            <div className="campo">
              <label htmlFor="problema">O que aconteceu</label>
              <textarea id="problema" className="entrada" value={texto} maxLength={2000} onChange={(e) => setTexto(e.target.value)}
                placeholder="Ex.: toquei em Salvar e a vaga não apareceu na lista" />
            </div>
            <button className="btn btn-azul btn-cheio" disabled={enviando || texto.trim().length < 3}>{enviando ? 'Enviando…' : 'Enviar para a equipe'}</button>
          </form>
        </Folha>
      )}
    </>
  )
}
