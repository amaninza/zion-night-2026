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
  { x: -235, y: -200, scale: 0.95, rotate: -8, delaySec: 0 },
  { x: 245, y: -195, scale: 1.05, rotate: 7, delaySec: 1.4 },
  { x: -255, y: 195, scale: 0.85, rotate: 6, delaySec: 2.2 },
  { x: 255, y: 200, scale: 0.9, rotate: -6, delaySec: 0.8 },
  { x: 0, y: -535, scale: 1.1, rotate: -4, delaySec: 1.8 },
  { x: -595, y: -340, scale: 0.95, rotate: 9, delaySec: 0.5 },
  { x: 615, y: -320, scale: 1.0, rotate: -7, delaySec: 2.7 },
  { x: -625, y: 330, scale: 0.9, rotate: -5, delaySec: 1.1 },
  { x: 605, y: 350, scale: 1.0, rotate: 8, delaySec: 3.0 },
  { x: 0, y: 550, scale: 0.88, rotate: 5, delaySec: 2.0 },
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

      const radiusX = 365 + ringIndex * 252;
      const radiusY = 290 + ringIndex * 222;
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
      {/* Top Toolbar in Brand Royal Cobalt + Gold */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 brand-royal-hero text-white rounded-2xl p-3.5">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/12 border border-[#fbe8a6]/40 text-[#fbe8a6] font-extrabold text-sm">
            <Sparkles className="w-4 h-4 text-[#fbe8a6]" aria-hidden="true" />
            시온의 밤 등불 카드 총 {visibleItems.length}개
          </span>
          {mySticker && (
            <button
              type="button"
              onClick={handleLocateMine}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl brand-gold-btn font-extrabold text-sm transition cursor-pointer"
            >
              <LocateFixed className="w-4 h-4" aria-hidden="true" />내 등불 카드 찾기
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setViewMode(viewMode === 'CANVAS' ? 'GRID' : 'CANVAS')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#fbe8a6]/50 bg-white/12 hover:bg-white/22 text-white font-bold text-sm transition cursor-pointer"
          >
            <LayoutGrid className="w-4 h-4 text-[#fbe8a6]" aria-hidden="true" />
            {viewMode === 'CANVAS' ? '글씨 크게 카드로 보기' : '밤하늘 풍등 캔버스로 보기'}
          </button>
        </div>
      </div>

      {viewMode === 'CANVAS' ? (
        <div className="relative rounded-3xl border-2 border-[#e2b040]/75 shadow-2xl overflow-hidden zion-night-canvas h-[66dvh] min-h-[450px] max-h-[780px] select-none">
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

              {/* Center Starry Halo Emblem with Official Mascots Cheongrangi & Cheongsuni */}
              <div
                className="absolute -translate-x-1/2 -translate-y-1/2 w-[360px] h-[360px] rounded-full bg-[#022056]/92 border-2 border-dashed border-[#f5d061]/80 shadow-[0_0_70px_rgba(245,208,97,0.32)] flex flex-col items-center justify-center text-center p-6 z-10"
                style={{ left: 0, top: 0 }}
              >
                <div className="w-[326px] h-[326px] rounded-full border border-[#fbe8a6]/40 flex flex-col items-center justify-center px-4 relative">
                  {/* Cheongrangi & Cheongsuni welcoming at the top of the emblem */}
                  <div className="flex items-end justify-center gap-2 -mt-3 mb-1">
                    <img
                      src={CHEONGRANGI_SRC}
                      alt="청랑이"
                      draggable={false}
                      className="h-20 w-auto drop-shadow-[0_6px_12px_rgba(0,0,0,0.5)]"
                    />
                    <img
                      src={CHEONGSUNI_SRC}
                      alt="청순이"
                      draggable={false}
                      className="h-21 w-auto drop-shadow-[0_6px_12px_rgba(0,0,0,0.5)]"
                    />
                  </div>

                  <span className="font-jua text-xl text-[#fbe8a6] tracking-wide drop-shadow">
                    거제교회
                  </span>
                  <h2 className="font-jua text-[1.9rem] leading-tight text-white mt-0.5 drop-shadow">
                    한 해를 돌아보며
                    <br />
                    <span className="text-[#fbe8a6] text-[2.2rem]">한마디!</span>
                  </h2>
                  <span className="mt-2 text-[11px] font-extrabold brand-gold-badge px-3 py-0.5 rounded-full">
                    신 43년 시온의 밤 ✨
                  </span>
                </div>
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
                    className={`absolute -translate-x-1/2 -translate-y-1/2 w-[218px] min-h-[148px] rounded-xl p-3.5 border-2 shadow-[0_8px_28px_rgba(1,18,48,0.52),0_0_18px_rgba(245,208,97,0.18)] transition-shadow ${
                      theme.cardBg
                    } ${theme.cardBorder} ${
                      isMine
                        ? highlightMine
                          ? 'ring-4 ring-[#fbe8a6] scale-110 z-30 shadow-[0_0_38px_rgba(251,232,166,0.85)]'
                          : 'ring-3 ring-[#fbe8a6]/95 z-20'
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
                        <span className="inline-block self-center text-[10px] font-extrabold bg-[#03317b] text-[#fbe8a6] px-2.5 py-0.5 rounded-full mb-1 border border-[#e2b040]">
                          나의 한마디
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

          {/* Floating Zoom Controls */}
          <div className="absolute bottom-3.5 right-3.5 flex items-center gap-1.5 bg-[#011c4a]/95 text-white backdrop-blur px-2.5 py-1.5 rounded-2xl shadow-xl border border-[#e2b040]/55 z-30">
            <button
              type="button"
              onClick={() => setScale((s) => Math.max(0.3, Number((s - 0.14).toFixed(2))))}
              aria-label="캔버스 축소"
              className="p-2 rounded-xl hover:bg-white/15 text-[#fbe8a6] cursor-pointer"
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
              className="p-2 rounded-xl hover:bg-white/15 text-[#fbe8a6] cursor-pointer"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            <div className="w-px h-5 bg-white/20 mx-0.5" />
            <button
              type="button"
              onClick={handleResetView}
              aria-label="전체 한눈에 보기"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl hover:bg-white/15 text-[#fbe8a6] font-bold text-xs cursor-pointer"
            >
              <Maximize2 className="w-3.5 h-3.5" />
              한눈에
            </button>
          </div>

          <div className="absolute top-3 left-3 bg-[#011c4a]/88 backdrop-blur px-3.5 py-1.5 rounded-full text-xs font-semibold text-[#fbe8a6] border border-[#e2b040]/45 pointer-events-none">
            🏮 밤하늘을 움직여 청랑이·청순이 주변의 등불 카드를 구경해 보세요!
          </div>
        </div>
      ) : (
        /* Accessible Large-Print Card Grid Mode */
        <div className="space-y-4">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setDeptFilter('ALL')}
              className={`px-3.5 py-2 rounded-xl text-sm font-bold shrink-0 cursor-pointer transition ${
                deptFilter === 'ALL'
                  ? 'brand-royal-btn text-[#fbe8a6]'
                  : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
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
                  className={`px-3.5 py-2 rounded-xl text-sm font-bold shrink-0 cursor-pointer transition ${
                    deptFilter === dept
                      ? 'brand-royal-btn text-[#fbe8a6]'
                      : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {dept} ({cnt})
                </button>
              );
            })}
          </div>

          <div className="zion-night-canvas rounded-3xl p-4 sm:p-6 border-2 border-[#e2b040]/60 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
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
                  } ${theme.cardBorder} ${isMine ? 'ring-3 ring-[#fbe8a6]' : ''}`}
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
