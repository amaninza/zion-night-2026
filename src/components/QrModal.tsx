import React, { useEffect, useId, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { Copy, Check, QrCode, X } from 'lucide-react';
import { CHEONGRANGI_SRC, CHEONGSUNI_SRC } from '../lib/mascots';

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
        dark: '#03317b',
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
      <div className="bg-white rounded-3xl overflow-hidden shadow-2xl border-2 border-[#e2b040] text-center">
        <div className="brand-royal-hero p-5 text-white relative">
          <div className="flex items-center justify-between mb-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold brand-gold-badge px-3 py-1 rounded-full">
              <QrCode className="w-3.5 h-3.5" />
              모바일 · 태블릿 즉시 접속 QR
            </span>
            <form method="dialog">
              <button
                type="submit"
                aria-label="QR코드 창 닫기"
                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </form>
          </div>

          <div className="flex items-center justify-center gap-3 pt-1">
            <img
              src={CHEONGRANGI_SRC}
              alt="청랑이"
              className="w-11 h-auto drop-shadow-md"
            />
            <div>
              <h1 id={titleId} className="font-jua text-2xl text-[#fbe8a6]">
                스마트폰으로 스캔해 보세요!
              </h1>
              <p className="text-xs text-blue-100/90">
                청랑이·청순이가 맞이하는 시온의 밤 소통 공간
              </p>
            </div>
            <img
              src={CHEONGSUNI_SRC}
              alt="청순이"
              className="w-12 h-auto drop-shadow-md"
            />
          </div>
        </div>

        <div className="p-6 space-y-4">
          {qrDataUrl && (
            <div className="inline-block p-3.5 bg-white rounded-3xl border-2 border-[#e2b040]/70 shadow-md">
              <img
                src={qrDataUrl}
                alt="시온의 밤 웹앱 접속 QR코드"
                width={230}
                height={230}
                className="mx-auto rounded-xl"
              />
            </div>
          )}

          <div className="bg-[#f3f6fc] border border-[#03317b]/15 rounded-2xl p-3 flex items-center justify-between gap-2 text-left">
            <code className="text-xs text-[#03317b] break-all font-mono font-semibold">{url}</code>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl brand-royal-btn text-xs font-extrabold shrink-0 cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? '복사됨' : '링크 복사'}
            </button>
          </div>
        </div>
      </div>
    </dialog>
  );
};
