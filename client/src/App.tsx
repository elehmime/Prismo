import { useEffect, useReducer } from 'react'
import { socket } from './lib/socket.js'
import { reduce, initial } from './lib/game.js'
import { Placement } from './components/Placement.js'
import { Duel } from './components/Duel.js'
import { GameOver } from './components/GameOver.js'
import { Board } from './components/Board.js'
import { resolvePlacements } from '@prismo/engine'
import { Button } from '@/components/ui/button'
import { CopyButton } from './components/CopyButton.js'
import { ColorGuide } from './components/ColorGuide.js'
import { PickleJar3D } from './components/PickleJar3D.tsx'

const codeFromUrl = (): string | null => {
  const m = location.pathname.match(/^\/r\/([A-Z0-9]{6})$/)
  return m?.[1] ?? null
}

/** Le lien d'invitation n'est utilisé qu'une fois par chargement de page. */
let joinTried = false

const hasSession = (): boolean =>
  Boolean(localStorage.getItem('prismo')) || Boolean(codeFromUrl())

export default function App() {
  const [state, dispatch] = useReducer(reduce, initial)

  useEffect(() => {
    const off = socket.on(dispatch)

    // Exécuté à chaque ouverture de socket (et à chaque resync) : on reprend la
    // session sauvegardée, ce qui renvoie un snapshot complet de la partie.
    socket.onReconnect(fresh => {
      const urlCode = codeFromUrl()
      let session: { code: string; token: string } | null = null
      try {
        const saved = localStorage.getItem('prismo')
        session = saved ? (JSON.parse(saved) as { code: string; token: string }) : null
      } catch { /* session illisible */ }

      if (session && (!urlCode || urlCode === session.code)) {
        socket.send({ t: 'resume', code: session.code, token: session.token })
      } else if (urlCode && fresh && !joinTried) {
        joinTried = true
        localStorage.removeItem('prismo')
        socket.send({ t: 'join', code: urlCode })
      }
    })

    socket.connect()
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
    if (!state.error) return
    if (state.error === 'bad_token') return
    const id = setTimeout(() => dispatch({ t: 'clearError' }), 5000)
    return () => clearTimeout(id)
  }, [state.error])

  useEffect(() => {
    if (state.error === 'opponent_left' || state.error === 'room_not_found') {
      localStorage.removeItem('prismo')
      history.replaceState(null, '', '/')
    }
  }, [state.error])

  const reset = () => {
    if (state.code) socket.send({ t: 'leave' })
    localStorage.removeItem('prismo')
    setTimeout(() => { location.href = '/' }, 100)
  }

  return (
    <div className="flex min-h-screen flex-col items-center p-4 pt-8 font-sans">
      <img src="/titre.png" alt="Prismo" className="mb-16 h-24" />
      <div
        className={
          state.phase === 'lobby' && !state.opponent
            ? 'flex h-[300px] w-[500px] flex-col items-center justify-center rounded-2xl bg-white/95 p-4 shadow-xl border'
            : 'w-full max-w-md rounded-2xl bg-white/95 p-6 shadow-xl'
        }
      >

      {!state.code && (!hasSession() || state.error) && (
        <>
          <div className="flex-1" />
          <PickleJar3D size={140} speed={12} className="mb-5" />
          {/* <img src="/cristal.png" alt="Prismo" className="mb-14 h-30" /> */}
          <Button
            onClick={() => socket.send({ t: 'create' })}
            className="w-2/3 h-1/5 mt-5 text-lg mb-5"
            size="lg"
          >
            Créer une partie
          </Button>
        </>
      )}

      {!state.code && hasSession() && !state.error && (
        <div className="text-sm text-slate-400">Reconnexion…</div>
      )}

      {state.code && (
        <div className="space-y-4 w-full">
          {!state.opponent && state.phase === 'lobby' && (
            <div>
              <div className="text-l mb-5 uppercase text-slate-500">Lien d'invitation :</div>
              <div className="flex rounded-sm items-center gap-2 border-2 p-2">
                <div className="min-w-0 flex-1 truncate font-mono text-sm">
                  {location.origin}/r/{state.code}
                </div>
                <CopyButton text={`${location.origin}/r/${state.code}`} className="shrink-0" />
              </div>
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

          {state.placed && state.phase !== 'playing' && state.phase !== 'over' && (
            <div className=" p-4 text-l">
              Placement enregistré. En attente de l'adversaire
            </div>
          )}

          {state.phase === 'playing' && (
            <>

              {state.myPlacements && (
                <div>
                  <div className="mb-2 text-center text-xs uppercase text-slate-500">Ma configuration</div>
                  <Board
                    placements={resolvePlacements(state.myPlacements) ?? []}
                    incoming={state.incoming}
                    className="w-full"
                  />
                </div>
              )}
              <div className="flex items-center justify-between gap-2">
                <div className="text-sm font-medium">
                  {state.yourTurn ? 'À toi de jouer' : "Tour de l'adversaire"}
                </div>
                <ColorGuide />
              </div>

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
            <Button onClick={reset} className="text-sm ">
              Quitter
            </Button>
          )}
        </div>
      )}

        {state.error && (
          <div className="mt-4 rounded bg-red-50 p-3 text-sm text-red-700">
          {state.error === 'room_not_found' && "Cette partie n'existe plus."}
          {state.error === 'bad_token' && "Session invalide. Relance une partie."}
          {state.error === 'room_full' && 'Cette partie est déjà complète.'}
          {state.error === 'not_your_turn' && "Ce n'est pas ton tour."}
          {state.error === 'invalid_placement' && 'Placement invalide.'}
          {state.error === 'opponent_left' && "Ton adversaire a quitté la partie."}
          {!['room_not_found', 'bad_token', 'room_full', 'not_your_turn', 'invalid_placement', 'opponent_left'].includes(state.error) && state.error}

          </div>
        )}
      </div>
    </div>
  )
}