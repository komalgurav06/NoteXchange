import Modal from './Modal'
import { dangerButtonClass, secondaryButtonClass } from '../utils/styles'

export default function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  busy = false,
  error = '',
  onCancel,
  onConfirm,
}) {
  return (
    <Modal labelledBy="confirm-dialog-title" onClose={onCancel} open={open}>
      <div className="p-5 sm:p-6">
        <h2
          className="text-xl font-bold tracking-tight text-slate-950"
          id="confirm-dialog-title"
        >
          {title}
        </h2>
        <p className="mt-2 text-sm leading-6 text-slate-600">{description}</p>

        {error && (
          <div
            className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700"
            role="alert"
          >
            {error}
          </div>
        )}

        <div className="mt-6 flex flex-wrap justify-end gap-2">
          <button
            className={secondaryButtonClass}
            disabled={busy}
            onClick={onCancel}
            type="button"
          >
            Cancel
          </button>
          <button
            className={dangerButtonClass}
            disabled={busy}
            onClick={onConfirm}
            type="button"
          >
            {busy ? 'Working...' : confirmLabel}
          </button>
        </div>
      </div>
    </Modal>
  )
}
