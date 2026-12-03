import { useEffect, useState, type ReactNode } from 'react'
import { Ellipsis, EllipsisVertical, Share, SquarePlus, WifiOff, Zap } from 'lucide-react'
import { Button, Sheet } from './ui'
import {
  adiarAviso, deveAvisar, instalarDireto, navegadorDeApp, ouvirAbrir, ouvirPedido, plataforma, podeInstalarDireto,
} from '../lib/instalar'

/** Espera antes do aviso aparecer sozinho, para não cobrir a primeira tela */
const ESPERA_MS = 5000

/**
 * Aviso para instalar o Habitus como app no celular.
 * Aparece sozinho uma vez (e de novo 7 dias depois de "Agora não") e pode ser aberto pelo Perfil.
 */
export function InstalarApp() {
  const [aberto, setAberto] = useState(false)
  const [direto, setDireto] = useState(podeInstalarDireto)

  useEffect(() => ouvirPedido(() => setDireto(podeInstalarDireto())), [])
  useEffect(() => ouvirAbrir(() => setAberto(true)), [])

  useEffect(() => {
    if (!deveAvisar()) return
    let t = 0
    const tentar = () => {
      // Se outra janela (conquista nova, cadastro) estiver aberta, tenta de novo depois
      if (document.querySelector('[role=dialog]')) t = window.setTimeout(tentar, ESPERA_MS)
      else setAberto(true)
    }
    t = window.setTimeout(tentar, ESPERA_MS)
    return () => window.clearTimeout(t)
  }, [])

  const fechar = () => {
    adiarAviso()
    setAberto(false)
  }

  const so = plataforma()
  const deApp = navegadorDeApp()

  return (
    <Sheet open={aberto} onClose={fechar} title="Instale o Habitus">
      <div className="flex items-center gap-4">
        <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" className="h-16 w-16 shrink-0" />
        <p className="text-sm text-zinc-400">Fica na tela inicial como um app, abre em tela cheia e funciona sem internet.</p>
      </div>
      <div className="mt-4 flex gap-2 text-xs text-zinc-400">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.05] px-3 py-1.5"><Zap size={13} className="text-lime" /> Abre direto</span>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.05] px-3 py-1.5"><WifiOff size={13} className="text-cyan" /> Funciona offline</span>
      </div>

      {deApp ? (
        <Passos>
          <Passo n={1}>Toque em <Icone><Ellipsis size={15} /></Icone> no canto da tela.</Passo>
          <Passo n={2}>Escolha <b>Abrir no navegador</b>.</Passo>
          <Passo n={3}>Lá, o Habitus mostra como instalar.</Passo>
        </Passos>
      ) : so === 'ios' ? (
        <Passos>
          <Passo n={1}>Toque em Compartilhar <Icone><Share size={15} /></Icone>. No Safari, ele pode estar no menu <Icone><Ellipsis size={15} /></Icone>.</Passo>
          <Passo n={2}>Escolha <b>Adicionar à Tela de Início</b> <Icone><SquarePlus size={15} /></Icone>.</Passo>
          <Passo n={3}>Toque em <b>Adicionar</b>.</Passo>
        </Passos>
      ) : direto ? null : (
        <Passos>
          <Passo n={1}>Toque no menu <Icone><EllipsisVertical size={15} /></Icone> do navegador.</Passo>
          <Passo n={2}>Escolha <b>Instalar app</b> ou <b>Adicionar à tela inicial</b>.</Passo>
        </Passos>
      )}

      <div className="mt-6 grid grid-cols-2 gap-2">
        <Button variant="secondary" onClick={fechar}>Agora não</Button>
        {direto && !deApp ? (
          <Button onClick={async () => { await instalarDireto(); setAberto(false) }}>Instalar</Button>
        ) : (
          <Button onClick={fechar}>Entendi</Button>
        )}
      </div>
    </Sheet>
  )
}

function Passos({ children }: { children: ReactNode }) {
  return <ol className="mt-5 space-y-3">{children}</ol>
}

function Passo({ n, children }: { n: number; children: ReactNode }) {
  return (
    <li className="flex items-start gap-3 text-[15px] leading-relaxed text-zinc-200">
      <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-lime/15 text-xs font-semibold text-lime">{n}</span>
      <span>{children}</span>
    </li>
  )
}

function Icone({ children }: { children: ReactNode }) {
  return <span className="mx-0.5 inline-grid h-6 w-6 translate-y-[3px] place-items-center rounded-md bg-white/[0.08] text-zinc-100">{children}</span>
}
