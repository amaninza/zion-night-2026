import React, { useMemo, useRef, useState } from 'react';
import { LayoutGrid, LocateFixed, Maximize2, Sparkles, ZoomIn, ZoomOut } from 'lucide-react';
import { CHEONGRANGI_SRC, CHEONGSUNI_SRC } from '../lib/mascots';
import { STICKER_FONTS, STICKER_THEMES } from '../lib/styles';
import { DEPARTMENTS, type Department, type ParticipantRecord } from '../lib/types';

interface StickerCloudCanvasProps {
  participants: ParticipantRecord[];
  currentUserId?: string;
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
  { x: -250, y: -205, scale: 0.95, rotate: -8, delaySec: 0 },
  { x: 255, y: -195, scale: 1.05, rotate: 7, delaySec: 1.4 },
  { x: -260, y: 195, scale: 0.85, rotate: 6, delaySec: 2.2 },
  { x: 260, y: 200, scale: 0.9, rotate: -6, delaySec: 0.8 },
  { x: 0, y: -545, scale: 1.1, rotate: -4, delaySec: 1.8 },
  { x: -600, y: -340, scale: 0.95, rotate: 9, delaySec: 0.5 },
  { x: 615, y: -320, scale: 1.0, rotate: -7, delaySec: 2.7 },
  { x: -625, y: 330, scale: 0.9, rotate: -5, delaySec: 1.1 },
  { x: 605, y: 350, scale: 1.0, rotate: 8, delaySec: 3.0 },
  { x: 0, y: 555, scale: 0.88, rotate: 5, delaySec: 2.0 },
];

