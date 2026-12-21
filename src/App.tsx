import { useEffect, useState } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { Carregando, Nav } from './componentes/base'
import { PerguntaSemanal } from './componentes/PerguntaSemanal'
import { ProvedorToast } from './componentes/Toast'
import { Agenda } from './telas/Agenda'
import { api } from './data/api'
import { APRESENTACAO } from './data/demo'
import { ProvedorDados, useDados } from './estado'
import { Avisos } from './telas/Avisos'
import { BoasVindas } from './telas/BoasVindas'
import { Entrar } from './telas/Entrar'
import { Metricas } from './telas/Metricas'
import { Nova } from './telas/Nova'
import { Painel } from './telas/Painel'
import { Perfil } from './telas/Perfil'
import { Vaga } from './telas/Vaga'

export default function App() {
  const [sessao, setSessao] = useState<{ email: string } | null | undefined>(undefined)

  useEffect(() => {
    const ler = () => void api.sessao().then(setSessao)
    ler()
    return api.aoMudarSessao(ler)
  }, [])

  return (
    <BrowserRouter>
      {api.modo === 'demo' && !APRESENTACAO && <div className="faixa-demo">Modo demonstração: os dados ficam só neste navegador.</div>}
      {sessao === undefined ? (
        <main className="tela sem-nav"><Carregando /></main>
      ) : sessao === null ? (
        <Entrar />
      ) : (
        <ProvedorDados key={sessao.email}>
          <Conteudo />
        </ProvedorDados>
      )}
    </BrowserRouter>
  )
}

function Conteudo() {
  const { perfil, avisos, erro } = useDados()
  const local = useLocation()
  useEffect(() => { window.scrollTo(0, 0) }, [local.pathname])

  if (erro && !perfil) return <main className="tela sem-nav"><div className="erro" role="alert">{erro}</div></main>
  if (!perfil) return <main className="tela sem-nav"><Carregando /></main>
  if (!perfil.aceitou_termos_em) return <BoasVindas />

  const naoLidos = (avisos ?? []).filter((a) => !a.lido).length
  return (
    <ProvedorToast>
      <div className="com-lateral">
      <Routes>
        <Route path="/" element={<Painel />} />
        <Route path="/agenda" element={<Agenda />} />
        <Route path="/vaga/:id" element={<Vaga />} />
        <Route path="/nova" element={<Nova />} />
        <Route path="/avisos" element={<Avisos />} />
        <Route path="/perfil" element={<Perfil />} />
        <Route path="/metricas" element={<Metricas />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      </div>
      <Nav naoLidos={naoLidos} />
      <PerguntaSemanal />
    </ProvedorToast>
  )
}
