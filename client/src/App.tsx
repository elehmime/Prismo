import { useEffect, useReducer } from 'react'
import { socket } from './lib/socket.js'
import { reduce, initial } from './lib/game.js'
import { Board } from './components/Board.js'
import { randomPlacement } from '@prismo/engine'
import { Placement } from './components/Placement.js'

const codeFromUrl = (): string | null => {
  const m = location.pathname.match(/^\/r\/([A-Z0-9]{6})$/)
  return m?.[1] ?? null
}

let bootstrapped = false   

export default function App() {
  const [state, dispatch] = useReducer(reduce, initial)

  useEffect(() => {
    const off = socket.on(dispatch)
    socket.connect()

    if (!bootstrapped) {
      bootstrapped = true
      const urlCode = codeFromUrl()
      const saved = localStorage.getItem('prismo')
      const session = saved
        ? (JSON.parse(saved) as { code: string; token: string })
        : null

      if (session && (!urlCode || urlCode === session.code)) {
        socket.send({ t: 'resume', code: session.code, token: session.token })
      } else if (urlCode) {
        localStorage.removeItem('prismo')
        socket.send({ t: 'join', code: urlCode })
      }
    }
    return off
  }, [])

  useEffect(() => {
    if (state.code && state.token) {
      localStorage.setItem('prismo', JSON.stringify({ code: state.code, token: state.token }))
      if (location.pathname === '/') history.replaceState(null, '', `/r/${state.code}`)
    }
  }, [state.code, state.token])

    useEffect(() => {
    if (state.error === 'room_not_found' || state.error === 'bad_token') {
      localStorage.removeItem('prismo')
    }
  }, [state.error])

  const reset = () => {
    localStorage.removeItem('prismo')
    location.href = '/'
  }

  return (
    <div className="mx-auto max-w-md p-6 font-sans">
      <h1 className="mb-6 text-3xl font-bold">Prismo</h1>
            <Board placements={randomPlacement() ?? []} className="mb-6 w-full" />

      <div className="mb-4 text-sm">
        <span className={state.net ? 'text-emerald-600' : 'text-red-600'}>
          {state.net ? 'connecté' : 'hors ligne'}
        </span>
      </div>

      {!state.code && (
        <button
          onClick={() => socket.send({ t: 'create' })}
          className="w-full rounded-lg bg-slate-900 px-4 py-3 font-semibold text-white"
        >
          Créer une partie
        </button>
      )}

      {state.code && (
        <div className="space-y-4">
          <div className="rounded-lg border p-4">
            <div className="text-xs uppercase text-slate-500">Lien d'invitation</div>
            <div className="break-all font-mono text-sm">
              {location.origin}/r/{state.code}
            </div>
          </div>

                    <div className="text-sm">
            Adversaire : {state.opponent ? 'présent' : 'en attente…'}
          </div>

          {state.opponent && state.phase !== 'playing' && state.phase !== 'over' && (
            <Placement onSubmit={w => socket.send({ t: 'place', placements: w })} />
          )}

          {state.phase === 'playing' && (
            <div className="text-sm font-medium">
              {state.yourTurn ? 'À toi de jouer' : "Tour de l'adversaire"}
            </div>
          )}

          <button onClick={reset} className="text-sm text-slate-500 underline">
            Quitter
          </button>
        </div>
      )}

      {state.error && (
        <div className="mt-4 rounded bg-red-50 p-3 text-sm text-red-700">{state.error}</div>
      )}
    </div>
  )
}