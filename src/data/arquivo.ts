/** Converte uma imagem em base64 (sem o prefixo data:), reduzindo prints muito grandes. */
export async function arquivoParaBase64(arquivo: File, ladoMax = 1600): Promise<{ base64: string; tipo: string }> {
  const url = URL.createObjectURL(arquivo)
  try {
    const img = await new Promise<HTMLImageElement>((ok, erro) => {
      const i = new Image()
      i.onload = () => ok(i)
      i.onerror = () => erro(new Error('Não consegui abrir esta imagem.'))
      i.src = url
    })
    const escala = Math.min(1, ladoMax / Math.max(img.width, img.height))
    const c = document.createElement('canvas')
    c.width = Math.round(img.width * escala)
    c.height = Math.round(img.height * escala)
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
    const s = c.toDataURL('image/jpeg', 0.88)
    return { base64: s.slice(s.indexOf(',') + 1), tipo: 'image/jpeg' }
  } finally {
    URL.revokeObjectURL(url)
  }
}
