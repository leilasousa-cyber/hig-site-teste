// Worker de e-mail da Cloudflare: recebe tudo que chega em *@<dominio de entrada>,
// extrai remetente, assunto e texto, e repassa para a função receber-email do Supabase.
import PostalMime from 'postal-mime'

interface Env {
  URL_FUNCAO: string // https://<projeto>.supabase.co/functions/v1/receber-email
  HIG_SEGREDO_ENTRADA: string
}

export default {
  async email(mensagem: ForwardableEmailMessage, env: Env): Promise<void> {
    if (mensagem.rawSize > 2_000_000) {
      mensagem.setReject('Mensagem grande demais.')
      return
    }
    const bruto = await new Response(mensagem.raw).arrayBuffer()
    const email = await PostalMime.parse(bruto)
    const texto = email.text ?? (email.html ? email.html.replace(/<[^>]+>/g, ' ') : '')

    const r = await fetch(env.URL_FUNCAO, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-hig-segredo': env.HIG_SEGREDO_ENTRADA },
      body: JSON.stringify({
        para: mensagem.to,
        de: email.from?.address ? `${email.from.name ?? ''} <${email.from.address}>` : mensagem.from,
        assunto: email.subject ?? '',
        texto: texto.slice(0, 20_000),
      }),
    })
    if (!r.ok) console.error('receber-email respondeu', r.status, await r.text())
  },
}
