import type { Api, NovoEvento } from './api'
import { PERGUNTA_PADRAO, STATUS } from './dominio'
import type { Aviso, Candidatura, Evento, ItemExtraido, Metricas, Perfil, RespostaSemanal } from './tipos'

/** Modo demonstração: sem servidor, tudo fica no navegador. Serve para testar telas e mostrar o fluxo. */
interface Banco {
  email: string | null
  perfil: Omit<Perfil, 'email'>
  candidaturas: Candidatura[]
  eventos: Evento[]
  avisos: Aviso[]
  respostas: RespostaSemanal[]
  uso: { tipo: string; em: string }[]
  problemas?: { tela: string | null; texto: string; navegador: string | null; quando: string }[]
}

const CHAVE = 'hig-teste-demo-v1'
const id = () => (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2))
const diasAtras = (d: number, h = 10) => {
  const x = new Date()
  x.setDate(x.getDate() - d)
  x.setHours(h, 0, 0, 0)
  return x.toISOString()
}
const diasAFrente = (d: number, h = 15) => diasAtras(-d, h)

function semente(): Banco {
  const c = (o: Partial<Candidatura> & Pick<Candidatura, 'cargo' | 'empresa' | 'plataforma' | 'status'>, dias: number): Candidatura => ({
    id: id(), link: null, local: null, desfecho: null, proxima_acao: null, proxima_data: null, notas: null,
    origem: 'manual', candidatou_em: diasAtras(dias).slice(0, 10), ultimo_evento_em: diasAtras(dias), criada_em: diasAtras(dias), ...o,
  })
  // ids fixos: deixam o modo apresentação abrir sempre a mesma vaga (/vaga/vaga-dados etc.)
  const cs: Candidatura[] = [
    c({ id: 'vaga-dados', cargo: 'Analista de Dados', empresa: 'Lumen Tech', plataforma: 'gupy', status: 'entrevista', proxima_acao: 'Entrevista com RH', proxima_data: diasAFrente(2), link: 'https://lumentech.gupy.io/jobs/123', ultimo_evento_em: diasAtras(1), preparo: { feitos: ['vaga', 'empresa', 'exemplos'] } }, 12),
    c({ id: 'vaga-produto', cargo: 'Designer de Produto', empresa: 'Orla Studio', plataforma: 'linkedin', status: 'em_analise', ultimo_evento_em: diasAtras(3) }, 9),
    c({ id: 'vaga-marketing', cargo: 'Coord. de Marketing', empresa: 'Verde Vivo', plataforma: 'indeed', status: 'aguardando_retorno', ultimo_evento_em: diasAtras(0) }, 15),
    c({ id: 'vaga-growth', cargo: 'Analista de Growth', empresa: 'Rota Logística', plataforma: 'gupy', status: 'enviada', ultimo_evento_em: diasAtras(11) }, 11),
    c({ id: 'vaga-crm', cargo: 'Especialista em CRM', empresa: 'Lumen Tech', plataforma: 'vagas', status: 'teste', proxima_acao: 'Teste online', proxima_data: diasAFrente(1, 23) }, 6),
    c({ id: 'vaga-comunicacao', cargo: 'Analista de Comunicação', empresa: 'Grupo Seiva', plataforma: 'catho', status: 'encerrada', desfecho: 'recusa', ultimo_evento_em: diasAtras(20) }, 30),
  ]
  const ev: Evento[] = []
  const e = (cand: Candidatura, titulo: string, dias: number, origem: Evento['origem'] = 'manual', detalhe: string | null = null) =>
    ev.push({ id: id(), candidatura_id: cand.id, tipo: 'status', titulo, detalhe, origem, ocorrido_em: diasAtras(dias) })
  e(cs[0], 'Candidatura enviada', 12); e(cs[0], 'Currículo visualizado', 8, 'email'); e(cs[0], 'Convite para entrevista', 1, 'email', 'Entrevista com RH em 2 dias')
  e(cs[1], 'Candidatura enviada', 9); e(cs[1], 'Em análise', 3, 'email')
  e(cs[2], 'Candidatura enviada', 15); e(cs[2], 'Entrevista realizada', 4); e(cs[2], 'Nova mensagem da empresa', 0, 'email')
  e(cs[3], 'Candidatura enviada', 11)
  e(cs[4], 'Candidatura enviada', 6); e(cs[4], 'Teste online recebido', 2, 'email', 'Prazo amanhã, 23h')
  e(cs[5], 'Candidatura enviada', 30); e(cs[5], 'Processo encerrado', 20, 'email', 'Seguiram com outras pessoas')
  const avisos: Aviso[] = [
    { id: id(), candidatura_id: cs[2].id, plataforma: 'indeed', remetente: 'Verde Vivo · Recrutamento', assunto: 'Próximos passos', trecho: 'Oi! Obrigado pela conversa de quinta. Queremos marcar uma segunda etapa com a gestora da área…', tipo: 'mensagem', link: 'https://br.indeed.com', lido: false, recebido_em: diasAtras(0, 9) },
    { id: id(), candidatura_id: cs[0].id, plataforma: 'gupy', remetente: 'Lumen Tech', assunto: 'Convite para entrevista', trecho: 'Você foi selecionada para a etapa de entrevista. Escolha um horário até sexta…', tipo: 'entrevista', link: 'https://lumentech.gupy.io', lido: true, recebido_em: diasAtras(1, 16) },
    { id: id(), candidatura_id: cs[4].id, plataforma: 'vagas', remetente: 'Vagas.com', assunto: 'Você recebeu um teste', trecho: 'A Lumen Tech enviou um teste para a vaga de Especialista em CRM. Conclua até amanhã…', tipo: 'teste', link: 'https://www.vagas.com.br', lido: true, recebido_em: diasAtras(2, 11) },
  ]
  return {
    email: null,
    perfil: { id: 'demo', nome: null, aceitou_termos_em: null, token_encaminhamento: 'a1b2c3d4e5', lembretes: true },
    candidaturas: cs, eventos: ev, avisos, respostas: [], uso: [],
  }
}

