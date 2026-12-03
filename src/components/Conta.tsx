import { useState } from 'react'
import { Check, Cloud } from 'lucide-react'
import { Button, Input, Segmented, Sheet } from './ui'
import { servidorLocal, validarCadastro, type Cadastro } from '../lib/conta'
import { criarConta, entrar, nuvemConfigurada, salvarPerfilPublico } from '../lib/nuvem'
import type { Conta } from '../lib/types'

export type ModoConta = 'criar' | 'entrar' | 'editar'

/** Mínimo de caracteres da senha (o Supabase aceita a partir de 6; pedimos 8) */
const SENHA_MIN = 8

/**
 * Criar conta, entrar e editar nome e @usuário.
 * Com a nuvem configurada, a conta é do Supabase (e-mail e senha) e os dados passam a sincronizar.
 * Sem ela, cai no modo antigo: conta só no aparelho.
 */
export function CadastroSheet({ open, onClose, conta, nomeSugerido = '', modo: modoInicial }: {
  open: boolean; onClose: () => void; conta?: Conta | null; nomeSugerido?: string; modo?: ModoConta
}) {
  const editando = !!conta && conta.modo === 'nuvem'
  const [modo, setModo] = useState<ModoConta>(modoInicial ?? (editando ? 'editar' : 'criar'))
  const [form, setForm] = useState<Cadastro>(() => ({ nome: conta?.nome ?? nomeSugerido, usuario: conta?.usuario ?? '', email: conta?.email ?? '' }))
  const [senha, setSenha] = useState('')
  const [tentou, setTentou] = useState(false)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)
  const set = (k: keyof Cadastro) => (e: React.ChangeEvent<HTMLInputElement>) => { setForm({ ...form, [k]: e.target.value }); setErro(null) }

  const erros = validarCadastro(form)
  const errosModo: Partial<Record<keyof Cadastro | 'senha', string>> =
    modo === 'entrar' ? { email: erros.email, senha: senha ? undefined : 'Digite sua senha.' }
      : modo === 'editar' ? { nome: erros.nome, usuario: erros.usuario }
        : { ...erros, senha: !nuvemConfigurada || senha.length >= SENHA_MIN ? undefined : `Use pelo menos ${SENHA_MIN} caracteres.` }
  const ok = Object.values(errosModo).every((x) => !x)
  const mostrar = (k: keyof typeof errosModo) => (tentou ? errosModo[k] : undefined)

  async function salvar(e: React.FormEvent) {
    e.preventDefault()
    setTentou(true)
    if (!ok) return
    setSalvando(true)
    setErro(null)
    try {
      if (!nuvemConfigurada) {
        if (conta) await servidorLocal.atualizar(form)
        else await servidorLocal.cadastrar(form)
        return onClose()
      }
      if (modo === 'entrar') {
        const r = await entrar(form.email, senha)
        if (!r.ok) return setErro(r.erro)
        return onClose()
      }
      if (modo === 'editar') {
        const r = await salvarPerfilPublico(form)
        if (!r.ok) return setErro(r.erro)
        return onClose()
      }
      const r = await criarConta({ ...form, senha })
      if (!r.ok) return setErro(r.erro)
      if (r.confirmarEmail) return setAviso(`Mandamos um link para ${form.email.trim()}. Abra o e-mail, toque no link e volte aqui para entrar.`)
      if (r.usuarioTrocado) {
        setModo('editar')
        setForm({ ...form, usuario: r.usuarioTrocado })
        return setAviso(`O @${form.usuario.replace(/^@/, '')} já era de outra pessoa. Por enquanto você ficou como @${r.usuarioTrocado}. Escolha outro e salve.`)
      }
      onClose()
    } finally {
      setSalvando(false)
    }
  }

  const titulo = modo === 'entrar' ? 'Entrar' : modo === 'editar' ? 'Editar conta' : 'Criar conta'
  return (
    <Sheet open={open} onClose={onClose} title={titulo}>
      <form onSubmit={salvar} className="space-y-4" noValidate>
        {nuvemConfigurada && !editando && modo !== 'editar' && (
          <Segmented<ModoConta> value={modo} onChange={(v) => { setModo(v); setErro(null); setTentou(false) }} options={[{ value: 'criar', label: 'Criar conta' }, { value: 'entrar', label: 'Já tenho conta' }]} />
        )}
        {modo === 'criar' && (
          <p className="text-sm text-zinc-400">
            {nuvemConfigurada
              ? 'Com a conta, seus treinos ficam guardados na nuvem, você usa o Habitus em outro aparelho e seus amigos te acham pelo @usuário.'
              : 'A conta é o seu nome no Habitus: é com ela que seus amigos te encontram e comparam avatares.'}
          </p>
        )}
        {modo === 'entrar' && <p className="text-sm text-zinc-400">Entre para trazer seus treinos, dieta e amigos para este aparelho.</p>}

        {modo !== 'entrar' && (
          <>
            <Campo erro={mostrar('nome')}>
              <Input label="Nome" value={form.nome} onChange={set('nome')} autoComplete="name" placeholder="Como aparece para os amigos" />
            </Campo>
            <Campo erro={mostrar('usuario')}>
              <Input label="Usuário" value={form.usuario} onChange={set('usuario')} autoCapitalize="none" autoCorrect="off" spellCheck={false} placeholder="@seu.usuario" />
            </Campo>
          </>
        )}
        {modo !== 'editar' && (
          <Campo erro={mostrar('email')}>
            <Input label="E-mail" type="email" value={form.email} onChange={set('email')} autoComplete={modo === 'entrar' ? 'username' : 'email'} inputMode="email" placeholder="voce@email.com" />
          </Campo>
        )}
        {nuvemConfigurada && modo !== 'editar' && (
          <Campo erro={mostrar('senha')}>
            <Input label="Senha" type="password" value={senha} onChange={(e) => { setSenha(e.target.value); setErro(null) }} autoComplete={modo === 'entrar' ? 'current-password' : 'new-password'} placeholder={modo === 'criar' ? `Pelo menos ${SENHA_MIN} caracteres` : ''} />
          </Campo>
        )}
        {modo === 'editar' && conta?.email && <p className="text-sm text-zinc-500">E-mail: {conta.email}</p>}

        {erro && <p className="rounded-2xl bg-rose/10 px-3 py-2.5 text-sm text-rose">{erro}</p>}
        {aviso && <p className="flex gap-2 rounded-2xl bg-lime/10 px-3 py-2.5 text-sm text-lime"><Check size={16} className="mt-0.5 shrink-0" /> {aviso}</p>}
        {modo === 'criar' && !nuvemConfigurada && (
          <div className="rounded-2xl bg-white/[0.04] p-3 text-[13px] leading-relaxed text-zinc-400">Por enquanto a conta fica só neste aparelho.</div>
        )}
        {modo === 'criar' && nuvemConfigurada && (
          <p className="flex items-start gap-2 text-[13px] leading-relaxed text-zinc-500"><Cloud size={15} className="mt-0.5 shrink-0" /> O que você já registrou neste aparelho vai junto para a conta.</p>
        )}
        <Button type="submit" size="lg" className="w-full" disabled={salvando}>
          {salvando ? 'Um momento…' : modo === 'entrar' ? 'Entrar' : modo === 'editar' ? 'Salvar' : 'Criar conta'}
        </Button>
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
