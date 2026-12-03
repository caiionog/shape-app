// Instalação como app (PWA). Lógica sem React: plataforma, estado e quando lembrar.
import { addDays, today } from './date'

export type Plataforma = 'ios' | 'android' | 'desktop'

/** Evento do Chrome/Edge no Android que permite abrir o pedido de instalação pelo app */
type PedidoInstalacao = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> }

const CHAVE = 'habitus:instalar'
/** Depois de "Agora não", o aviso volta só depois deste número de dias */
export const DIAS_PARA_LEMBRAR = 7

export function plataforma(ua = navigator.userAgent, toques = navigator.maxTouchPoints ?? 0): Plataforma {
  if (/iPhone|iPad|iPod/i.test(ua)) return 'ios'
  // iPadOS se apresenta como Mac, mas tem tela de toque
  if (/Macintosh/i.test(ua) && toques > 1) return 'ios'
  if (/Android/i.test(ua)) return 'android'
  return 'desktop'
}

/** Navegador embutido de outro app (Instagram, Facebook...), onde não dá para instalar */
export const navegadorDeApp = (ua = navigator.userAgent) => /Instagram|FBAN|FBAV|Line\//i.test(ua)

export function jaInstalado() {
  const nav = navigator as Navigator & { standalone?: boolean }
  return nav.standalone === true || ['standalone', 'fullscreen', 'minimal-ui'].some((m) => matchMedia(`(display-mode: ${m})`).matches)
}

/** Dentro de um iframe (prévia, artifact) a instalação não faz sentido */
export const dentroDeIframe = () => {
  try { return window.self !== window.top } catch { return true }
}

function lerEstado(): string | null {
  try { return localStorage.getItem(CHAVE) } catch { return null }
}
function gravarEstado(v: string) {
  try { localStorage.setItem(CHAVE, v) } catch { /* modo privado: só não lembra */ }
}

/** "Agora não": guarda a data para lembrar depois */
export const adiarAviso = () => gravarEstado(today())

/** Mostrar o aviso sozinho? Só no celular, fora do app instalado, fora de iframe e sem adiamento recente */
export function deveAvisar(hoje = today()) {
  if (plataforma() === 'desktop' || jaInstalado() || dentroDeIframe()) return false
  const e = lerEstado()
  if (e === 'instalado') return false
  return !e || addDays(e, DIAS_PARA_LEMBRAR) <= hoje
}

// O Chrome dispara o pedido cedo, antes da tela montar: guardamos aqui
let pedido: PedidoInstalacao | null = null
const ouvintes = new Set<() => void>()
const avisar = () => ouvintes.forEach((f) => f())

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    pedido = e as PedidoInstalacao
    avisar()
  })
  window.addEventListener('appinstalled', () => {
    pedido = null
    gravarEstado('instalado')
    avisar()
  })
}

export const podeInstalarDireto = () => pedido !== null
export function ouvirPedido(f: () => void) {
  ouvintes.add(f)
  return () => { ouvintes.delete(f) }
}

/** Abre o pedido nativo de instalação (Android). Devolve true se a pessoa aceitou */
export async function instalarDireto() {
  if (!pedido) return false
  const p = pedido
  pedido = null
  await p.prompt()
  const { outcome } = await p.userChoice
  if (outcome === 'accepted') gravarEstado('instalado')
  avisar()
  return outcome === 'accepted'
}

/** Pedido manual (botão no Perfil) para abrir o aviso a qualquer momento */
const EVENTO_ABRIR = 'habitus:abrir-instalacao'
export const abrirInstalacao = () => window.dispatchEvent(new Event(EVENTO_ABRIR))
export function ouvirAbrir(f: () => void) {
  window.addEventListener(EVENTO_ABRIR, f)
  return () => window.removeEventListener(EVENTO_ABRIR, f)
}
