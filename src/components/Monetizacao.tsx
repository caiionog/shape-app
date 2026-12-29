import { useEffect, useRef, useState } from 'react'
import { Check, Copy, Heart } from 'lucide-react'
import { Button, Sheet } from './ui'

const PIX_HABITUS = 'caio.alves.nog@gmail.com'
const CLIENTE_ADS = (import.meta.env.VITE_ADSENSE_CLIENT as string | undefined)?.trim()
const SLOT_ADS = (import.meta.env.VITE_ADSENSE_SLOT as string | undefined)?.trim()
const adsEnfileirados = new WeakSet<HTMLModElement>()

declare global {
  interface Window { adsbygoogle?: Record<string, unknown>[] }
}

/** Um único bloco responsivo, desativado até existirem IDs válidos do AdSense no build. */
export function AnuncioAdSense() {
  const adRef = useRef<HTMLModElement>(null)
  useEffect(() => {
    if (!CLIENTE_ADS || !SLOT_ADS) return
    const bloco = adRef.current
    if (!bloco || adsEnfileirados.has(bloco)) return
    adsEnfileirados.add(bloco)
    const scriptId = 'adsense-habitus'
    if (!document.getElementById(scriptId)) {
      const script = document.createElement('script')
      script.id = scriptId
      script.async = true
      script.crossOrigin = 'anonymous'
      script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(CLIENTE_ADS)}`
      document.head.appendChild(script)
    }
    try {
      window.adsbygoogle = window.adsbygoogle || []
      window.adsbygoogle.push({})
    } catch { /* O AdSense pode ainda estar bloqueado ou indisponível. */ }
  }, [])
  if (!CLIENTE_ADS || !SLOT_ADS) return null
  return (
    <aside className="mx-auto mt-8 max-w-3xl border-t border-white/[0.05] pt-3" aria-label="Publicidade">
      <p className="mb-2 text-center text-[10px] uppercase tracking-widest text-zinc-700">Anúncio</p>
      <ins ref={adRef} className="adsbygoogle block min-h-16" style={{ display: 'block' }} data-ad-client={CLIENTE_ADS} data-ad-slot={SLOT_ADS} data-ad-format="auto" data-full-width-responsive="true" />
    </aside>
  )
}

/** Apoio discreto no Perfil; a chave só aparece depois que a pessoa abre o botão. */
export function ApoiarHabitus() {
  const [open, setOpen] = useState(false)
  const [copiado, setCopiado] = useState(false)
  async function copiar() {
    try {
      await navigator.clipboard.writeText(PIX_HABITUS)
      setCopiado(true)
      window.setTimeout(() => setCopiado(false), 1800)
    } catch { /* mantém a chave visível para cópia manual */ }
  }
  return (
    <>
      <button onClick={() => setOpen(true)} className="mt-4 inline-flex items-center gap-1.5 text-xs text-zinc-500 transition hover:text-zinc-300"><Heart size={13} /> Apoiar o Habitus</button>
      <Sheet open={open} onClose={() => setOpen(false)} title="Apoie o Habitus">
        <p className="text-sm text-zinc-400">Se o app tem sido útil, você pode apoiar o desenvolvimento com qualquer valor via Pix.</p>
        <div className="mt-4 flex items-center gap-2 rounded-2xl border border-white/[0.07] bg-white/[0.035] p-3">
          <span className="min-w-0 flex-1 break-all text-sm text-zinc-200">{PIX_HABITUS}</span>
          <Button size="sm" variant="secondary" onClick={() => void copiar()}>{copiado ? <><Check size={14} /> Copiado</> : <><Copy size={14} /> Copiar</>}</Button>
        </div>
        <p className="mt-3 text-xs text-zinc-600">Chave Pix (e-mail)</p>
      </Sheet>
    </>
  )
}
