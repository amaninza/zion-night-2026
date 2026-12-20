import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  LayoutGrid,
  LocateFixed,
  Maximize2,
  Sparkles,
  Trophy,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { CHEONGRANGI_SRC, CHEONGSUNI_SRC } from '../lib/mascots';
import {
  formatAuthorSignature,
  formatKoreanText,
  getAdaptiveStickerSizeClass,
  STICKER_FONTS,
  STICKER_THEMES,
} from '../lib/styles';
import { DEPARTMENTS, type Department, type ParticipantRecord } from '../lib/types';

interface StickerCloudCanvasProps {
  participants: ParticipantRecord[];
  currentUserId?: string;
  hasMyMessage?: boolean;
  showGoToMottoCta?: boolean;
  yearLabel?: string;
  onGoToWriteMessage?: () => void;
  onGoToWriteMotto?: () => void;
  onGoToMottoFeed?: () => void;
}

interface PlacedSticker {
  participant: ParticipantRecord;
  x: number;
  y: number;
}

const SkyLanternDecoration: React.FC<{
  x: number;
  y: number;
  scale?: number;
  rotate?: number;
  delaySec?: number;
}> = ({ x, y, scale = 1, rotate = 0, delaySec = 0 }) => (
  <div
    aria-hidden="true"
    className="absolute pointer-events-none select-none z-0"
    style={{
      left: `${x}px`,
      top: `${y}px`,
      transform: `translate(-50%, -50%) scale(${scale}) rotate(${rotate}deg)`,
    }}
  >
    <div className="lantern-float" style={{ animationDelay: `${delaySec}s` }}>
      <svg width="68" height="86" viewBox="0 0 68 86" fill="none">
        <defs>
          <radialGradient id="lanternGlow" cx="50%" cy="68%" r="55%">
            <stop offset="0%" stopColor="#fffbeb" />
            <stop offset="45%" stopColor="#fcd34d" />
            <stop offset="100%" stopColor="#d97706" />
          </radialGradient>
        </defs>
        <circle cx="34" cy="48" r="32" fill="#fbbf24" fillOpacity="0.20" />
        <path
          d="M14 22C14 12 54 12 54 22L48 62C48 67 20 67 20 62L14 22Z"
          fill="url(#lanternGlow)"
          stroke="#f59e0b"
          strokeWidth="1.5"
        />
        <ellipse cx="34" cy="62" rx="14" ry="4.5" fill="#fef3c7" stroke="#d97706" strokeWidth="1.2" />
        <circle cx="34" cy="61" r="4.5" fill="#ffffff" />
      </svg>
    </div>
  </div>
);

const AMBIENT_LANTERNS = [
  { x: -210, y: -150, scale: 0.9, rotate: -8, delaySec: 0 },
  { x: 215, y: -145, scale: 0.95, rotate: 7, delaySec: 1.4 },
  { x: -245, y: 155, scale: 0.82, rotate: 6, delaySec: 2.2 },
  { x: 245, y: 160, scale: 0.86, rotate: -6, delaySec: 0.8 },
  { x: 0, y: -570, scale: 1.1, rotate: -4, delaySec: 1.8 },
  { x: -620, y: -360, scale: 0.95, rotate: 9, delaySec: 0.5 },
  { x: 630, y: -340, scale: 1.0, rotate: -7, delaySec: 2.7 },
  { x: -640, y: 350, scale: 0.9, rotate: -5, delaySec: 1.1 },
  { x: 625, y: 360, scale: 1.0, rotate: 8, delaySec: 3.0 },
  { x: 0, y: 575, scale: 0.88, rotate: 5, delaySec: 2.0 },
];

