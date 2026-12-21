// Recebe um e-mail encaminhado (já convertido em JSON pelo Worker de e-mail da Cloudflare),
// descobre de quem é pelo endereço <token>@<dominio>, classifica e vira aviso + evento na vaga.
// Guarda só remetente, assunto e um trecho curto. O e-mail inteiro é descartado.
// Segredos: HIG_SEGREDO_ENTRADA (o mesmo configurado no Worker).
import { createClient } from 'npm:@supabase/supabase-js@2'

type Tipo = 'confirmacao_gmail' | 'confirmacao' | 'visualizado' | 'teste' | 'entrevista' | 'recusa' | 'proposta' | 'mensagem'
interface Email { para: string; de: string; assunto?: string; texto?: string }

const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
const json = (c: unknown, s = 200) => new Response(JSON.stringify(c), { status: s, headers: { 'Content-Type': 'application/json' } })

const semAcento = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

function plataforma(remetente: string, texto: string): string {
  const s = semAcento(`${remetente} ${texto.slice(0, 2000)}`)
  if (/gupy\.(io|com)/.test(s)) return 'gupy'
  if (/linkedin\.com/.test(s)) return 'linkedin'
  if (/indeed\./.test(s)) return 'indeed'
  if (/vagas\.com/.test(s)) return 'vagas'
  if (/catho\.com/.test(s)) return 'catho'
  if (/infojobs\./.test(s)) return 'infojobs'
  return 'email'
}

function classificar(de: string, assunto: string, texto: string): Tipo {
  if (/forwarding-noreply@google\.com/i.test(de)) return 'confirmacao_gmail'
  const s = semAcento(`${assunto}\n${texto.slice(0, 3000)}`)
  if (/seguir com outr|nao (foi|fomos|seguiremos|avancaremos)|nao selecionad|optamos por|encerramos (o|a) processo|outro(s)? candidat/.test(s)) return 'recusa'
  if (/proposta (de trabalho|de emprego|salarial)|carta.oferta|oferta de emprego/.test(s)) return 'proposta'
  if (/entrevista/.test(s)) return 'entrevista'
  if (/\bteste\b|desafio|avaliacao online|etapa online|case pratico/.test(s)) return 'teste'
  if (/visualiz|em analise|seu curriculo foi (visto|lido)/.test(s)) return 'visualizado'
  if (/candidatura (foi )?(enviada|recebida|realizada|registrada)|recebemos (sua|o seu)|inscricao (confirmada|realizada)|obrigad[oa] por se candidatar/.test(s)) return 'confirmacao'
  return 'mensagem'
}

const TITULO: Record<Tipo, string> = {
  confirmacao_gmail: 'Código de confirmação do Gmail', confirmacao: 'Candidatura confirmada pela plataforma',
  visualizado: 'Currículo visualizado', teste: 'Convite para teste', entrevista: 'Convite para entrevista',
  recusa: 'A empresa respondeu: não seguiu com você', proposta: 'Possível proposta', mensagem: 'Nova mensagem',
}
// Só avança a etapa (nunca volta, nunca encerra sozinho: recusa e proposta a pessoa confirma).
const AVANCA: Partial<Record<Tipo, string>> = { visualizado: 'em_analise', teste: 'teste', entrevista: 'entrevista' }
const ORDEM = ['salva', 'enviada', 'em_analise', 'teste', 'entrevista', 'aguardando_retorno', 'proposta', 'encerrada']

