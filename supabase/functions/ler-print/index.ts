// Lê um print de "Minhas candidaturas" e devolve a lista para a pessoa confirmar.
// A imagem não é guardada: vai para a API do Claude e é descartada.
// Segredos (Supabase › Edge Functions › Secrets): ANTHROPIC_API_KEY
import Anthropic from 'npm:@anthropic-ai/sdk@1'
import { createClient } from 'npm:@supabase/supabase-js@2'

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const TIPOS = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'] as const
const LIMITE_DIA = 20
const PLATAFORMAS = ['gupy', 'linkedin', 'indeed', 'vagas', 'catho', 'infojobs', 'email', 'outra']
const STATUS = ['salva', 'enviada', 'em_analise', 'teste', 'entrevista', 'aguardando_retorno', 'proposta', 'encerrada']

const ESQUEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['itens'],
  properties: {
    itens: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['cargo', 'empresa', 'plataforma', 'status', 'data'],
        properties: {
          cargo: { type: 'string' },
          empresa: { type: 'string' },
          plataforma: { type: 'string', enum: PLATAFORMAS },
          status: { type: 'string', enum: STATUS },
          data: { type: ['string', 'null'], description: 'Data da candidatura em AAAA-MM-DD, ou null se não aparecer' },
        },
      },
    },
  },
}

const INSTRUCOES = `Você recebe o print de uma tela de "minhas candidaturas" de uma plataforma de vagas brasileira (Gupy, LinkedIn, Indeed, Vagas.com, Catho, InfoJobs ou parecida).
Liste cada candidatura visível no print, exatamente como aparece: cargo e empresa sem inventar nem completar nomes cortados.
- plataforma: deduza pela aparência e pelos textos da tela; use "outra" se não der para saber.
- status: converta o rótulo mostrado. "Candidatura enviada/recebida/inscrito" = enviada; "em análise/currículo visualizado/em avaliação" = em_analise; "teste/desafio/etapa online" = teste; "entrevista" = entrevista; "proposta" = proposta; "encerrada/finalizada/não selecionado/vaga fechada" = encerrada. Na dúvida, enviada.
- data: só se a data da candidatura estiver escrita no print. Datas relativas ("há 3 dias") convertem a partir de hoje, ${new Date().toISOString().slice(0, 10)}. Sem data visível, null.
Se a imagem não for uma lista de candidaturas, devolva itens vazio.`

const json = (corpo: unknown, status = 200) =>
  new Response(JSON.stringify(corpo), { status, headers: { ...CORS, 'Content-Type': 'application/json' } })

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  if (req.method !== 'POST') return json({ erro: 'Use POST.' }, 405)

  // Quem chama precisa estar logado no site.
  const auth = req.headers.get('Authorization') ?? ''
  const usuario = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: auth } },
  })
  const { data: quem } = await usuario.auth.getUser()
  if (!quem.user) return json({ erro: 'Entre no site para enviar um print.' }, 401)

  // Limite diário por pessoa, para o custo da IA não fugir do controle.
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
  const desde = new Date(Date.now() - 86_400_000).toISOString()
  const { count } = await admin.from('uso').select('id', { count: 'exact', head: true })
    .eq('user_id', quem.user.id).eq('tipo', 'print_lido').gte('criado_em', desde)
  if ((count ?? 0) >= LIMITE_DIA) return json({ erro: 'Você chegou ao limite de prints de hoje. Amanhã libera de novo.' }, 429)

  let corpo: { imagem?: string; tipo?: string }
  try { corpo = await req.json() } catch { return json({ erro: 'Corpo inválido.' }, 400) }
  const tipo = (TIPOS as readonly string[]).includes(corpo.tipo ?? '') ? (corpo.tipo as (typeof TIPOS)[number]) : null
  if (!corpo.imagem || !tipo) return json({ erro: 'Envie uma imagem JPG, PNG ou WebP.' }, 400)
  if (corpo.imagem.length > 7_000_000) return json({ erro: 'Imagem grande demais.' }, 413)

  const claude = new Anthropic({ apiKey: Deno.env.get('ANTHROPIC_API_KEY')! })
  try {
    const resposta = await claude.beta.messages.create({
      model: 'claude-opus-5-5',
      max_tokens: 16000,
      // Se o modelo principal recusar, a própria API tenta de novo num modelo de reserva.
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: 'low', format: { type: 'json_schema', schema: ESQUEMA } },
      messages: [{
        role: 'user',
        content: [
          { type: 'image', source: { type: 'base64', media_type: tipo, data: corpo.imagem } },
          { type: 'text', text: INSTRUCOES },
        ],
      }],
    })

    if (resposta.stop_reason === 'refusal') return json({ itens: [] })
    const texto = resposta.content.find((b) => b.type === 'text')
    const lido = texto && texto.type === 'text' ? JSON.parse(texto.text) : { itens: [] }
    await admin.from('uso').insert({ user_id: quem.user.id, tipo: 'print_lido' })
    return json({ itens: Array.isArray(lido.itens) ? lido.itens.slice(0, 60) : [] })
  } catch (e) {
    if (e instanceof Anthropic.RateLimitError) return json({ erro: 'Muita gente lendo prints agora. Tente em um minuto.' }, 429)
    if (e instanceof Anthropic.APIError) {
      console.error('Claude API', e.status, e.message)
      return json({ erro: 'Não consegui ler o print agora.' }, 502)
    }
    console.error(e)
    return json({ erro: 'Não consegui ler o print agora.' }, 500)
  }
})
