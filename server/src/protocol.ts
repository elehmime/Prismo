import type { WirePlacement } from '@prismo/engine'
import type { Beam } from '@prismo/engine'

export type Phase = 'lobby' | 'placing' | 'playing' | 'over'

export type ClientMsg =
  | { t: 'create' }
  | { t: 'join'; code: string }
  | { t: 'resume'; code: string; token: string }
  | { t: 'place'; placements: WirePlacement[] }
  | { t: 'fire'; edge: string }
  | { t: 'guess'; placements: WirePlacement[] }
  | { t: 'resign' }

export type Shot = {
  by: 'me' | 'them'
  entry: string
  exit: string | null
  beam: Beam
}

export type ServerMsg
  = { t: 'joined'; code: string; token: string; phase: Phase }
  | { t: 'phase'; phase: Phase }
  | { t: 'opponent'; present: boolean }
  | { t: 'turn'; yours: boolean }
  | { t: 'shot'; shot: Shot }
  | { t: 'guessResult'; ok: boolean; by: 'me' | 'them' }
  | { t: 'over'; won: boolean; solution: WirePlacement[] }
  | { t: 'error'; code: ErrorCode }

export type ErrorCode =
  | 'room_not_found' | 'room_full' | 'bad_token'
  | 'wrong_phase' | 'not_your_turn'
  | 'invalid_placement' | 'invalid_edge' | 'malformed'