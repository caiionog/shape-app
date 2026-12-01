import { db } from './db'
import { today } from './date'
import type { Conta } from './types'

/**
 * Cadastro. Hoje a conta fica só neste aparelho (modo "local"): serve de identidade para o
 * cartão de amigo. A migração em supabase/migrations cria as mesmas tabelas na nuvem; quando
 * o projeto do Supabase existir, um `Servidor` de verdade substitui o local sem mudar as telas.
 */

/** 3 a 20 caracteres: letras minúsculas, números, ponto e sublinhado; sem ponto nas pontas */
export const REGEX_USUARIO = /^(?!\.)(?!.*\.$)(?!.*\.\.)[a-z0-9_.]{3,20}$/
const REGEX_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

export function normalizarUsuario(s: string) {
  return s.trim().replace(/^@/, '').toLowerCase()
}

export interface Cadastro { nome: string; usuario: string; email: string }

/** Erros por campo (vazio quando está tudo certo) */
export function validarCadastro(c: Cadastro): Partial<Record<keyof Cadastro, string>> {
  const e: Partial<Record<keyof Cadastro, string>> = {}
  const nome = c.nome.trim()
  if (nome.length < 2) e.nome = 'Digite seu nome.'
  else if (nome.length > 40) e.nome = 'Use até 40 caracteres.'
  const u = normalizarUsuario(c.usuario)
  if (!REGEX_USUARIO.test(u)) e.usuario = 'De 3 a 20 caracteres: letras, números, ponto ou _.'
  if (!REGEX_EMAIL.test(c.email.trim())) e.email = 'E-mail inválido.'
  return e
}

/** O que a nuvem vai precisar fazer. A versão local só guarda no aparelho. */
export interface Servidor {
  readonly modo: Conta['modo']
  cadastrar(c: Cadastro): Promise<Conta>
  atualizar(c: Cadastro): Promise<Conta>
  sair(): Promise<void>
}

export const servidorLocal: Servidor = {
  modo: 'local',
  async cadastrar(c) {
    const conta: Conta = { id: 'me', nome: c.nome.trim(), usuario: normalizarUsuario(c.usuario), email: c.email.trim().toLowerCase(), criadoEm: today(), modo: 'local' }
    await db.conta.put(conta)
    return conta
  },
  async atualizar(c) {
    const atual = await db.conta.get('me')
    const conta: Conta = { ...(atual ?? { id: 'me', criadoEm: today(), modo: 'local' }), nome: c.nome.trim(), usuario: normalizarUsuario(c.usuario), email: c.email.trim().toLowerCase() }
    await db.conta.put(conta)
    return conta
  },
  async sair() {
    await db.conta.delete('me')
  },
}
