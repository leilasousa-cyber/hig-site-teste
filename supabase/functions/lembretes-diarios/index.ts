// Lembrete diário por e-mail (8h, agendado pelo pg_cron do 0003). Só manda quando há algo para a pessoa:
// próximo passo hoje ou amanhã, avisos novos, ou uma vaga que completou 7, 14 ou 30 dias sem resposta.
// Segredos: HIG_SEGREDO_CRON, RESEND_API_KEY, LEMBRETE_REMETENTE (ex.: "Hig <lembretes@seudominio.com.br>"), SITE_URL
import { createClient } from 'npm:@supabase/supabase-js@2'

const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
const json = (c: unknown, s = 200) => new Response(JSON.stringify(c), { status: s, headers: { 'Content-Type': 'application/json' } })
const espera = (ms: number) => new Promise((r) => setTimeout(r, ms))

const fmtDia = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' })
const fmtHora = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit' })
const diaSP = (d: Date) => fmtDia.format(d) // AAAA-MM-DD
const diasEntre = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000)
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)

interface Cand { id: string; cargo: string; empresa: string; status: string; proxima_acao: string | null; proxima_data: string | null; ultimo_evento_em: string }

function itensDoDia(cands: Cand[], avisosNovos: number, hoje: string): string[] {
  const itens: string[] = []
  for (const c of cands) {
    if (c.status === 'encerrada' || !c.proxima_data) continue
    const d = diasEntre(hoje, diaSP(new Date(c.proxima_data)))
    const hora = fmtHora.format(new Date(c.proxima_data))
    const quando = hora === '00:00' ? '' : ` às ${hora.replace(':00', 'h').replace(':', 'h')}`
    if (d === 0) itens.push(`Hoje${quando}: ${c.proxima_acao ?? 'próximo passo'} · ${c.cargo} na ${c.empresa}`)
    if (d === 1) itens.push(`Amanhã${quando}: ${c.proxima_acao ?? 'próximo passo'} · ${c.cargo} na ${c.empresa}`)
  }
  if (avisosNovos > 0) itens.push(avisosNovos === 1 ? 'Chegou 1 aviso novo das plataformas.' : `Chegaram ${avisosNovos} avisos novos das plataformas.`)
  for (const c of cands) {
    if (!['enviada', 'em_analise', 'aguardando_retorno'].includes(c.status)) continue
    const d = diasEntre(diaSP(new Date(c.ultimo_evento_em)), hoje)
    if (d === 7 || d === 14) itens.push(`Faz ${d} dias sem resposta da ${c.empresa} (${c.cargo}). Dá para mandar um follow-up: o texto está pronto no Hig.`)
    if (d === 30) itens.push(`Faz 30 dias sem resposta da ${c.empresa} (${c.cargo}). Se quiser, arquive com um toque.`)
  }
  return itens
}

function email(nome: string | null, itens: string[], site: string) {
  const ola = nome ? `Bom dia, ${esc(nome.split(' ')[0])}.` : 'Bom dia.'
  const assunto = itens.length === 1 ? itens[0].split(' · ')[0].slice(0, 90) : `${itens.length} coisas aguardam você no Hig hoje`
  const lista = itens.map((i) => `<li style="margin:0 0 10px">${esc(i)}</li>`).join('')
  const html = `<!doctype html><html lang="pt-BR"><body style="margin:0;background:#EEF2FF;font-family:Nunito,Arial,sans-serif;color:#0B0B0B">
<div style="max-width:520px;margin:0 auto;padding:28px 21px">
<div style="font-size:28px;font-weight:800;margin-bottom:21px">Hig<span style="color:#2563EB">.</span></div>
<div style="background:#ffffff;border-radius:21px;padding:24px 24px 14px">
<p style="margin:0 0 14px;font-size:18px;font-weight:800">${ola}</p>
<p style="margin:0 0 14px;color:#6B7280">O que pede sua atenção hoje:</p>
<ul style="margin:0;padding-left:20px;font-size:16px;line-height:1.45">${lista}</ul>
<p style="margin:21px 0 14px"><a href="${site}" style="display:inline-block;background:#2563EB;color:#ffffff;text-decoration:none;font-weight:800;padding:13px 24px;border-radius:999px">Abrir o Hig</a></p>
</div>
<p style="font-size:13px;color:#6B7280;margin:21px 7px">Você recebe este e-mail porque faz parte do grupo de teste do Hig. Para parar, desligue em Você › Lembretes por e-mail.</p>
</div></body></html>`
  const texto = `${ola}\n\nO que pede sua atenção hoje:\n${itens.map((i) => `- ${i}`).join('\n')}\n\nAbrir o Hig: ${site}\n\nPara parar, desligue em Você › Lembretes por e-mail.`
  return { assunto, html, texto }
}

Deno.serve(async (req) => {
  if (req.headers.get('x-hig-segredo') !== Deno.env.get('HIG_SEGREDO_CRON')) return json({ erro: 'Não autorizado.' }, 401)
  const site = Deno.env.get('SITE_URL') ?? ''
  const hoje = diaSP(new Date())
  const ontem = new Date(Date.now() - 86_400_000).toISOString()

  const { data: perfis } = await sb.from('perfis').select('id, nome, ultimo_lembrete')
    .eq('lembretes', true).not('aceitou_termos_em', 'is', null)
  const emails = new Map<string, string>()
  for (let pagina = 1; ; pagina++) {
    const { data } = await sb.auth.admin.listUsers({ page: pagina, perPage: 1000 })
    for (const u of data?.users ?? []) if (u.email) emails.set(u.id, u.email)
    if (!data || data.users.length < 1000) break
  }

  let enviados = 0
  for (const p of perfis ?? []) {
    if (p.ultimo_lembrete === hoje || !emails.has(p.id)) continue
    const [{ data: cands }, { count: avisosNovos }] = await Promise.all([
      sb.from('candidaturas').select('id, cargo, empresa, status, proxima_acao, proxima_data, ultimo_evento_em').eq('user_id', p.id),
      sb.from('avisos').select('id', { count: 'exact', head: true }).eq('user_id', p.id).eq('lido', false).gte('recebido_em', ontem),
    ])
    const itens = itensDoDia((cands ?? []) as Cand[], avisosNovos ?? 0, hoje)
    if (!itens.length) continue

    const { assunto, html, texto } = email(p.nome, itens, site)
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${Deno.env.get('RESEND_API_KEY')}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: Deno.env.get('LEMBRETE_REMETENTE'), to: [emails.get(p.id)], subject: assunto, html, text: texto }),
    })
    if (!r.ok) { console.error('Resend', r.status, await r.text()); continue }
    await sb.from('perfis').update({ ultimo_lembrete: hoje }).eq('id', p.id)
    await sb.from('lembretes_enviados').insert({ user_id: p.id, itens: itens.length })
    enviados++
    await espera(600) // respeita o limite de envio por segundo
  }
  return json({ ok: true, enviados })
})
