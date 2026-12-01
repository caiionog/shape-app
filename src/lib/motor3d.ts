import type { Anatomia } from './anatomia'
import { FRAG, VERT } from './shaderCorpo'

/**
 * Motor 3D compartilhado: um único contexto WebGL2 fora da tela desenha todos os corpos.
 * Cada visualizador tem um canvas 2D e copia a imagem pronta. Assim o shader compila
 * uma vez só, por mais personagens que a tela mostre.
 */

export interface Cena {
  anat: Anatomia
  escala: number
  acento: [number, number, number] // cor linear
  roupa: Float32Array // itens equipados (blocoRoupa)
}

type Locs = Record<string, WebGLUniformLocation | null>

class Motor {
  readonly canvas: HTMLCanvasElement
  private gl: WebGL2RenderingContext
  private prog: WebGLProgram
  private locs: Locs = {}
  private pronto = false
  private ubo: WebGLBuffer | null = null
  private paralelo: { COMPLETION_STATUS_KHR: number } | null
  perdido = false
  private aoPerder = new Set<() => void>()

  constructor() {
    this.canvas = document.createElement('canvas')
    this.canvas.width = 2
    this.canvas.height = 2
    const gl = this.canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' })
    if (!gl) throw new Error('sem WebGL2')
    this.gl = gl
    this.paralelo = gl.getExtension('KHR_parallel_shader_compile')
    const vs = this.shader(gl.VERTEX_SHADER, VERT)
    const fs = this.shader(gl.FRAGMENT_SHADER, FRAG)
    const prog = gl.createProgram()!
    gl.attachShader(prog, vs)
    gl.attachShader(prog, fs)
    gl.linkProgram(prog)
    this.prog = prog
    this.canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault()
      this.perdido = true
      this.aoPerder.forEach((f) => f())
    })
  }

  private shader(tipo: number, src: string) {
    const s = this.gl.createShader(tipo)!
    this.gl.shaderSource(s, src)
    this.gl.compileShader(s)
    return s
  }

  /** Espera a compilação (sem travar a tela quando o navegador compila em paralelo) */
  async pronta(): Promise<boolean> {
    if (this.pronto) return true
    const gl = this.gl
    if (this.paralelo) {
      while (!gl.getProgramParameter(this.prog, this.paralelo.COMPLETION_STATUS_KHR)) {
        await new Promise((r) => requestAnimationFrame(r))
      }
    }
    if (!gl.getProgramParameter(this.prog, gl.LINK_STATUS)) {
      console.warn('Corpo 3D: shader falhou', gl.getProgramInfoLog(this.prog), gl.getAttachedShaders(this.prog)?.map((sh) => gl.getShaderInfoLog(sh)).join('\n'))
      return false
    }
    gl.useProgram(this.prog)
    for (const n of ['uRelevo', 'uExtra', 'uTop', 'uShort', 'uHair', 'uLim', 'uCam', 'uAccent', 'uRes', 'uZero', 'uRoupa', 'uMarcas']) {
      this.locs[n] = gl.getUniformLocation(this.prog, n)
    }
    gl.uniform1i(this.locs.uZero, 0)
    // Medidas do corpo num bloco de uniforms (cabe muito mais que uniforms soltos)
    const bloco = gl.getUniformBlockIndex(this.prog, 'Corpo')
    gl.uniformBlockBinding(this.prog, bloco, 0)
    this.ubo = gl.createBuffer()
    gl.bindBuffer(gl.UNIFORM_BUFFER, this.ubo)
    gl.bufferData(gl.UNIFORM_BUFFER, gl.getActiveUniformBlockParameter(this.prog, bloco, gl.UNIFORM_BLOCK_DATA_SIZE), gl.DYNAMIC_DRAW)
    gl.bindBufferBase(gl.UNIFORM_BUFFER, 0, this.ubo)
    this.pronto = true
    return true
  }

  onPerda(f: () => void) {
    this.aoPerder.add(f)
    return () => this.aoPerder.delete(f)
  }

  /** Desenha a cena num retângulo w×h no canto do canvas e devolve o canvas */
  desenhar(cena: Cena, yaw: number, w: number, h: number) {
    const gl = this.gl
    if (!this.pronto || this.perdido) return false
    if (this.canvas.width < w || this.canvas.height < h) {
      this.canvas.width = Math.max(this.canvas.width, w)
      this.canvas.height = Math.max(this.canvas.height, h)
    }
    const L = this.locs
    const a = cena.anat
    gl.viewport(0, 0, w, h)
    gl.bindBuffer(gl.UNIFORM_BUFFER, this.ubo)
    gl.bufferSubData(gl.UNIFORM_BUFFER, 0, a.dados)
    gl.uniform4fv(L.uRelevo, a.relevo)
    gl.uniform4fv(L.uExtra, a.extra)
    gl.uniform4fv(L.uTop, a.roupaTop)
    gl.uniform4fv(L.uShort, a.roupaShort)
    gl.uniform4fv(L.uHair, a.cabelo)
    gl.uniform4fv(L.uLim, a.limites)
    gl.uniform4fv(L.uMarcas, a.marcas)
    gl.uniform4fv(L.uRoupa, cena.roupa)
    // Em telas estreitas a câmera recua para o corpo caber de lado
    const aspecto = w / h
    const dist = 5.3 * Math.max(1, 0.62 / aspecto)
    gl.uniform4f(L.uCam, yaw, cena.escala, dist, 0)
    gl.uniform3fv(L.uAccent, cena.acento)
    gl.uniform2f(L.uRes, w, h)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    return true
  }
}

