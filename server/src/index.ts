import { createServer } from 'node:http'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import express from 'express'
import { existsSync } from 'node:fs'
import { WebSocketServer, WebSocket } from 'ws'
import type { ClientMsg, ServerMsg } from '@prismo/engine'
import { createRoom, getRoom, addPlayer, handle, detach, sweep, snapshotFor, type Room } from './rooms.js'

const PORT = Number(process.env.PORT ?? 3000)
const here = path.dirname(fileURLToPath(import.meta.url))
const clientDist = path.resolve(here, '../../client/dist')

const app = express()
app.get('/health', (_req, res) => { res.json({ ok: true }) })
if (existsSync(clientDist)) {
  app.use(express.static(clientDist))
  app.get('/{*splat}', (_req, res) => { res.sendFile(path.join(clientDist, 'index.html')) })
}

const server = createServer(app)
const wss = new WebSocketServer({ server, path: '/ws' })

type Session = { code: string; me: number }

/** Sockets vivantes : répondent au ping protocolaire (les navigateurs le font automatiquement). */
const alive = new WeakSet<WebSocket>()

const sync = (room: Room, me: number) =>
  room.players[me]?.send?.({ t: 'sync', snapshot: snapshotFor(room, me) })

wss.on('connection', (ws: WebSocket) => {
  let session: Session | null = null
  alive.add(ws)
  ws.on('pong', () => alive.add(ws))

  const send = (msg: ServerMsg) => {
    if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(msg))
  }

  /** Une même socket ne représente qu'un seul joueur : on lâche l'ancienne session. */
  const leaveSession = () => {
    if (!session) return
    const prev = getRoom(session.code)
    if (prev) detach(prev, session.me, send)
    session = null
  }

  ws.on('message', raw => {
    alive.add(ws)
    let msg: ClientMsg
    try {
      msg = JSON.parse(String(raw)) as ClientMsg
    } catch {
      return send({ t: 'error', code: 'malformed' })
    }
    if (typeof msg?.t !== 'string') return send({ t: 'error', code: 'malformed' })

    if (msg.t === 'ping') return send({ t: 'pong' })

    if (msg.t === 'create') {
      leaveSession()
      const { room, player } = createRoom()
      player.send = send
      session = { code: room.code, me: 0 }
      return send({ t: 'joined', code: room.code, token: player.token, phase: room.phase })
    }

    if (msg.t === 'join') {
      const room = getRoom(msg.code)
      if (!room) {
        return send({ t: 'error', code: 'room_not_found' })
      }
      const player = addPlayer(room)
      if (!player) return send({ t: 'error', code: 'room_full' })
      leaveSession()

      player.send = send
      session = { code: room.code, me: room.players.length - 1 }
      send({ t: 'joined', code: room.code, token: player.token, phase: room.phase })
      room.players.forEach(p => p.send?.({ t: 'opponent', present: true }))
      return
    }

    if (msg.t === 'resume') {
      const room = getRoom(msg.code)
      if (!room) return send({ t: 'error', code: 'room_not_found' })
      const me = room.players.findIndex(p => p.token === msg.token)
      if (me === -1) return send({ t: 'error', code: 'bad_token' })

      if (!(session?.code === room.code && session.me === me)) leaveSession()
      room.players[me]!.send = send
      session = { code: room.code, me }
      room.touched = Date.now()
      send({ t: 'joined', code: room.code, token: msg.token, phase: room.phase })
      // Snapshot complet : rattrape tout ce qui a pu être manqué pendant la coupure.
      sync(room, me)
      room.players[1 - me]?.send?.({ t: 'opponent', present: true })
      return
    }

    if (!session) return send({ t: 'error', code: 'room_not_found' })
    const room = getRoom(session.code)
    if (!room) return send({ t: 'error', code: 'room_not_found' })
    handle(room, session.me, msg)
  })

  ws.on('close', leaveSession)
  ws.on('error', () => ws.terminate())
})

// Heartbeat : coupe les connexions mortes (Wi-Fi perdu, onglet gelé, proxy…)
// pour que le client se reconnecte au lieu de rester bloqué sur une socket fantôme.
setInterval(() => {
  for (const ws of wss.clients) {
    if (!alive.has(ws)) {
      ws.terminate()
      continue
    }
    alive.delete(ws)
    ws.ping()
  }
}, 20_000)

setInterval(() => sweep(), 5 * 60_000)

server.listen(PORT, '0.0.0.0', () => {
  console.log(`prismo server on :${PORT}`)
})
