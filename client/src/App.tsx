import { useEffect, useReducer } from 'react'
import { socket } from './lib/socket.js'
import { reduce, initial } from './lib/game.js'
import { Placement } from './components/Placement.js'
import { Duel } from './components/Duel.js'
import { GameOver } from './components/GameOver.js'
import { Board } from './components/Board.js'
import { resolvePlacements } from '@prismo/engine'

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
    if (state.phase === 'lobby' && state.code) {
      localStorage.removeItem(`prismo-notes-${state.code}`)
    }
  }, [state.phase, state.code])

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
          {!state.opponent && (
            <div className="rounded-lg border p-4">
              <div className="text-xs uppercase text-slate-500">Lien d'invitation</div>
              <div className="break-all font-mono text-sm">
                {location.origin}/r/{state.code}
              </div>
              <div className="mt-2 text-sm text-slate-500">En attente de l'adversaire…</div>
            </div>
          )}

          {state.opponent && !state.placed && state.phase !== 'playing' && state.phase !== 'over' && (
            <Placement
              onSubmit={w => {
                dispatch({ t: 'localPlace', placements: w })
                socket.send({ t: 'place', placements: w })
              }}
            />
          )}

          {state.phase === 'playing' && (
            <>
              <div className="text-sm font-medium">
                {state.yourTurn ? 'À toi de jouer' : "Tour de l'adversaire"}
              </div>

              {state.myPlacements && (
                <div>
                  <div className="mb-2 text-xs uppercase text-slate-500">Ma configuration</div>
                  <Board
                    placements={resolvePlacements(state.myPlacements) ?? []}
                    className="w-full"
                  />
                </div>
              )}

              <Duel
                code={state.code}
                shots={state.shots}
                yourTurn={state.yourTurn}
                lastGuess={state.lastGuess}
                onFire={edge => socket.send({ t: 'fire', edge })}
                onGuess={w => socket.send({ t: 'guess', placements: w })}
                onResign={() => socket.send({ t: 'resign' })}
              />
            </>
          )}

          {state.phase === 'over' && state.result && (
            <GameOver
              won={state.result.won}
              reason={state.result.reason}
              solution={state.result.solution}
              ready={state.rematchReady}
              onReplay={() => socket.send({ t: 'rematch' })}
              onQuit={reset}
            />
          )}

          {state.phase !== 'over' && (
            <button onClick={reset} className="text-sm text-slate-500 underline">
              Quitter
            </button>
          )}
        </div>
      )}

      {state.error && (
        <div className="mt-4 rounded bg-red-50 p-3 text-sm text-red-700">{state.error}</div>
      )}
    </div>
  )
}