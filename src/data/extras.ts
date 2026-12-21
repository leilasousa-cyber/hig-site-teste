import { DESFECHOS, diasAte, PLATAFORMAS, STATUS } from './dominio'
import type { Candidatura } from './tipos'

const semAcento = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()

/** Já existe candidatura igual (mesma empresa e cargo parecido)? */
export function duplicada(lista: Candidatura[], cargo: string, empresa: string): Candidatura | null {
  const e = semAcento(empresa), c = semAcento(cargo)
  if (!e || !c) return null
  return lista.find((x) => semAcento(x.empresa) === e && (semAcento(x.cargo) === c || semAcento(x.cargo).includes(c) || c.includes(semAcento(x.cargo)))) ?? null
}

export function busca(c: Candidatura, termo: string): boolean {
  const t = semAcento(termo)
  return !t || semAcento(`${c.cargo} ${c.empresa} ${PLATAFORMAS[c.plataforma]} ${c.local ?? ''}`).includes(t)
}

/** Números pessoais: o que mostra que a busca está andando, sem dramatizar. */
export function resumoPessoal(lista: Candidatura[], agora = Date.now()) {
  const mes = new Date(agora); mes.setDate(1); mes.setHours(0, 0, 0, 0)
  const doMes = lista.filter((c) => c.candidatou_em && new Date(c.candidatou_em + 'T12:00:00') >= mes)
  const enviadas = lista.filter((c) => c.status !== 'salva')
  const responderam = enviadas.filter((c) => STATUS[c.status].ordem >= STATUS.em_analise.ordem || (c.status === 'encerrada' && c.desfecho !== 'sem_retorno'))
  const entrevistas = lista.filter((c) => ['entrevista', 'aguardando_retorno', 'proposta'].includes(c.status) || c.desfecho === 'proposta_aceita')
  const porPlataforma = new Map<string, number>()
  for (const c of enviadas) porPlataforma.set(PLATAFORMAS[c.plataforma], (porPlataforma.get(PLATAFORMAS[c.plataforma]) ?? 0) + 1)
  return {
    ativas: lista.filter((c) => c.status !== 'encerrada' && c.status !== 'salva').length,
    doMes: doMes.length,
    taxaResposta: enviadas.length ? Math.round((responderam.length / enviadas.length) * 100) : null,
    entrevistas: entrevistas.length,
    porPlataforma: [...porPlataforma.entries()].sort((a, b) => b[1] - a[1]),
  }
}

/** Próximos passos com data, do mais próximo ao mais distante (atrasados primeiro). */
export function agenda(lista: Candidatura[]) {
  return lista
    .filter((c) => c.proxima_data && c.status !== 'encerrada')
    .map((c) => ({ c, dias: diasAte(c.proxima_data!) }))
    .sort((a, b) => a.c.proxima_data!.localeCompare(b.c.proxima_data!))
}

/** O que entraria no lembrete de amanhã cedo (mesma regra da função lembretes-diarios). */
export function itensDoLembrete(lista: Candidatura[], avisosNaoLidos: number): string[] {
  const itens: string[] = []
  const amanha = Date.now() + 86_400_000
  for (const c of lista) {
    if (c.status === 'encerrada' || !c.proxima_data) continue
    const d = diasAte(c.proxima_data, amanha)
    if (d === 0) itens.push(`Hoje: ${c.proxima_acao ?? 'próximo passo'} · ${c.cargo} na ${c.empresa}`)
    if (d === 1) itens.push(`Amanhã: ${c.proxima_acao ?? 'próximo passo'} · ${c.cargo} na ${c.empresa}`)
  }
  if (avisosNaoLidos > 0) itens.push(avisosNaoLidos === 1 ? 'Chegou 1 aviso novo das plataformas.' : `Chegaram ${avisosNaoLidos} avisos novos das plataformas.`)
  for (const c of lista) {
    if (!['enviada', 'em_analise', 'aguardando_retorno'].includes(c.status)) continue
    const d = -diasAte(c.ultimo_evento_em, amanha)
    if (d === 7 || d === 14) itens.push(`Faz ${d} dias sem resposta da ${c.empresa} (${c.cargo}). Dá para mandar um follow-up.`)
    if (d === 30) itens.push(`Faz 30 dias sem resposta da ${c.empresa} (${c.cargo}). Se quiser, arquive com um toque.`)
  }
  return itens
}

export function grupoDoDia(dias: number): string {
  if (dias < 0) return 'Passou do prazo'
  if (dias === 0) return 'Hoje'
  if (dias === 1) return 'Amanhã'
  if (dias <= 7) return 'Nos próximos 7 dias'
  return 'Mais adiante'
}

function baixar(nome: string, tipo: string, conteudo: string) {
  const url = URL.createObjectURL(new Blob([conteudo], { type: tipo }))
  const a = document.createElement('a')
  a.href = url; a.download = nome
  document.body.appendChild(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** Arquivo .ics para levar o próximo passo ao Google Agenda, Outlook ou iPhone. */
export function baixarEvento(c: Candidatura) {
  if (!c.proxima_data) return
  const ini = new Date(c.proxima_data)
  const fim = new Date(ini.getTime() + 60 * 60 * 1000)
  const f = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
  const esc = (s: string) => s.replace(/[\\,;]/g, (m) => `\\${m}`).replace(/\n/g, '\\n')
  const linhas = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Hig//Grupo de teste//PT', 'BEGIN:VEVENT',
    `UID:${c.id}-${f(ini)}@hig`, `DTSTAMP:${f(new Date())}`, `DTSTART:${f(ini)}`, `DTEND:${f(fim)}`,
    `SUMMARY:${esc(`${c.proxima_acao ?? 'Próximo passo'} · ${c.empresa}`)}`,
    `DESCRIPTION:${esc(`${c.cargo} na ${c.empresa}${c.link ? `\n${c.link}` : ''}`)}`,
    'BEGIN:VALARM', 'TRIGGER:-PT1H', 'ACTION:DISPLAY', 'DESCRIPTION:Lembrete do Hig', 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR',
  ]
  baixar(`hig-${c.empresa.replace(/\W+/g, '-').toLowerCase()}.ics`, 'text/calendar', linhas.join('\r\n'))
}

/** Planilha (CSV, abre no Excel e no Google Planilhas) com todas as candidaturas. */
export function baixarPlanilha(lista: Candidatura[]) {
  const cab = ['Cargo', 'Empresa', 'Plataforma', 'Etapa', 'Desfecho', 'Candidatura em', 'Próximo passo', 'Data do próximo passo', 'Local', 'Link', 'Anotações']
  const q = (v: string | null | undefined) => `"${(v ?? '').replace(/"/g, '""')}"`
  const linhas = lista.map((c) => [
    c.cargo, c.empresa, PLATAFORMAS[c.plataforma], STATUS[c.status].rotulo, c.desfecho ? DESFECHOS[c.desfecho] : '',
    c.candidatou_em ?? '', c.proxima_acao ?? '', c.proxima_data ? new Date(c.proxima_data).toLocaleString('pt-BR') : '',
    c.local ?? '', c.link ?? '', c.notas ?? '',
  ].map(q).join(';'))
  baixar('minhas-candidaturas-hig.csv', 'text/csv;charset=utf-8', '﻿' + [cab.map(q).join(';'), ...linhas].join('\r\n'))
}
