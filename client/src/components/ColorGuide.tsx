import { useEffect, useState } from 'react'
import { Palette, X } from 'lucide-react'
import { mix, type Beam, type Color } from '@prismo/engine'
import { BEAM, BEAM_LABEL, FILL } from '../lib/render.js'
import { Button } from '@/components/ui/button'

const GEM_LABEL: Record<Color, string> = {
  red: 'Rouge', yellow: 'Jaune', blue: 'Bleu', white: 'Blanc'
}

/** Toutes les combinaisons du jeu, groupées par nombre de gemmes traversées. */
const GROUPS: Array<{ title: string; rows: Color[][] }> = [
  {
    title: 'Couleurs de base',
    rows: [[], ['red'], ['blue'], ['yellow'], ['white']]
  },
  {
    title: '2 couleurs',
    rows: [
      ['red', 'yellow'], ['red', 'blue'], ['blue', 'yellow'],
      ['red', 'white'], ['yellow', 'white'], ['blue', 'white']
    ]
  },
  {
    title: '3 couleurs',
    rows: [
      ['red', 'yellow', 'blue'], ['red', 'yellow', 'white'],
      ['red', 'blue', 'white'], ['blue', 'yellow', 'white']
    ]
  },
  {
    title: '4 couleurs',
    rows: [['red', 'yellow', 'blue', 'white']]
  }
]

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/** Pastille « transparent » : damier, comme dans les logiciels de dessin. */
const CHECKER = {
  backgroundImage:
    'linear-gradient(45deg,#e2e8f0 25%,transparent 25%,transparent 75%,#e2e8f0 75%),' +
    'linear-gradient(45deg,#e2e8f0 25%,transparent 25%,transparent 75%,#e2e8f0 75%)',
  backgroundSize: '8px 8px',
  backgroundPosition: '0 0,4px 4px',
  backgroundColor: '#fff'
}

function Row({ gems }: { gems: Color[] }) {
  const none = gems.length === 0
  const beam: Beam = mix(gems)
  return (
    <li className="flex items-center gap-2 py-1.5">
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1 text-sm text-slate-700">
        {none
          ? <span className="text-slate-500">Aucune gemme</span>
          : gems.map((g, i) => (
              <span key={g} className="flex items-center gap-1">
                {i > 0 && <span className="text-slate-400">+</span>}
                <span
                  className="size-3 rounded-full border border-slate-400"
                  style={{ background: FILL[g] }}
                />
                {GEM_LABEL[g]}
              </span>
            ))}
      </div>
      <span className="text-slate-400">→</span>
      <span className="flex w-32 shrink-0 items-center gap-2 text-sm font-medium">
        <span
          className="size-5 shrink-0 rounded-sm border border-slate-400"
          style={none ? CHECKER : { background: BEAM[beam] }}
        />
        {none ? 'Transparent' : capitalize(BEAM_LABEL[beam])}
      </span>
    </li>
  )
}

/** Bouton + fenêtre listant toutes les couleurs de rayon possibles. */
export function ColorGuide() {
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  return (
    <>
      <Button
        onClick={() => setOpen(true)}
        className="rounded-sm border px-3 py-1.5 text-sm font-medium"
        aria-label="Voir toutes les couleurs"
      >
        <Palette className="size-4" />
        Couleurs
      </Button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          onClick={() => setOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="color-guide-title"
            className="max-h-[90vh] w-full max-w-sm overflow-y-auto rounded-sm border-2 bg-white p-5 shadow-xl"
            onClick={e => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between">
              <div id="color-guide-title" className="text-lg font-semibold">Couleurs du rayon</div>
              <button
                onClick={() => setOpen(false)}
                className="rounded-sm p-1 text-slate-500 hover:bg-slate-100"
                aria-label="Fermer"
              >
                <X className="size-5" />
              </button>
            </div>

            {GROUPS.map(group => (
              <section key={group.title} className="mb-3 last:mb-0">
                <div className="mb-1 text-xs uppercase tracking-wide text-slate-500">{group.title}</div>
                <ul className="divide-y divide-slate-100">
                  {group.rows.map(gems => <Row key={gems.join('+') || 'none'} gems={gems} />)}
                </ul>
              </section>
            ))}
          </div>
        </div>
      )}
    </>
  )
}
