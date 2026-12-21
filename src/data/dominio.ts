import type { Aviso, Candidatura, Desfecho, Plataforma, Status } from './tipos'

/** Forma do ponto de status (sistema da marca): cheio = avanço, anel = andamento, preto = novidade. */
export type Ponto = 'cheio' | 'anel' | 'preto' | 'cinza'

export const STATUS: Record<Status, { rotulo: string; ponto: Ponto; ordem: number }> = {
  salva: { rotulo: 'Salva', ponto: 'cinza', ordem: 0 },
  enviada: { rotulo: 'Enviada', ponto: 'anel', ordem: 1 },
  em_analise: { rotulo: 'Em análise', ponto: 'anel', ordem: 2 },
  teste: { rotulo: 'Teste pendente', ponto: 'anel', ordem: 3 },
  entrevista: { rotulo: 'Entrevista', ponto: 'cheio', ordem: 4 },
  aguardando_retorno: { rotulo: 'Aguardando retorno', ponto: 'anel', ordem: 5 },
  proposta: { rotulo: 'Proposta', ponto: 'cheio', ordem: 6 },
  encerrada: { rotulo: 'Encerrada', ponto: 'cinza', ordem: 7 },
}

export const ETAPAS: Status[] = ['salva', 'enviada', 'em_analise', 'teste', 'entrevista', 'aguardando_retorno', 'proposta']

export const DESFECHOS: Record<Desfecho, string> = {
  proposta_aceita: 'Aceitei uma proposta',
  recusa: 'Recebi um não',
  desistencia: 'Desisti',
  sem_retorno: 'Nunca responderam',
  vaga_fechada: 'A vaga foi fechada',
}

export const PLATAFORMAS: Record<Plataforma, string> = {
  gupy: 'Gupy',
  linkedin: 'LinkedIn',
  indeed: 'Indeed',
  vagas: 'Vagas.com',
  catho: 'Catho',
  infojobs: 'InfoJobs',
  email: 'E-mail',
  outra: 'Outra',
}

/** Descobre a plataforma pelo endereço da vaga. Só lê o endereço; não abre a página. */
export function plataformaDoLink(link: string): Plataforma | null {
  let host = ''
  try {
    host = new URL(link.trim().startsWith('http') ? link.trim() : `https://${link.trim()}`).hostname.toLowerCase()
  } catch {
    return null
  }
  if (host.endsWith('gupy.io') || host.endsWith('gupy.com.br')) return 'gupy'
  if (host.endsWith('linkedin.com') || host === 'lnkd.in') return 'linkedin'
  if (host.includes('indeed.')) return 'indeed'
  if (host.endsWith('vagas.com.br') || host.endsWith('vagas.com')) return 'vagas'
  if (host.endsWith('catho.com.br')) return 'catho'
  if (host.endsWith('infojobs.com.br')) return 'infojobs'
  return 'outra'
}

/** Na Gupy o endereço costuma ser empresa.gupy.io: dá para sugerir o nome da empresa. */
export function empresaDoLink(link: string): string | null {
  try {
    const u = new URL(link.trim().startsWith('http') ? link.trim() : `https://${link.trim()}`)
    const partes = u.hostname.split('.')
    if (u.hostname.endsWith('gupy.io') && partes.length >= 3 && partes[0] !== 'portal' && partes[0] !== 'www') {
      return partes[0].replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
    }
  } catch {
    /* link inválido */
  }
  return null
}

const DIA = 86_400_000
const meiaNoite = (t: number) => {
  const d = new Date(t)
  d.setHours(0, 0, 0, 0)
  return d.getTime()
}
/** Dias de calendário entre a data e hoje (0 = hoje). Nunca negativo. */
export function diasDesde(iso: string, agora = Date.now()): number {
  return Math.max(0, Math.round((meiaNoite(agora) - meiaNoite(new Date(iso).getTime())) / DIA))
}
/** Dias de calendário até a data (0 = hoje, 1 = amanhã, negativo = já passou). */
export function diasAte(iso: string, agora = Date.now()): number {
  return Math.round((meiaNoite(new Date(iso).getTime()) - meiaNoite(agora)) / DIA)
}

const ATIVAS_SEM_RESPOSTA: Status[] = ['enviada', 'em_analise', 'aguardando_retorno']

