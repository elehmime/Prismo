import type { WirePlacement } from './wire.js'
import type { Beam } from './mix.js'

export type Phase = 'lobby' | 'placing' | 'playing' | 'over'

export type ClientMsg =
  | { t: 'create' }
  | { t: 'join'; code: string }
  | { t: 'resume'; code: string; token: string }
  | { t: 'place'; placements: WirePlacement[] }
  | { t: 'fire'; edge: string }
  | { t: 'guess'; placements: WirePlacement[] }
  | { t: 'resign' }
  | { t: 'rematch' }
  | { t: 'leave' }
  | { t: 'ping' }

export type Shot = {
  by: 'me' | 'them'
  entry: string
  exit: string | null
  beam: Beam
}

/** État complet d'un joueur, renvoyé à chaque (re)connexion pour resynchroniser le client. */
export type Snapshot = {
  phase: Phase
  opponent: boolean
  yourTurn: boolean
  placed: boolean
  mine: WirePlacement[] | null
  shots: Shot[]
  rematchReady: number
  result: { won: boolean; reason: 'guess' | 'resign'; solution: WirePlacement[] } | null
}

export type ServerMsg
  = { t: 'joined'; code: string; token: string; phase: Phase }
  | { t: 'phase'; phase: Phase }
  | { t: 'opponent'; present: boolean }
  | { t: 'turn'; yours: boolean }
  | { t: 'shot'; shot: Shot }
  | { t: 'guessResult'; ok: boolean; by: 'me' | 'them' }
  | { t: 'over'; won: boolean; reason: 'guess' | 'resign'; solution: WirePlacement[] }
  | { t: 'error'; code: ErrorCode }
  | { t: 'net'; up: boolean }
  | { t: 'rematch'; ready: number }
  | { t: 'sync'; snapshot: Snapshot }
  | { t: 'pong' }
  | { t: 'opponentLeft' }
  | {
      t: 'incoming'
      path: Array<{ x: number; y: number; beam: Beam }>
      beam: Beam
      /** Bord d'entrée du tir, et bord de sortie (null si le rayon est absorbé). */
      entry?: string
      exit?: string | null
    }

export type ErrorCode =
  | 'room_not_found' | 'room_full' | 'bad_token' | 'opponent_left'
  | 'wrong_phase' | 'not_your_turn'
  | 'invalid_placement' | 'invalid_edge' | 'malformed'