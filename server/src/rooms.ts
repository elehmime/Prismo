import {
  buildGrid, traceRay, validate, resolvePlacements,
  entryFromLabel, ALL_EDGES,
  type Placement, type WirePlacement
} from '@prismo/engine'
import type { ClientMsg, ServerMsg, Phase, ErrorCode, Shot, Beam, Snapshot } from '@prismo/engine'

export type Send = (msg: ServerMsg) => void

type Player = {
  token: string
  send: Send | null
  wire: WirePlacement[] | null
  placements: Placement[] | null
  rematch: boolean
}

export type Room = {
  code: string
  players: Player[]
  phase: Phase
  turn: number
  touched: number
  shots: Array<{ by: number; entry: string; exit: string | null; beam: Beam }>
  /** Fin de partie : index du gagnant et raison (null tant que la partie n'est pas finie). */
  result: { winner: number; reason: 'guess' | 'resign' } | null
}

const rooms = new Map<string, Room>()
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

const randomId = (n: number): string =>
  Array.from({ length: n }, () => ALPHABET[Math.floor(Math.random() * ALPHABET.length)]).join('')

const newCode = (): string => {
  let code = randomId(6)
  while (rooms.has(code)) code = randomId(6)
  return code
}

/** Empreinte canonique d'une configuration : indépendante de l'ordre et des index. */
const fingerprint = (placements: Placement[]): string => {
  const parts: string[] = []
  for (const p of placements) {
    for (const c of p.shape.cells) {
      const kind = c.cell.kind === 'full' ? 'F' : c.cell.corner
      parts.push(`${p.x + c.x},${p.y + c.y},${kind},${p.color}`)
    }
  }
  return parts.sort().join('|')
}

export const getRoom = (code: string): Room | undefined => rooms.get(code)

export function createRoom(): { room: Room; player: Player } {
  const room: Room = {
    code: newCode(),
    players: [],
    phase: 'lobby',
    turn: 0,
    touched: Date.now(),
    shots: [],
    result: null
  }
  rooms.set(room.code, room)
  const player: Player = { token: randomId(16), send: null, wire: null, placements: null, rematch: false }
  room.players.push(player)
  return { room, player }
}

export function addPlayer(room: Room): Player | null {
  if (room.players.length >= 2) return null
  const player: Player = { token: randomId(16), send: null, wire: null, placements: null, rematch: false }
  room.players.push(player)
  room.touched = Date.now()
  return player
}

const broadcast = (room: Room, build: (idx: number) => ServerMsg): void => {
  room.players.forEach((p, i) => p.send?.(build(i)))
}

