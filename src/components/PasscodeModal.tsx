import React, { useEffect, useId, useRef, useState } from 'react';
import { Lock, X } from 'lucide-react';

interface PasscodeModalProps {
  open: boolean;
  targetRole: 'ADMIN' | 'PASTOR' | 'MC' | null;
  expectedCode: string;
  expectedName?: string;
  isSampleMode: boolean;
  onSuccess: () => void;
  onClose: () => void;
}

export const PasscodeModal: React.FC<PasscodeModalProps> = ({
  open,
  targetRole,
  expectedCode,
  expectedName,
  isSampleMode,
  onSuccess,
  onClose,
}) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      setCode('');
      setError(null);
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
      onClose();
    };
    dialog.addEventListener('close', handleClose);
    return () => dialog.removeEventListener('close', handleClose);
  }, [onClose]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (code.trim() === expectedCode) {
      onSuccess();
    } else {
      setError('번호 4자리가 일치하지 않습니다.');
    }
  };

  const roleTitle =
    targetRole === 'ADMIN'
      ? '방송실 · 관리자 화면 진입'
      : targetRole === 'MC'
      ? '사회자 전용 진행·시상 뷰 진입'
      : '담임강사님 단상 시상 뷰 진입';

  const defaultName =
    expectedName ||
    (targetRole === 'ADMIN' ? '관리자' : targetRole === 'MC' ? '사회자' : '강사님');

  return (
    <dialog ref={dialogRef} aria-labelledby={titleId}>
      <div className="bg-white rounded-3xl p-6 shadow-2xl border-2 border-stone-200 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-stone-900 font-extrabold">
            <Lock className="w-5 h-5 text-amber-600" />
            <h1 id={titleId} className="text-lg">
              {roleTitle}
            </h1>
          </div>
          <form method="dialog">
            <button
              type="submit"
              aria-label="닫기"
              className="p-2 rounded-xl hover:bg-stone-100 text-stone-500 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </form>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label htmlFor="role-passcode" className="block text-xs font-bold text-stone-600 mb-1.5">
              접속 번호 4자리 입력
            </label>
            <input
              id="role-passcode"
              type="password"
              inputMode="numeric"
              maxLength={8}
              value={code}
              onChange={(e) => {
                setCode(e.target.value);
                if (error) setError(null);
              }}
              placeholder="번호 4자리 입력"
              autoFocus
              className="w-full rounded-xl border-2 border-stone-300 px-4 py-3 font-extrabold tracking-widest text-center text-xl focus:border-amber-600"
            />
          </div>

          {isSampleMode && (
            <p className="text-xs font-bold text-amber-900 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2 text-center">
              💡 [시연 안내] 기본 번호는 <strong>{expectedCode}</strong> 입니다. (첫 로그인창에서 &lsquo;
              {defaultName} / {expectedCode}&rsquo;로도 입장 가능)
            </p>
          )}

          {error && (
            <p role="alert" className="text-xs font-bold text-rose-700 text-center">
              {error}
            </p>
          )}

          <button
            type="submit"
            className="w-full py-3.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-white font-extrabold text-sm cursor-pointer"
          >
            확인 및 입장
          </button>
        </form>
      </div>
    </dialog>
  );
};