/**
 * Modo apresentação (só na demonstração): ?apresentacao=1 abre como "Ana", com dados fixos,
 * sem a faixa de demonstração. ?apresentacao=entrar mostra a tela de entrada.
 */
export const APRESENTACAO = new URLSearchParams(window.location.search).get('apresentacao')

function bancoApresentacao(): Banco {
  const b = semente()
  if (APRESENTACAO === 'entrar') return b
  b.email = 'ana@exemplo.com'
  b.perfil = { ...b.perfil, nome: 'Ana', aceitou_termos_em: diasAtras(1) }
  b.avisos.unshift({
    id: 'aviso-golpe', candidatura_id: null, plataforma: 'email', remetente: 'Recrutamento Vagas Já', assunto: 'Você foi pré-aprovada!',
    trecho: 'Parabéns! Para garantir sua vaga de assistente remoto (R$ 4.800), pague a taxa de inscrição de R$ 49 pelo Pix e chame a recrutadora no WhatsApp.',
    tipo: 'mensagem', link: null, lido: false, recebido_em: diasAtras(0, 8), alerta: 'pede pagamento para participar · conversa só pelo WhatsApp',
  })
  return b
}

function ler(): Banco {
  if (APRESENTACAO) return bancoApresentacao()
  try {
    const s = localStorage.getItem(CHAVE)
    if (s) return JSON.parse(s) as Banco
  } catch {
    /* navegador sem armazenamento: segue com a semente */
  }
  return semente()
}

