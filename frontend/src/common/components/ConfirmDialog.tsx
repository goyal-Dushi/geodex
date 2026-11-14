import { useEffect, useId, useRef } from 'react';
import { AlertTriangle, X } from 'lucide-react';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  isSubmitting?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * Accessible confirmation modal built on the native `<dialog>` element (`showModal()`).
 * Places initial focus (`autoFocus`) on the safe Cancel action when `destructive` is true,
 * supports `closedby="any"` with a Safari pointer light-dismiss fallback, and resets
 * `dialog.returnValue` on close.
 */
export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  destructive = true,
  isSubmitting = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const pressedOutsideRef = useRef(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      dialog.returnValue = '';
      if (open) onCancel();
    };
    dialog.addEventListener('close', handleClose);
    return () => dialog.removeEventListener('close', handleClose);
  }, [open, onCancel]);

  const isOutside = (e: React.PointerEvent<HTMLDialogElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return (
      e.clientX < rect.left ||
      e.clientX > rect.right ||
      e.clientY < rect.top ||
      e.clientY > rect.bottom
    );
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      {...({ closedby: 'any' } as Record<string, string>)}
      onPointerDown={(e) => {
        pressedOutsideRef.current = isOutside(e);
      }}
      onPointerUp={(e) => {
        if (pressedOutsideRef.current && isOutside(e) && !isSubmitting) {
          e.currentTarget.close();
        }
        pressedOutsideRef.current = false;
      }}
      className="m-auto w-full max-w-md rounded-lg border border-surface-stroke bg-surface-card p-5 text-on-surface shadow-2xl"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-red-500/30 bg-red-500/15 text-[#EF4444]">
            <AlertTriangle className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <h2 id={titleId} className="text-sm font-semibold text-text-primary">
              {title}
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-text-secondary">{description}</p>
          </div>
        </div>

        <button
          type="button"
          onClick={onCancel}
          aria-label="Close confirmation dialog"
          className="rounded-sm p-1 text-text-secondary hover:bg-surface-container-high hover:text-text-primary"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className="mt-5 flex items-center justify-end gap-2">
        <button
          type="button"
          autoFocus={destructive}
          disabled={isSubmitting}
          onClick={onCancel}
          className="h-8 rounded-sm border border-surface-stroke bg-surface-container-low px-3 text-xs font-medium text-text-primary transition-colors hover:bg-surface-container-high"
        >
          {cancelLabel}
        </button>
        <button
          type="button"
          disabled={isSubmitting}
          onClick={onConfirm}
          className={`h-8 rounded-sm px-3 text-xs font-semibold transition-colors disabled:opacity-50 ${
            destructive
              ? 'border border-[#EF4444] bg-red-500/15 text-[#EF4444] hover:bg-red-500/25'
              : 'bg-primary-accent text-white hover:bg-indigo-600'
          }`}
        >
          {isSubmitting ? 'Processing...' : confirmLabel}
        </button>
      </div>
    </dialog>
  );
}
