import React, { useMemo, useState } from 'react';
import { ArrowRight, Heart, MessageSquareHeart, Sparkles } from 'lucide-react';
import { CHEONGRANGI_SRC } from '../lib/mascots';
import { stripYearPrefix } from '../lib/scoring';
import {
  DEPARTMENT_BADGE_STYLES,
  formatKoreanText,
  getAdaptiveMottoSizeClass,
} from '../lib/styles';
import type { ParticipantRecord } from '../lib/types';

interface MottoFeedBoardProps {
  participants: ParticipantRecord[];
  currentUserId?: string;
  yearLabel: string;
  onToggleLike: (targetId: string) => void;
  showGoToMessageCta?: boolean;
  onGoToWriteMessage?: () => void;
}

export const MottoFeedBoard: React.FC<MottoFeedBoardProps> = ({
  participants,
  currentUserId,
  yearLabel,
  onToggleLike,
  showGoToMessageCta,
  onGoToWriteMessage,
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
      {/* Direct Cross-Navigation CTA Banner when user submitted motto but hasn't written a message yet! */}
      {showGoToMessageCta && onGoToWriteMessage && (
        <div className="bento-card-gold p-4 sm:px-6 flex flex-wrap items-center justify-between gap-3 ring-2 ring-[#e5b446]/60">
          <div className="flex items-center gap-3">
            <span className="w-10 h-10 rounded-2xl brand-gold-badge flex items-center justify-center shrink-0">
              <MessageSquareHeart className="w-5 h-5" />
            </span>
            <div>
              <strong className="text-sm sm:text-base font-extrabold text-[#0b1933] block">
                예상 표어 제출이 완료되었습니다! 🎉
              </strong>
              <span className="text-xs sm:text-sm text-slate-600 font-medium">
                아직 <strong>올해의 한마디 등불</strong>을 남기지 않으셨네요! 성전 본당 현수막에 내 한마디도 함께 남겨보세요.
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onGoToWriteMessage}
            className="w-full sm:w-auto px-5 py-3 rounded-2xl brand-royal-btn font-extrabold text-sm flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
          >
            <span>따뜻한 한마디 쓰러 가기</span>
            <ArrowRight className="w-4 h-4 text-[#fde9a7]" />
          </button>
        </div>
      )}

      <div className="brand-royal-hero text-white rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <img
            src={CHEONGRANGI_SRC}
            alt="청랑이"
            className="w-12 h-auto shrink-0 drop-shadow-md"
          />
          <div>
            <h3 className="font-extrabold text-[#fde9a7] text-base sm:text-lg flex items-center gap-1.5">
              <Sparkles className="w-5 h-5 text-[#fde9a7]" aria-hidden="true" />
              성도님들이 상상한 {yearLabel} 신천지 예상 표어 ({mottoItems.length}건)
            </h3>
            <p className="text-xs sm:text-sm text-blue-100/90 mt-0.5">
              발표 전까지는 <strong>소속 회와 예상 표어 문구만</strong> 공개됩니다! 마음에 와닿는 예상 표어에 공감을 눌러보세요.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 bg-[#011840]/80 p-1 rounded-xl border border-[#fde9a7]/35">
          <button
            type="button"
            onClick={() => setSortBy('RECENT')}
            className={`px-3 py-1.5 rounded-lg text-xs sm:text-sm font-extrabold transition cursor-pointer ${
              sortBy === 'RECENT'
                ? 'brand-gold-badge'
                : 'text-blue-100 hover:bg-white/10'
            }`}
          >
            최신 등록순
          </button>
          <button
            type="button"
            onClick={() => setSortBy('POPULAR')}
            className={`px-3 py-1.5 rounded-lg text-xs sm:text-sm font-extrabold transition cursor-pointer ${
              sortBy === 'POPULAR'
                ? 'brand-gold-badge'
                : 'text-blue-100 hover:bg-white/10'
            }`}
          >
            공감순 ❤️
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
              className={`p-4 flex flex-col justify-between gap-3 transition ${
                isMine
                  ? 'bento-card-gold ring-2 ring-[#e5b446]/55'
                  : 'bento-card hover:ring-1 hover:ring-[#03317b]/30'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`px-2.5 py-1 rounded-full text-xs font-extrabold border ${badge.bg} ${badge.text} ${badge.border}`}
                >
                  {p.department}
                </span>
                {isMine && (
                  <span className="text-xs font-extrabold brand-gold-badge px-2.5 py-0.5 rounded-full">
                    내가 제출한 예상 표어
                  </span>
                )}
              </div>

              <p
                className={`font-jua ${getAdaptiveMottoSizeClass(
                  stripYearPrefix(motto.rawText).length,
                  'card'
                )} text-[#0b1933] tracking-tight quote-balanced py-1`}
              >
                “{formatKoreanText(stripYearPrefix(motto.rawText))}”
              </p>

              <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                <span className="text-xs text-slate-400 font-medium">
                  실명 및 점수는 표어 발표 후 공개
                </span>
                <button
                  type="button"
                  onClick={() => onToggleLike(p.id)}
                  aria-pressed={Boolean(motto.likedByMe)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold border transition cursor-pointer ${
                    motto.likedByMe
                      ? 'bg-rose-50 border-rose-300 text-rose-700'
                      : 'bg-[#f4f7fc] border-[#03317b]/15 text-[#03317b] hover:bg-[#e7eef9]'
                  }`}
                >
                  <Heart className={`w-3.5 h-3.5 ${motto.likedByMe ? 'fill-current' : ''}`} aria-hidden="true" />
                  공감 {motto.likes || 0}
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
};
