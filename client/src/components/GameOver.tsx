import { resolvePlacements, type WirePlacement } from '@prismo/engine'
import { Board } from './Board.js'
import { useState } from 'react'

type Props = {
  won: boolean
  reason: 'guess' | 'resign'
  solution: WirePlacement[]
  ready: number
  onReplay: () => void
  onQuit: () => void
}

export function GameOver({ won, reason, solution, ready, onReplay, onQuit }: Props) {
  const placements = resolvePlacements(solution ?? []) ?? []
    const [asked, setAsked] = useState(false)

  return (
    <div className="space-y-4">
      <div
        className={`rounded-lg p-4 text-center ${
          won ? 'bg-emerald-50 text-emerald-800' : 'bg-slate-100 text-slate-700'
        }`}
      >
        <div className="text-2xl font-bold">{won ? 'Gagné' : 'Perdu'}</div>
        <div className="mt-1 text-sm">
          {reason === 'resign'
            ? won
              ? 'Ton adversaire a abandonné.'
              : 'Tu as abandonné la partie.'
            : won
              ? 'Tu as identifié la configuration adverse.'
              : 'Ton adversaire a trouvé ta configuration.'}
        </div>
      </div>

      <div>
        <div className="mb-2 text-xs uppercase text-slate-500">
          La configuration que tu cherchais
        </div>
        <Board placements={placements} className="w-full" />
      </div>

      <button
        onClick={() => { setAsked(true); onReplay() }}
        disabled={asked}
        className="w-full rounded-lg bg-slate-900 px-4 py-3 font-semibold text-white disabled:opacity-50"
      >
        {asked
          ? "En attente de l'adversaire…"
          : ready > 0
            ? 'Rejouer (ton adversaire attend)'
            : 'Rejouer'}
      </button>

      <button onClick={onQuit} className="w-full text-sm text-slate-500 underline">
        Quitter
      </button>
    </div>
  )
}