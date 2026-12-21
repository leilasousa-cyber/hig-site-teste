import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { api } from './data/api'
import type { Aviso, Candidatura, Perfil } from './data/tipos'

/** Estado compartilhado: perfil, candidaturas e avisos, recarregados quando algo muda. */
interface Estado {
  perfil: Perfil | null
  candidaturas: Candidatura[] | null
  avisos: Aviso[] | null
  erro: string | null
  recarregar: () => Promise<void>
}

const Ctx = createContext<Estado | null>(null)

export function ProvedorDados({ children }: { children: ReactNode }) {
  const [perfil, setPerfil] = useState<Perfil | null>(null)
  const [candidaturas, setCands] = useState<Candidatura[] | null>(null)
  const [avisos, setAvisos] = useState<Aviso[] | null>(null)
  const [erro, setErro] = useState<string | null>(null)

  const recarregar = useCallback(async () => {
    try {
      const [p, c, a] = await Promise.all([api.perfil(), api.candidaturas(), api.avisos()])
      setPerfil(p); setCands(c); setAvisos(a); setErro(null)
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não consegui carregar seus dados.')
    }
  }, [])

  useEffect(() => {
    void recarregar()
    api.registrarUso('abriu')
    const volta = () => document.visibilityState === 'visible' && void recarregar()
    document.addEventListener('visibilitychange', volta)
    return () => document.removeEventListener('visibilitychange', volta)
  }, [recarregar])

  return <Ctx.Provider value={{ perfil, candidaturas, avisos, erro, recarregar }}>{children}</Ctx.Provider>
}

export function useDados(): Estado {
  const v = useContext(Ctx)
  if (!v) throw new Error('useDados fora do provedor')
  return v
}
