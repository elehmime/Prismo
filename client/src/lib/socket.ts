import type { ClientMsg, ServerMsg } from '../types.js'

export type Listener = (msg: ServerMsg) => void

export class Socket {
  private ws: WebSocket | null = null
  private listeners = new Set<Listener>()
  private queue: ClientMsg[] = []
  private retry = 0
  private onOpen: (() => void) | null = null
  private lastResume = 0

  connect(): void {
    if (this.ws && this.ws.readyState <= WebSocket.OPEN) return

    const proto = location.protocol === 'https:' ? 'wss:' : 'ws:'
    const ws = new WebSocket(`${proto}//${location.host}/ws`)
    this.ws = ws

    ws.onopen = () => {
      this.retry = 0
      for (const m of this.queue.splice(0)) ws.send(JSON.stringify(m))
      const now = Date.now()
      if (now - this.lastResume > 500) {
        this.lastResume = now
        this.onOpen?.()
      }
      this.emit({ t: 'net', up: true })
    }

    ws.onmessage = e => {
      try {
        this.emit(JSON.parse(String(e.data)) as ServerMsg)
      } catch { /* message illisible, ignoré */ }
    }

    ws.onclose = () => {
      this.emit({ t: 'net', up: false })
      const delay = Math.min(1000 * 2 ** this.retry++, 10_000)
      setTimeout(() => this.connect(), delay)
    }
  }

  send(msg: ClientMsg): void {
    if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(msg))
    else this.queue.push(msg)
  }

  on(fn: Listener): () => void {
    this.listeners.add(fn)
    return () => this.listeners.delete(fn)
  }

  onReconnect(fn: () => void): void {
    this.onOpen = fn
  }

  private emit(msg: ServerMsg): void {
    for (const fn of this.listeners) fn(msg)
  }
}

export const socket = new Socket()