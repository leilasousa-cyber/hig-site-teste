export type Status =
  | 'salva'
  | 'enviada'
  | 'em_analise'
  | 'teste'
  | 'entrevista'
  | 'aguardando_retorno'
  | 'proposta'
  | 'encerrada'

export type Desfecho = 'proposta_aceita' | 'recusa' | 'desistencia' | 'sem_retorno' | 'vaga_fechada'
export type Origem = 'manual' | 'link' | 'email' | 'print'
export type Plataforma = 'gupy' | 'linkedin' | 'indeed' | 'vagas' | 'catho' | 'infojobs' | 'email' | 'outra'

export interface Candidatura {
  id: string
  cargo: string
  empresa: string
  plataforma: Plataforma
  link: string | null
  local: string | null
  status: Status
  desfecho: Desfecho | null
  proxima_acao: string | null
  proxima_data: string | null
  notas: string | null
  origem: Origem
  candidatou_em: string | null
  ultimo_evento_em: string
  criada_em: string
  preparo?: { feitos?: string[]; notas?: string } | null
}

export interface Evento {
  id: string
  candidatura_id: string
  tipo: string
  titulo: string
  detalhe: string | null
  origem: Origem | 'sistema'
  ocorrido_em: string
}

export interface Aviso {
  id: string
  candidatura_id: string | null
  plataforma: Plataforma
  remetente: string | null
  assunto: string | null
  trecho: string | null
  tipo: string | null
  link: string | null
  lido: boolean
  recebido_em: string
  alerta?: string | null
}

export interface Perfil {
  id: string
  email: string
  nome: string | null
  aceitou_termos_em: string | null
  token_encaminhamento: string
  lembretes: boolean
}

export interface NovaCandidatura {
  cargo: string
  empresa: string
  plataforma: Plataforma
  link?: string | null
  local?: string | null
  status: Status
  candidatou_em?: string | null
  proxima_acao?: string | null
  proxima_data?: string | null
  origem: Origem
}

/** Linha extraída de um print, antes de a pessoa confirmar. */
export interface ItemExtraido {
  cargo: string
  empresa: string
  plataforma: Plataforma
  status: Status
  data: string | null
}

export interface RespostaSemanal {
  semana: string
  pergunta: string
  nota: number | null
  texto: string | null
}

export interface Metricas {
  convidados: number
  entraram: number
  aceitaram_termos: number
  ativos_7d: number
  ativos_hoje: number
  candidaturas: number
  candidaturas_por_origem: Record<string, number>
  candidaturas_por_status: Record<string, number>
  media_por_pessoa: number | null
  avisos_recebidos: number
  pessoas_com_encaminhamento: number
  uso_por_tipo: Record<string, number>
  ativos_por_dia: { dia: string; pessoas: number }[]
  respostas_semanais: { semana: string; respostas: number; nota_media: number }[]
  comentarios_semanais: { semana: string; nota: number | null; texto: string }[]
  problemas?: { tela: string | null; texto: string; navegador: string | null; quando: string }[]
  avisos_com_alerta?: number
  lembretes_enviados?: number
  lembretes_desligados?: number
}
