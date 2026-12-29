import { useCallback, useEffect, useState } from 'react'
import { RefreshCw, Trophy } from 'lucide-react'
import type { Tab } from '../App'
import { Button, Card, cn, fmt } from '../components/ui'
import { useConta, useNuvem } from '../lib/hooks'
import { db } from '../lib/db'
import { carregarRankingForca, type EntradaRankingForca } from '../lib/nuvem'
import type { Profile } from '../lib/types'

export default function Ranking({ profile, goTo }: { profile: Profile; goTo: (t: Tab) => void }) {
  const conta = useConta()
  const nuvem = useNuvem()
  const naNuvem = conta?.modo === 'nuvem' && !!nuvem.uid
  const [ranking, setRanking] = useState<EntradaRankingForca[]>([])
  const [carregando, setCarregando] = useState(false)
  const [erro, setErro] = useState('')

  const atualizar = useCallback(async () => {
    if (!naNuvem) return
    setCarregando(true)
    setErro('')
    try {
      setRanking(await carregarRankingForca())
    } catch (e) {
      const err = e as { codigo?: string; message?: string }
      if (err.codigo === 'PGRST202' || err.codigo === '42883' || err.message?.includes('ranking_forca')) {
        setErro('O banco ainda não recebeu a migração do ranking. Aplique `20261229000100_ranking_forca.sql` no Supabase e tente novamente.')
      } else {
        setErro('Não foi possível carregar o ranking. Confira sua conexão com o Supabase e tente novamente.')
      }
    } finally {
      setCarregando(false)
    }
  }, [naNuvem])

  useEffect(() => { if (naNuvem) void atualizar() }, [naNuvem, atualizar])

  return (
    <div className="mx-auto max-w-4xl">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm text-zinc-400">Força registrada pela comunidade</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight sm:text-4xl">Ranking</h1>
        </div>
        {naNuvem && <Button size="sm" variant="ghost" disabled={carregando} onClick={() => void atualizar()}><RefreshCw size={14} className={carregando ? 'animate-spin' : ''} /> Atualizar</Button>}
      </header>

      <Card className="border-amber/15">
        <div className="flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-2xl bg-amber/10 text-amber"><Trophy size={19} /></span>
          <div><p className="font-semibold">Total dos três levantamentos</p><p className="text-xs text-zinc-500">Melhor supino, agachamento e levantamento terra</p></div>
        </div>

        {!naNuvem ? (
          <div className="mt-4 rounded-2xl bg-white/[0.035] p-4">
            <p className="text-sm text-zinc-300">Entre na sua conta para acessar o ranking. A participação é opcional.</p>
            <Button className="mt-3" size="sm" variant="secondary" onClick={() => goTo('amigos')}>Abrir conta em Amigos</Button>
          </div>
        ) : (
          <>
            <label className="mt-4 flex cursor-pointer items-center justify-between gap-4 rounded-2xl bg-white/[0.035] px-3 py-3">
              <span className="text-sm"><span className="block font-medium">Aparecer no ranking</span><span className="text-xs text-zinc-500">Compartilha seu nome, @ e os três recordes</span></span>
              <input type="checkbox" className="h-5 w-5 accent-lime" checked={profile.rankingPublico === true} onChange={(e) => { void db.profile.update('me', { rankingPublico: e.target.checked }) }} />
            </label>
            {erro ? <p role="alert" className="mt-4 rounded-2xl border border-rose/20 bg-rose/5 p-3 text-sm text-rose">{erro}</p> : ranking.length ? (
              <ol className="mt-4 divide-y divide-white/[0.05]">
                {ranking.map((r, i) => <li key={r.usuario} className="grid grid-cols-[32px_minmax(0,1fr)_auto] items-center gap-3 py-3">
                  <span className={cn('grid h-8 w-8 place-items-center rounded-xl text-xs font-bold tabular', i === 0 ? 'bg-amber/15 text-amber' : 'bg-white/[0.05] text-zinc-500')}>{i + 1}</span>
                  <div className="min-w-0"><p className="truncate text-sm font-medium">{r.nome} <span className="font-normal text-zinc-500">@{r.usuario}</span></p><p className="truncate text-xs text-zinc-500">Supino {fmt(r.supino, 1)} · Agachamento {fmt(r.agachamento, 1)} · Terra {fmt(r.terra, 1)} kg</p></div>
                  <span className="text-sm font-semibold tabular text-lime">{fmt(r.total, 1)} kg</span>
                </li>)}
              </ol>
            ) : <p className="mt-4 text-sm text-zinc-500">Ainda não há participantes. Ative sua participação para inaugurar o ranking.</p>}
            <p className="mt-3 text-[11px] leading-relaxed text-zinc-600">Só contam séries com ao menos uma repetição. Os limites automáticos reduzem registros fora de escala, mas não substituem validação de competição.</p>
          </>
        )}
      </Card>
    </div>
  )
}
