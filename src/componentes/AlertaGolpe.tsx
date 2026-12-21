/** Aviso de sinais de golpe. Não acusa: explica o sinal e diz como conferir. */
export function AlertaGolpe({ sinais }: { sinais: string[] }) {
  if (!sinais.length) return null
  return (
    <div className="alerta" role="note">
      <strong>Atenção: sinais de golpe</strong>
      <span>Este contato {sinais.join(', ')}.</span>
      <span>Antes de responder, procure a vaga no site oficial da empresa. Empresa séria não cobra para você participar e não pede selfie nem dados do banco no processo seletivo.</span>
    </div>
  )
}