/** Por que esta candidatura aguarda a pessoa (ou null). Ordem: prazo, mensagem, silêncio. */
export function motivoAguarda(c: Candidatura, avisosNaoLidos: number, agora = Date.now()): string | null {
  if (c.status === 'encerrada') return null
  if (c.proxima_data) {
    const d = diasAte(c.proxima_data, agora)
    const o = c.proxima_acao || 'Próximo passo'
    if (d >= 0 && d <= 3) return d === 0 ? `${o} hoje` : d === 1 ? `${o} amanhã` : `${o} em ${d} dias`
    if (d < 0 && d >= -2 && c.status === 'teste') return 'Prazo do teste passou: confirme se concluiu'
  }
  if (c.status === 'teste') return 'Teste pendente'
  if (avisosNaoLidos > 0) return avisosNaoLidos === 1 ? 'Nova mensagem' : `${avisosNaoLidos} mensagens novas`
  if (ATIVAS_SEM_RESPOSTA.includes(c.status)) {
    const d = diasDesde(c.ultimo_evento_em, agora)
    if (d >= 30) return `Sem resposta há ${d} dias: quer arquivar?`
    if (d >= 7) return `Sem resposta há ${d} dias: dá para mandar um follow-up`
  }
  return null
}

export function linhaDeApoio(c: Candidatura, agora = Date.now()): string {
  if (c.status === 'encerrada') return c.desfecho ? DESFECHOS[c.desfecho] : 'Encerrada'
  if (c.proxima_data && c.proxima_acao) return `${c.proxima_acao} · ${dataCurta(c.proxima_data, true)}`
  const d = diasDesde(c.ultimo_evento_em, agora)
  if (d === 0) return 'Atualizada hoje'
  if (d === 1) return 'Atualizada ontem'
  return `Última novidade há ${d} dias`
}

export function avisosPorCandidatura(avisos: Aviso[]): Map<string, number> {
  const m = new Map<string, number>()
  for (const a of avisos) if (!a.lido && a.candidatura_id) m.set(a.candidatura_id, (m.get(a.candidatura_id) ?? 0) + 1)
  return m
}

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
export function dataCurta(iso: string, comHora = false): string {
  const d = new Date(iso)
  const base = `${d.getDate()} ${MESES[d.getMonth()]}`
  if (!comHora) return base
  const h = d.getHours(), m = d.getMinutes()
  return h === 0 && m === 0 ? base : `${base}, ${h}h${m ? String(m).padStart(2, '0') : ''}`
}

/** Semana ISO no formato 2026-W48 (mesma regra usada no banco). */
export function semanaISO(data = new Date()): string {
  const d = new Date(Date.UTC(data.getFullYear(), data.getMonth(), data.getDate()))
  const dia = d.getUTCDay() || 7
  d.setUTCDate(d.getUTCDate() + 4 - dia)
  const ano = d.getUTCFullYear()
  const semana = Math.ceil(((d.getTime() - Date.UTC(ano, 0, 1)) / DIA + 1) / 7)
  return `${ano}-W${String(semana).padStart(2, '0')}`
}

/**
 * Sinais comuns de golpe de vaga (Febraban e polícia). Não acusa: só pede para conferir.
 * A mesma lista existe em supabase/functions/receber-email.
 */
const SINAIS: [RegExp, string][] = [
  [/\b(taxa|pix|pagamento|pagar|deposit|boleto)\b.{0,40}\b(inscri|cadastr|curso|exame|uniforme|treinamento|material|vaga)|\b(curso|exame|treinamento)\b.{0,30}\b(obrigat|pago|pagar)/i, 'pede pagamento para participar'],
  [/whats?app|wa\.me\//i, 'conversa só pelo WhatsApp'],
  [/selfie|reconhecimento facial|foto do (seu )?rosto/i, 'pede selfie ou reconhecimento facial'],
  [/(dados|conta) banc|cart[aã]o de cr[eé]dito|senha do banco|n[uú]mero do cart/i, 'pede dados bancários'],
  [/ganh(e|ar) (at[eé] )?r\$ ?\d+[^ ]* (por|ao) dia|renda extra garantida|sem experi[eê]ncia.{0,20}r\$ ?\d{4,}/i, 'promete ganho alto e fácil'],
  [/bit\.ly|encurtador|tinyurl|cutt\.ly|is\.gd/i, 'usa link encurtado'],
]
export function sinaisDeGolpe(...textos: (string | null | undefined)[]): string[] {
  const t = textos.filter(Boolean).join(' \n ')
  return SINAIS.filter(([re]) => re.test(t)).map(([, m]) => m)
}

/** Sinais de um aviso: usa o que o servidor achou no e-mail inteiro; sem essa informação, lê o trecho. */
export function sinaisDoAviso(a: Aviso): string[] {
  if (a.alerta !== undefined) return a.alerta ? a.alerta.split(' · ') : []
  const s = sinaisDeGolpe(a.assunto, a.trecho, a.link)
  return a.plataforma === 'email' ? s : s.filter((x) => x !== 'conversa só pelo WhatsApp')
}

export const PERGUNTA_PADRAO = 'O Hig te ajudou a acompanhar suas candidaturas nesta semana?'
