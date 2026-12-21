import { useState, type FormEvent } from 'react'
import { Logo } from '../componentes/base'
import { api } from '../data/api'
import { useDados } from '../estado'

/** Primeiro acesso: nome e aceite das regras do teste. */
export function BoasVindas() {
  const { perfil, recarregar } = useDados()
  const [nome, setNome] = useState(perfil?.nome ?? '')
  const [aceite, setAceite] = useState(false)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  async function seguir(e: FormEvent) {
    e.preventDefault()
    if (!nome.trim()) return setErro('Como a gente te chama?')
    if (!aceite) return setErro('Para seguir, confirme que leu como o teste funciona.')
    setSalvando(true)
    try {
      await api.aceitarTermos(nome.trim())
      api.registrarUso('aceitou_termos')
      await recarregar()
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Não deu para salvar agora.')
      setSalvando(false)
    }
  }

  return (
    <main className="tela sem-nav">
      <Logo altura={49} />
      <div className="pilha">
        <h1 className="titulo">Que bom ter você aqui.</h1>
        <p className="apoio">Antes de começar, o combinado deste teste, em poucas linhas.</p>
      </div>

      <div className="cartao">
        <ul className="passos">
          <li>O teste dura um mês. O Hig ainda não foi lançado: algumas partes podem mudar ou falhar, e a gente conta com você para dizer o que acontece.</li>
          <li>Só você vê suas candidaturas. A equipe vê apenas números somados, como quantas pessoas usaram o site no dia.</li>
          <li>Se você encaminhar e-mails das plataformas, guardamos só o remetente, o assunto e um trecho curto. O resto do e-mail não fica salvo.</li>
          <li>Uma vez por semana aparece uma pergunta rápida. A sua resposta a equipe lê.</li>
          <li>Você pode apagar sua conta e todos os seus dados a qualquer momento, em Perfil.</li>
        </ul>
      </div>

      <form className="pilha" onSubmit={seguir} noValidate>
        <div className="campo">
          <label htmlFor="nome">Como a gente te chama?</label>
          <input id="nome" className="entrada" autoComplete="given-name" value={nome} onChange={(e) => setNome(e.target.value)} />
        </div>
        <label className="linha" style={{ alignItems: 'flex-start', cursor: 'pointer' }}>
          <input type="checkbox" checked={aceite} onChange={(e) => setAceite(e.target.checked)} style={{ width: 24, height: 24, accentColor: 'var(--azul)', flex: 'none', marginTop: 1 }} />
          <span style={{ fontSize: 15 }}>Li e concordo com o combinado do teste.</span>
        </label>
        {erro && <div className="erro" role="alert">{erro}</div>}
        <button className="btn btn-azul btn-cheio" disabled={salvando}>{salvando ? 'Salvando…' : 'Começar'}</button>
      </form>
    </main>
  )
}
