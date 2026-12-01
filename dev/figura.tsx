/**
 * Galeria de desenvolvimento do personagem 2D (frente e lado).
 * Abra com `npm run dev` em http://localhost:5173/dev/figura.html
 * Parâmetros: ?so=Mulher (filtra pelo nome), ?h=420 (altura de cada figura),
 * ?itens=regata_centuriao,cinturao_ferro (veste os itens), ?vista=frente ou lado.
 */
import { createRoot } from 'react-dom/client'
import '../src/index.css'
import { Figura2D } from '../src/components/Figura2D'
import { ITEM_MAP, type Visual } from '../src/lib/itens'

const params = new URLSearchParams(location.search)
const so = params.get('so')
const altura = +(params.get('h') ?? 420)
const vista = params.get('vista')
const visual: Visual = {}
for (const id of (params.get('itens') ?? '').split(',')) {
  const it = ITEM_MAP.get(id)
  if (it) visual[it.slot] = it.id
}
const VARIACOES = [
  { nome: 'Homem magro', sexo: 'M', g: 0.12, m: 0.05 },
  { nome: 'Homem atlético', sexo: 'M', g: 0.25, m: 0.55 },
  { nome: 'Homem forte', sexo: 'M', g: 0.18, m: 1 },
  { nome: 'Homem gordo', sexo: 'M', g: 0.95, m: 0.3 },
  { nome: 'Mulher magra', sexo: 'F', g: 0.1, m: 0.1 },
  { nome: 'Mulher atlética', sexo: 'F', g: 0.28, m: 0.55 },
  { nome: 'Mulher acima do peso', sexo: 'F', g: 0.75, m: 0.25 },
] as const

function Galeria() {
  return (
    <div className="flex flex-wrap gap-4 p-4">
      {VARIACOES.filter((v) => !so || v.nome.includes(so)).map((v) => (
        <figure key={v.nome} className="text-center text-xs text-zinc-400">
          <Figura2D sexo={v.sexo} gordura={v.g} musculo={v.m} tom={v.sexo === 'F' ? 'cyan' : 'lime'} visual={visual} rotulo={v.nome}
            vistas={vista === 'frente' ? ['frente'] : vista === 'lado' ? ['lado'] : ['frente', 'lado']} className="block" />
          <figcaption>{v.nome}</figcaption>
        </figure>
      ))}
      <style>{`figure svg { height: ${altura}px; width: auto; }`}</style>
    </div>
  )
}

createRoot(document.getElementById('root')!).render(<Galeria />)
