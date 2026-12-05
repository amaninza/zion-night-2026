import React, { useEffect, useId, useRef } from 'react';
import { AlertTriangle } from 'lucide-react';
import { CHEONGSUNI_PEEK_SRC } from '../lib/mascots';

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
  confirmLabel = '네, 최종 확정합니다',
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
      <div className="pt-14 px-1">
        {/* 2D Peeking Cheongsuni resting her paws right over the modal top edge! */}
        <div className="relative bg-white rounded-[1.75rem] shadow-2xl border border-[#e5b446]/60 text-slate-900">
          <img
            src={CHEONGSUNI_PEEK_SRC}
            alt=""
            aria-hidden="true"
            className="pointer-events-none select-none absolute -top-14 left-1/2 -translate-x-1/2 h-20 w-auto drop-shadow-[0_6px_12px_rgba(3,49,123,0.22)] z-20"
          />

          <div className="brand-royal-hero rounded-t-[1.7rem] pt-7 pb-5 px-6 text-center text-white border-0">
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full brand-gold-badge text-[11px] font-extrabold mb-2">
              <AlertTriangle className="w-3 h-3" aria-hidden="true" />
              수정 불가 최종 확인
            </span>
            <h1
              id={titleId}
              className="text-lg sm:text-xl font-extrabold text-white whitespace-pre-line leading-snug"
            >
              {title}
            </h1>
            <p id={descId} className="text-xs sm:text-sm text-blue-100/90 mt-1.5 leading-relaxed">
              {warningText}
            </p>
          </div>

          <div className="p-6 space-y-4">
            <div>
              <span className="text-xs font-extrabold text-[#03317b] block mb-2">
                {previewLabel}
              </span>
              <div className="rounded-2xl bg-[#f3f6fb] border border-[#03317b]/12 p-4">
                {previewContent}
              </div>
            </div>

            {subNotice && (
              <p className="text-xs text-rose-700 bg-rose-50 border border-rose-100 rounded-xl px-3.5 py-2.5 font-bold">
                ※ {subNotice}
              </p>
            )}

            <form method="dialog" className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="submit"
                value="cancel"
                autoFocus
                className="w-full py-3.5 px-4 rounded-2xl bg-[#f2f5fb] hover:bg-[#e5ecf8] text-slate-700 font-extrabold text-sm sm:text-base transition cursor-pointer"
              >
                {cancelLabel}
              </button>
              <button
                type="submit"
                value="confirm"
                className="w-full py-3.5 px-4 rounded-2xl brand-royal-btn font-extrabold text-sm sm:text-base cursor-pointer"
              >
                {confirmLabel}
              </button>
            </form>
          </div>
        </div>
      </div>
    </dialog>
  );
};
