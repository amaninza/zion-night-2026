import React, { useMemo, useState } from 'react';
import { ArrowRight, Dices, Heart, Lock, MessageSquareHeart, Sparkles } from 'lucide-react';
import { CHEONGRANGI_SRC } from '../lib/mascots';
import { stripYearPrefix } from '../lib/scoring';
import {
  DEPARTMENT_BADGE_STYLES,
  formatKoreanText,
  getAdaptiveMottoSizeClass,
} from '../lib/styles';
import { MOTTO_EMPATHY_TITLE, MOTTO_PROPHET_TITLE } from '../lib/talentScoring';
import type { EventPhase, ParticipantRecord } from '../lib/types';

interface MottoFeedBoardProps {
  participants: ParticipantRecord[];
  currentUserId?: string;
  yearLabel: string;
  phase?: EventPhase;
  hasMyMotto?: boolean;
  onToggleLike: (targetId: string) => void;
  showGoToMessageCta?: boolean;
  onGoToWriteMotto?: () => void;
  onGoToWriteMessage?: () => void;
  onGoToCanvas?: () => void;
}

function seededHash(str: string, seed: number): number {
  let h = 2166136261 ^ seed;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export const MottoFeedBoard: React.FC<MottoFeedBoardProps> = ({
  participants,
  currentUserId,
  yearLabel,
  phase = 'OPEN',
  hasMyMotto = true,
  onToggleLike,
  showGoToMessageCta,
  onGoToWriteMotto,
  onGoToWriteMessage,
  onGoToCanvas,
}) => {
  // Default to SHUFFLE so late-evening entries receive equal exposure alongside morning entries!
  const [sortBy, setSortBy] = useState<'SHUFFLE' | 'RECENT' | 'POPULAR'>('SHUFFLE');
  const [shuffleSeed, setShuffleSeed] = useState<number>(() => Math.floor(Math.random() * 100000));

  const isClosed = phase === 'CLOSED_WAITING' || phase === 'ANNOUNCED';

  const mottoItems = useMemo(() => {
    const filtered = participants.filter((p) => p.motto && p.motto.rawText.trim().length > 0);
    return [...filtered].sort((a, b) => {
      if (sortBy === 'SHUFFLE') {
        // Keep current user's own entry easy to spot near top while shuffling others fairly
        if (a.id === currentUserId) return -1;
        if (b.id === currentUserId) return 1;
        return seededHash(a.id, shuffleSeed) - seededHash(b.id, shuffleSeed);
      }
      if (sortBy === 'POPULAR') {
        const diff = (b.motto?.likes || 0) - (a.motto?.likes || 0);
        if (diff !== 0) return diff;
      }
      return (
        new Date(b.motto!.submittedAt).getTime() - new Date(a.motto!.submittedAt).getTime()
      );
    });
  }, [participants, sortBy, shuffleSeed, currentUserId]);

  return (
    <div className="space-y-4">
      {/* CTA when browsing & liking mottos BEFORE writing own motto! */}
      {!isClosed && !hasMyMotto && onGoToWriteMotto && (
        <div className="bento-card-gold p-4 sm:px-6 flex flex-wrap items-center justify-between gap-3 ring-2 ring-[#e5b446]/60">
          <div>
            <strong className="text-sm sm:text-base font-extrabold text-[#0b1933] block">
              작성 전에도 자유롭게 구경하고 공감(❤️)을 누르실 수 있습니다!
            </strong>
            <span className="text-xs sm:text-sm text-slate-600 font-medium">
              준비되셨을 때 내 예상 표어에 도전하거나 한마디 등불을 둘러보세요.
            </span>
          </div>
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <button
              type="button"
              onClick={onGoToWriteMotto}
              className="flex-1 sm:flex-none px-4 py-2.5 rounded-2xl brand-gold-btn font-extrabold text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <span>✍️ 나도 예상 표어 쓰기</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            {onGoToCanvas && (
              <button
                type="button"
                onClick={onGoToCanvas}
                className="flex-1 sm:flex-none px-4 py-2.5 rounded-2xl bg-[#eef3fb] hover:bg-[#dfe9f9] text-[#03317b] font-extrabold text-xs sm:text-sm cursor-pointer"
              >
                🏮 한마디 등불 보기
              </button>
            )}
          </div>
        </div>
      )}

      {/* Direct Cross-Navigation CTA Banner when user submitted motto but hasn't written a message yet! */}
      {!isClosed && hasMyMotto && showGoToMessageCta && onGoToWriteMessage && (
        <div className="bento-card-gold p-4 sm:px-6 flex flex-wrap items-center justify-between gap-3 ring-2 ring-[#e5b446]/60">
          <div className="flex items-center gap-3">
            <span className="w-10 h-10 rounded-2xl brand-gold-badge flex items-center justify-center shrink-0">
              <MessageSquareHeart className="w-5 h-5" />
            </span>
            <div>
              <strong className="text-sm sm:text-base font-extrabold text-[#0b1933] block">
                예상 표어 제출이 완료되었습니다! 🎉 (표어만 참여하셔도 정상 응모됩니다)
              </strong>
              <span className="text-xs sm:text-sm text-slate-600 font-medium">
                원하시면 성전 본당 현수막에 수록될 <strong>올해의 한마디 등불</strong>도 함께 남겨보세요!
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <button
              type="button"
              onClick={onGoToWriteMessage}
              className="flex-1 sm:flex-none px-5 py-3 rounded-2xl brand-royal-btn font-extrabold text-xs sm:text-sm flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
            >
              <span>따뜻한 한마디 쓰러 가기</span>
              <ArrowRight className="w-4 h-4 text-[#fde9a7]" />
            </button>
            {onGoToCanvas && (
              <button
                type="button"
                onClick={onGoToCanvas}
                className="px-4 py-3 rounded-2xl bg-[#eef3fb] hover:bg-[#dfe9f9] text-[#03317b] font-extrabold text-xs sm:text-sm cursor-pointer shrink-0"
              >
                등불 구경
              </button>
            )}
          </div>
        </div>
      )}

      {/* Suspense Secrecy Banner: Official score rankings are NEVER shown on congregation phones! */}
      <div className="bg-[#eef3fb] border border-[#03317b]/18 rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs sm:text-sm text-[#0b1933] font-bold">
          <Lock className="w-4 h-4 text-[#03317b] shrink-0" aria-hidden="true" />
          <span>
            <strong>🔮 {MOTTO_PROPHET_TITLE}(채점 순위)</strong>은 현장 발표 전까지 비공개이며, 성도님들의 공감으로{' '}
            <strong className="text-rose-700">💓 {MOTTO_EMPATHY_TITLE}</strong>이 선정됩니다!
          </span>
        </div>
        {sortBy === 'SHUFFLE' && (
          <button
            type="button"
            onClick={() => setShuffleSeed((s) => s + 7919)}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white border border-[#03317b]/20 text-xs font-extrabold text-[#03317b] hover:bg-[#dfe9f9] cursor-pointer"
          >
            <Dices className="w-3.5 h-3.5" aria-hidden="true" />
            다른 표어 섞어보기
          </button>
        )}
      </div>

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
              소속 회와 예상 표어 문구만 공개됩니다! 마음에 와닿는 예상 표어에 공감을 눌러 응원해 주세요.
            </p>
          </div>
        </div>

        <div
          role="group"
          aria-label="표어 정렬 방식"
          className="flex items-center gap-1 bg-[#011840]/80 p-1 rounded-xl border border-[#fde9a7]/35"
        >
          <button
            type="button"
            aria-pressed={sortBy === 'SHUFFLE'}
            onClick={() => {
              setSortBy('SHUFFLE');
              setShuffleSeed((s) => s + 131);
            }}
            className={`px-2.5 sm:px-3 py-1.5 rounded-lg text-xs sm:text-sm font-extrabold transition cursor-pointer ${
              sortBy === 'SHUFFLE'
                ? 'brand-gold-badge'
                : 'text-blue-100 hover:bg-white/10'
            }`}
          >
            골고루 🎲
          </button>
          <button
            type="button"
            aria-pressed={sortBy === 'RECENT'}
            onClick={() => setSortBy('RECENT')}
            className={`px-2.5 sm:px-3 py-1.5 rounded-lg text-xs sm:text-sm font-extrabold transition cursor-pointer ${
              sortBy === 'RECENT'
                ? 'brand-gold-badge'
                : 'text-blue-100 hover:bg-white/10'
            }`}
          >
            최신순
          </button>
          <button
            type="button"
            aria-pressed={sortBy === 'POPULAR'}
            onClick={() => setSortBy('POPULAR')}
            className={`px-2.5 sm:px-3 py-1.5 rounded-lg text-xs sm:text-sm font-extrabold transition cursor-pointer ${
              sortBy === 'POPULAR'
                ? 'brand-gold-badge'
                : 'text-blue-100 hover:bg-white/10'
            }`}
          >
            공감순 ❤️
          </button>
        </div>
      </div>

      {mottoItems.length === 0 ? (
        <div className="bento-card p-10 text-center space-y-2">
          <p className="font-jua text-xl sm:text-2xl text-[#03317b]">
            아직 등록된 {yearLabel} 신천지 예상 표어가 없습니다 ✨
          </p>
          <p className="text-xs sm:text-sm text-slate-500 font-semibold">
            첫 번째 예상 표어를 남기시면 이곳과 본당 프로젝터 화면에 실시간으로 올라옵니다!
          </p>
        </div>
      ) : (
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
                  실명·채점 순위는 본당 시상식에서 공개
                </span>
                <button
                  type="button"
                  disabled={isClosed}
                  onClick={() => onToggleLike(p.id)}
                  aria-pressed={Boolean(motto.likedByMe)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold border transition ${
                    isClosed
                      ? 'bg-slate-100 border-slate-200 text-slate-500 cursor-default'
                      : motto.likedByMe
                      ? 'bg-rose-50 border-rose-300 text-rose-700 cursor-pointer'
                      : 'bg-[#f4f7fc] border-[#03317b]/15 text-[#03317b] hover:bg-[#e7eef9] cursor-pointer'
                  }`}
                >
                  <Heart
                    className={`w-3.5 h-3.5 ${motto.likedByMe ? 'fill-current text-rose-600' : ''}`}
                    aria-hidden="true"
                  />
                  공감 {motto.likes || 0}
                </button>
              </div>
            </article>
          );
        })}
        </div>
      )}
    </div>
  );
};
