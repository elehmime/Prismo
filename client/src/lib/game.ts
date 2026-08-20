import type { ServerMsg, Phase, Shot, ErrorCode } from '../types.js'

export type State = {
  net: boolean
  code: string | null
  token: string | null
  phase: Phase
  opponent: boolean
  yourTurn: boolean
  shots: Shot[]
  error: ErrorCode | null
  result: { won: boolean } | null
}

export const initial: State = {
  net: false,
  code: null,
  token: null,
  phase: 'lobby',
  opponent: false,
  yourTurn: false,
  shots: [],
  error: null,
  result: null
}

export function reduce(s: State, m: ServerMsg): State {
  switch (m.t) {
    case 'net':
      return { ...s, net: m.up }
    case 'joined':
      return { ...s, code: m.code, token: m.token, phase: m.phase, error: null }
    case 'phase':
      return { ...s, phase: m.phase }
    case 'opponent':
      return { ...s, opponent: m.present }
    case 'turn':
      return { ...s, yourTurn: m.yours }
    case 'shot':
      return { ...s, shots: [...s.shots, m.shot] }
    case 'guessResult':
      return m.ok ? s : { ...s, error: null }
    case 'over':
      return { ...s, phase: 'over', result: { won: m.won } }
    case 'error':
      return { ...s, error: m.code }
    default:
      return s
  }
}