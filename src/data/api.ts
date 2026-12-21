import type {
  Aviso, Candidatura, Evento, ItemExtraido, Metricas, NovaCandidatura, Perfil, RespostaSemanal,
} from './tipos'
import { criarApiDemo } from './demo'
import { criarApiSupabase } from './supabase'

export interface NovoEvento {
  tipo: string
  titulo: string
  detalhe?: string | null
}

/** Tudo o que as telas precisam. Duas implementações: Supabase (teste real) e demonstração (local). */
export interface Api {
  modo: 'supabase' | 'demo'
  dominioEntrada: string
  sessao(): Promise<{ email: string } | null>
  aoMudarSessao(cb: () => void): () => void
  entrar(email: string): Promise<void>
  sair(): Promise<void>
  perfil(): Promise<Perfil>
  aceitarTermos(nome: string): Promise<void>
  atualizarPerfil(mudancas: { lembretes?: boolean }): Promise<void>
  reportarProblema(texto: string, tela: string): Promise<void>

  candidaturas(): Promise<Candidatura[]>
  candidatura(id: string): Promise<Candidatura | null>
  criarCandidatura(n: NovaCandidatura): Promise<Candidatura>
  atualizarCandidatura(id: string, mudancas: Partial<Candidatura>, evento?: NovoEvento): Promise<void>
  apagarCandidatura(id: string): Promise<void>
  eventos(candidaturaId: string): Promise<Evento[]>
  adicionarEvento(candidaturaId: string, e: NovoEvento): Promise<void>

  avisos(): Promise<Aviso[]>
  marcarAvisoLido(id: string): Promise<void>
  vincularAviso(id: string, candidaturaId: string | null): Promise<void>

  lerPrint(arquivo: File): Promise<ItemExtraido[]>
  importar(itens: ItemExtraido[]): Promise<number>

  perguntaDaSemana(semana: string): Promise<string>
  respostaDaSemana(semana: string): Promise<RespostaSemanal | null>
  responderSemana(r: RespostaSemanal): Promise<void>

  registrarUso(tipo: string): void
  ehAdmin(): Promise<boolean>
  metricas(): Promise<Metricas>
  apagarMeusDados(): Promise<void>

  /** Só na demonstração: cria um aviso como se tivesse chegado por e-mail. */
  simularEmail?(): Promise<void>
}

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const chave = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined
const dominio = (import.meta.env.VITE_DOMINIO_ENTRADA as string | undefined) || 'entrada.hig.app.br'

export const api: Api = url && chave ? criarApiSupabase(url, chave, dominio) : criarApiDemo(dominio)
