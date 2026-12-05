import React, { useEffect, useId, useRef } from 'react';
import { AlertTriangle } from 'lucide-react';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  warningText: string;
  previewLabel: string;
  previewContent: React.ReactNode;
  subNotice?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  open,
  title,
  warningText,
  previewLabel,
  previewContent,
  subNotice,
  confirmLabel = '네, 최종 확정합니다 (수정 불가)',
  cancelLabel = '다시 수정하기',
  onConfirm,
  onCancel,
}) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descId = useId();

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
      const val = dialog.returnValue;
      dialog.returnValue = '';
      if (val === 'confirm') {
        onConfirm();
      } else {
        onCancel();
      }
    };

    dialog.addEventListener('close', handleClose);
    return () => dialog.removeEventListener('close', handleClose);
  }, [onConfirm, onCancel]);

  return (
    <dialog ref={dialogRef} aria-labelledby={titleId} aria-describedby={descId}>
      <div className="bg-white rounded-3xl shadow-2xl border-2 border-amber-200 overflow-hidden text-stone-800">
        <div className="bg-amber-50 px-6 py-5 border-b border-amber-200 flex items-start gap-3.5">
          <div className="p-2.5 rounded-2xl bg-amber-500 text-white shrink-0 mt-0.5">
            <AlertTriangle className="w-6 h-6" aria-hidden="true" />
          </div>
          <div>
            <h1 id={titleId} className="text-lg sm:text-xl font-extrabold text-amber-950">
              {title}
            </h1>
            <p id={descId} className="text-sm text-amber-900/90 mt-1 font-medium leading-relaxed">
              {warningText}
            </p>
          </div>
        </div>

        <div className="p-6 space-y-4">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-stone-500 block mb-2">
              {previewLabel}
            </span>
            <div className="rounded-2xl bg-stone-50 border border-stone-200 p-4">
              {previewContent}
            </div>
          </div>

          {subNotice && (
            <p className="text-xs sm:text-sm text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3.5 py-2.5 font-semibold">
              ※ {subNotice}
            </p>
          )}

          <form method="dialog" className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2">
            <button
              type="submit"
              value="cancel"
              autoFocus
              className="w-full py-3.5 px-4 rounded-xl border-2 border-stone-300 bg-white hover:bg-stone-100 text-stone-800 font-bold text-base transition cursor-pointer"
            >
              {cancelLabel}
            </button>
            <button
              type="submit"
              value="confirm"
              className="w-full py-3.5 px-4 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-extrabold text-base shadow-md transition cursor-pointer"
            >
              {confirmLabel}
            </button>
          </form>
        </div>
      </div>
    </dialog>
  );
};
