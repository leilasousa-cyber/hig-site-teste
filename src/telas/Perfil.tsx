import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Carregando, Folha, Icone } from '../componentes/base'
import { marcarPasso, PASSO } from '../componentes/PrimeirosPassos'
import { api } from '../data/api'
import { ContarProblema } from '../componentes/ContarProblema'
import { baixarPlanilha, itensDoLembrete, resumoPessoal } from '../data/extras'
import { aplicarTema, lerTema, type Tema } from '../tema'
import { useDados } from '../estado'

const REMETENTES = 'from:(gupy.io OR linkedin.com OR indeed.com OR vagas.com.br OR catho.com.br OR infojobs.com.br)'

export function Perfil() {
  const { perfil, candidaturas, avisos, recarregar } = useDados()
  const [previa, setPrevia] = useState(false)
  const [tema, setTema] = useState<Tema>(lerTema)
  const [admin, setAdmin] = useState(false)
  const [copiado, setCopiado] = useState<string | null>(null)
  const [apagar, setApagar] = useState(false)
  const [ocupado, setOcupado] = useState(false)

  useEffect(() => { void api.ehAdmin().then(setAdmin) }, [])
  useEffect(() => {
    if (window.location.hash === '#encaminhar') document.getElementById('encaminhar')?.scrollIntoView()
  }, [perfil])

  if (!perfil) return <main className="tela"><Carregando /></main>
  const endereco = `${perfil.token_encaminhamento}@${api.dominioEntrada}`
  const r = resumoPessoal(candidaturas ?? [])
  const itensLembrete = itensDoLembrete(candidaturas ?? [], (avisos ?? []).filter((a) => !a.lido).length)
  const maxPlat = Math.max(1, ...r.porPlataforma.map(([, n]) => n))

  async function copiar(texto: string, qual: string) {
    try {
      await navigator.clipboard.writeText(texto)
      marcarPasso(PASSO.email)
      setCopiado(qual)
      api.registrarUso(qual === 'endereco' ? 'copiou_endereco' : 'copiou_filtro')
      setTimeout(() => setCopiado(null), 2500)
    } catch {
      setCopiado(null)
    }
  }

  return (
    <main className="tela">
      <h1 className="titulo">Você</h1>
      <div className="cartao">
        <strong style={{ fontSize: 18 }}>{perfil.nome || 'Você'}</strong>
        <span className="apoio">{perfil.email}</span>
      </div>

      <h2 className="rotulo">Sua busca em números</h2>
      <div className="resumo">
        <div><b>{r.doMes}</b><span>candidaturas neste mês</span></div>
        <div><b>{r.taxaResposta === null ? '–' : `${r.taxaResposta}%`}</b><span>tiveram resposta</span></div>
        <div><b>{r.entrevistas}</b><span>chegaram à entrevista</span></div>
      </div>
      {r.porPlataforma.length > 0 && (
        <div className="hbarras" role="img" aria-label={`Candidaturas por plataforma: ${r.porPlataforma.map(([p, n]) => `${p} ${n}`).join(', ')}`}>
          {r.porPlataforma.map(([p, n]) => (
            <div key={p} className="hbarra"><span>{p}</span><span className="t"><i style={{ width: `${(n / maxPlat) * 100}%` }} /></span><b>{n}</b></div>
          ))}
        </div>
      )}
      <p className="apoio" style={{ fontSize: 13 }}>"Tiveram resposta" conta as vagas que passaram de Enviada ou que a empresa encerrou com retorno. Silêncio também é parte do processo, e não diz nada sobre você.</p>
      <button type="button" className="btn btn-borda" disabled={!candidaturas?.length}
        onClick={() => { baixarPlanilha(candidaturas ?? []); api.registrarUso('baixou_planilha') }}>
        <Icone.baixar />Baixar minhas candidaturas (planilha)
      </button>

      <h2 className="rotulo" id="encaminhar">Encaminhar e-mails das plataformas</h2>
      <div className="cartao" style={{ gap: 14 }}>
        <span>Encaminhe os e-mails de Gupy, LinkedIn, Indeed, Vagas.com, Catho e InfoJobs para o seu endereço do Hig. Cada aviso entra na linha do tempo da vaga certa.</span>
        <div className="caixa-codigo" aria-label="Seu endereço de encaminhamento">{endereco}</div>
        <button type="button" className="btn btn-azul" onClick={() => copiar(endereco, 'endereco')}>{copiado === 'endereco' ? 'Endereço copiado' : 'Copiar endereço'}</button>

        <details>
          <summary style={{ fontWeight: 800, cursor: 'pointer', minHeight: 44, display: 'flex', alignItems: 'center' }}>No Gmail (pelo computador)</summary>
          <ol className="passos" style={{ marginTop: 7 }}>
            <li>Engrenagem › Ver todas as configurações › Encaminhamento e POP/IMAP › Adicionar um endereço de encaminhamento. Cole o endereço acima.</li>
            <li>O Gmail manda um código de confirmação para esse endereço. Ele aparece aqui em <Link to="/avisos">Avisos</Link> em até um minuto. Copie o código e confirme no Gmail.</li>
            <li>Na busca do Gmail, cole o filtro abaixo, toque em Criar filtro e marque Encaminhar para o seu endereço do Hig.</li>
          </ol>
          <div className="caixa-codigo" style={{ marginTop: 7 }}>{REMETENTES}</div>
          <button type="button" className="btn btn-borda btn-p" style={{ marginTop: 7 }} onClick={() => copiar(REMETENTES, 'filtro')}>{copiado === 'filtro' ? 'Filtro copiado' : 'Copiar filtro'}</button>
        </details>
        <details>
          <summary style={{ fontWeight: 800, cursor: 'pointer', minHeight: 44, display: 'flex', alignItems: 'center' }}>No Outlook ou Hotmail</summary>
          <ol className="passos" style={{ marginTop: 7 }}>
            <li>Configurações › Email › Regras › Adicionar nova regra.</li>
            <li>Condição: De contém <em>gupy.io</em>, <em>linkedin.com</em>, <em>indeed.com</em>, <em>vagas.com.br</em>, <em>catho.com.br</em> e <em>infojobs.com.br</em>.</li>
            <li>Ação: Encaminhar para o seu endereço do Hig.</li>
          </ol>
        </details>
        <span className="apoio" style={{ fontSize: 14 }}>Guardamos só o remetente, o assunto e um trecho curto de cada e-mail. Os outros e-mails da sua caixa não passam pelo Hig.</span>
      </div>

      <h2 className="rotulo">Outros jeitos de adicionar</h2>
      <div className="duas">
        <Link to="/nova" className="btn btn-borda">Colar link</Link>
        <Link to="/nova" state={{ aba: 'print' }} className="btn btn-borda">Mandar print</Link>
      </div>

      <h2 className="rotulo">Lembretes e aparência</h2>
      <div className="cartao" style={{ gap: 14 }}>
        <label className="linha" style={{ justifyContent: 'space-between', cursor: 'pointer' }}>
          <span className="pilha" style={{ gap: 2 }}>
            <strong>Lembretes por e-mail</strong>
            <span className="apoio" style={{ fontSize: 14 }}>Às 8h, só nos dias em que há entrevista, prazo, aviso novo ou vaga parada.</span>
          </span>
          <input type="checkbox" role="switch" checked={perfil.lembretes !== false} style={{ width: 24, height: 24, accentColor: 'var(--azul)', flex: 'none' }}
            onChange={async (e) => {
              await api.atualizarPerfil({ lembretes: e.target.checked }); await recarregar()
              api.registrarUso(e.target.checked ? 'ligou_lembretes' : 'desligou_lembretes')
            }} />
        </label>
        <button type="button" className="btn btn-texto btn-p" style={{ alignSelf: 'flex-start', padding: 0 }} onClick={() => setPrevia(true)}>Ver como fica o lembrete de amanhã</button>
        <fieldset style={{ border: 0, margin: 0, padding: 0 }}>
          <legend style={{ fontWeight: 800, marginBottom: 7 }}>Tema</legend>
          <div className="abas" role="radiogroup" aria-label="Tema">
            {([['auto', 'Automático'], ['claro', 'Claro'], ['escuro', 'Escuro']] as [Tema, string][]).map(([t, r]) => (
              <button key={t} type="button" role="radio" aria-checked={tema === t} aria-selected={tema === t} onClick={() => { aplicarTema(t); setTema(t) }}>{r}</button>
            ))}
          </div>
        </fieldset>
      </div>

      <h2 className="rotulo">Ajuda</h2>
      <ContarProblema />

      {previa && (
        <Folha titulo="Lembrete de amanhã, 8h" aoFechar={() => setPrevia(false)}>
          {itensLembrete.length ? (
            <div className="cartao" style={{ background: 'var(--palido)' }}>
              <strong>Bom dia{perfil.nome ? `, ${perfil.nome.split(' ')[0]}` : ''}.</strong>
              <span className="apoio">O que pede sua atenção hoje:</span>
              <ul style={{ margin: 0, paddingLeft: 20 }}>{itensLembrete.map((i) => <li key={i} style={{ marginBottom: 7 }}>{i}</li>)}</ul>
            </div>
          ) : (
            <p className="apoio" style={{ margin: 0 }}>Amanhã não há nada que peça sua atenção, então nenhum e-mail sai. O Hig só escreve quando tem motivo.</p>
          )}
          {perfil.lembretes === false && <p className="apoio" style={{ margin: 0 }}>Seus lembretes estão desligados.</p>}
        </Folha>
      )}

      {admin && (
        <>
          <h2 className="rotulo">Equipe</h2>
          <Link to="/metricas" className="btn btn-preto">Métricas do teste</Link>
        </>
      )}

      {api.modo === 'demo' && (
        <>
          <h2 className="rotulo">Demonstração</h2>
          <div className="cartao">
            <span className="apoio">Você está no modo demonstração: nada sai deste navegador.</span>
            <button type="button" className="btn btn-borda" onClick={async () => { await api.simularEmail?.(); await recarregar() }}>Simular um e-mail encaminhado</button>
          </div>
        </>
      )}

      <h2 className="rotulo">Conta</h2>
      <div className="pilha">
        <button type="button" className="btn btn-borda" onClick={() => api.sair()}>Sair</button>
        <button type="button" className="btn btn-perigo" onClick={() => setApagar(true)}>Apagar minha conta e meus dados</button>
      </div>

      {apagar && (
        <Folha titulo="Apagar tudo?" aoFechar={() => setApagar(false)}>
          <p className="apoio">Suas candidaturas, avisos, anotações e respostas são apagados agora. Não dá para desfazer, e você sai do grupo de teste.</p>
          <button type="button" className="btn btn-perigo btn-cheio" disabled={ocupado}
            onClick={async () => { setOcupado(true); await api.apagarMeusDados() }}>
            {ocupado ? 'Apagando…' : 'Apagar minha conta'}
          </button>
        </Folha>
      )}
    </main>
  )
}
