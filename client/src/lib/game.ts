import type { ServerMsg, Phase, Shot, ErrorCode, WirePlacement } from '../types.js'

export type State = {
  net: boolean
  code: string | null
  token: string | null
  phase: Phase
  opponent: boolean
  yourTurn: boolean
  shots: Shot[]
  error: ErrorCode | null
  result: { won: boolean; reason: 'guess' | 'resign'; solution: WirePlacement[] } | null
  lastGuess: { ok: boolean; by: 'me' | 'them' } | null
  placed: boolean
  rematchReady: number
  myPlacements: WirePlacement[] | null
  incoming: {
    path: Array<{ x: number; y: number; beam: string }>
    beam: string
    entry?: string
    exit?: string | null
    id: number
  } | null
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
  result: null,
  lastGuess: null,
  placed: false,
  myPlacements: null,
  incoming: null,
  rematchReady: 0
}

export type Action = ServerMsg
  | { t: 'localPlace'; placements: WirePlacement[] }
  | { t: 'clearError' }

export function reduce(s: State, m: Action): State {
  if (m.t === 'localPlace') return { ...s, myPlacements: m.placements }
  if (m.t !== 'error' && m.t !== 'net') s = { ...s, error: null }

  switch (m.t) {
    case 'net':
      return { ...s, net: m.up }
    case 'joined':
      return { ...s, code: m.code, token: m.token, phase: m.phase, error: null }
    case 'phase':
      if (m.phase === 'lobby') {
        return {
          ...s,
          phase: 'lobby',
          placed: false,
          shots: [],
          result: null,
          lastGuess: null,
          rematchReady: 0,
          myPlacements: null,
          yourTurn: false
        }
      }
      return { ...s, phase: m.phase, placed: m.phase === 'placing' ? true : s.placed }
    case 'opponentLeft':
      return { ...initial, net: s.net, error: 'opponent_left' }
    case 'turn':
      return { ...s, yourTurn: m.yours }
    case 'shot':
      return { ...s, shots: [...s.shots, m.shot], lastGuess: null }
    case 'guessResult':
      return { ...s, lastGuess: { ok: m.ok, by: m.by } }
    case 'over':
      return { ...s, phase: 'over', result: { won: m.won, reason: m.reason, solution: m.solution } }
    case 'error':
      return { ...s, error: m.code }
    case 'rematch':
      return { ...s, rematchReady: m.ready }
    case 'sync': {
      const x = m.snapshot
      return {
        ...s,
        phase: x.phase,
        opponent: x.opponent,
        yourTurn: x.yourTurn,
        placed: x.placed,
        myPlacements: x.mine ?? (x.phase === 'lobby' ? null : s.myPlacements),
        shots: x.shots,
        rematchReady: x.rematchReady,
        result: x.result,
        lastGuess: x.phase === s.phase ? s.lastGuess : null
      }
    }
    case 'opponent':
      return { ...s, opponent: m.present }
    case 'clearError':
      return { ...s, error: null }
    case 'incoming':
      return { ...s, incoming: { path: m.path, beam: m.beam, entry: m.entry, exit: m.exit, id: Date.now() } }
    default:
      return s
  }
}