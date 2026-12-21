export type Tema = 'auto' | 'claro' | 'escuro'
const CHAVE = 'hig-tema'

export function lerTema(): Tema {
  try {
    const t = localStorage.getItem(CHAVE)
    return t === 'claro' || t === 'escuro' ? t : 'auto'
  } catch {
    return 'auto'
  }
}

/** "auto" segue o sistema do aparelho; "claro" e "escuro" fixam o tema. */
export function aplicarTema(t: Tema = lerTema()) {
  if (t === 'auto') delete document.documentElement.dataset.tema
  else document.documentElement.dataset.tema = t
  try { localStorage.setItem(CHAVE, t) } catch { /* sem armazenamento: vale só nesta visita */ }
}
