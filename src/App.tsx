import { AnimatePresence, motion } from 'motion/react'
import { Dumbbell, Home, LineChart, Salad, Trophy, UserRound, Users } from 'lucide-react'
import { Suspense, lazy, useEffect, useState } from 'react'
import { cn } from './components/ui'
import { useProfile } from './lib/hooks'
import Onboarding from './pages/Onboarding'
import Hoje from './pages/Hoje'
import Treino from './pages/Treino'
import Dieta from './pages/Dieta'
const Evolucao = lazy(() => import('./pages/Evolucao'))
import Perfil from './pages/Perfil'
import Amigos from './pages/Amigos'
import Conquistas from './pages/Conquistas'
const Ranking = lazy(() => import('./pages/Ranking'))
import { NovaConquista } from './components/Itens'
import { InstalarApp } from './components/InstalarApp'
import { AnuncioAdSense } from './components/Monetizacao'

export type Tab = 'hoje' | 'treino' | 'dieta' | 'evolucao' | 'ranking' | 'amigos' | 'perfil' | 'conquistas'
const TABS: { id: Tab; label: string; icon: typeof Home }[] = [
  { id: 'hoje', label: 'Hoje', icon: Home },
  { id: 'treino', label: 'Treino', icon: Dumbbell },
  { id: 'dieta', label: 'Dieta', icon: Salad },
  { id: 'evolucao', label: 'Evolução', icon: LineChart },
  { id: 'ranking', label: 'Ranking', icon: Trophy },
  { id: 'amigos', label: 'Amigos', icon: Users },
  { id: 'perfil', label: 'Perfil', icon: UserRound },
]

function readHash(): Tab {
  const h = location.hash.replace('#', '') as Tab
  return TABS.some((t) => t.id === h) || h === 'conquistas' ? h : 'hoje'
}

export default function App() {
  const profile = useProfile()
  const [tab, setTabState] = useState<Tab>(readHash)
  useEffect(() => {
    const on = () => setTabState(readHash())
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  const setTab = (t: Tab) => {
    location.hash = t
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior })
  }

  if (profile === null) return <Splash />
  if (!profile) return <Onboarding />

  const Page = { hoje: Hoje, treino: Treino, dieta: Dieta, evolucao: Evolucao, ranking: Ranking, amigos: Amigos, perfil: Perfil, conquistas: Conquistas }[tab]
  // Conquistas é uma página do Perfil: o Perfil fica marcado na navegação
  const marcada: Tab = tab === 'conquistas' ? 'perfil' : tab

  return (
    <div className="mx-auto flex min-h-dvh max-w-[1400px]">
      {/* Sidebar (desktop) */}
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col gap-1 border-r border-white/[0.06] px-4 py-6 lg:flex">
        <div className="mb-8 flex items-center gap-3 px-3">
          <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" className="h-9 w-9" />
          <div>
            <p className="font-semibold tracking-tight">Habitus</p>
            <p className="text-xs text-zinc-500">Treino e dieta</p>
          </div>
        </div>
        {TABS.map((t) => {
          const active = t.id === marcada
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={cn('relative flex h-11 items-center gap-3 rounded-2xl px-3 text-[15px] font-medium transition', active ? 'text-white' : 'text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-200')}
            >
              {active && <motion.span layoutId="side-active" className="absolute inset-0 rounded-2xl bg-white/[0.07] ring-1 ring-white/10" transition={{ type: 'spring', bounce: 0.2, duration: 0.5 }} />}
              <t.icon size={19} className={cn('relative', active && 'text-lime')} />
              <span className="relative">{t.label}</span>
            </button>
          )
        })}
        <div className="mt-auto px-3 text-xs leading-relaxed text-zinc-600">
          Dados salvos só neste aparelho. Funciona offline.
        </div>
      </aside>

      <main className="min-w-0 flex-1 px-4 pb-32 pt-[max(env(safe-area-inset-top),1.25rem)] sm:px-6 lg:px-10 lg:pb-12 lg:pt-8">
        <AnimatePresence mode="wait">
          <motion.div key={tab} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}>
            <Suspense fallback={null}><Page profile={profile} goTo={setTab} /></Suspense>
          </motion.div>
        </AnimatePresence>
        <AnuncioAdSense key={tab} />
      </main>

      <NovaConquista profile={profile} />
      <InstalarApp />

      {/* Bottom nav (mobile/tablet) */}
      <nav className="fixed inset-x-0 bottom-0 z-40 px-3 pb-safe lg:hidden">
        <div className="mx-auto mb-2 flex max-w-md items-center justify-between rounded-[26px] border border-white/10 bg-[#15151d]/85 p-1.5 shadow-[0_20px_50px_-12px_rgb(0_0_0/0.8)] backdrop-blur-2xl">
          {TABS.map((t) => {
            const active = t.id === marcada
            return (
              <button key={t.id} onClick={() => setTab(t.id)} className="relative flex h-14 flex-1 flex-col items-center justify-center gap-0.5 rounded-[20px]" aria-label={t.label}>
                {active && <motion.span layoutId="tab-active" className="absolute inset-0 rounded-[20px] bg-white/[0.08]" transition={{ type: 'spring', bounce: 0.25, duration: 0.5 }} />}
                <t.icon size={21} className={cn('relative transition-colors', active ? 'text-lime' : 'text-zinc-500')} strokeWidth={active ? 2.4 : 2} />
                <span className={cn('relative text-[11px] font-medium transition-colors', active ? 'text-zinc-100' : 'text-zinc-500')}>{t.label}</span>
              </button>
            )
          })}
        </div>
      </nav>
    </div>
  )
}

function Splash() {
  return (
    <div className="grid min-h-dvh place-items-center">
      <motion.img src={`${import.meta.env.BASE_URL}favicon.svg`} className="h-16 w-16" initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} />
    </div>
  )
}
