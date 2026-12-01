// Copia os JSONs compartilhados do projeto (../dados) para src/data, se existirem.
import { existsSync, copyFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const src = join(root, '..', 'dados')
const dst = join(root, 'src', 'data')
mkdirSync(dst, { recursive: true })
for (const f of ['alimentos_precos_br.json', 'exercicios.json', 'cardios.json']) {
  const from = join(src, f)
  if (existsSync(from)) { copyFileSync(from, join(dst, f)); console.log('dados: copiado', f) }
}
