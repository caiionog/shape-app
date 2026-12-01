/**
 * Galeria de desenvolvimento: mostra todas as variações do corpo 3D lado a lado.
 * Abra com `npm run dev` em http://localhost:5173/dev/galeria.html
 * Parâmetros: ?yaw=1.57 (ângulo em radianos), ?so=Mulher (filtra pelo nome), ?w=300&h=420 (tamanho),
 * ?itens=regata_centuriao,cinturao_ferro (veste os itens).
 */
import { createRoot } from 'react-dom/client'
import '../src/index.css'
import { ControlesGiro, Corpo3D, useGiro } from '../src/components/Corpo3D'
import { ITEM_MAP, type Visual } from '../src/lib/itens'

const params = new URLSearchParams(location.search)
const yaw = params.get('yaw')
const so = params.get('so')
const largura = +(params.get('w') ?? 300)
const altura = +(params.get('h') ?? 420)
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
  const giro = useGiro(yaw === null)
  if (yaw !== null) giro.yaw = +yaw
  return (
    <div className="p-4">
      <ControlesGiro giro={giro} className="mb-2" />
      <div className="flex flex-wrap gap-2">
        {VARIACOES.filter((v) => !so || v.nome.includes(so)).map((v) => (
          <figure key={v.nome} className="text-center text-xs text-zinc-400">
            <Corpo3D sexo={v.sexo} gordura={v.g} musculo={v.m} giro={giro} tom={v.sexo === 'F' ? 'cyan' : 'lime'} rotulo={v.nome} className="shrink-0" estilo={{ width: largura, height: altura }} visual={visual} />
            <figcaption>{v.nome}</figcaption>
          </figure>
        ))}
      </div>
    </div>
  )
}

createRoot(document.getElementById('root')!).render(<Galeria />)