let motor: Motor | null | undefined

export function obterMotor(): Motor | null {
  if (motor === undefined) {
    try {
      motor = new Motor()
    } catch {
      motor = null
    }
  }
  if (motor?.perdido) return null
  return motor
}

export function suporta3D() {
  if (typeof document === 'undefined') return false
  try {
    return !!document.createElement('canvas').getContext('webgl2')
  } catch {
    return false
  }
}

const srgbParaLinear = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
export function corLinear(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16)
  return [srgbParaLinear(((n >> 16) & 255) / 255), srgbParaLinear(((n >> 8) & 255) / 255), srgbParaLinear((n & 255) / 255)]
}

// ---------------------------------------------------------------------------
// Giro: estado de rotação compartilhado entre visualizadores (agora e meta giram juntos)
// ---------------------------------------------------------------------------

export interface Visualizador {
  visivel: boolean
  sujo: boolean
  desenhar: (yaw: number, qualidade: number) => void
}

export type Vista = 'frente' | 'lado' | 'costas'
export const VISTAS: { id: Vista; nome: string; ang: number }[] = [
  { id: 'frente', nome: 'Frente', ang: 0 },
  { id: 'lado', nome: 'Lado', ang: Math.PI / 2 },
  { id: 'costas', nome: 'Costas', ang: Math.PI },
]

const reduzMovimento = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches

export class Giro {
  yaw = -0.35
  auto: boolean
  vista: Vista | null = null
  tocado = false
  private vel = 0
  private alvo: number | null = null
  private arrastando = false
  private ultimoX = 0
  private ultimoT = 0
  private qualidade = 1
  private raf = 0
  private tempo = 0
  private yawDesenhado = NaN
  private qDesenhada = NaN
  private visualizadores = new Set<Visualizador>()
  private ouvintes = new Set<() => void>()
  private versao = 0

  constructor(auto = true) {
    this.auto = auto && !reduzMovimento()
  }

  // ----- assinatura para a interface (botões) -----
  inscrever = (f: () => void) => {
    this.ouvintes.add(f)
    return () => this.ouvintes.delete(f)
  }
  instantaneo = () => this.versao
  private avisar() {
    this.versao++
    this.ouvintes.forEach((f) => f())
  }