export function criarApiDemo(dominioEntrada: string): Api {
  let db = ler()
  const ouvintes = new Set<() => void>()
  const salvar = () => {
    if (APRESENTACAO) return // não mexe nos dados de demonstração guardados no navegador
    try {
      localStorage.setItem(CHAVE, JSON.stringify(db))
    } catch {
      /* sem armazenamento: dados duram só enquanto a aba estiver aberta */
    }
  }
  const espera = (ms = 120) => new Promise((r) => setTimeout(r, ms))

  const api: Api = {
    modo: 'demo',
    dominioEntrada,
    async sessao() {
      return db.email ? { email: db.email } : null
    },
    aoMudarSessao(cb) {
      ouvintes.add(cb)
      return () => ouvintes.delete(cb)
    },
    async entrar(email) {
      await espera(400)
      db.email = email.trim().toLowerCase()
      salvar()
      ouvintes.forEach((f) => f())
    },
    async sair() {
      db.email = null
      salvar()
      ouvintes.forEach((f) => f())
    },
    async perfil() {
      return { ...db.perfil, email: db.email ?? '' }
    },
    async aceitarTermos(nome) {
      db.perfil.nome = nome
      db.perfil.aceitou_termos_em = new Date().toISOString()
      salvar()
    },
    async atualizarPerfil(mudancas) {
      db.perfil = { ...db.perfil, ...mudancas }
      salvar()
    },
    async reportarProblema(texto, tela) {
      db.problemas = [{ tela, texto, navegador: navigator.userAgent.slice(0, 200), quando: new Date().toISOString() }, ...(db.problemas ?? [])]
      api.registrarUso('relatou_problema')
      salvar()
    },

    async candidaturas() {
      await espera()
      return [...db.candidaturas].sort((a, b) => b.ultimo_evento_em.localeCompare(a.ultimo_evento_em))
    },
    async candidatura(cid) {
      return db.candidaturas.find((c) => c.id === cid) ?? null
    },
    async criarCandidatura(n) {
      const agora = new Date().toISOString()
      const c: Candidatura = {
        id: id(), link: n.link ?? null, local: n.local ?? null, desfecho: null,
        proxima_acao: n.proxima_acao ?? null, proxima_data: n.proxima_data ?? null, notas: null,
        candidatou_em: n.candidatou_em ?? agora.slice(0, 10), ultimo_evento_em: agora, criada_em: agora,
        cargo: n.cargo, empresa: n.empresa, plataforma: n.plataforma, status: n.status, origem: n.origem,
      }
      db.candidaturas.push(c)
      await api.adicionarEvento(c.id, {
        tipo: 'criada',
        titulo: n.status === 'salva' ? 'Vaga salva' : 'Candidatura registrada',
        detalhe: `Status: ${STATUS[n.status].rotulo}`,
      })
      api.registrarUso('criou_candidatura')
      return c
    },
    async atualizarCandidatura(cid, mudancas, evento) {
      db.candidaturas = db.candidaturas.map((c) => (c.id === cid ? { ...c, ...mudancas, id: c.id } : c))
      if (evento) await api.adicionarEvento(cid, evento)
      if (mudancas.status) api.registrarUso('mudou_status')
      salvar()
    },
    async apagarCandidatura(cid) {
      db.candidaturas = db.candidaturas.filter((c) => c.id !== cid)
      db.eventos = db.eventos.filter((e) => e.candidatura_id !== cid)
      db.avisos = db.avisos.map((a) => (a.candidatura_id === cid ? { ...a, candidatura_id: null } : a))
      salvar()
    },
    async eventos(cid) {
      return db.eventos.filter((e) => e.candidatura_id === cid).sort((a, b) => b.ocorrido_em.localeCompare(a.ocorrido_em))
    },
    async adicionarEvento(cid, e: NovoEvento) {
      const agora = new Date().toISOString()
      db.eventos.push({ id: id(), candidatura_id: cid, tipo: e.tipo, titulo: e.titulo, detalhe: e.detalhe ?? null, origem: 'manual', ocorrido_em: agora })
      db.candidaturas = db.candidaturas.map((c) => (c.id === cid ? { ...c, ultimo_evento_em: agora } : c))
      salvar()
    },

    async avisos() {
      return [...db.avisos].sort((a, b) => b.recebido_em.localeCompare(a.recebido_em))
    },
    async marcarAvisoLido(aid) {
      db.avisos = db.avisos.map((a) => (a.id === aid ? { ...a, lido: true } : a))
      api.registrarUso('leu_aviso')
      salvar()
    },
    async vincularAviso(aid, cid) {
      db.avisos = db.avisos.map((a) => (a.id === aid ? { ...a, candidatura_id: cid } : a))
      salvar()
    },

    async lerPrint(): Promise<ItemExtraido[]> {
      await espera(1600)
      api.registrarUso('enviou_print')
      const hoje = new Date()
      const d = (n: number) => new Date(hoje.getTime() - n * 86_400_000).toISOString().slice(0, 10)
      return [
        { cargo: 'Analista de BI', empresa: 'Orla Studio', plataforma: 'gupy', status: 'em_analise', data: d(4) },
        { cargo: 'Assistente de Dados', empresa: 'Verde Vivo', plataforma: 'gupy', status: 'enviada', data: d(8) },
        { cargo: 'Analista de Planejamento', empresa: 'Rota Logística', plataforma: 'gupy', status: 'enviada', data: d(13) },
      ]
    },
    async importar(itens) {
      for (const it of itens) {
        await api.criarCandidatura({ cargo: it.cargo, empresa: it.empresa, plataforma: it.plataforma, status: it.status, candidatou_em: it.data, origem: 'print' })
      }
      return itens.length
    },

    async perguntaDaSemana() {
      return PERGUNTA_PADRAO
    },
    async respostaDaSemana(semana) {
      return db.respostas.find((r) => r.semana === semana) ?? null
    },
    async responderSemana(r) {
      db.respostas = [...db.respostas.filter((x) => x.semana !== r.semana), r]
      api.registrarUso('respondeu_semana')
      salvar()
    },

    registrarUso(tipo) {
      db.uso.push({ tipo, em: new Date().toISOString() })
      if (db.uso.length > 500) db.uso = db.uso.slice(-500)
      salvar()
    },
    async ehAdmin() {
      return true
    },
    async metricas(): Promise<Metricas> {
      const porOrigem: Record<string, number> = {}
      const porStatus: Record<string, number> = {}
      for (const c of db.candidaturas) {
        porOrigem[c.origem] = (porOrigem[c.origem] ?? 0) + 1
        porStatus[c.status] = (porStatus[c.status] ?? 0) + 1
      }
      const porTipo: Record<string, number> = {}
      for (const u of db.uso) porTipo[u.tipo] = (porTipo[u.tipo] ?? 0) + 1
      const dias = Array.from({ length: 14 }, (_, i) => {
        const dt = new Date(Date.now() - (13 - i) * 86_400_000)
        return { dia: dt.toISOString().slice(0, 10), pessoas: [41, 58, 63, 60, 57, 66, 52, 49, 61, 64, 59, 62, 55, 47][i] }
      })
      return {
        convidados: 100, entraram: 87, aceitaram_termos: 85, ativos_7d: 71, ativos_hoje: 39,
        candidaturas: 612 + db.candidaturas.length, candidaturas_por_origem: porOrigem, candidaturas_por_status: porStatus,
        media_por_pessoa: 7.2, avisos_recebidos: 318, pessoas_com_encaminhamento: 44, uso_por_tipo: porTipo,
        ativos_por_dia: dias,
        respostas_semanais: [{ semana: '2026-W48', respostas: 52, nota_media: 4.1 }],
        comentarios_semanais: [
          { semana: '2026-W48', nota: 5, texto: 'Pela primeira vez sei em que pé está cada vaga.' },
          { semana: '2026-W48', nota: 3, texto: 'Queria que o print da Gupy lesse também a data.' },
        ],
        problemas: db.problemas ?? [],
        avisos_com_alerta: 9, lembretes_enviados: 412, lembretes_desligados: 6,
      }
    },
    async apagarMeusDados() {
      db = semente()
      salvar()
      ouvintes.forEach((f) => f())
    },
    async simularEmail() {
      if (!db.avisos.some((a) => a.alerta)) {
        // primeiro: um exemplo de vaga suspeita, para mostrar o alerta
        db.avisos.unshift({
          id: id(), candidatura_id: null, plataforma: 'email', remetente: 'Recrutamento Vagas Já', assunto: 'Você foi pré-aprovada!',
          trecho: 'Parabéns! Para garantir sua vaga de assistente remoto (R$ 4.800), pague a taxa de inscrição de R$ 49 pelo Pix e chame a recrutadora no WhatsApp.',
          tipo: 'mensagem', link: null, lido: false, recebido_em: new Date().toISOString(),
          alerta: 'pede pagamento para participar · conversa só pelo WhatsApp',
        })
        salvar()
        return
      }
      const alvo = db.candidaturas.find((c) => c.status !== 'encerrada')
      db.avisos.unshift({
        id: id(), candidatura_id: alvo?.id ?? null, plataforma: alvo?.plataforma ?? 'gupy',
        remetente: alvo ? `${alvo.empresa} · Recrutamento` : 'Gupy', assunto: 'Sua candidatura foi visualizada',
        trecho: 'Boa notícia: a empresa visualizou seu currículo e ele segue em análise.', tipo: 'visualizado',
        link: alvo?.link ?? null, lido: false, recebido_em: new Date().toISOString(),
      })
      if (alvo) {
        db.eventos.push({ id: id(), candidatura_id: alvo.id, tipo: 'mensagem', titulo: 'Currículo visualizado', detalhe: 'Chegou pelo e-mail encaminhado', origem: 'email', ocorrido_em: new Date().toISOString() })
        db.candidaturas = db.candidaturas.map((c) => (c.id === alvo.id ? { ...c, ultimo_evento_em: new Date().toISOString(), status: c.status === 'enviada' ? 'em_analise' : c.status } : c))
      }
      salvar()
    },
  }
  return api
}
