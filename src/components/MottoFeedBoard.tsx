import React, { useMemo, useState } from 'react';
import { Laugh, Sparkles } from 'lucide-react';
import { stripYearPrefix } from '../lib/scoring';
import { DEPARTMENT_BADGE_STYLES } from '../lib/styles';
import type { ParticipantRecord } from '../lib/types';

interface MottoFeedBoardProps {
  participants: ParticipantRecord[];
  currentUserId?: string;
  yearLabel: string;
  onToggleLike: (targetId: string) => void;
}

export const MottoFeedBoard: React.FC<MottoFeedBoardProps> = ({
  participants,
  currentUserId,
  yearLabel,
  onToggleLike,
}) => {
  const [sortBy, setSortBy] = useState<'RECENT' | 'POPULAR'>('RECENT');

  const mottoItems = useMemo(() => {
    const filtered = participants.filter((p) => p.motto && p.motto.rawText.trim().length > 0);
    return [...filtered].sort((a, b) => {
      if (sortBy === 'POPULAR') {
        const diff = (b.motto?.likes || 0) - (a.motto?.likes || 0);
        if (diff !== 0) return diff;
      }
      return (
        new Date(b.motto!.submittedAt).getTime() - new Date(a.motto!.submittedAt).getTime()
      );
    });
  }, [participants, sortBy]);

  return (
    <div className="space-y-4">
      <div className="bg-amber-50/90 border border-amber-200 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-extrabold text-amber-950 text-base sm:text-lg flex items-center gap-1.5">
            <Sparkles className="w-5 h-5 text-amber-600" aria-hidden="true" />
            성도님들이 상상한 {yearLabel} 예상 표어 ({mottoItems.length}건)
          </h3>
          <p className="text-xs sm:text-sm text-amber-900/80 mt-0.5">
            발표 전까지는 <strong>소속 회와 예상 표어 문구만</strong> 공개됩니다! 재치 있거나 공감되는 표어에 응원 버튼을 눌러보세요.
          </p>
        </div>

        <div className="flex items-center gap-1.5 bg-white p-1 rounded-xl border border-amber-200">
          <button
            type="button"
            onClick={() => setSortBy('RECENT')}
            className={`px-3 py-1.5 rounded-lg text-xs sm:text-sm font-bold transition cursor-pointer ${
              sortBy === 'RECENT' ? 'bg-amber-600 text-white' : 'text-stone-600 hover:bg-stone-100'
            }`}
          >
            최신 등록순
          </button>
          <button
            type="button"
            onClick={() => setSortBy('POPULAR')}
            className={`px-3 py-1.5 rounded-lg text-xs sm:text-sm font-bold transition cursor-pointer ${
              sortBy === 'POPULAR' ? 'bg-amber-600 text-white' : 'text-stone-600 hover:bg-stone-100'
            }`}
          >
            센스 공감순 🤣
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {mottoItems.map((p) => {
          const motto = p.motto!;
          const isMine = p.id === currentUserId;
          const badge = DEPARTMENT_BADGE_STYLES[p.department];

          return (
            <article
              key={p.id}
              className={`bg-white rounded-2xl p-4 border-2 shadow-sm flex flex-col justify-between gap-3 transition ${
                isMine ? 'border-amber-500 bg-amber-50/30' : 'border-stone-200/90 hover:border-amber-300'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`px-2.5 py-1 rounded-full text-xs font-extrabold border ${badge.bg} ${badge.text} ${badge.border}`}
                >
                  {p.department}
                </span>
                {isMine && (
                  <span className="text-xs font-extrabold text-amber-800 bg-amber-100 px-2.5 py-0.5 rounded-full">
                    내가 제출한 예상 표어
                  </span>
                )}
              </div>

              <p className="font-jua text-xl sm:text-2xl text-stone-800 tracking-tight py-1">
                “{stripYearPrefix(motto.rawText)}”
              </p>

              <div className="flex items-center justify-between pt-2 border-t border-stone-100">
                <span className="text-xs text-stone-400 font-medium">
                  실명 및 점수는 표어 발표 후 공개
                </span>
                <button
                  type="button"
                  onClick={() => onToggleLike(p.id)}
                  aria-pressed={Boolean(motto.likedByMe)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold border transition cursor-pointer ${
                    motto.likedByMe
                      ? 'bg-rose-50 border-rose-300 text-rose-700'
                      : 'bg-stone-50 border-stone-200 text-stone-700 hover:bg-amber-50 hover:border-amber-300'
                  }`}
                >
                  <Laugh className="w-4 h-4" aria-hidden="true" />
                  센스만점 {motto.likes || 0}
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
};
