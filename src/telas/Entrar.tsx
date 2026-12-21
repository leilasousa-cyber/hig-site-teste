import { useState, type FormEvent } from 'react'
import { Logo } from '../componentes/base'
import { api } from '../data/api'

export function Entrar() {
  const [email, setEmail] = useState('')
  const [estado, setEstado] = useState<'livre' | 'enviando' | 'enviado'>('livre')
  const [erro, setErro] = useState<string | null>(null)

  async function enviar(e: FormEvent) {
    e.preventDefault()
    setErro(null)
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      setErro('Confira o e-mail: parece que falta alguma parte.')
      return
    }
    setEstado('enviando')
    try {
      await api.entrar(email)
      setEstado(api.modo === 'demo' ? 'livre' : 'enviado')
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Não deu para enviar agora. Tente de novo.')
      setEstado('livre')
    }
  }

  return (
    <main className="tela sem-nav">
      <div className="marca-entrar">
        <Logo altura={63} />
        <div className="pilha">
          <h1 className="titulo-g">Suas candidaturas, em uma tela.</h1>
          <p className="apoio">Este é o teste dos 100 primeiros. Entre com o mesmo e-mail que você usou na lista de espera.</p>
        </div>

        {estado === 'enviado' ? (
          <div className="pilha" role="status">
            <div className="ok">
              Mandamos um link para <strong>{email.trim().toLowerCase()}</strong>. Abra o e-mail neste aparelho e toque no link para entrar.
            </div>
            <p className="apoio">Não chegou em 2 minutos? Olhe o spam ou a aba Promoções.</p>
            <button type="button" className="btn btn-borda" onClick={() => setEstado('livre')}>Usar outro e-mail</button>
          </div>
        ) : (
          <form className="pilha" onSubmit={enviar} noValidate>
            <div className="campo">
              <label htmlFor="email">Seu e-mail</label>
              <input
                id="email" className="entrada" type="email" inputMode="email" autoComplete="email"
                placeholder="voce@email.com" value={email} onChange={(e) => setEmail(e.target.value)} required
              />
              <span className="dica">Sem senha: você recebe um link para entrar.</span>
            </div>
            {erro && <div className="erro" role="alert">{erro}</div>}
            <button className="btn btn-azul btn-cheio" disabled={estado === 'enviando'}>
              {estado === 'enviando' ? 'Enviando…' : api.modo === 'demo' ? 'Entrar na demonstração' : 'Receber link de acesso'}
            </button>
          </form>
        )}
      </div>
    </main>
  )
}