export const StickerCloudCanvas: React.FC<StickerCloudCanvasProps> = ({
  participants,
  currentUserId,
}) => {
  const [viewMode, setViewMode] = useState<'CANVAS' | 'GRID'>('CANVAS');
  const [deptFilter, setDeptFilter] = useState<'ALL' | Department>('ALL');

  const [scale, setScale] = useState(0.84);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [highlightMine, setHighlightMine] = useState(false);

  const viewportRef = useRef<HTMLDivElement>(null);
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

  const placedStickers: PlacedSticker[] = useMemo(() => {
    const result: PlacedSticker[] = [];
    let ringIndex = 0;
    let slotInRing = 0;
    let ringCapacity = 8;

    for (let i = 0; i < visibleItems.length; i++) {
      if (slotInRing >= ringCapacity) {
        ringIndex++;
        slotInRing = 0;
        ringCapacity = Math.floor(8 + ringIndex * 6.5);
      }

      const radiusX = 390 + ringIndex * 255;
      const radiusY = 295 + ringIndex * 222;
      const angleOffset = (ringIndex % 2) * (Math.PI / ringCapacity);
      const angle = (slotInRing / ringCapacity) * Math.PI * 2 + angleOffset - Math.PI / 2;

      const jitterX = (((i * 37) % 19) - 9) * 3.4;
      const jitterY = (((i * 53) % 19) - 9) * 3.2;

      result.push({
        participant: visibleItems[i],
        x: Math.cos(angle) * radiusX + jitterX,
        y: Math.sin(angle) * radiusY + jitterY,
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
    setScale(1.04);
    setOffset({ x: -mySticker.x * 1.04, y: -mySticker.y * 1.04 });
    setHighlightMine(true);
    window.setTimeout(() => setHighlightMine(false), 3200);
  };

  const handleResetView = () => {
    setScale(0.7);
    setOffset({ x: 0, y: 0 });
  };

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      dragging: true,
      startX: e.clientX,
      startY: e.clientY,
      origX: offset.x,
      origY: offset.y,
    };
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.dragging) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    setOffset({
      x: dragRef.current.origX + dx,
      y: dragRef.current.origY + dy,
    });
  };

  const onPointerUp = () => {
    dragRef.current.dragging = false;
  };

  const onWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
    }
    const delta = e.deltaY > 0 ? -0.07 : 0.07;
    setScale((prev) => Math.min(1.6, Math.max(0.3, Number((prev + delta).toFixed(2)))));
  };

  const filteredGridItems = useMemo(() => {
    if (deptFilter === 'ALL') return visibleItems;
    return visibleItems.filter((p) => p.department === deptFilter);
  }, [visibleItems, deptFilter]);

  return (
    <div className="space-y-4">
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
              {/* Floating Sky Lanterns */}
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

              {/* Center Editorial Stadium Emblem with Cropped Left/Right 2D Busts! */}
              <div
                className="absolute -translate-x-1/2 -translate-y-1/2 w-[440px] h-[270px] rounded-[3.5rem] brand-royal-hero overflow-hidden shadow-[0_0_80px_rgba(245,204,102,0.30)] flex flex-col items-center justify-center text-center px-16 pb-6 z-10"
                style={{ left: 0, top: 0 }}
              >
                <span className="inline-block text-[11px] font-extrabold brand-gold-badge px-3 py-0.5 rounded-full mb-2 relative z-20">
                  2026 ZION NIGHT
                </span>
                <span className="text-sm font-bold text-blue-200 tracking-widest relative z-20">
                  거제교회
                </span>
                <h2 className="font-jua text-[2.05rem] leading-tight text-white mt-0.5 drop-shadow relative z-20">
                  한 해를 돌아보며
                  <br />
                  <span className="text-gold-gradient text-[2.4rem]">한마디!</span>
                </h2>

                {/* Left & Right Cropped 2D Mascots Bleeding cleanly inside Center Stage */}
                <img
                  src={CHEONGRANGI_SRC}
                  alt="청랑이"
                  draggable={false}
                  className="pointer-events-none select-none absolute -bottom-2 -left-3 h-36 w-auto drop-shadow-xl z-10"
                />
                <img
                  src={CHEONGSUNI_SRC}
                  alt="청순이"
                  draggable={false}
                  className="pointer-events-none select-none absolute -bottom-2 -right-3 h-36 w-auto drop-shadow-xl z-10"
                />
              </div>

              {/* Surrounding Warm Lantern-Lit Message Cards */}
              {placedStickers.map(({ participant, x, y }) => {
                const msg = participant.message!;
                const text = msg.editedText ?? msg.text;
                const theme = STICKER_THEMES[msg.theme] || STICKER_THEMES.butter;
                const fontMeta = STICKER_FONTS[msg.font] || STICKER_FONTS.gaegu;
                const isMine = participant.id === currentUserId;
                const authorLabel = `- ${participant.department} ${participant.name}`;

                return (
                  <article
                    key={participant.id}
                    className={`absolute -translate-x-1/2 -translate-y-1/2 w-[218px] min-h-[148px] rounded-xl p-3.5 border-2 shadow-[0_10px_30px_rgba(1,16,44,0.52)] transition-shadow ${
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
                      className={`w-full h-full min-h-[120px] rounded-lg border ${theme.innerBorder} px-3 py-2.5 flex flex-col justify-between relative`}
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
                        className={`${fontMeta.className} ${fontMeta.fontSizeClass} ${theme.textColor} break-words my-auto text-center pt-2`}
                      >
                        {text}
                      </p>

                      <div
                        className={`mt-2 text-right ${fontMeta.className} ${fontMeta.authorSizeClass} ${theme.subTextColor}`}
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
              onClick={() => setScale((s) => Math.max(0.3, Number((s - 0.14).toFixed(2))))}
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

          <div className="absolute top-3.5 left-3.5 bg-[#011638]/80 backdrop-blur-md px-3.5 py-1.5 rounded-full text-xs font-semibold text-blue-100 border border-white/15 pointer-events-none">
            👆 드래그하여 밤하늘 등불을 둘러보세요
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
              const isMine = p.id === currentUserId;

              return (
                <article
                  key={p.id}
                  className={`relative p-4 rounded-2xl border-2 shadow-lg flex flex-col justify-between min-h-[152px] ${
                    theme.cardBg
                  } ${theme.cardBorder} ${isMine ? 'ring-3 ring-[#fde9a7]' : ''}`}
                >
                  <div
                    className={`h-full rounded-xl border ${theme.innerBorder} p-3.5 flex flex-col justify-between`}
                  >
                    <p
                      className={`${fontMeta.className} text-xl leading-relaxed ${theme.textColor} text-center my-auto`}
                    >
                      {text}
                    </p>
                    <div
                      className={`mt-3 text-right ${fontMeta.className} text-base ${theme.subTextColor}`}
                    >
                      - {p.department} {p.name}
                      {isMine && ' (나)'}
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
