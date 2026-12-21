import { Link } from 'react-router-dom'
import { Esqueleto, Icone } from '../componentes/base'
import { api } from '../data/api'
import { dataCurta, PLATAFORMAS } from '../data/dominio'
import { agenda, baixarEvento, grupoDoDia } from '../data/extras'
import { useDados } from '../estado'

const SEMANA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']

/** Próximos passos com data: entrevistas, testes, prazos. */
export function Agenda() {
  const { candidaturas } = useDados()
  if (!candidaturas) return <main className="tela"><h1 className="titulo">Agenda</h1><Esqueleto /></main>

  const itens = agenda(candidaturas)
  const grupos = new Map<string, typeof itens>()
  for (const it of itens) {
    const g = grupoDoDia(it.dias)
    grupos.set(g, [...(grupos.get(g) ?? []), it])
  }
  const semData = candidaturas.filter((c) => c.proxima_acao && !c.proxima_data && c.status !== 'encerrada')

  return (
    <main className="tela">
      <h1 className="titulo">Agenda</h1>
      <p className="apoio">Entrevistas, testes e prazos das suas candidaturas, na ordem em que chegam.</p>

      {itens.length === 0 && semData.length === 0 ? (
        <div className="vazio">
          <strong style={{ color: 'var(--preto)', fontSize: 18 }}>Nada marcado por enquanto.</strong>
          <span>Quando uma vaga tiver entrevista, teste ou prazo, marque o próximo passo na vaga e ele aparece aqui.</span>
          <Link to="/" className="btn btn-borda">Ver candidaturas</Link>
        </div>
      ) : (
        <>
          {[...grupos.entries()].map(([grupo, lista]) => (
            <section key={grupo} className="dia-grupo" aria-label={grupo}>
              <h2 className="rotulo" style={grupo === 'Passou do prazo' ? { color: 'var(--perigo)' } : undefined}>{grupo}</h2>
              {lista.map(({ c, dias }) => {
                const d = new Date(c.proxima_data!)
                return (
                  <div key={c.id} className={`agenda-item ${dias < 0 ? 'atrasado' : ''}`}>
                    <div className="agenda-data" aria-hidden="true"><span>{SEMANA[d.getDay()]}</span><b>{d.getDate()}</b></div>
                    <div className="cresce pilha" style={{ gap: 4 }}>
                      <Link to={`/vaga/${c.id}`} style={{ color: 'var(--preto)', textDecoration: 'none', fontWeight: 800, fontSize: 17 }}>{c.proxima_acao ?? 'Próximo passo'}</Link>
                      <span className="apoio" style={{ fontSize: 14 }}>{c.cargo} · {c.empresa} · {PLATAFORMAS[c.plataforma]}</span>
                      <span style={{ fontSize: 14 }}>{dataCurta(c.proxima_data!, true)}</span>
                      <button type="button" className="btn btn-texto btn-p" style={{ alignSelf: 'flex-start', padding: 0 }}
                        onClick={() => { baixarEvento(c); api.registrarUso('baixou_evento') }}>
                        <Icone.agenda />Adicionar ao meu calendário
                      </button>
                    </div>
                  </div>
                )
              })}
            </section>
          ))}
          {semData.length > 0 && (
            <section className="dia-grupo">
              <h2 className="rotulo">Sem data marcada</h2>
              {semData.map((c) => (
                <Link key={c.id} to={`/vaga/${c.id}`} className="cartao">
                  <strong>{c.proxima_acao}</strong>
                  <span className="apoio" style={{ fontSize: 14 }}>{c.cargo} · {c.empresa}</span>
                </Link>
              ))}
            </section>
          )}
        </>
      )}
    </main>
  )
}