export function handle(room: Room, me: number, msg: ClientMsg): void {
  const player = room.players[me]
  if (!player) return
  room.touched = Date.now()
  const opponent = room.players[1 - me]
  const fail = (code: ErrorCode) => player.send?.({ t: 'error', code })

  switch (msg.t) {
    case 'place': {
      if (room.phase !== 'lobby' && room.phase !== 'placing') return fail('wrong_phase')
      if (player.placements) return fail('wrong_phase')

      const resolved = resolvePlacements(msg.placements)
      if (!resolved || validate(resolved).length > 0) return fail('invalid_placement')

      player.wire = msg.placements
      player.placements = resolved

      if (room.players.length === 2 && room.players.every(p => p.placements)) {
        room.phase = 'playing'
        room.turn = 0
        broadcast(room, () => ({ t: 'phase', phase: 'playing' }))
        broadcast(room, i => ({ t: 'turn', yours: i === room.turn }))
      } else {
        room.phase = 'placing'
        player.send?.({ t: 'phase', phase: 'placing' })
      }
      return
    }

    case 'fire': {
      if (room.phase !== 'playing') return fail('wrong_phase')
      if (room.turn !== me) return fail('not_your_turn')
      if (!opponent?.placements) return fail('wrong_phase')
      if (!ALL_EDGES.includes(msg.edge)) return fail('invalid_edge')

      const entry = entryFromLabel(msg.edge)
      if (!entry) return fail('invalid_edge')

      const result = traceRay(buildGrid(opponent.placements), entry)

      player.send?.({
        t: 'shot',
        shot: {
          by: 'me',
          entry: msg.edge,
          exit: result.exit,
          beam: result.beam
        }
      })

      opponent.send?.({ t: 'incoming', path: result.path, beam: result.beam, entry: msg.edge, exit: result.exit })
      room.shots.push({ by: me, entry: msg.edge, exit: result.exit, beam: result.beam })
      room.turn = 1 - me
      broadcast(room, i => ({ t: 'turn', yours: i === room.turn }))
      return
    }

    case 'guess': {
      if (room.phase !== 'playing') return fail('wrong_phase')
      if (room.turn !== me) return fail('not_your_turn')
      if (!opponent?.placements || !opponent.wire) return fail('wrong_phase')

      const resolved = resolvePlacements(msg.placements)
      if (!resolved) return fail('invalid_placement')

      const ok = fingerprint(resolved) === fingerprint(opponent.placements)
      broadcast(room, i => ({ t: 'guessResult', ok, by: i === me ? 'me' : 'them' }))

      if (ok) {
        room.phase = 'over'
        room.result = { winner: me, reason: 'guess' }
        const solutions = room.players.map(p => p.wire ?? [])
        room.players.forEach((p, i) => {
          p.send?.({ t: 'over', won: i === me, reason: 'guess', solution: solutions[1 - i] ?? [] })
        })
      } else {
        room.turn = 1 - me
        broadcast(room, i => ({ t: 'turn', yours: i === room.turn }))
      }
      return
    }

    case 'rematch': {
      if (room.phase !== 'over') return fail('wrong_phase')
      player.rematch = true

      const ready = room.players.filter(p => p.rematch).length
      broadcast(room, () => ({ t: 'rematch', ready }))

      if (ready === 2) {
        room.players.forEach(p => {
          p.wire = null
          p.placements = null
          p.rematch = false
        })
        room.shots = []
        room.result = null
        room.phase = 'lobby'
        room.turn = 0
        broadcast(room, () => ({ t: 'phase', phase: 'lobby' }))
      }
      return
    }

    case 'leave': {
      opponent?.send?.({ t: 'opponentLeft' })
      rooms.delete(room.code)
      return
    }

    case 'resign': {
      if (room.phase === 'over') return
      room.phase = 'over'
      room.result = { winner: 1 - me, reason: 'resign' }
      const solutions = room.players.map(p => p.wire ?? [])
      room.players.forEach((p, i) => {
        p.send?.({ t: 'over', won: i !== me, reason: 'resign', solution: solutions[1 - i] ?? [] })
      })
      return
    }

    default:
      return fail('malformed')
  }
}

/**
 * Détache une connexion d'un joueur. On ne fait rien si le joueur a déjà été
 * repris par une connexion plus récente : sans cette vérification, la fermeture
 * tardive de l'ancienne socket (fréquente sur Safari/Firefox/mobile, ou quand le
 * client se reconnecte avant que le serveur n'ait détecté la coupure) effaçait le
 * `send` de la NOUVELLE connexion, et le joueur ne recevait plus aucune mise à jour.
 */
export function detach(room: Room, me: number, send: Send): void {
  const player = room.players[me]
  if (!player || player.send !== send) return
  player.send = null
  room.players[1 - me]?.send?.({ t: 'opponent', present: false })
}

/** État complet vu par le joueur `me`, pour resynchroniser un client. */
export function snapshotFor(room: Room, me: number): Snapshot {
  const player = room.players[me]
  const other = room.players[1 - me]
  return {
    phase: room.phase,
    opponent: Boolean(other?.send),
    yourTurn: room.phase === 'playing' && room.turn === me,
    placed: Boolean(player?.placements),
    mine: player?.wire ?? null,
    shots: historyFor(room, me),
    rematchReady: room.players.filter(p => p.rematch).length,
    result: room.phase === 'over' && room.result
      ? {
          won: room.result.winner === me,
          reason: room.result.reason,
          solution: other?.wire ?? []
        }
      : null
  }
}

/** Purge des parties inactives. */
export function sweep(maxAgeMs = 30 * 60_000): void {
  const now = Date.now()
  for (const [code, room] of rooms) {
    if (now - room.touched > maxAgeMs) rooms.delete(code)
  }
}

export const historyFor = (room: Room, me: number): Shot[] =>
  room.shots
    .filter(s => s.by === me)
    .map(s => ({ by: 'me' as const, entry: s.entry, exit: s.exit, beam: s.beam }))
