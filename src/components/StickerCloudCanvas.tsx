import React, { useMemo, useRef, useState } from 'react';
import { LayoutGrid, LocateFixed, Maximize2, Sparkles, ZoomIn, ZoomOut } from 'lucide-react';
import { DEPARTMENT_BADGE_STYLES, STICKER_FONTS, STICKER_THEMES } from '../lib/styles';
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

export const StickerCloudCanvas: React.FC<StickerCloudCanvasProps> = ({
  participants,
  currentUserId,
}) => {
  const [viewMode, setViewMode] = useState<'CANVAS' | 'GRID'>('CANVAS');
  const [deptFilter, setDeptFilter] = useState<'ALL' | Department>('ALL');

  // Pan & Zoom state for interactive Concept A 2D canvas
  const [scale, setScale] = useState(0.86);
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

  // Deterministic non-overlapping concentric ring / golden spiral layout around (0, 0)
  const placedStickers: PlacedSticker[] = useMemo(() => {
    const result: PlacedSticker[] = [];
    // Ring capacities grow outward around center badge (radius ~195px)
    let ringIndex = 0;
    let slotInRing = 0;
    let ringCapacity = 8;

    for (let i = 0; i < visibleItems.length; i++) {
      if (slotInRing >= ringCapacity) {
        ringIndex++;
        slotInRing = 0;
        ringCapacity = Math.floor(8 + ringIndex * 6.5);
      }

      const radiusX = 330 + ringIndex * 245;
      const radiusY = 265 + ringIndex * 215;
      const angleOffset = (ringIndex % 2) * (Math.PI / ringCapacity);
      const angle = (slotInRing / ringCapacity) * Math.PI * 2 + angleOffset - Math.PI / 2;

      const jitterX = (((i * 37) % 19) - 9) * 3.2;
      const jitterY = (((i * 53) % 19) - 9) * 3.0;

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
    setScale(1.02);
    setOffset({ x: -mySticker.x * 1.02, y: -mySticker.y * 1.02 });
    setHighlightMine(true);
    window.setTimeout(() => setHighlightMine(false), 3200);
  };

  const handleResetView = () => {
    setScale(0.72);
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
    setScale((prev) => Math.min(1.6, Math.max(0.32, Number((prev + delta).toFixed(2)))));
  };

  const filteredGridItems = useMemo(() => {
    if (deptFilter === 'ALL') return visibleItems;
    return visibleItems.filter((p) => p.department === deptFilter);
  }, [visibleItems, deptFilter]);

  return (
    <div className="space-y-4">
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 bg-white/90 backdrop-blur rounded-2xl p-3 border border-amber-200/80 shadow-sm">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-100 text-amber-950 font-bold text-sm">
            <Sparkles className="w-4 h-4 text-amber-600" aria-hidden="true" />총{' '}
            {visibleItems.length}개의 한마디 스티커
          </span>
          {mySticker && (
            <button
              type="button"
              onClick={handleLocateMine}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-sm shadow-sm transition cursor-pointer"
            >
              <LocateFixed className="w-4 h-4" aria-hidden="true" />내 스티커 찾기
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setViewMode(viewMode === 'CANVAS' ? 'GRID' : 'CANVAS')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-stone-300 bg-stone-50 hover:bg-stone-100 text-stone-800 font-bold text-sm transition cursor-pointer"
          >
            <LayoutGrid className="w-4 h-4" aria-hidden="true" />
            {viewMode === 'CANVAS' ? '글씨 크게 카드로 보기' : '스티커 캔버스로 보기'}
          </button>
        </div>
      </div>

      {viewMode === 'CANVAS' ? (
        <div className="relative rounded-3xl border-2 border-amber-200/90 shadow-inner overflow-hidden canvas-paper-bg h-[66dvh] min-h-[440px] max-h-[760px] select-none">
          {/* Interactive Pan/Zoom Surface */}
          <div
            ref={viewportRef}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            onWheel={onWheel}
            role="region"
            aria-label="거제교회 한 해를 돌아보며 한마디 스티커 캔버스 (드래그하여 이동)"
            tabIndex={0}
            className="w-full h-full cursor-grab active:cursor-grabbing relative overflow-hidden touch-none"
          >
            <div
              className="absolute left-1/2 top-1/2 transition-transform duration-150 ease-out"
              style={{
                transform: `translate(${offset.x}px, ${offset.y}px) scale(${scale})`,
              }}
            >
              {/* Center Concept A Emblem Badge at (0, 0) */}
              <div
                className="absolute -translate-x-1/2 -translate-y-1/2 w-[310px] h-[310px] rounded-full bg-[#fffdf8] border-4 border-[#dec290] shadow-xl flex flex-col items-center justify-center text-center p-6 z-10"
                style={{ left: 0, top: 0 }}
              >
                <div className="w-[282px] h-[282px] rounded-full border-2 border-dashed border-[#ebd2a7] flex flex-col items-center justify-center px-4 relative">
                  {/* Cute Golden Star Topper (No crosses!) */}
                  <div
                    className="w-11 h-11 rounded-2xl bg-amber-100 border-2 border-amber-400 flex items-center justify-center shadow-sm mb-2"
                    aria-hidden="true"
                  >
                    <span className="text-2xl">⭐</span>
                  </div>
                  <span className="font-jua text-lg text-amber-800 tracking-wide">거제교회</span>
                  <h2 className="font-jua text-[2rem] leading-tight text-[#4a2c16] mt-0.5">
                    한 해를
                    <br />
                    돌아보며
                    <br />
                    한마디!
                  </h2>
                  <span className="mt-2 text-xs font-bold text-amber-900/70 bg-amber-50 px-3 py-1 rounded-full border border-amber-200">
                    신 43년 시온의 밤 ✨
                  </span>
                </div>
              </div>

              {/* Surrounding Sticky Notes */}
              {placedStickers.map(({ participant, x, y }) => {
                const msg = participant.message!;
                const text = msg.editedText ?? msg.text;
                const theme = STICKER_THEMES[msg.theme] || STICKER_THEMES.butter;
                const fontMeta = STICKER_FONTS[msg.font] || STICKER_FONTS.gaegu;
                const isMine = participant.id === currentUserId;
                const authorLabel = msg.anonymous
                  ? `- ${participant.department} 성도`
                  : `- ${participant.department} ${participant.name}`;

                return (
                  <article
                    key={participant.id}
                    className={`absolute -translate-x-1/2 -translate-y-1/2 w-[212px] min-h-[146px] p-4 flex flex-col justify-between border-2 shadow-md transition-shadow ${
                      theme.cardBg
                    } ${theme.cardBorder} ${
                      theme.isSpeechBubble ? 'rounded-[2rem] rounded-br-md' : 'rounded-xl'
                    } ${
                      isMine
                        ? highlightMine
                          ? 'ring-4 ring-amber-500 scale-110 z-30 shadow-2xl'
                          : 'ring-3 ring-amber-500/80 z-20'
                        : 'hover:z-20 hover:shadow-lg'
                    }`}
                    style={{
                      left: `${x}px`,
                      top: `${y}px`,
                      transform: `translate(-50%, -50%) rotate(${msg.rotation || 0}deg)`,
                    }}
                  >
                    {/* Washi Tape on top for sticky notes */}
                    {!theme.isSpeechBubble && (
                      <div
                        className={`absolute -top-2.5 left-1/2 -translate-x-1/2 w-16 h-4 rounded-sm ${theme.tapeBg}`}
                        aria-hidden="true"
                      />
                    )}

                    {isMine && (
                      <span className="inline-block self-start text-[11px] font-extrabold bg-amber-600 text-white px-2 py-0.5 rounded-full mb-1">
                        내 한마디
                      </span>
                    )}

                    <p
                      className={`${fontMeta.className} ${fontMeta.fontSizeClass} ${theme.textColor} break-words my-auto text-center`}
                    >
                      {text}
                    </p>

                    <div className={`mt-2.5 text-right text-xs font-bold ${theme.subTextColor}`}>
                      {authorLabel}
                    </div>
                  </article>
                );
              })}
            </div>
          </div>

          {/* Floating Zoom Controls */}
          <div className="absolute bottom-3.5 right-3.5 flex items-center gap-1.5 bg-white/95 backdrop-blur px-2.5 py-1.5 rounded-2xl shadow-lg border border-stone-200 z-30">
            <button
              type="button"
              onClick={() => setScale((s) => Math.max(0.32, Number((s - 0.14).toFixed(2))))}
              aria-label="캔버스 축소"
              className="p-2 rounded-xl hover:bg-stone-100 text-stone-700 cursor-pointer"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <span className="text-xs font-bold text-stone-600 min-w-[3rem] text-center">
              {Math.round(scale * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setScale((s) => Math.min(1.6, Number((s + 0.14).toFixed(2))))}
              aria-label="캔버스 확대"
              className="p-2 rounded-xl hover:bg-stone-100 text-stone-700 cursor-pointer"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            <div className="w-px h-5 bg-stone-200 mx-0.5" />
            <button
              type="button"
              onClick={handleResetView}
              aria-label="전체 한눈에 보기"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl hover:bg-amber-50 text-amber-800 font-bold text-xs cursor-pointer"
            >
              <Maximize2 className="w-3.5 h-3.5" />
              한눈에
            </button>
          </div>

          <div className="absolute top-3 left-3 bg-white/85 backdrop-blur px-3 py-1.5 rounded-full text-xs font-semibold text-stone-600 border border-stone-200/80 pointer-events-none">
            👆 손가락이나 마우스로 자유롭게 움직여 보세요!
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
                  ? 'bg-amber-600 text-white shadow-sm'
                  : 'bg-white text-stone-700 border border-stone-200 hover:bg-stone-50'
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
                      ? 'bg-amber-600 text-white shadow-sm'
                      : 'bg-white text-stone-700 border border-stone-200 hover:bg-stone-50'
                  }`}
                >
                  {dept} ({cnt})
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredGridItems.map((p) => {
              const msg = p.message!;
              const text = msg.editedText ?? msg.text;
              const theme = STICKER_THEMES[msg.theme] || STICKER_THEMES.butter;
              const fontMeta = STICKER_FONTS[msg.font] || STICKER_FONTS.gaegu;
              const isMine = p.id === currentUserId;
              const deptBadge = DEPARTMENT_BADGE_STYLES[p.department];

              return (
                <article
                  key={p.id}
                  className={`relative p-5 rounded-2xl border-2 shadow-sm flex flex-col justify-between min-h-[150px] ${
                    theme.cardBg
                  } ${theme.cardBorder} ${isMine ? 'ring-3 ring-amber-500' : ''}`}
                >
                  <p className={`${fontMeta.className} text-xl leading-relaxed ${theme.textColor}`}>
                    {text}
                  </p>
                  <div className="mt-4 flex items-center justify-between gap-2 pt-2 border-t border-black/5">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-xs font-extrabold border ${deptBadge.bg} ${deptBadge.text} ${deptBadge.border}`}
                    >
                      {p.department}
                    </span>
                    <span className={`text-sm font-bold ${theme.subTextColor}`}>
                      {msg.anonymous ? '익명 성도' : p.name}
                      {isMine && ' (나)'}
                    </span>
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