  registrar(v: Visualizador) {
    this.visualizadores.add(v)
    this.pedirQuadro()
    return () => {
      this.visualizadores.delete(v)
    }
  }

  pedirQuadro() {
    if (!this.raf) {
      this.tempo = performance.now()
      this.raf = requestAnimationFrame(this.quadro)
    }
  }

  parar() {
    cancelAnimationFrame(this.raf)
    this.raf = 0
  }

  private emMovimento() {
    return this.arrastando || this.alvo !== null || Math.abs(this.vel) > 0.03 || this.auto
  }

  private quadro = (agora: number) => {
    this.raf = 0
    const dt = Math.min(0.05, Math.max(0.001, (agora - this.tempo) / 1000))
    this.tempo = agora
    if (!this.arrastando) {
      if (this.alvo !== null) {
        const d = this.alvo - this.yaw
        this.yaw += d * (1 - Math.exp(-dt * 7))
        if (Math.abs(d) < 0.003) {
          this.yaw = this.alvo
          this.alvo = null
        }
      } else if (Math.abs(this.vel) > 0.03) {
        this.yaw += this.vel * dt
        this.vel *= Math.exp(-dt * 2.6)
      } else {
        this.vel = 0
        if (this.auto) this.yaw += 0.42 * dt
      }
    }
    const mov = this.emMovimento()
    // Qualidade adaptativa: se o aparelho não acompanha, reduz a resolução enquanto gira
    if (mov) {
      if (dt > 0.03) this.qualidade = Math.max(0.5, this.qualidade - 0.05)
      else if (dt < 0.019) this.qualidade = Math.min(1, this.qualidade + 0.01)
    }
    const q = mov ? Math.round(this.qualidade * 10) / 10 : 1
    const mudou = this.yaw !== this.yawDesenhado || q !== this.qDesenhada
    let algum = false
    for (const v of this.visualizadores) {
      if (!v.visivel) continue
      algum = true
      if (mudou || v.sujo) {
        v.desenhar(this.yaw, q)
        v.sujo = false
      }
    }
    this.yawDesenhado = this.yaw
    this.qDesenhada = q
    if (mov && algum) this.raf = requestAnimationFrame(this.quadro)
    else if (q !== 1 && algum) this.pedirQuadro()
  }

  // ----- interação -----
  agarrar(x: number) {
    this.arrastando = true
    this.alvo = null
    this.vel = 0
    this.ultimoX = x
    this.ultimoT = performance.now()
    if (this.auto || this.vista || !this.tocado) {
      this.auto = false
      this.vista = null
      this.tocado = true
      this.avisar()
    }
    this.pedirQuadro()
  }

  mover(x: number) {
    if (!this.arrastando) return
    const agora = performance.now()
    const dx = x - this.ultimoX
    const dt = Math.max(0.004, (agora - this.ultimoT) / 1000)
    this.yaw += dx * 0.012
    this.vel = 0.75 * ((dx * 0.012) / dt) + 0.25 * this.vel
    this.ultimoX = x
    this.ultimoT = agora
  }

  soltar() {
    if (!this.arrastando) return
    this.arrastando = false
    if (performance.now() - this.ultimoT > 90) this.vel = 0
    this.vel = Math.max(-9, Math.min(9, this.vel))
    this.pedirQuadro()
  }

  irPara(ang: number, vista: Vista | null = null) {
    const volta = Math.PI * 2
    this.alvo = ang + volta * Math.round((this.yaw - ang) / volta)
    this.vel = 0
    this.auto = false
    this.vista = vista
    this.tocado = true
    this.avisar()
    this.pedirQuadro()
  }

  girar(delta: number) {
    this.irPara((this.alvo ?? this.yaw) + delta)
  }

  alternarAuto() {
    this.auto = !this.auto
    this.alvo = null
    this.vista = null
    this.tocado = true
    this.avisar()
    this.pedirQuadro()
  }
}
