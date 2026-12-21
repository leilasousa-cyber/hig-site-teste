import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'

interface Aviso { texto: string; desfazer?: () => void | Promise<void> }
const Ctx = createContext<(a: Aviso) => void>(() => undefined)

/** Aviso rápido no rodapé ("Etapa atualizada · Desfazer"). Some sozinho em 5 s. */
export function ProvedorToast({ children }: { children: ReactNode }) {
  const [atual, setAtual] = useState<Aviso | null>(null)
  const timer = useRef<number | undefined>(undefined)
  const mostrar = useCallback((a: Aviso) => {
    window.clearTimeout(timer.current)
    setAtual(a)
    timer.current = window.setTimeout(() => setAtual(null), 5000)
  }, [])
  useEffect(() => () => window.clearTimeout(timer.current), [])
  return (
    <Ctx.Provider value={mostrar}>
      {children}
      <div aria-live="polite">
        {atual && (
          <div className="toast" role="status">
            <span>{atual.texto}</span>
            {atual.desfazer && (
              <button type="button" onClick={async () => { const f = atual.desfazer; setAtual(null); await f?.() }}>Desfazer</button>
            )}
          </div>
        )}
      </div>
    </Ctx.Provider>
  )
}

export const useToast = () => useContext(Ctx)
