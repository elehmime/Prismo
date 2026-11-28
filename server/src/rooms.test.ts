import { describe, it, expect } from 'vitest'
import {
  STANDARD_SET, orientations, resolvePlacements, validate,
  type ServerMsg, type WirePlacement
} from '@prismo/engine'
import { createRoom, addPlayer, handle, detach, snapshotFor, type Send } from './rooms.js'

/** Configuration valide déterministe (recherche simple). */
const validWire = (): WirePlacement[] => {
  let seed = 1
  const rnd = (n: number) => { seed = (seed * 16807) % 2147483647; return seed % n }
  for (;;) {
    const wire = STANDARD_SET.map((e, piece) => ({
      piece,
      orientation: rnd(orientations(e.shape).length),
      x: rnd(10),
      y: rnd(8)
    }))
    const resolved = resolvePlacements(wire)
    if (resolved && validate(resolved).length === 0) return wire
  }
}

const inbox = () => {
  const msgs: ServerMsg[] = []
  const send: Send = m => { msgs.push(m) }
  return { msgs, send }
}

const startedGame = () => {
  const { room, player: a } = createRoom()
  const b = addPlayer(room)!
  const ia = inbox(), ib = inbox()
  a.send = ia.send
  b.send = ib.send
  const wire = validWire()
  handle(room, 0, { t: 'place', placements: wire })
  handle(room, 1, { t: 'place', placements: wire })
  return { room, a, b, ia, ib }
}

describe('reconnexion', () => {
  it("la fermeture tardive d'une ancienne socket ne coupe pas la nouvelle", () => {
    const { room, b, ia } = startedGame()
    expect(room.phase).toBe('playing')

    // B se reconnecte (nouvelle socket) AVANT que l'ancienne ne soit fermée côté serveur.
    const oldSend = b.send!
    const fresh = inbox()
    b.send = fresh.send
    detach(room, 1, oldSend)

    expect(b.send).toBe(fresh.send)
    expect(ia.msgs.some(m => m.t === 'opponent' && !m.present)).toBe(false)

    handle(room, 0, { t: 'fire', edge: 'A' })
    expect(fresh.msgs.some(m => m.t === 'incoming')).toBe(true)
    expect(fresh.msgs.some(m => m.t === 'turn' && m.yours)).toBe(true)
  })

  it('détacher la connexion courante prévient l’adversaire', () => {
    const { room, b, ia } = startedGame()
    detach(room, 1, b.send!)
    expect(b.send).toBeNull()
    expect(ia.msgs.at(-1)).toEqual({ t: 'opponent', present: false })
  })

  it('le snapshot restaure tir, tour et fin de partie', () => {
    const { room } = startedGame()
    handle(room, 0, { t: 'fire', edge: 'A' })

    const s0 = snapshotFor(room, 0)
    expect(s0.phase).toBe('playing')
    expect(s0.placed).toBe(true)
    expect(s0.shots).toHaveLength(1)
    expect(s0.yourTurn).toBe(false)
    expect(snapshotFor(room, 1).yourTurn).toBe(true)

    handle(room, 1, { t: 'resign' })
    const over = snapshotFor(room, 0)
    expect(over.phase).toBe('over')
    expect(over.result).toMatchObject({ won: true, reason: 'resign' })
    expect(snapshotFor(room, 1).result).toMatchObject({ won: false, reason: 'resign' })
  })
})
