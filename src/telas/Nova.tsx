import { useRef, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Icone, Ponto } from '../componentes/base'
import { api } from '../data/api'
import { useToast } from '../componentes/Toast'
import { AlertaGolpe } from '../componentes/AlertaGolpe'
import { dataCurta, empresaDoLink, PLATAFORMAS, plataformaDoLink, sinaisDeGolpe, STATUS } from '../data/dominio'
import { duplicada } from '../data/extras'
import type { ItemExtraido, Plataforma, Status } from '../data/tipos'
import { useDados } from '../estado'

type Aba = 'link' | 'manual' | 'print'
const hoje = () => new Date().toISOString().slice(0, 10)
const STATUS_INICIAIS: Status[] = ['salva', 'enviada', 'em_analise', 'teste', 'entrevista']

export function Nova() {
  const inicial = (useLocation().state as { aba?: Aba } | null)?.aba
  const [aba, setAba] = useState<Aba>(inicial ?? 'link')
  return (
    <main className="tela">
      <Link to="/" className="voltar"><Icone.voltar />Candidaturas</Link>
      <h1 className="titulo">Adicionar candidatura</h1>
      <div className="abas" role="tablist" aria-label="Como adicionar">
        {([['link', 'Colar link'], ['manual', 'Digitar'], ['print', 'Print']] as [Aba, string][]).map(([id, r]) => (
          <button key={id} type="button" role="tab" id={`aba-${id}`} aria-controls={`painel-${id}`} aria-selected={aba === id} onClick={() => setAba(id)}>{r}</button>
        ))}
      </div>
      <section role="tabpanel" id={`painel-${aba}`} aria-labelledby={`aba-${aba}`}>
        {aba === 'print' ? <PorPrint /> : <Formulario comLink={aba === 'link'} key={aba} />}
      </section>
    </main>
  )
}

function Formulario({ comLink }: { comLink: boolean }) {
  const nav = useNavigate()
  const toast = useToast()
  const { recarregar, candidaturas } = useDados()
  const [link, setLink] = useState('')
  const [cargo, setCargo] = useState('')
  const [empresa, setEmpresa] = useState('')
  const [plataforma, setPlataforma] = useState<Plataforma>('gupy')
  const [status, setStatus] = useState<Status>('enviada')
  const [data, setData] = useState(hoje())
  const [local, setLocal] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const [salvando, setSalvando] = useState(false)

  function mudouLink(v: string) {
    setLink(v)
    const p = plataformaDoLink(v)
    if (p) setPlataforma(p)
    const emp = empresaDoLink(v)
    if (emp && !empresa) setEmpresa(emp)
  }

  async function salvar(e: FormEvent) {
    e.preventDefault()
    setErro(null)
    if (comLink && !plataformaDoLink(link)) return setErro('Esse link não parece um endereço de vaga. Confira se copiou inteiro.')
    if (!cargo.trim() || !empresa.trim()) return setErro('Preencha o cargo e a empresa.')
    setSalvando(true)
    try {
      const c = await api.criarCandidatura({
        cargo: cargo.trim(), empresa: empresa.trim(), plataforma, status, local: local.trim() || null,
        link: comLink ? (link.trim().startsWith('http') ? link.trim() : `https://${link.trim()}`) : null,
        candidatou_em: status === 'salva' ? null : data, origem: comLink ? 'link' : 'manual',
      })
      await recarregar()
      nav(`/vaga/${c.id}`, { replace: true })
      toast({ texto: 'Candidatura adicionada' })
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Não deu para salvar agora.')
      setSalvando(false)
    }
  }

  const detectada = comLink && link ? plataformaDoLink(link) : null
  const repetida = duplicada(candidaturas ?? [], cargo, empresa)
  const sinais = sinaisDeGolpe(link, cargo, empresa)

  return (
    <form className="pilha" onSubmit={salvar} noValidate>
      {comLink && (
        <div className="campo">
          <label htmlFor="link">Link da vaga</label>
          <input id="link" className="entrada" inputMode="url" autoComplete="off" placeholder="Cole aqui o endereço da vaga"
            value={link} onChange={(e) => mudouLink(e.target.value)} />
          {detectada && <span className="dica">Plataforma: <strong style={{ color: 'var(--azul)' }}>{PLATAFORMAS[detectada]}</strong>. O Hig não abre a página: cargo e empresa você confirma abaixo.</span>}
        </div>
      )}
      <div className="campo">
        <label htmlFor="cargo">Cargo</label>
        <input id="cargo" className="entrada" value={cargo} onChange={(e) => setCargo(e.target.value)} placeholder="Ex.: Analista de Dados" />
      </div>
      <div className="campo">
        <label htmlFor="empresa">Empresa</label>
        <input id="empresa" className="entrada" value={empresa} onChange={(e) => setEmpresa(e.target.value)} placeholder="Ex.: Lumen Tech" />
      </div>
      {repetida && (
        <div className="motivo" role="status" style={{ background: 'var(--branco)', border: '2px solid var(--azul)' }}>
          Você já tem <Link to={`/vaga/${repetida.id}`}>{repetida.cargo} na {repetida.empresa}</Link>. Se for outra vaga, pode salvar assim mesmo.
        </div>
      )}
      <AlertaGolpe sinais={sinais} />
      {!comLink && (
        <div className="campo">
          <label htmlFor="plataforma">Onde você se candidatou</label>
          <select id="plataforma" className="entrada" value={plataforma} onChange={(e) => setPlataforma(e.target.value as Plataforma)}>
            {(Object.keys(PLATAFORMAS) as Plataforma[]).map((p) => <option key={p} value={p}>{PLATAFORMAS[p]}</option>)}
          </select>
        </div>
      )}
      <fieldset className="campo" style={{ border: 0, padding: 0, margin: 0 }}>
        <legend className="rot" style={{ marginBottom: 7 }}>Em que pé está</legend>
        <div className="chips" style={{ flexWrap: 'wrap' }}>
          {STATUS_INICIAIS.map((s) => (
            <button key={s} type="button" className="chip" aria-pressed={status === s} onClick={() => setStatus(s)}>
              {s === 'salva' ? 'Ainda não me candidatei' : STATUS[s].rotulo}
            </button>
          ))}
        </div>
      </fieldset>
      <div className="duas">
        {status !== 'salva' && (
          <div className="campo">
            <label htmlFor="data">Data da candidatura</label>
            <input id="data" className="entrada" type="date" value={data} max={hoje()} onChange={(e) => setData(e.target.value)} />
          </div>
        )}
        <div className="campo">
          <label htmlFor="local">Local <span className="dica">(opcional)</span></label>
          <input id="local" className="entrada" value={local} onChange={(e) => setLocal(e.target.value)} placeholder="Remoto, SP…" />
        </div>
      </div>
      {erro && <div className="erro" role="alert">{erro}</div>}
      <button className="btn btn-azul btn-cheio" disabled={salvando}>{salvando ? 'Salvando…' : 'Salvar candidatura'}</button>
    </form>
  )
}

