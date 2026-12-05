import React, { useEffect, useId, useRef } from 'react';
import { AlertTriangle } from 'lucide-react';
import { CHEONGRANGI_SRC } from '../lib/mascots';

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
      <div className="bg-white rounded-3xl shadow-2xl border-2 border-[#e2b040] overflow-hidden text-slate-900">
        <div className="brand-royal-hero px-6 py-5 flex items-center gap-3.5 text-white border-0 border-b-2 border-[#e2b040]/60">
          <img
            src={CHEONGRANGI_SRC}
            alt=""
            aria-hidden="true"
            className="w-12 h-auto shrink-0 drop-shadow-[0_4px_10px_rgba(0,0,0,0.4)]"
          />
          <div>
            <div className="inline-flex items-center gap-1 text-[11px] font-extrabold text-[#fbe8a6] mb-0.5">
              <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
              최종 제출 확인
            </div>
            <h1 id={titleId} className="text-lg sm:text-xl font-extrabold text-white">
              {title}
            </h1>
            <p id={descId} className="text-xs sm:text-sm text-blue-100/90 mt-1 font-medium leading-relaxed">
              {warningText}
            </p>
          </div>
        </div>

        <div className="p-6 space-y-4">
          <div>
            <span className="text-xs font-extrabold uppercase tracking-wider text-[#03317b] block mb-2">
              {previewLabel}
            </span>
            <div className="rounded-2xl bg-[#f4f7fc] border border-[#03317b]/20 p-4">
              {previewContent}
            </div>
          </div>

          {subNotice && (
            <p className="text-xs sm:text-sm text-rose-800 bg-rose-50 border border-rose-200 rounded-xl px-3.5 py-2.5 font-semibold">
              ※ {subNotice}
            </p>
          )}

          <form method="dialog" className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2">
            <button
              type="submit"
              value="cancel"
              autoFocus
              className="w-full py-3.5 px-4 rounded-xl border-2 border-slate-300 bg-white hover:bg-slate-50 text-slate-800 font-bold text-base transition cursor-pointer"
            >
              {cancelLabel}
            </button>
            <button
              type="submit"
              value="confirm"
              className="w-full py-3.5 px-4 rounded-xl brand-royal-btn font-extrabold text-base transition cursor-pointer"
            >
              {confirmLabel}
            </button>
          </form>
        </div>
      </div>
    </dialog>
  );
};
