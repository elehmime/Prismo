import { createServer } from 'node:http'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import express from 'express'
import { existsSync } from 'node:fs'
import { WebSocketServer, WebSocket } from 'ws'
import type { ClientMsg, ServerMsg } from '@prismo/engine'
import { createRoom, getRoom, addPlayer, handle, detach, sweep, historyFor } from './rooms.js'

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

wss.on('connection', (ws: WebSocket) => {
  let session: Session | null = null
  const send = (msg: ServerMsg) => {
    if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(msg))
  }

  ws.on('message', raw => {
    let msg: ClientMsg
    try {
      msg = JSON.parse(String(raw)) as ClientMsg
    } catch {
      return send({ t: 'error', code: 'malformed' })
    }
    if (typeof msg?.t !== 'string') return send({ t: 'error', code: 'malformed' })

    if (msg.t === 'create') {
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

      room.players[me]!.send = send
      session = { code: room.code, me }
      send({ t: 'joined', code: room.code, token: msg.token, phase: room.phase })

      if (room.phase === 'playing') {
        send({ t: 'history', shots: historyFor(room, me), mine: room.players[me]!.wire ?? [] })
        send({ t: 'turn', yours: room.turn === me })
      }

      const other = room.players[1 - me]
      send({ t: 'opponent', present: Boolean(other) })
      other?.send?.({ t: 'opponent', present: true })
      return
    }

    if (!session) return send({ t: 'error', code: 'room_not_found' })
    const room = getRoom(session.code)
    if (!room) return send({ t: 'error', code: 'room_not_found' })
    handle(room, session.me, msg)
  })

  ws.on('close', () => {
    if (!session) return
    const room = getRoom(session.code)
    if (room) detach(room, session.me)
  })
})

setInterval(() => sweep(), 5 * 60_000)

server.listen(PORT, '0.0.0.0', () => {
  console.log(`prismo server on :${PORT}`)
})