// Sinais de golpe (mesma lista de src/data/dominio.ts). Lidos no e-mail inteiro, antes de cortar o trecho.
const SINAIS: [RegExp, string][] = [
  [/\b(taxa|pix|pagamento|pagar|deposit|boleto)\b.{0,40}\b(inscri|cadastr|curso|exame|uniforme|treinamento|material|vaga)|\b(curso|exame|treinamento)\b.{0,30}\b(obrigat|pago|pagar)/i, 'pede pagamento para participar'],
  [/whats?app|wa\.me\//i, 'conversa só pelo WhatsApp'],
  [/selfie|reconhecimento facial|foto do (seu )?rosto/i, 'pede selfie ou reconhecimento facial'],
  [/(dados|conta) banc|cart[aã]o de cr[eé]dito|senha do banco|n[uú]mero do cart/i, 'pede dados bancários'],
  [/ganh(e|ar) (at[eé] )?r\$ ?\d+[^ ]* (por|ao) dia|renda extra garantida|sem experi[eê]ncia.{0,20}r\$ ?\d{4,}/i, 'promete ganho alto e fácil'],
  [/bit\.ly|encurtador|tinyurl|cutt\.ly|is\.gd/i, 'usa link encurtado'],
]
const sinaisDeGolpe = (t: string) => SINAIS.filter(([re]) => re.test(t)).map(([, m]) => m)

function trecho(texto: string, tipo: Tipo): string {
  const limpo = texto.replace(/\r/g, '').split('\n').filter((l) => !/^\s*>/.test(l)).join(' ').replace(/\s+/g, ' ').trim()
  if (tipo === 'confirmacao_gmail') {
    const codigo = limpo.match(/\b\d{9}\b/)?.[0]
    const link = limpo.match(/https:\/\/mail(-settings)?\.google\.com\/\S+/)?.[0]
    return [codigo ? `Código: ${codigo}` : null, link ? `Ou confirme pelo link: ${link}` : null].filter(Boolean).join(' · ') || limpo.slice(0, 280)
  }
  return limpo.length > 280 ? `${limpo.slice(0, 277)}…` : limpo
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ erro: 'Use POST.' }, 405)
  if (req.headers.get('x-hig-segredo') !== Deno.env.get('HIG_SEGREDO_ENTRADA')) return json({ erro: 'Não autorizado.' }, 401)

  let e: Email
  try { e = await req.json() } catch { return json({ erro: 'Corpo inválido.' }, 400) }
  const token = (e.para ?? '').split('@')[0]?.toLowerCase().replace(/[^a-z0-9]/g, '')
  if (!token) return json({ erro: 'Sem destinatário.' }, 400)

  const { data: perfil } = await sb.from('perfis').select('id').eq('token_encaminhamento', token).maybeSingle()
  if (!perfil) return json({ ok: true, ignorado: 'endereço desconhecido' }) // não revela se o endereço existe

  const assunto = (e.assunto ?? '').slice(0, 200)
  const texto = e.texto ?? ''
  const tipo = classificar(e.de ?? '', assunto, texto)
  const plat = plataforma(e.de ?? '', texto)

  // Liga à vaga: procura o nome da empresa (ou o cargo) no assunto e no começo do texto.
  let candidatura: { id: string; status: string } | null = null
  if (tipo !== 'confirmacao_gmail') {
    const { data: cands } = await sb.from('candidaturas').select('id, empresa, cargo, status, plataforma')
      .eq('user_id', perfil.id).neq('status', 'encerrada')
    const alvo = semAcento(`${assunto}\n${texto.slice(0, 4000)}`)
    let melhor = 0
    for (const c of cands ?? []) {
      let pontos = 0
      if (c.empresa && c.empresa.length > 2 && alvo.includes(semAcento(c.empresa))) pontos += 2
      if (c.cargo && c.cargo.length > 3 && alvo.includes(semAcento(c.cargo))) pontos += 1
      if (pontos && c.plataforma === plat) pontos += 0.5
      if (pontos > melhor) { melhor = pontos; candidatura = { id: c.id, status: c.status } }
    }
  }

  const link = texto.match(/https:\/\/[^\s<>"']+/)?.[0] ?? null
  await sb.from('avisos').insert({
    user_id: perfil.id, candidatura_id: candidatura?.id ?? null, plataforma: plat,
    remetente: (e.de ?? '').replace(/<.*>/, '').trim().slice(0, 120) || null,
    assunto: tipo === 'confirmacao_gmail' ? TITULO.confirmacao_gmail : assunto || null,
    trecho: trecho(texto, tipo), tipo, link: tipo === 'confirmacao_gmail' ? null : link,
    // Plataformas conhecidas mencionam WhatsApp em rodapé; só alerta quando o remetente não é uma delas.
    alerta: tipo === 'confirmacao_gmail' ? null
      : (sinaisDeGolpe(`${assunto}\n${texto}`).filter((s) => plat === 'email' || s !== 'conversa só pelo WhatsApp').join(' · ') || null),
  })
  await sb.from('uso').insert({ user_id: perfil.id, tipo: 'aviso_recebido' })

  if (candidatura) {
    await sb.from('eventos').insert({
      user_id: perfil.id, candidatura_id: candidatura.id, tipo: 'mensagem', titulo: TITULO[tipo],
      detalhe: assunto || null, origem: 'email',
    })
    const nova = AVANCA[tipo]
    if (nova && ORDEM.indexOf(nova) > ORDEM.indexOf(candidatura.status)) {
      await sb.from('candidaturas').update({ status: nova }).eq('id', candidatura.id)
    }
  }
  return json({ ok: true, tipo, ligado: !!candidatura })
})
