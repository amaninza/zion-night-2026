import React, { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  ListChecks,
  Lock,
  LogOut,
  Mic,
  Sparkles,
  Type,
} from 'lucide-react';
import { CHEONGRANGI_AWARD_SRC, CHEONGSUNI_SRC } from '../lib/mascots';
import { EVENT_SHOW_CUE_ITEMS } from '../lib/showCueSheet';
import { computeTalentAwards, GRAND_AWARD_TITLE } from '../lib/talentScoring';
import type { TalentState } from '../lib/types';
import { TalentEvaluationReport } from './TalentEvaluationReport';

interface McStageViewProps {
  mcName: string;
  talentState: TalentState;
  onExitRole: () => void;
}

/**
 * Dedicated MC ('사회자') Stage Progression & Talent Show Award Ceremony View
 * Includes confirmed 16-step live MC cue sheet + Talent Show evaluation report.
 */
export const McStageView: React.FC<McStageViewProps> = ({
  mcName,
  talentState,
  onExitRole,
}) => {
  const [largeFont, setLargeFont] = useState(true);
  const [cueSheetOpen, setCueSheetOpen] = useState(true);
  const talentAwards = useMemo(() => computeTalentAwards(talentState), [talentState]);

  const activeTeams = useMemo(
    () => [...talentState.teams].filter((t) => t.active).sort((a, b) => a.order - b.order),
    [talentState.teams]
  );

  const mcDisplayBadge =
    !mcName || mcName.trim() === '사회자'
      ? '사회자 전용 진행 · 시상 큐시트'
      : `사회자(${mcName}) 전용 진행 · 시상 큐시트`;

  return (
    <div className="max-w-5xl mx-auto py-4 px-4 space-y-4 pb-16">
      <header className="brand-royal-hero text-white rounded-[2rem] p-5 sm:p-7 relative overflow-hidden space-y-3.5">
        <div className="relative z-20 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full brand-gold-badge font-extrabold text-xs">
              <Mic className="w-3.5 h-3.5" />
              {mcDisplayBadge}
            </span>
            <span className="inline-flex items-center gap-1 text-xs text-emerald-200 font-bold bg-white/10 px-2.5 py-1 rounded-full">
              <Lock className="w-3 h-3" /> 강사님 · 사회자 · 관리자 전용
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setLargeFont((v) => !v)}
              aria-pressed={largeFont}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-extrabold border transition cursor-pointer ${
                largeFont
                  ? 'brand-gold-badge'
                  : 'bg-white/10 text-white border-white/20 hover:bg-white/20'
              }`}
            >
              <Type className="w-3.5 h-3.5" />
              {largeFont ? '큰 글씨 ON' : '기본 글씨'}
            </button>
            <button
              type="button"
              onClick={onExitRole}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold bg-white/12 hover:bg-white/22 text-white cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              로그아웃
            </button>
          </div>
        </div>

        <div className="relative z-20 text-center py-1 max-w-2xl mx-auto lg:px-12 space-y-1">
          <span className="text-xs font-bold text-[#fde9a7] block">
            신 43년 거제교회 시온의 밤 · 『하나 된 마음, 함께 날다』
          </span>
          <h1 className="font-jua text-2xl sm:text-4xl text-gold-gradient tracking-wide">
            사회자 진행 큐시트 & 공연 시상석
          </h1>
        </div>

        <img
          src={CHEONGRANGI_AWARD_SRC}
          alt=""
          aria-hidden="true"
          className="hidden lg:block pointer-events-none select-none absolute -bottom-3 left-3 h-30 w-auto drop-shadow-2xl z-10"
        />
        <img
          src={CHEONGSUNI_SRC}
          alt=""
          aria-hidden="true"
          className="hidden lg:block pointer-events-none select-none absolute -bottom-3 right-3 h-30 w-auto drop-shadow-2xl z-10"
        />
      </header>

      {/* Activated Talent Show Evaluation Report (Auto-opens once finalized!) */}
      <TalentEvaluationReport
        talentState={talentState}
        talentAwards={talentAwards}
        viewerRoleLabel="사회자"
        largeFont={largeFont}
        defaultExpandedWhenFinalized
      />

      {/* Updated Stage Flow Summary matching confirmed rundown */}
      <section className="bento-card p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2 text-xs sm:text-sm font-black text-[#03317b]">
            <Sparkles className="w-4 h-4 text-amber-600" />
            확정 행사 흐름 요약 (공연 {activeTeams.length}팀 · 표어 시상은 송구영신예배 후)
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-6 gap-2 text-xs font-bold">
          {[
            { step: '1. 오프닝·레크', desc: 'MC 2봉 인사 · 퀴즈 → ★ 스님 축사' },
            { step: '2. 6부서 릴레이', desc: '노·핑·보·초·파·빨 빛 입장→1열 보관→퇴장 + MC 멘트' },
            { step: '3. 빛상자·비전', desc: '6구 상자 뚜껑 오픈 → 의미 선포 → 닫힘·암전·비전영상' },
            { step: '4. 편지·시상', desc: `강사님 편지(심사마감) → 부문상 ${talentAwards.categoryAssignments.length}개 → 🏆 ${GRAND_AWARD_TITLE}` },
            { step: '5. 총평·클로징', desc: '강사님 총평 → 포토카드 안내 → 떡국·포토존 클로징' },
            { step: '6. 송구영신 후', desc: '🌙 송구영신예배 종료 후 신 44년 표어 · 공감 시상' },
          ].map((item) => (
            <div key={item.step} className="rounded-xl bg-[#f4f7fc] p-2.5 border border-slate-200/80 space-y-1">
              <strong className="text-[#03317b] block">{item.step}</strong>
              <p className="text-slate-600 leading-snug font-semibold">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Complete Confirmed 16-Step MC Cue Sheet */}
      <section className="bento-card p-4 sm:p-5 space-y-3">
        <button
          type="button"
          onClick={() => setCueSheetOpen((v) => !v)}
          className="w-full flex items-center justify-between gap-2 cursor-pointer"
        >
          <span className="inline-flex items-center gap-2 text-sm sm:text-base font-black text-[#0b1933]">
            <ListChecks className="w-4 h-4 text-[#03317b]" />
            전체 진행 식순 큐시트 (01~15 시온의 밤 · 16 송구영신예배 후)
          </span>
          <span className="inline-flex items-center gap-1 text-xs font-bold text-slate-500">
            {cueSheetOpen ? '접기' : '펼치기'}
            {cueSheetOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </span>
        </button>

        {cueSheetOpen && (
          <div className="divide-y divide-slate-200/80 border border-slate-200 rounded-2xl overflow-hidden bg-white">
            {EVENT_SHOW_CUE_ITEMS.map((item) => (
              <React.Fragment key={item.id}>
                {item.afterWatchNight && (
                  <div className="px-4 py-1.5 bg-purple-50 border-t-2 border-purple-200 text-xs font-black text-purple-900">
                    🌙 시온의 밤 종료 → 송구영신예배 후 별도 진행
                  </div>
                )}
                <div className={`px-3.5 py-2.5 space-y-0.5 ${item.afterWatchNight ? 'bg-purple-50/40' : ''}`}>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="px-2 py-0.5 rounded-md bg-[#03317b] text-[#fde9a7] text-[11px] font-black tabular-nums">
                      {item.orderNo}
                    </span>
                    <strong className={`${largeFont ? 'text-base' : 'text-sm'} font-black text-[#0b1933]`}>
                      {item.title}
                    </strong>
                    {item.lightBadge && (
                      <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-950 text-[11px] font-extrabold">
                        {item.lightBadge}
                      </span>
                    )}
                    <span className="text-[11px] font-bold text-slate-400 ml-auto">
                      {item.timeHint}
                    </span>
                  </div>
                  <p className={`${largeFont ? 'text-sm' : 'text-xs'} text-slate-600 font-semibold pl-8`}>
                    {item.subtitle}
                  </p>
                  <p className="text-xs text-amber-800 font-bold pl-8">
                    💡 {item.stageNotes}
                  </p>
                </div>
              </React.Fragment>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