function PorPrint() {
  const nav = useNavigate()
  const { recarregar } = useDados()
  const input = useRef<HTMLInputElement>(null)
  const [arquivo, setArquivo] = useState<File | null>(null)
  const [previa, setPrevia] = useState<string | null>(null)
  const [itens, setItens] = useState<(ItemExtraido & { marcado: boolean })[] | null>(null)
  const [estado, setEstado] = useState<'livre' | 'lendo' | 'importando'>('livre')
  const [erro, setErro] = useState<string | null>(null)

  function escolher(f: File | undefined) {
    if (!f) return
    if (!f.type.startsWith('image/')) return setErro('Envie uma imagem (print da tela).')
    setErro(null); setItens(null); setArquivo(f)
    if (previa) URL.revokeObjectURL(previa)
    setPrevia(URL.createObjectURL(f))
  }

  async function ler() {
    if (!arquivo) return
    setEstado('lendo'); setErro(null)
    try {
      const r = await api.lerPrint(arquivo)
      if (r.length === 0) setErro('Não encontrei candidaturas nesse print. Tente um print da tela "Minhas candidaturas" da plataforma.')
      setItens(r.map((x) => ({ ...x, marcado: true })))
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Não consegui ler o print agora.')
    } finally {
      setEstado('livre')
    }
  }

  async function importar() {
    const escolhidos = (itens ?? []).filter((x) => x.marcado)
    if (!escolhidos.length) return
    setEstado('importando')
    try {
      await api.importar(escolhidos.map(({ marcado: _m, ...x }) => { void _m; return x }))
      await recarregar()
      nav('/', { replace: true })
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Não deu para importar agora.')
      setEstado('livre')
    }
  }

  const marcados = (itens ?? []).filter((x) => x.marcado).length

  return (
    <div className="pilha">
      <p className="apoio">Tire um print da página "Minhas candidaturas" da Gupy, do LinkedIn ou de outra plataforma. O Hig lê a lista e você confirma o que entra.</p>
      <input ref={input} type="file" accept="image/*" className="so-leitor" id="arquivo-print" onChange={(e) => escolher(e.target.files?.[0])} />
      <label htmlFor="arquivo-print" className="btn btn-borda btn-cheio" style={{ cursor: 'pointer' }}>
        {arquivo ? 'Trocar imagem' : 'Escolher print'}
      </label>
      {previa && <img src={previa} alt="Print escolhido" style={{ width: '100%', maxHeight: 280, objectFit: 'contain', background: 'var(--branco)', borderRadius: 'var(--r-m)' }} />}
      {arquivo && !itens && (
        <button type="button" className="btn btn-azul btn-cheio" onClick={ler} disabled={estado === 'lendo'}>
          {estado === 'lendo' ? 'Lendo o print…' : 'Ler candidaturas do print'}
        </button>
      )}
      <p className="dica" style={{ fontSize: 13, color: 'var(--cinza)', margin: 0 }}>A imagem é usada só para ler a lista e não fica guardada.</p>
      {erro && <div className="erro" role="alert">{erro}</div>}

      {itens && itens.length > 0 && (
        <>
          <h2 className="rotulo">Encontrei {itens.length}. Desmarque o que não quiser.</h2>
          <div className="cartao" style={{ padding: '4px 0' }}>
            {itens.map((it, i) => (
              <label key={i} className="linha" style={{ padding: '12px 16px', borderBottom: i < itens.length - 1 ? '1px solid var(--palido)' : 0, cursor: 'pointer' }}>
                <input type="checkbox" checked={it.marcado} style={{ width: 22, height: 22, accentColor: 'var(--azul)', flex: 'none' }}
                  onChange={(e) => setItens(itens.map((x, j) => (j === i ? { ...x, marcado: e.target.checked } : x)))} />
                <span className="cresce" style={{ display: 'flex', flexDirection: 'column' }}>
                  <strong>{it.cargo}</strong>
                  <span className="apoio" style={{ fontSize: 14 }}>{it.empresa} · {PLATAFORMAS[it.plataforma]}{it.data ? ` · ${dataCurta(it.data + 'T12:00:00')}` : ''}</span>
                </span>
                <Ponto tipo={STATUS[it.status].ponto} />
              </label>
            ))}
          </div>
          <button type="button" className="btn btn-azul btn-cheio" onClick={importar} disabled={!marcados || estado === 'importando'}>
            {estado === 'importando' ? 'Importando…' : `Importar ${marcados}`}
          </button>
        </>
      )}
    </div>
  )
}
