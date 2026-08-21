import { useEffect, useReducer, useState } from 'react'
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

const hasSession = (): boolean =>
  Boolean(localStorage.getItem('prismo')) || Boolean(codeFromUrl())

export default function App() {
  const [state, dispatch] = useReducer(reduce, initial)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    const off = socket.on(dispatch)

    const identify = () => {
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
      } else {
      }
    }

    socket.onReconnect(() => {
      const saved = localStorage.getItem('prismo')
      if (!saved) return
      const session = JSON.parse(saved) as { code: string; token: string }
      socket.send({ t: 'resume', code: session.code, token: session.token })
    })

    socket.connect()

    if (!bootstrapped) {
      bootstrapped = true
      identify()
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

  const reset = () => {
    if (state.code) socket.send({ t: 'leave' })
    localStorage.removeItem('prismo')
    setTimeout(() => { location.href = '/' }, 100)
  }

  return (
    <div className="flex min-h-screen flex-col items-center p-4 pt-8 font-sans">
      <h1 className="mb-32 text-4xl font-bold text-slate-900 drop-shadow-sm">Prismo</h1>

      <div
        className={
          state.phase === 'lobby' && !state.opponent
            ? 'flex h-[300px] w-[500px] flex-col items-center justify-center rounded-2xl bg-white/95 p-4 shadow-xl'
            : 'w-full max-w-md rounded-2xl bg-white/95 p-6 shadow-xl'
        }
      >

      {!state.code && (!hasSession() || state.error) && (
        <>
          <div className="flex-1" />
          <button
            onClick={() => socket.send({ t: 'create' })}
            className="w-2/3 rounded-lg bg-slate-900 px-4 py-3 mb-10 font-semibold text-white"
          >
            Créer une partie
          </button>
        </>
      )}

      {!state.code && hasSession() && !state.error && (
        <div className="text-sm text-slate-400">Reconnexion…</div>
      )}

      {state.code && (
        <div className="space-y-4 w-full">
          {!state.opponent && state.phase === 'lobby' && (
            <div className="flex items-center gap-2 border p-4">
              <div className="text-xs uppercase text-slate-500">Lien d'invitation :</div>
              <div className="min-w-0 flex-1 truncate font-mono text-sm">
                {location.origin}/r/{state.code}
              </div>
              <button
                onClick={() => {
                  navigator.clipboard.writeText(`${location.origin}/r/${state.code}`)
                  setCopied(true)
                  setTimeout(() => setCopied(false), 1500)
                }}
                aria-label="Copier le lien"
                title="Copier le lien"
                className="shrink-0 rounded p-1.5 text-slate-600 hover:bg-slate-100"
              >
                {copied ? (
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M20 6 9 17l-5-5" />
                  </svg>
                ) : (
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M8 16V18.8C8 19.9201 8 20.4802 8.21799 20.908C8.40973 21.2843 8.71569 21.5903 9.09202 21.782C9.51984 22 10.0799 22 11.2 22H18.8C19.9201 22 20.4802 22 20.908 21.782C21.2843 21.5903 21.5903 21.2843 21.782 20.908C22 20.4802 22 19.9201 22 18.8V11.2C22 10.0799 22 9.51984 21.782 9.09202C21.5903 8.71569 21.2843 8.40973 20.908 8.21799C20.4802 8 19.9201 8 18.8 8H16M5.2 16H12.8C13.9201 16 14.4802 16 14.908 15.782C15.2843 15.5903 15.5903 15.2843 15.782 14.908C16 14.4802 16 13.9201 16 12.8V5.2C16 4.0799 16 3.51984 15.782 3.09202C15.5903 2.71569 15.2843 2.40973 14.908 2.21799C14.4802 2 13.9201 2 12.8 2H5.2C4.0799 2 3.51984 2 3.09202 2.21799C2.71569 2.40973 2.40973 2.71569 2.21799 3.09202C2 3.51984 2 4.07989 2 5.2V12.8C2 13.9201 2 14.4802 2.21799 14.908C2.40973 15.2843 2.71569 15.5903 3.09202 15.782C3.51984 16 4.07989 16 5.2 16Z" />
                  </svg>
                )}
              </button>
              <div className="mt-2 text-sm text-slate-500">En attente de l'adversaire…</div>
            </div>
          )}

          {!state.opponent && state.phase !== 'lobby' && (
            <div className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
              Ton adversaire s'est déconnecté. En attente de son retour…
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
          <div className="mt-4 rounded bg-red-50 p-3 text-sm text-red-700">
          {state.error === 'room_not_found' && "Cette partie n'existe plus. Le serveur a peut-être redémarré."}
          {state.error === 'bad_token' && "Session invalide. Relance une partie."}
          {state.error === 'room_full' && 'Cette partie est déjà complète.'}
          {state.error === 'not_your_turn' && "Ce n'est pas ton tour."}
          {state.error === 'invalid_placement' && 'Placement invalide.'}
          {!['room_not_found', 'bad_token', 'room_full', 'not_your_turn', 'invalid_placement'].includes(state.error) && state.error}

          {(state.error === 'room_not_found' || state.error === 'bad_token') && (
            <div>
              <button onClick={reset} className="mt-2 underline">
                Nouvelle partie
              </button>
            </div>
          )}
          </div>
        )}
      </div>
    </div>
  )
}