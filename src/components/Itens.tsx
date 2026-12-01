import { useEffect, useState } from 'react'
import { Crown } from 'lucide-react'
import { Badge, Button, Sheet, cn } from './ui'
import { Corpo3D, useGiro } from './Corpo3D'
import { personagemDe } from './Corpo'
import { db } from '../lib/db'
import { ITEM_MAP, RARIDADES, SLOTS, type Item, type Raridade, type Visual } from '../lib/itens'
import { useConquistas, useMetasDoDia } from '../lib/hooks'
import { today } from '../lib/date'
import type { Profile } from '../lib/types'

/** Amostra de cor do item: círculo com as duas cores e anel da raridade */
export function Amostra({ item, className }: { item: Item; className?: string }) {
  return (
    <span
      className={cn('relative grid h-11 w-11 shrink-0 place-items-center rounded-2xl ring-2', className)}
      style={{ background: `linear-gradient(135deg, ${item.cor} 0 55%, ${item.cor2} 55% 100%)`, ['--tw-ring-color' as string]: RARIDADES[item.raridade].cor + '88' }}
    >
      {item.raridade === 'lendario' && <Crown size={15} className="text-amber drop-shadow" />}
    </span>
  )
}

export function BadgeRaridade({ r }: { r: Raridade }) {
  return <Badge tone={RARIDADES[r].tom}>{RARIDADES[r].nome}</Badge>
}

export async function equipar(visual: Visual, item: Item, ligado = true) {
  const v: Visual = { ...visual }
  if (ligado) v[item.slot] = item.id
  else delete v[item.slot]
  await db.profile.update('me', { visual: v })
}

/** Aviso de conquista nova, com o avatar já vestindo o item */
export function NovaConquista({ profile }: { profile: Profile }) {
  const c = useConquistas()
  const metas = useMetasDoDia()
  const giro = useGiro()
  const [aberto, setAberto] = useState(false)
  const novas = c?.novas ?? []
  useEffect(() => {
    if (novas.length) setAberto(true)
  }, [novas.length])
  if (!c || !novas.length) return null

  const ordem: Raridade[] = ['lendario', 'epico', 'raro', 'comum']
  const itens = novas.map((n) => ITEM_MAP.get(n.conquista.item)!).filter(Boolean)
  const destaque = [...itens].sort((a, b) => ordem.indexOf(a.raridade) - ordem.indexOf(b.raridade))[0]
  const par = personagemDe(profile, metas?.peso ?? profile.pesoInicial)
  const preview: Visual = { ...c.visual, [destaque.slot]: destaque.id }

  async function fechar(vestir: boolean) {
    const salvas = { ...(profile.conquistas ?? {}) }
    for (const n of novas) salvas[n.conquista.id] = n.data ?? today()
    await db.profile.update('me', { conquistas: salvas, ...(vestir ? { visual: preview } : {}) })
    setAberto(false)
  }

  return (
    <Sheet open={aberto} onClose={() => fechar(false)} title={novas.length > 1 ? `${novas.length} conquistas desbloqueadas` : 'Conquista desbloqueada'}>
      <div className="relative">
        <div className="pointer-events-none absolute inset-x-10 top-6 h-48 rounded-full blur-3xl" style={{ background: RARIDADES[destaque.raridade].cor + '30' }} />
        <Corpo3D sexo={profile.sexo} gordura={par.gordura} musculo={par.musculo} alturaCm={profile.alturaCm} giro={giro} visual={preview} rotulo={`Seu avatar com ${destaque.nome}`} className="relative h-72 w-full" />
      </div>
      <div className="mt-2 space-y-2">
        {novas.map((n) => {
          const it = ITEM_MAP.get(n.conquista.item)!
          return (
            <div key={n.conquista.id} className="flex items-center gap-3 rounded-2xl bg-white/[0.04] p-3">
              <Amostra item={it} />
              <div className="min-w-0 flex-1">
                <p className="text-sm text-zinc-400">{n.conquista.nome}: {n.conquista.descricao(profile.sexo)}</p>
                <p className="font-semibold">{it.nome} <span className="text-sm font-normal text-zinc-400">· {SLOTS[it.slot]}</span></p>
              </div>
              <BadgeRaridade r={it.raridade} />
            </div>
          )
        })}
      </div>
      <div className="mt-4 grid grid-cols-2 gap-2">
        <Button variant="secondary" onClick={() => fechar(false)}>Agora não</Button>
        <Button onClick={() => fechar(true)}>Vestir {SLOTS[destaque.slot].toLowerCase()}</Button>
      </div>
    </Sheet>
  )
}
