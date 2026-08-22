import { Button } from '@/components/ui/button'

type Props = {
  open: boolean
  title: string
  message?: string
  confirmLabel?: string
  danger?: boolean
  onConfirm: () => void
  onCancel: () => void
}

export function Confirm({
  open, title, message,
  confirmLabel = 'Oui',
  danger = false,
  onConfirm, onCancel
}: Props) {
  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-6"
      onClick={onCancel}
    >
      <div
        className="w-full max-w-xs rounded-sm bg-white p-5 shadow-xl border-2"
        onClick={e => e.stopPropagation()}
      >
        <div className="text-lg font-semibold">{title}</div>
        {message && <p className="mt-2 text-sm text-slate-600">{message}</p>}

        <div className="mt-5 flex gap-2">
          <Button
            onClick={onCancel}
            className="flex-1 rounded-sm border px-4 py-2.5 font-medium"
          >
            Non
          </Button>
<Button
  onClick={onConfirm}
  className={`flex-1 rounded-sm px-4 py-2.5 font-semibold text-white border-2 transition-colors ${
    danger
      ? 'bg-[#fbb1b1] border-[#ff7070] hover:bg-[#ff7070]'
      : 'bg-slate-900 border-slate-950 hover:bg-slate-800'
  }`}
>
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  )
}