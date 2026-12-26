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
      <div>
        <div className="nx-modal__header">
          <div>
            <h2 className="nx-modal__title" id="confirm-dialog-title">
              {title}
            </h2>
            <p className="nx-modal__description">{description}</p>
          </div>
        </div>

        {error && (
          <div className="nx-modal__body">
            <div className="nx-alert nx-alert--error" role="alert">
              {error}
            </div>
          </div>
        )}

        <div className="nx-modal__footer">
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