export const StickerCloudCanvas: React.FC<StickerCloudCanvasProps> = ({
  participants,
  currentUserId,
  hasMyMessage = true,
  showGoToMottoCta,
  yearLabel = '신 44년',
  onGoToWriteMessage,
  onGoToWriteMotto,
  onGoToMottoFeed,
}) => {
  const defaultCanvasScale = () =>
    typeof window !== 'undefined' && window.innerWidth < 640 ? 0.43 : 0.68;

  const [viewMode, setViewMode] = useState<'CANVAS' | 'GRID'>('CANVAS');
  const [deptFilter, setDeptFilter] = useState<'ALL' | Department>('ALL');

  const [scale, setScale] = useState<number>(defaultCanvasScale);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [highlightMine, setHighlightMine] = useState(false);

  const viewportRef = useRef<HTMLDivElement>(null);
  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchRef = useRef<{ initialDist: number; initialScale: number } | null>(null);
  const dragRef = useRef<{
    dragging: boolean;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  }>({ dragging: false, startX: 0, startY: 0, origX: 0, origY: 0 });

  const visibleItems = useMemo(() => {
    return participants.filter(
      (p) =>
        p.message &&
        !p.message.hidden &&
        (p.message.editedText ?? p.message.text).trim().length > 0
    );
  }, [participants]);

  // Strict Center Protected Safe Zone so ZERO cards ever touch the center oval, title, or mascots!
  const placedStickers: PlacedSticker[] = useMemo(() => {
    const result: PlacedSticker[] = [];
    let ringIndex = 0;
    let slotInRing = 0;
    let ringCapacity = 12;

    // Protected center stadium half-extents (including wider 248px card half-size 124x90 + safety margin):
    // Center artwork + wide-flanking mascots span roughly x: [-316, +316], y: [-170, +170].
    // Adding card half-extents (130, 92) + 48px buffer => min center-to-card-center clearance:
    const MIN_SAFE_X = 495;
    const MIN_SAFE_Y = 315;

    for (let i = 0; i < visibleItems.length; i++) {
      if (slotInRing >= ringCapacity) {
        ringIndex++;
        slotInRing = 0;
        ringCapacity = Math.floor(12 + ringIndex * 7);
      }

      const radiusX = 655 + ringIndex * 295;
      const radiusY = 455 + ringIndex * 250;
      const angleOffset = (ringIndex % 2) * (Math.PI / ringCapacity);
      const angle = (slotInRing / ringCapacity) * Math.PI * 2 + angleOffset - Math.PI / 2;

      const jitterX = (((i * 37) % 13) - 6) * 2.5;
      const jitterY = (((i * 53) % 13) - 6) * 2.2;

      let x = Math.cos(angle) * radiusX + jitterX;
      let y = Math.sin(angle) * radiusY + jitterY;

      // Hard mathematical bounding-box guard: if inside protected rectangle, push radially outward!
      const normX = Math.abs(x) / MIN_SAFE_X;
      const normY = Math.abs(y) / MIN_SAFE_Y;
      if (normX < 1 && normY < 1) {
        const scaleOut = 1.08 / Math.max(0.2, Math.max(normX, normY));
        x *= scaleOut;
        y *= scaleOut;
      }

      result.push({
        participant: visibleItems[i],
        x,
        y,
      });

      slotInRing++;
    }

    return result;
  }, [visibleItems]);

  const mySticker = useMemo(
    () => placedStickers.find((s) => s.participant.id === currentUserId),
    [placedStickers, currentUserId]
  );

  const handleLocateMine = () => {
    if (!mySticker) return;
    setViewMode('CANVAS');
    setScale(1.02);
    setOffset({ x: -mySticker.x * 1.02, y: -mySticker.y * 1.02 });
    setHighlightMine(true);
    window.setTimeout(() => setHighlightMine(false), 3200);
  };

  const handleResetView = () => {
    setScale(defaultCanvasScale());
    setOffset({ x: 0, y: 0 });
  };

  const getTwoPointerDistance = () => {
    const pts = Array.from(activePointersRef.current.values());
    if (pts.length < 2) return 0;
    return Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
  };

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (activePointersRef.current.size === 2) {
      dragRef.current.dragging = false;
      const dist = getTwoPointerDistance();
      if (dist > 8) {
        pinchRef.current = { initialDist: dist, initialScale: scale };
      }
      return;
    }

    if (activePointersRef.current.size === 1) {
      dragRef.current = {
        dragging: true,
        startX: e.clientX,
        startY: e.clientY,
        origX: offset.x,
        origY: offset.y,
      };
    }
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointersRef.current.has(e.pointerId)) {
      activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }

    if (activePointersRef.current.size === 2 && pinchRef.current) {
      const dist = getTwoPointerDistance();
      if (dist > 8) {
        const ratio = dist / pinchRef.current.initialDist;
        const nextScale = Math.min(1.6, Math.max(0.28, Number((pinchRef.current.initialScale * ratio).toFixed(2))));
        setScale(nextScale);
      }
      return;
    }

    if (!dragRef.current.dragging || activePointersRef.current.size !== 1) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    setOffset({
      x: dragRef.current.origX + dx,
      y: dragRef.current.origY + dy,
    });
  };

  const onPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    activePointersRef.current.delete(e.pointerId);
    if (activePointersRef.current.size < 2) {
      pinchRef.current = null;
    }
    if (activePointersRef.current.size === 0) {
      dragRef.current.dragging = false;
    } else if (activePointersRef.current.size === 1) {
      const remaining = Array.from(activePointersRef.current.values())[0];
      dragRef.current = {
        dragging: true,
        startX: remaining.x,
        startY: remaining.y,
        origX: offset.x,
        origY: offset.y,
      };
    }
  };

  const onWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
    }
    const delta = e.deltaY > 0 ? -0.07 : 0.07;
    setScale((prev) => Math.min(1.6, Math.max(0.28, Number((prev + delta).toFixed(2)))));
  };

  const filteredGridItems = useMemo(() => {
    if (deptFilter === 'ALL') return visibleItems;
    return visibleItems.filter((p) => p.department === deptFilter);
  }, [visibleItems, deptFilter]);

  return (
    <div className="space-y-4">
      {/* CTA when browsing BEFORE writing own message (Path: 구경 먼저 -> 나도 한마디 작성!) */}
      {!hasMyMessage && onGoToWriteMessage && (
        <div className="bento-card-gold p-4 sm:px-6 flex flex-wrap items-center justify-between gap-3 ring-2 ring-[#e5b446]/60">
          <div>
            <strong className="text-sm sm:text-base font-extrabold text-[#0b1933] block">
              성도님들의 따뜻한 한마디 등불을 구경 중이십니다 🏮
            </strong>
            <span className="text-xs sm:text-sm text-slate-600 font-medium">
              구경하신 뒤 원하실 때 언제든 내 한마디 등불을 남기거나 예상 표어를 둘러보실 수 있습니다!
            </span>
          </div>
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <button
              type="button"
              onClick={onGoToWriteMessage}
              className="flex-1 sm:flex-none px-4 py-2.5 rounded-2xl brand-gold-btn font-extrabold text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <span>✍️ 나도 한마디 쓰기</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            {onGoToMottoFeed && (
              <button
                type="button"
                onClick={onGoToMottoFeed}
                className="flex-1 sm:flex-none px-4 py-2.5 rounded-2xl bg-[#eef3fb] hover:bg-[#dfe9f9] text-[#03317b] font-extrabold text-xs sm:text-sm cursor-pointer"
              >
                🔮 예상 표어 구경
              </button>
            )}
          </div>
        </div>
      )}

      {/* Direct Cross-Navigation CTA Banner when user submitted message but hasn't submitted motto yet! */}
      {hasMyMessage && showGoToMottoCta && onGoToWriteMotto && (
        <div className="bento-card-gold p-4 sm:px-6 flex flex-wrap items-center justify-between gap-3 ring-2 ring-[#e5b446]/60">
          <div className="flex items-center gap-3">
            <span className="w-10 h-10 rounded-2xl brand-gold-badge flex items-center justify-center shrink-0">
              <Trophy className="w-5 h-5" />
            </span>
            <div>
              <strong className="text-sm sm:text-base font-extrabold text-[#0b1933] block">
                한마디 등불 등록 완료! ✨ 이어서 총 6명 특별 시상이 걸린 표어 이벤트도 꼭 챙겨가세요!
              </strong>
              <span className="text-xs sm:text-sm text-slate-600 font-medium">
                적중상(1~3위)뿐 아니라 <strong className="text-rose-700">정답과 달라도 하트(❤️)를 많이 받으면 『💓 우리 마음 통했상(공감상 1~3위)』</strong>을 수상합니다!
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <button
              type="button"
              onClick={onGoToWriteMotto}
              className="flex-1 sm:flex-none px-5 py-3 rounded-2xl brand-royal-btn font-extrabold text-xs sm:text-sm flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
            >
              <span>{yearLabel} 표어 &amp; 공감상 도전하기</span>
              <ArrowRight className="w-4 h-4 text-[#fde9a7]" />
            </button>
            {onGoToMottoFeed && (
              <button
                type="button"
                onClick={onGoToMottoFeed}
                className="px-4 py-3 rounded-2xl bg-[#eef3fb] hover:bg-[#dfe9f9] text-[#03317b] font-extrabold text-xs sm:text-sm cursor-pointer shrink-0"
              >
                표어 구경·공감
              </button>
            )}
          </div>
        </div>
      )}

      {/* Sleek Glass Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 brand-royal-hero text-white rounded-2xl px-4 py-3">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/12 text-[#fde9a7] font-extrabold text-xs sm:text-sm">
            <Sparkles className="w-4 h-4" aria-hidden="true" />
            등불 카드 {visibleItems.length}개
          </span>
          {mySticker && (
            <button
              type="button"
              onClick={handleLocateMine}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl brand-gold-btn font-extrabold text-xs sm:text-sm cursor-pointer"
            >
              <LocateFixed className="w-4 h-4" aria-hidden="true" />내 등불로 이동
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => setViewMode(viewMode === 'CANVAS' ? 'GRID' : 'CANVAS')}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/12 hover:bg-white/22 border border-white/20 text-white font-bold text-xs sm:text-sm transition cursor-pointer"
        >
          <LayoutGrid className="w-4 h-4 text-[#fde9a7]" aria-hidden="true" />
          {viewMode === 'CANVAS' ? '카드로 크게 보기' : '별빛 캔버스로 보기'}
        </button>
      </div>

      {viewMode === 'CANVAS' ? (
        <div className="relative rounded-[2rem] border border-[#e5b446]/60 shadow-2xl overflow-hidden zion-night-canvas h-[66dvh] min-h-[460px] max-h-[780px] select-none">
          <div
            ref={viewportRef}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            onWheel={onWheel}
            role="region"
            aria-label="거제교회 한 해를 돌아보며 한마디 별빛 풍등 캔버스 (드래그하여 이동)"
            tabIndex={0}
            className="w-full h-full cursor-grab active:cursor-grabbing relative overflow-hidden touch-none"
          >
            <div
              className="absolute left-1/2 top-1/2 transition-transform duration-150 ease-out"
              style={{
                transform: `translate(${offset.x}px, ${offset.y}px) scale(${scale})`,
              }}
            >
              {/* Floating Sky Lanterns in background */}
              {AMBIENT_LANTERNS.map((ln, idx) => (
                <SkyLanternDecoration
                  key={idx}
                  x={ln.x}
                  y={ln.y}
                  scale={ln.scale}
                  rotate={ln.rotate}
                  delaySec={ln.delaySec}
                />
              ))}

              {/* Seamless Background-Blended Center Artwork (NO opaque box! Melts directly into the starry sky!) */}
              <div
                aria-hidden="true"
                className="absolute -translate-x-1/2 -translate-y-1/2 w-[560px] h-[360px] pointer-events-none select-none flex flex-col items-center justify-center text-center z-0"
                style={{
                  left: 0,
                  top: 0,
                  background:
                    'radial-gradient(ellipse at 50% 50%, rgba(253, 233, 167, 0.16) 0%, rgba(8, 71, 166, 0.28) 45%, transparent 72%)',
                }}
              >
                {/* Delicate Stardust Orbit Ring — Mascots positioned cleanly outside the text width! */}
                <div className="w-[500px] h-[270px] rounded-full border border-dashed border-[#fde9a7]/28 flex flex-col items-center justify-center relative">
                  <span className="text-xs font-extrabold tracking-[0.25em] text-[#fde9a7]/80 uppercase mb-1.5">
                    2026 ZION NIGHT
                  </span>
                  <span className="font-jua text-2xl text-[#fde9a7] tracking-wide drop-shadow-[0_2px_10px_rgba(0,0,0,0.5)]">
                    거제교회
                  </span>
                  <h2 className="font-jua text-[2.35rem] leading-[1.18] text-white mt-0.5 drop-shadow-[0_4px_18px_rgba(0,0,0,0.65)]">
                    한 해를 돌아보며
                    <br />
                    <span className="text-gold-gradient text-[2.75rem]">한마디!</span>
                  </h2>

                  {/* Mascots shifted further outward (-left-14 / -right-14) so they never touch title letters */}
                  <img
                    src={CHEONGRANGI_SRC}
                    alt=""
                    draggable={false}
                    className="absolute -bottom-2 -left-14 h-34 w-auto opacity-95 drop-shadow-[0_8px_20px_rgba(1,16,44,0.6)]"
                    style={{
                      maskImage: 'linear-gradient(to bottom, black 75%, transparent 100%)',
                      WebkitMaskImage: 'linear-gradient(to bottom, black 75%, transparent 100%)',
                    }}
                  />
                  <img
                    src={CHEONGSUNI_SRC}
                    alt=""
                    draggable={false}
                    className="absolute -bottom-2 -right-14 h-34 w-auto opacity-95 drop-shadow-[0_8px_20px_rgba(1,16,44,0.6)]"
                    style={{
                      maskImage: 'linear-gradient(to bottom, black 75%, transparent 100%)',
                      WebkitMaskImage: 'linear-gradient(to bottom, black 75%, transparent 100%)',
                    }}
                  />
                </div>
              </div>

              {/* Surrounding Warm Lantern-Lit Message Cards (z-10, completely outside center clearing!) */}
              {placedStickers.map(({ participant, x, y }) => {
                const msg = participant.message!;
                const text = msg.editedText ?? msg.text;
                const theme = STICKER_THEMES[msg.theme] || STICKER_THEMES.butter;
                const fontMeta = STICKER_FONTS[msg.font] || STICKER_FONTS.gaegu;
                const adaptiveSize = getAdaptiveStickerSizeClass(msg.font, text.length, 'canvas');
                const isMine = participant.id === currentUserId;
                const authorLabel = formatAuthorSignature(participant.department, participant.name);

                return (
                  <article
                    key={participant.id}
                    className={`absolute -translate-x-1/2 -translate-y-1/2 w-[248px] min-h-[154px] rounded-xl p-3.5 border-2 shadow-[0_10px_30px_rgba(1,16,44,0.52)] transition-shadow z-10 ${
                      theme.cardBg
                    } ${theme.cardBorder} ${
                      isMine
                        ? highlightMine
                          ? 'ring-4 ring-[#fde9a7] scale-110 z-30 shadow-[0_0_40px_rgba(253,233,167,0.85)]'
                          : 'ring-3 ring-[#fde9a7]/95 z-20'
                        : 'hover:z-20'
                    }`}
                    style={{
                      left: `${x}px`,
                      top: `${y}px`,
                      transform: `translate(-50%, -50%) rotate(${msg.rotation || 0}deg)`,
                    }}
                  >
                    <div
                      className={`w-full h-full min-h-[126px] rounded-lg border ${theme.innerBorder} px-3.5 py-2.5 flex flex-col justify-between relative`}
                    >
                      <span
                        aria-hidden="true"
                        className="absolute top-1.5 left-2 text-[10px] text-amber-700/45"
                      >
                        {theme.ornament}
                      </span>
                      <span
                        aria-hidden="true"
                        className="absolute top-1.5 right-2 text-[10px] text-amber-700/45"
                      >
                        {theme.ornament}
                      </span>

                      {isMine && (
                        <span className="inline-block self-center text-[10px] font-extrabold bg-[#03317b] text-[#fde9a7] px-2.5 py-0.5 rounded-full mb-1">
                          나의 등불
                        </span>
                      )}

                      <p
                        className={`${fontMeta.className} ${adaptiveSize} ${theme.textColor} quote-balanced my-auto text-center pt-2`}
                      >
                        {formatKoreanText(text)}
                      </p>

                      <div
                        className={`mt-2 text-right whitespace-nowrap ${fontMeta.className} ${fontMeta.authorSizeClass} ${theme.subTextColor}`}
                      >
                        {authorLabel}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>

          {/* Floating Glass Zoom Pill */}
          <div className="absolute bottom-3.5 right-3.5 flex items-center gap-1 bg-[#011638]/90 text-white backdrop-blur-md px-2.5 py-1.5 rounded-full shadow-xl border border-white/15 z-30">
            <button
              type="button"
              onClick={() => setScale((s) => Math.max(0.28, Number((s - 0.14).toFixed(2))))}
              aria-label="캔버스 축소"
              className="p-2 rounded-full hover:bg-white/15 text-[#fde9a7] cursor-pointer"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <span className="text-xs font-bold text-white min-w-[3rem] text-center">
              {Math.round(scale * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setScale((s) => Math.min(1.6, Number((s + 0.14).toFixed(2))))}
              aria-label="캔버스 확대"
              className="p-2 rounded-full hover:bg-white/15 text-[#fde9a7] cursor-pointer"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            <div className="w-px h-4 bg-white/20 mx-0.5" />
            <button
              type="button"
              onClick={handleResetView}
              aria-label="전체 한눈에 보기"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full hover:bg-white/15 text-[#fde9a7] font-bold text-xs cursor-pointer"
            >
              <Maximize2 className="w-3.5 h-3.5" />
              전체
            </button>
          </div>

          <div className="hidden sm:block absolute bottom-3.5 left-3.5 bg-[#011638]/80 backdrop-blur-md px-3.5 py-1.5 rounded-full text-xs font-semibold text-blue-100 border border-white/15 pointer-events-none">
            👆 드래그 · 두 손가락 확대로 밤하늘 등불을 둘러보세요
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setDeptFilter('ALL')}
              className={`px-3.5 py-2 rounded-full text-xs sm:text-sm font-extrabold shrink-0 cursor-pointer transition ${
                deptFilter === 'ALL'
                  ? 'brand-royal-btn text-white'
                  : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
              }`}
            >
              전체 ({visibleItems.length})
            </button>
            {DEPARTMENTS.map((dept) => {
              const cnt = visibleItems.filter((p) => p.department === dept).length;
              return (
                <button
                  key={dept}
                  type="button"
                  onClick={() => setDeptFilter(dept)}
                  className={`px-3.5 py-2 rounded-full text-xs sm:text-sm font-extrabold shrink-0 cursor-pointer transition ${
                    deptFilter === dept
                      ? 'brand-royal-btn text-white'
                      : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {dept} ({cnt})
                </button>
              );
            })}
          </div>

          <div className="zion-night-canvas rounded-[2rem] p-4 sm:p-6 border border-[#e5b446]/50 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredGridItems.map((p) => {
              const msg = p.message!;
              const text = msg.editedText ?? msg.text;
              const theme = STICKER_THEMES[msg.theme] || STICKER_THEMES.butter;
              const fontMeta = STICKER_FONTS[msg.font] || STICKER_FONTS.gaegu;
              const gridSize = getAdaptiveStickerSizeClass(msg.font, text.length, 'grid');
              const isMine = p.id === currentUserId;

              return (
                <article
                  key={p.id}
                  className={`relative p-4 rounded-2xl border-2 shadow-lg flex flex-col justify-between min-h-[158px] ${
                    theme.cardBg
                  } ${theme.cardBorder} ${isMine ? 'ring-3 ring-[#fde9a7]' : ''}`}
                >
                  <div
                    className={`h-full rounded-xl border ${theme.innerBorder} p-3.5 flex flex-col justify-between`}
                  >
                    <p
                      className={`${fontMeta.className} ${gridSize} ${theme.textColor} quote-balanced text-center my-auto`}
                    >
                      {formatKoreanText(text)}
                    </p>
                    <div
                      className={`mt-3 text-right whitespace-nowrap ${fontMeta.className} text-sm sm:text-base ${theme.subTextColor}`}
                    >
                      {formatAuthorSignature(p.department, p.name, isMine ? '(나)' : '')}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
