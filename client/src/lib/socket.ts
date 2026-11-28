import type { ClientMsg, ServerMsg } from '../types.js'

export type Listener = (msg: ServerMsg) => void

/** Intervalle d'envoi du ping applicatif. */
const PING_EVERY = 10_000
/** Sans aucun message du serveur pendant ce délai, la socket est considérée morte. */
const DEAD_AFTER = 25_000
/** Délai de réponse attendu quand on vérifie la connexion au retour sur l'onglet. */
const PROBE_TIMEOUT = 4_000

/**
 * WebSocket avec reconnexion automatique.
 *
 * Les navigateurs ne signalent pas toujours une connexion coupée : Safari et
 * Firefox (et les mobiles) gèlent les onglets en arrière-plan, le Wi-Fi peut
 * changer, la page peut revenir du cache « précédent/suivant »… La socket reste
 * alors `OPEN` sans plus rien recevoir. On détecte ces sockets fantômes grâce à
 * un ping applicatif et on resynchronise l'état à chaque (re)connexion.
 */
export class Socket {
  private ws: WebSocket | null = null
  private listeners = new Set<Listener>()
  private queue: ClientMsg[] = []
  private retry = 0
  private retryTimer: ReturnType<typeof setTimeout> | null = null
  private pingTimer: ReturnType<typeof setInterval> | null = null
  private probeTimer: ReturnType<typeof setTimeout> | null = null
  private lastSeen = 0
  private onOpen: ((fresh: boolean) => void) | null = null
  private lastWake = 0
  private started = false

  connect(): void {
    if (!this.started) {
      this.started = true
      this.watchPage()
    }
    if (this.ws && this.ws.readyState <= WebSocket.OPEN) return
    this.open()
  }

  send(msg: ClientMsg): void {
    if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(msg))
    else {
      this.queue.push(msg)
      this.connect()
    }
  }

  on(fn: Listener): () => void {
    this.listeners.add(fn)
    return () => this.listeners.delete(fn)
  }

  /**
   * Appelé à chaque ouverture de connexion (`fresh = true`, y compris la première)
   * et quand on demande une resynchronisation sur une connexion existante (`fresh = false`).
   */
  onReconnect(fn: (fresh: boolean) => void): void {
    this.onOpen = fn
  }

  private open(): void {
    if (this.retryTimer) clearTimeout(this.retryTimer)
    this.retryTimer = null

    const proto = location.protocol === 'https:' ? 'wss:' : 'ws:'
    const ws = new WebSocket(`${proto}//${location.host}/ws`)
    this.ws = ws

    ws.onopen = () => {
      if (this.ws !== ws) return
      this.retry = 0
      this.lastSeen = Date.now()
      // Identification (resume/join) AVANT les messages en attente,
      // sinon le serveur les rejette faute de session.
      this.onOpen?.(true)
      for (const m of this.queue.splice(0)) ws.send(JSON.stringify(m))
      this.startPing()
      this.emit({ t: 'net', up: true })
    }

    ws.onmessage = e => {
      if (this.ws !== ws) return
      this.lastSeen = Date.now()
      this.clearProbe()
      let msg: ServerMsg
      try {
        msg = JSON.parse(String(e.data)) as ServerMsg
      } catch {
        return /* message illisible, ignoré */
      }
      if (msg.t !== 'pong') this.emit(msg)
    }

    ws.onerror = () => {
      if (this.ws === ws) ws.close()
    }

    ws.onclose = () => {
      if (this.ws !== ws) return
      this.drop()
      this.scheduleRetry()
    }
  }

  /** Abandonne la socket courante sans attendre son `close` (peut ne jamais arriver). */
  private drop(): void {
    const ws = this.ws
    this.ws = null
    this.stopPing()
    this.clearProbe()
    if (ws) {
      ws.onopen = ws.onmessage = ws.onerror = ws.onclose = null
      try { ws.close() } catch { /* déjà fermée */ }
    }
    this.emit({ t: 'net', up: false })
  }

  private reconnectNow(): void {
    this.drop()
    this.retry = 0
    this.open()
  }

  private scheduleRetry(): void {
    if (this.retryTimer) return
    const delay = Math.min(1000 * 2 ** this.retry++, 10_000)
    this.retryTimer = setTimeout(() => {
      this.retryTimer = null
      this.open()
    }, delay)
  }

  private startPing(): void {
    this.stopPing()
    this.pingTimer = setInterval(() => {
      if (Date.now() - this.lastSeen > DEAD_AFTER) return this.reconnectNow()
      this.ws?.send(JSON.stringify({ t: 'ping' } satisfies ClientMsg))
    }, PING_EVERY)
  }

  private stopPing(): void {
    if (this.pingTimer) clearInterval(this.pingTimer)
    this.pingTimer = null
  }

  private clearProbe(): void {
    if (this.probeTimer) clearTimeout(this.probeTimer)
    this.probeTimer = null
  }

  /**
   * Au retour sur la page : si la socket est vivante on redemande l'état
   * complet, sinon on se reconnecte immédiatement (sans attendre le backoff).
   */
  private wake = (): void => {
    if (document.visibilityState === 'hidden') return
    const now = Date.now()
    if (now - this.lastWake < 1000) return
    this.lastWake = now
    const ws = this.ws
    if (!ws || ws.readyState === WebSocket.CLOSING || ws.readyState === WebSocket.CLOSED) {
      return this.reconnectNow()
    }
    if (ws.readyState !== WebSocket.OPEN) return
    if (Date.now() - this.lastSeen > DEAD_AFTER) return this.reconnectNow()

    // Resynchronisation : rattrape les messages éventuellement perdus pendant le gel.
    this.onOpen?.(false)
    ws.send(JSON.stringify({ t: 'ping' } satisfies ClientMsg))
    this.clearProbe()
    this.probeTimer = setTimeout(() => this.reconnectNow(), PROBE_TIMEOUT)
  }

  private watchPage(): void {
    document.addEventListener('visibilitychange', this.wake)
    window.addEventListener('focus', this.wake)
    window.addEventListener('online', this.wake)
    // Retour depuis le cache précédent/suivant (Safari, Firefox) : la socket est morte.
    window.addEventListener('pageshow', e => {
      if (e.persisted) this.reconnectNow()
    })
  }

  private emit(msg: ServerMsg): void {
    for (const fn of this.listeners) fn(msg)
  }
}

export const socket = new Socket()
