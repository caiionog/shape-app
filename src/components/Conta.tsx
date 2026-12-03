import { useState } from 'react'
import { Button, Input, Sheet } from './ui'
import { servidorLocal, validarCadastro, type Cadastro } from '../lib/conta'
import type { Conta } from '../lib/types'

/** Cadastro e edição da conta */
export function CadastroSheet({ open, onClose, conta, nomeSugerido = '' }: { open: boolean; onClose: () => void; conta?: Conta | null; nomeSugerido?: string }) {
  const [form, setForm] = useState<Cadastro>(() => ({ nome: conta?.nome ?? nomeSugerido, usuario: conta?.usuario ?? '', email: conta?.email ?? '' }))
  const [tentou, setTentou] = useState(false)
  const [salvando, setSalvando] = useState(false)
  const erros = validarCadastro(form)
  const ok = Object.keys(erros).length === 0
  const set = (k: keyof Cadastro) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value })

  async function salvar(e: React.FormEvent) {
    e.preventDefault()
    setTentou(true)
    if (!ok) return
    setSalvando(true)
    try {
      if (conta) await servidorLocal.atualizar(form)
      else await servidorLocal.cadastrar(form)
      onClose()
    } finally {
      setSalvando(false)
    }
  }

  return (
    <Sheet open={open} onClose={onClose} title={conta ? 'Editar conta' : 'Criar conta'}>
      <form onSubmit={salvar} className="space-y-4" noValidate>
        <p className="text-sm text-zinc-400">
          A conta é o seu nome no Habitus: é com ela que seus amigos te encontram e comparam avatares.
        </p>
        <Campo erro={tentou ? erros.nome : undefined}>
          <Input label="Nome" value={form.nome} onChange={set('nome')} autoComplete="name" placeholder="Como aparece para os amigos" />
        </Campo>
        <Campo erro={tentou ? erros.usuario : undefined}>
          <Input label="Usuário" value={form.usuario} onChange={set('usuario')} autoCapitalize="none" autoCorrect="off" spellCheck={false} placeholder="@seu.usuario" />
        </Campo>
        <Campo erro={tentou ? erros.email : undefined}>
          <Input label="E-mail" type="email" value={form.email} onChange={set('email')} autoComplete="email" inputMode="email" placeholder="voce@email.com" />
        </Campo>
        <div className="rounded-2xl bg-white/[0.04] p-3 text-[13px] leading-relaxed text-zinc-400">
          Por enquanto a conta fica só neste aparelho. Quando a sincronização na nuvem for ligada, você confirma o e-mail e cria a senha, e seus treinos passam para a nuvem.
        </div>
        <Button type="submit" size="lg" className="w-full" disabled={salvando}>{conta ? 'Salvar' : 'Criar conta'}</Button>
      </form>
    </Sheet>
  )
}

function Campo({ erro, children }: { erro?: string; children: React.ReactNode }) {
  return (
    <div>
      {children}
      {erro && <p className="mt-1.5 text-[13px] text-rose">{erro}</p>}
    </div>
  )
}
