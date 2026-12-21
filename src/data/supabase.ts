import { createClient } from '@supabase/supabase-js'
import type { Api, NovoEvento } from './api'
import { arquivoParaBase64 } from './arquivo'
import { PERGUNTA_PADRAO, STATUS } from './dominio'
import type { Aviso, Candidatura, Evento, ItemExtraido, Metricas, Perfil } from './tipos'

export function criarApiSupabase(url: string, chave: string, dominioEntrada: string): Api {
  const sb = createClient(url, chave, { auth: { persistSession: true, detectSessionInUrl: true } })

  async function falha<T>(p: PromiseLike<{ data: T; error: { message: string } | null }>): Promise<T> {
    const { data, error } = await p
    if (error) throw new Error(error.message)
    return data
  }

  async function email(): Promise<string> {
    const { data } = await sb.auth.getUser()
    if (!data.user?.email) throw new Error('Sessão expirada. Entre de novo.')
    return data.user.email
  }

  const api: Api = {
    modo: 'supabase',
    dominioEntrada,

    async sessao() {
      const { data } = await sb.auth.getSession()
      return data.session?.user.email ? { email: data.session.user.email } : null
    },
    aoMudarSessao(cb) {
      const { data } = sb.auth.onAuthStateChange(() => cb())
      return () => data.subscription.unsubscribe()
    },
    async entrar(e) {
      const { error } = await sb.auth.signInWithOtp({
        email: e.trim().toLowerCase(),
        options: { emailRedirectTo: window.location.origin, shouldCreateUser: true },
      })
      if (error) {
        if (/grupo de teste|Database error/i.test(error.message)) {
          throw new Error('Este e-mail não está na lista do grupo de teste. Confira se é o mesmo que você usou na lista de espera.')
        }
        throw new Error(error.message)
      }
    },
    async sair() {
      await sb.auth.signOut()
    },
    async perfil() {
      const p = await falha(sb.from('perfis').select('id, nome, aceitou_termos_em, token_encaminhamento, lembretes').single())
      return { ...(p as Omit<Perfil, 'email'>), email: await email() }
    },
    async aceitarTermos(nome) {
      const { data } = await sb.auth.getUser()
      await falha(sb.from('perfis').update({ nome, aceitou_termos_em: new Date().toISOString() }).eq('id', data.user!.id))
    },
    async atualizarPerfil(mudancas) {
      const { data } = await sb.auth.getUser()
      await falha(sb.from('perfis').update(mudancas).eq('id', data.user!.id))
    },
    async reportarProblema(texto, tela) {
      await falha(sb.from('problemas').insert({ texto, tela, navegador: navigator.userAgent.slice(0, 200) }))
      api.registrarUso('relatou_problema')
    },

    async candidaturas() {
      return (await falha(sb.from('candidaturas').select('*').order('ultimo_evento_em', { ascending: false }))) as Candidatura[]
    },
    async candidatura(id) {
      return (await falha(sb.from('candidaturas').select('*').eq('id', id).maybeSingle())) as Candidatura | null
    },
    async criarCandidatura(n) {
      const c = (await falha(sb.from('candidaturas').insert(n).select('*').single())) as Candidatura
      await api.adicionarEvento(c.id, {
        tipo: 'criada',
        titulo: n.status === 'salva' ? 'Vaga salva' : 'Candidatura registrada',
        detalhe: `Status: ${STATUS[n.status].rotulo}`,
      })
      api.registrarUso('criou_candidatura')
      return c
    },
    async atualizarCandidatura(id, mudancas, evento) {
      const { id: _i, criada_em: _c, ...resto } = mudancas
      void _i; void _c
      await falha(sb.from('candidaturas').update(resto).eq('id', id))
      if (evento) await api.adicionarEvento(id, evento)
      if (mudancas.status) api.registrarUso('mudou_status')
    },
    async apagarCandidatura(id) {
      await falha(sb.from('candidaturas').delete().eq('id', id))
    },
    async eventos(id) {
      return ((await falha(sb.from('eventos').select('*').eq('candidatura_id', id).order('ocorrido_em', { ascending: false }))) ?? []) as Evento[]
    },
    async adicionarEvento(id, e: NovoEvento) {
      await falha(sb.from('eventos').insert({ candidatura_id: id, tipo: e.tipo, titulo: e.titulo, detalhe: e.detalhe ?? null }))
    },

    async avisos() {
      return ((await falha(sb.from('avisos').select('*').order('recebido_em', { ascending: false }).limit(200))) ?? []) as Aviso[]
    },
    async marcarAvisoLido(id) {
      await falha(sb.from('avisos').update({ lido: true }).eq('id', id))
      api.registrarUso('leu_aviso')
    },
    async vincularAviso(id, candidaturaId) {
      await falha(sb.from('avisos').update({ candidatura_id: candidaturaId }).eq('id', id))
    },

    async lerPrint(arquivo) {
      const { base64, tipo } = await arquivoParaBase64(arquivo)
      const { data, error } = await sb.functions.invoke('ler-print', { body: { imagem: base64, tipo } })
      if (error) throw new Error('Não consegui ler o print agora. Tente de novo em instantes.')
      api.registrarUso('enviou_print')
      return (data?.itens ?? []) as ItemExtraido[]
    },
    async importar(itens) {
      let n = 0
      for (const it of itens) {
        await api.criarCandidatura({
          cargo: it.cargo, empresa: it.empresa, plataforma: it.plataforma, status: it.status,
          candidatou_em: it.data, origem: 'print',
        })
        n++
      }
      return n
    },

    async perguntaDaSemana(semana) {
      const { data } = await sb.from('perguntas_semanais').select('texto').eq('semana', semana).maybeSingle()
      return (data?.texto as string | undefined) || PERGUNTA_PADRAO
    },
    async respostaDaSemana(semana) {
      const { data } = await sb.from('respostas_semanais').select('semana, pergunta, nota, texto').eq('semana', semana).maybeSingle()
      return data ?? null
    },
    async responderSemana(r) {
      await falha(sb.from('respostas_semanais').upsert(r, { onConflict: 'user_id,semana' }))
      api.registrarUso('respondeu_semana')
    },

    registrarUso(tipo) {
      void sb.from('uso').insert({ tipo }).then(() => undefined)
    },
    async ehAdmin() {
      const { data } = await sb.rpc('eh_admin')
      return data === true
    },
    async metricas() {
      return (await falha(sb.rpc('metricas_teste'))) as Metricas
    },
    async apagarMeusDados() {
      await falha(sb.rpc('apagar_meus_dados'))
      await sb.auth.signOut()
    },
  }
  return api
}
