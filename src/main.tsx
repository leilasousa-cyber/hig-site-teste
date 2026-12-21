import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { aplicarTema } from './tema'

const temaUrl = new URLSearchParams(window.location.search).get('tema')
aplicarTema(temaUrl === 'claro' || temaUrl === 'escuro' ? temaUrl : undefined)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
