import React, { useEffect, useId, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { Copy, Check, QrCode, X } from 'lucide-react';

interface QrModalProps {
  open: boolean;
  url: string;
  onClose: () => void;
}

export const QrModal: React.FC<QrModalProps> = ({ open, url, onClose }) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);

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
      onClose();
    };
    dialog.addEventListener('close', handleClose);
    return () => dialog.removeEventListener('close', handleClose);
  }, [onClose]);

  useEffect(() => {
    if (!url) return;
    QRCode.toDataURL(url, {
      width: 320,
      margin: 2,
      color: {
        dark: '#102348',
        light: '#ffffff',
      },
    })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(''));
  }, [url]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  return (
    <dialog ref={dialogRef} aria-labelledby={titleId}>
      <div className="bg-white rounded-3xl p-6 sm:p-7 shadow-2xl border-2 border-amber-300 text-center space-y-4">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-amber-900 bg-amber-100 px-3 py-1 rounded-full">
            <QrCode className="w-4 h-4" />
            모바일 · 태블릿 즉시 접속 QR
          </span>
          <form method="dialog">
            <button
              type="submit"
              aria-label="QR코드 창 닫기"
              className="p-2 rounded-xl hover:bg-stone-100 text-stone-600 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </form>
        </div>

        <h1 id={titleId} className="font-jua text-2xl text-stone-900">
          스마트폰 카메라로 스캔해 보세요!
        </h1>
        <p className="text-xs sm:text-sm text-stone-600">
          강사님 휴대폰이나 태블릿으로 아래 QR을 찍으시면 모든 시나리오를 직접 눌러보실 수 있습니다.
        </p>

        {qrDataUrl && (
          <div className="inline-block p-4 bg-white rounded-3xl border-2 border-stone-200 shadow-sm">
            <img
              src={qrDataUrl}
              alt="시온의 밤 웹앱 접속 QR코드"
              width={240}
              height={240}
              className="mx-auto rounded-xl"
            />
          </div>
        )}

        <div className="bg-stone-50 border border-stone-200 rounded-2xl p-3 flex items-center justify-between gap-2 text-left">
          <code className="text-xs text-stone-700 break-all font-mono">{url}</code>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-extrabold shrink-0 cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? '복사됨' : '링크 복사'}
          </button>
        </div>
      </div>
    </dialog>
  );
};
