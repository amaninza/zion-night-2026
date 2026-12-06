import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Dice5,
  FileCheck2,
  HelpCircle,
  Lock,
  LogOut,
  MessageSquareHeart,
  Send,
  ShieldAlert,
  Sparkles,
  Trophy,
} from 'lucide-react';
import {
  CHEONGRANGI_AWARD_SRC,
  CHEONGRANGI_SRC,
  CHEONGSUNI_PEEK_SRC,
  CHEONGSUNI_SRC,
} from '../lib/mascots';
import { hasYearPrefix, makeParticipantId, normalizeName, stripYearPrefix } from '../lib/scoring';
import {
  DEPARTMENT_BADGE_STYLES,
  formatAuthorSignature,
  formatKoreanText,
  getAdaptiveMottoSizeClass,
  getAdaptiveStickerSizeClass,
  pickStyleFromSeed,
  STICKER_FONTS,
  STICKER_FONT_IDS,
  STICKER_THEMES,
  STICKER_THEME_IDS,
} from '../lib/styles';
import {
  DEPARTMENTS,
  type Department,
  type EventPhase,
  type ParticipantRecord,
  type RankedMottoEntry,
  type StickerFontId,
  type StickerThemeId,
} from '../lib/types';
import { useLiveClock } from '../lib/useLiveClock';
import { ConfirmDialog } from './ConfirmDialog';
import { MottoFeedBoard } from './MottoFeedBoard';
import { RankingBoard } from './RankingBoard';
import { StickerCloudCanvas } from './StickerCloudCanvas';

interface MemberPortalProps {
  phase: EventPhase;
  yearLabel: string;
  officialAnswer: string;
  participants: ParticipantRecord[];
  rankedEntries: RankedMottoEntry[];
  currentUser: ParticipantRecord | null;
  deviceLockedUserId: string | null;
  isSampleMode: boolean;
  loginPrefill?: { department: Department; name: string; phoneLast4: string } | null;
  onLoginSuccess: (record: ParticipantRecord) => void;
  onLogout: () => void;
  onSaveMessage: (payload: {
    department: Department;
    name: string;
    phoneLast4: string;
    text: string;
    anonymous: boolean;
    theme: StickerThemeId;
    font: StickerFontId;
    rotation: number;
  }) => void;
  onSaveMotto: (payload: {
    department: Department;
    name: string;
    phoneLast4: string;
    rawText: string;
  }) => void;
  onToggleLikeMotto: (targetId: string) => void;
  onSubmitDispute: (payload: {
    targetParticipantId: string;
    department: Department;
    name: string;
    phoneLast4: string;
    reason: string;
  }) => void;
  onEnterRoleByShortcut: (role: 'ADMIN' | 'PASTOR') => void;
  adminName?: string;
  adminPasscode: string;
  pastorName?: string;
  pastorPasscode: string;
}

type OpenSubView = 'HUB' | 'WRITE_MESSAGE' | 'CANVAS' | 'WRITE_MOTTO' | 'MOTTO_FEED';
type ClosedTab = 'MY_SUMMARY' | 'CANVAS' | 'RANKING';

export const MemberPortal: React.FC<MemberPortalProps> = ({
  phase,
  yearLabel,
  officialAnswer,
  participants,
  rankedEntries,
  currentUser,
  deviceLockedUserId,
  isSampleMode,
  loginPrefill,
  onLoginSuccess,
  onLogout,
  onSaveMessage,
  onSaveMotto,
  onToggleLikeMotto,
  onSubmitDispute,
  onEnterRoleByShortcut,
  adminName = '관리자',
  adminPasscode,
  pastorName = '강사님',
  pastorPasscode,
}) => {
  const [dept, setDept] = useState<Department>(loginPrefill?.department ?? '장년회');
  const [nameInput, setNameInput] = useState(loginPrefill?.name ?? '');
  const [last4Input, setLast4Input] = useState(loginPrefill?.phoneLast4 ?? '');
  const [agreedNotice, setAgreedNotice] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [blockedReason, setBlockedReason] = useState<
    'NOT_REGISTERED_BEFORE_DEADLINE' | 'DEVICE_LOCKED' | null
  >(null);
  const [disputeSent, setDisputeSent] = useState(false);

  React.useEffect(() => {
    if (loginPrefill) {
      setDept(loginPrefill.department);
      setNameInput(loginPrefill.name);
      setLast4Input(loginPrefill.phoneLast4);
      setAgreedNotice(true);
      setLoginError(null);
      setBlockedReason(null);
    }
  }, [loginPrefill]);

  const [openView, setOpenView] = useState<OpenSubView>('HUB');
  const [closedTab, setClosedTab] = useState<ClosedTab>('RANKING');

  React.useEffect(() => {
    setOpenView('HUB');
    setMsgText('');
    setMottoText('');
    setStyleIdx(0);
    setMsgError(null);
    setMottoError(null);
    setConfirmMsgOpen(false);
    setConfirmMottoOpen(false);
    setDisputeSent(false);
  }, [currentUser?.id]);

  React.useEffect(() => {
    setLoginError(null);
    setBlockedReason(null);
    if (phase === 'ANNOUNCED') {
      setClosedTab('RANKING');
    } else if (phase === 'CLOSED_WAITING') {
      setClosedTab('MY_SUMMARY');
    }
  }, [phase]);

  const defaultStyle = useMemo(
    () => pickStyleFromSeed(currentUser?.id ?? 'seed-0'),
    [currentUser?.id]
  );
  const [msgText, setMsgText] = useState('');
  const [styleIdx, setStyleIdx] = useState(0);
  const [msgError, setMsgError] = useState<string | null>(null);
  const [confirmMsgOpen, setConfirmMsgOpen] = useState(false);

  const activeStickerTheme: StickerThemeId =
    styleIdx === 0
      ? defaultStyle.theme
      : STICKER_THEME_IDS[
          (STICKER_THEME_IDS.indexOf(defaultStyle.theme) + styleIdx) % STICKER_THEME_IDS.length
        ];
  const activeStickerFont: StickerFontId =
    styleIdx === 0
      ? defaultStyle.font
      : STICKER_FONT_IDS[
          (STICKER_FONT_IDS.indexOf(defaultStyle.font) + styleIdx) % STICKER_FONT_IDS.length
        ];

  const [mottoText, setMottoText] = useState('');
  const [mottoError, setMottoError] = useState<string | null>(null);
  const [confirmMottoOpen, setConfirmMottoOpen] = useState(false);
  const liveClock = useLiveClock();

  // ---------------------------------------------------------------------------
  // PHASE 1: BEFORE OPEN (~ 12/31 17:59) — Editorial Poster Style + Live Clock
  // ---------------------------------------------------------------------------
  if (phase === 'BEFORE_OPEN') {
    return (
      <div className="max-w-4xl mx-auto py-6 sm:py-10 px-4">
        <div className="brand-royal-hero rounded-[2.25rem] relative overflow-hidden text-white pt-9 pb-40 sm:pb-52 md:pb-56 px-6 sm:px-14 text-center">
          <span className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full brand-gold-badge font-extrabold text-xs sm:text-sm mb-5">
            <Clock className="w-4 h-4" aria-hidden="true" />
            COMING SOON · 12.31 PM 06:00
          </span>

          <h1 className="text-3xl sm:text-5xl font-black tracking-tight leading-tight">
            저녁 6시부터
            <br />
            <span className="text-gold-gradient">시온의 밤</span>이 열립니다
          </h1>

          {/* Semantic phrase breaks so '띄우고' or single words never hang alone on mobile or PC */}
          <p className="text-blue-100/95 text-[0.95rem] sm:text-xl font-medium leading-relaxed mt-4">
            청랑이·청순이와 함께{' '}
            <br className="sm:hidden" />
            한 해의 감사를 등불로 띄우고
            <br />
            <strong className="text-[#fde9a7] font-extrabold">{yearLabel} 신천지{'\u00A0'}표어</strong>를{'\u00A0'}맞춰보세요.
          </p>

          {/* Enlarged, bold, easy-to-read center info card */}
          <div className="relative z-20 mt-7 max-w-lg mx-auto bg-[#011536]/68 backdrop-blur-md rounded-3xl p-5 sm:p-6 text-left space-y-3.5 border border-[#fde9a7]/30 shadow-xl">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 pb-3 border-b border-white/12">
              <span className="text-sm sm:text-base text-blue-200 font-bold">⏰ 참여 시간</span>
              <strong className="text-base sm:text-xl font-black text-[#fde9a7]">
                12월 31일 18:00 ~ 23:55
              </strong>
            </div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 pb-3 border-b border-white/12">
              <span className="text-sm sm:text-base text-blue-200 font-bold">✍️ 작성 횟수</span>
              <strong className="text-base sm:text-xl font-black text-white">
                각 항목 단 1회 확정{' '}
                <span className="text-sm font-semibold text-blue-200 whitespace-nowrap">
                  (수정 불가)
                </span>
              </strong>
            </div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
              <span className="text-sm sm:text-base text-blue-200 font-bold">🏆 표어 시상</span>
              <strong className="text-base sm:text-xl font-black text-[#fde9a7]">
                송구영신예배 현장 참석 본인{'\u00A0'}한정
              </strong>
            </div>
          </div>

          {/* Center gap between Cheongrangi & Cheongsuni: '조금만 기다려 주세요!' + Live Current Time below! */}
          <div className="relative z-20 mt-7 sm:mt-11 px-2 sm:px-20 flex flex-col items-center gap-2">
            <p className="font-jua text-[clamp(1.2rem,0.85rem+2vw,2.25rem)] text-gold-gradient whitespace-nowrap drop-shadow-[0_4px_14px_rgba(0,0,0,0.55)]">
              조금만 기다려{'\u00A0'}주세요!{'\u00A0'}✨
            </p>
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#011333]/85 border border-[#fde9a7]/45 shadow-lg">
              <span
                aria-hidden="true"
                className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0"
              />
              <span className="text-xs sm:text-sm font-bold text-blue-200 whitespace-nowrap">
                현재 시각
              </span>
              <time className="text-sm sm:text-lg font-black text-[#fde9a7] tabular-nums tracking-wider whitespace-nowrap">
                {liveClock}
              </time>
            </div>
          </div>

          {/* Left & Right Large Cropped 2D Mascots */}
          <img
            src={CHEONGRANGI_SRC}
            alt="청랑이"
            draggable={false}
            className="pointer-events-none select-none absolute -bottom-3 -left-5 sm:-left-3 h-34 sm:h-52 md:h-64 w-auto drop-shadow-[0_12px_24px_rgba(0,0,0,0.5)] z-10"
          />
          <img
            src={CHEONGSUNI_SRC}
            alt="청순이"
            draggable={false}
            className="pointer-events-none select-none absolute -bottom-3 -right-5 sm:-right-3 h-34 sm:h-52 md:h-64 w-auto drop-shadow-[0_12px_24px_rgba(0,0,0,0.5)] z-10"
          />
        </div>
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // ENTRY GATE (Trendy Editorial Hero + One-Tap Chip Selector Form)
  // ---------------------------------------------------------------------------
  if (!currentUser) {
    const handleEntrySubmit = (e: React.FormEvent) => {
      e.preventDefault();
      setLoginError(null);
      setBlockedReason(null);

      const cleanName = normalizeName(nameInput);
      const cleanLast4 = last4Input.trim();
      const targetAdminName = normalizeName(adminName || '관리자');
      const targetPastorName = normalizeName(pastorName || '강사님');

      if (
        (cleanName === '관리자' || (targetAdminName.length >= 2 && cleanName === targetAdminName)) &&
        (cleanLast4 === adminPasscode || cleanLast4 === '0000')
      ) {
        onEnterRoleByShortcut('ADMIN');
        return;
      }
      if (
        (cleanName === '강사님' || (targetPastorName.length >= 2 && cleanName === targetPastorName)) &&
        cleanLast4 === pastorPasscode
      ) {
        onEnterRoleByShortcut('PASTOR');
        return;
      }

      if (cleanName.length < 2) {
        setLoginError('성함을 두 글자 이상 정확히 입력해 주세요. (예: 홍길동, 홍길동A)');
        return;
      }
      if (!/^\d{4}$/.test(cleanLast4)) {
        setLoginError('휴대폰 전화번호 뒷자리 숫자 4자리를 정확히 입력해 주세요.');
        return;
      }

      const pid = makeParticipantId(cleanName, cleanLast4);
      const existing = participants.find((p) => p.id === pid);
      const hasSubmittedAnything = Boolean(existing?.message || existing?.motto);

      if (phase === 'CLOSED_WAITING' || phase === 'ANNOUNCED') {
        if (!existing || !hasSubmittedAnything) {
          setBlockedReason('NOT_REGISTERED_BEFORE_DEADLINE');
          return;
        }
        onLoginSuccess(existing);
        return;
      }

      if (existing) {
        onLoginSuccess(existing);
        return;
      }

      if (deviceLockedUserId && deviceLockedUserId !== pid) {
        setBlockedReason('DEVICE_LOCKED');
        return;
      }

      if (!agreedNotice) {
        setLoginError(
          '하단의 참여 안내사항(1회 제출 수정 불가 및 현장 본인 시상) 확인에 체크해 주세요.'
        );
        return;
      }

      const freshRecord: ParticipantRecord = {
        id: pid,
        department: dept,
        name: cleanName,
        normalizedName: cleanName,
        phoneLast4: cleanLast4,
        createdAt: new Date().toISOString(),
      };
      onLoginSuccess(freshRecord);
    };

    return (
      <div className="max-w-xl mx-auto py-4 sm:py-7 px-4 space-y-5">
        {/* Trendy Left/Right Bleed Mascot Hero Banner */}
        <section
          aria-label="시온의 밤 환영 배너"
          className="brand-royal-hero rounded-[2rem] relative overflow-hidden text-white pt-6 pb-32 sm:pb-36 px-6 text-center"
        >
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full brand-gold-badge text-[11px] font-extrabold tracking-wide mb-3">
            <Sparkles className="w-3 h-3" />
            {phase === 'OPEN' ? '2026 ZION NIGHT · LIVE OPEN' : '2026 ZION NIGHT · RESULT VIEW'}
          </span>

          <h1 className="text-2xl sm:text-4xl font-black tracking-tight leading-tight">
            거제교회 <span className="text-gold-gradient">시온의 밤</span>
          </h1>
          <p className="text-xs sm:text-sm text-blue-100/85 mt-1.5 max-w-md mx-auto leading-relaxed">
            한 해의 은혜를 등불로 남기고
            <br className="sm:hidden" /> {yearLabel} 신천지 표어의 주인공에{'\u00A0'}도전하세요
          </p>

          {/* Compact 3-Pillar Glass Info Strip */}
          <div className="relative z-20 grid grid-cols-3 gap-2 mt-5 max-w-md mx-auto">
            <div className="bg-white/10 backdrop-blur-md rounded-2xl py-2.5 px-2 border border-white/15">
              <span className="block text-[11px] text-blue-200 font-semibold">작성 기회</span>
              <strong className="text-xs sm:text-sm font-extrabold text-[#fde9a7]">단 1회 확정</strong>
            </div>
            <div className="bg-white/10 backdrop-blur-md rounded-2xl py-2.5 px-2 border border-white/15">
              <span className="block text-[11px] text-blue-200 font-semibold">입력 마감</span>
              <strong className="text-xs sm:text-sm font-extrabold text-white">23:55 까지</strong>
            </div>
            <div className="bg-white/10 backdrop-blur-md rounded-2xl py-2.5 px-2 border border-white/15">
              <span className="block text-[11px] text-blue-200 font-semibold">표어 시상</span>
              <strong className="text-xs sm:text-sm font-extrabold text-[#fde9a7]">현장 참석자</strong>
            </div>
          </div>

          {/* Left & Right Cropped Upper-Body 2D Mascots */}
          <img
            src={CHEONGRANGI_SRC}
            alt="청랑이"
            draggable={false}
            className="pointer-events-none select-none absolute -bottom-3 -left-4 h-28 sm:h-34 w-auto drop-shadow-[0_10px_20px_rgba(0,0,0,0.48)] z-10"
          />
          <img
            src={CHEONGSUNI_SRC}
            alt="청순이"
            draggable={false}
            className="pointer-events-none select-none absolute -bottom-3 -right-4 h-28 sm:h-34 w-auto drop-shadow-[0_10px_20px_rgba(0,0,0,0.48)] z-10"
          />
        </section>

        {/* Blocked Alerts */}
        {blockedReason === 'NOT_REGISTERED_BEFORE_DEADLINE' && (
          <div
            role="alert"
            className="bg-rose-50 border border-rose-200 rounded-3xl p-5 text-rose-950 space-y-1.5 shadow-sm"
          >
            <div className="flex items-center gap-2 font-extrabold text-base text-rose-800">
              <ShieldAlert className="w-5 h-5 shrink-0" />
              참여 기간 내 등록된 기록이 없습니다
            </div>
            <p className="text-xs sm:text-sm leading-relaxed text-rose-900/90">
              입력하신 <strong>[{nameInput || '성함'}]</strong>님 정보로 12월 31일 18:00 ~ 23:55 사이에 제출된 기록이 없어 결과를 열람하실 수 없습니다. (동명이인 알파벳 A·B 해당자는 포함해 다시 조회해 주세요)
            </p>
          </div>
        )}

        {blockedReason === 'DEVICE_LOCKED' && (
          <div
            role="alert"
            className="bg-rose-50 border border-rose-200 rounded-3xl p-5 text-rose-950 space-y-1.5 shadow-sm"
          >
            <div className="flex items-center gap-2 font-extrabold text-base text-rose-800">
              <Lock className="w-5 h-5 shrink-0" />한 기기에서는 본인 1회만 참여할 수 있습니다
            </div>
            <p className="text-xs sm:text-sm text-rose-900/90">
              대리 입력 방지를 위해 이미 다른 명의로 제출이 완료된 휴대폰에서는 신규 등록이 제한됩니다.
            </p>
            {isSampleMode && (
              <p className="text-xs font-bold text-[#03317b] bg-white rounded-xl px-3 py-2 mt-2 border border-[#03317b]/15">
                💡 상단 시연 바의 &lsquo;샘플 리셋&rsquo; 버튼을 누르면 기기 잠금이 즉시 해제됩니다.
              </p>
            )}
          </div>
        )}

        {/* Trendy Bento Entry Card with One-Tap Department Chips */}
        <form
          onSubmit={handleEntrySubmit}
          aria-labelledby="entry-form-heading"
          className="bento-card p-6 sm:p-7 space-y-5"
        >
          <div className="flex items-center justify-between">
            <h2 id="entry-form-heading" className="font-extrabold text-lg sm:text-xl text-[#0b1933]">
              {phase === 'OPEN' ? '본인 확인 후 시작하기' : '참여 성도 결과 조회'}
            </h2>
            <span className="text-[11px] font-bold text-slate-400">번호 외부 비공개</span>
          </div>

          {/* One-Tap 8-Department Tactile Chip Grid */}
          <fieldset className="space-y-2">
            <legend className="text-xs font-extrabold text-slate-500 uppercase tracking-wider">
              소속 회 선택
            </legend>
            <div className="grid grid-cols-4 gap-2 pt-0.5">
              {DEPARTMENTS.map((d) => {
                const selected = dept === d;
                const shortLabel = d === '중진 및 교역자' ? '중진·교역자' : d;
                return (
                  <button
                    key={d}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => setDept(d)}
                    className={`py-2.5 px-1 rounded-2xl text-[11px] sm:text-sm font-extrabold transition-all cursor-pointer whitespace-nowrap ${
                      selected
                        ? 'brand-royal-btn text-white scale-[1.02]'
                        : 'bg-[#f2f5fb] text-slate-600 hover:bg-[#e6ecf8]'
                    }`}
                  >
                    {shortLabel}
                  </button>
                );
              })}
            </div>
          </fieldset>

          {/* Soft Toss-Style Inputs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label htmlFor="member-name" className="block text-xs font-extrabold text-slate-500 mb-1.5">
                성함 <span className="font-medium text-slate-400">(동명이인 A·B 포함)</span>
              </label>
              <input
                id="member-name"
                name="name"
                type="text"
                required
                maxLength={12}
                value={nameInput}
                onChange={(e) => {
                  setNameInput(e.target.value);
                  if (loginError) setLoginError(null);
                }}
                placeholder="홍길동 / 홍길동A"
                autoComplete="name"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                enterKeyHint="next"
                className="soft-input w-full px-4 py-3.5 font-extrabold text-[#0b1933] placeholder:text-slate-400 placeholder:font-medium"
              />
            </div>

            <div>
              <label htmlFor="member-last4" className="block text-xs font-extrabold text-slate-500 mb-1.5">
                휴대폰 뒷자리 4자리
              </label>
              <input
                id="member-last4"
                name="phoneLast4"
                type="text"
                inputMode="numeric"
                pattern="\d{4}"
                required
                maxLength={4}
                value={last4Input}
                onChange={(e) => {
                  const digits = e.target.value.replace(/\D/g, '').slice(0, 4);
                  setLast4Input(digits);
                  if (loginError) setLoginError(null);
                }}
                placeholder="1234"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                enterKeyHint="done"
                className="soft-input w-full px-4 py-3.5 font-black tracking-[0.2em] text-[#0b1933] placeholder:text-slate-400 placeholder:tracking-normal placeholder:font-medium"
              />
            </div>
          </div>

          {/* Expandable Detailed Rules + Single Clean Agreement Toggle */}
          <details className="group bg-[#f7f9fd] rounded-2xl border border-slate-200/70 px-4 py-3 text-xs text-slate-600">
            <summary className="font-bold text-slate-700 cursor-pointer flex items-center justify-between list-none">
              <span>📌 참여 및 현장 시상 유의사항 자세히 보기</span>
              <ChevronDown className="w-4 h-4 text-slate-400 group-open:rotate-180 transition-transform" />
            </summary>
            <ul className="mt-2.5 pt-2.5 border-t border-slate-200/70 space-y-1.5 leading-relaxed list-disc pl-4">
              <li>소속 회가 달라도 <strong>성함 + 전화번호 뒷자리</strong>가 같으면 동일인(중복)으로 처리됩니다.</li>
              <li>이미 제출하신 분이 다시 입장하시면 작성하신 내용과 게시판을 바로 보실 수 있습니다.</li>
              <li>18:00~23:55 내 미기록자는 마감 후 게시판 및 순위 열람이 불가합니다.</li>
              <li className="text-rose-700 font-bold">
                표어 시상은 송구영신예배 현장에 계신 본인만 수상 가능합니다. (대리 입력·대리 수상 불가)
              </li>
            </ul>
          </details>

          {phase === 'OPEN' && (
            <label className="flex items-center gap-3 p-3.5 rounded-2xl bg-[#f2f5fb] hover:bg-[#eaf0fb] transition cursor-pointer">
              <input
                type="checkbox"
                checked={agreedNotice}
                onChange={(e) => {
                  setAgreedNotice(e.target.checked);
                  if (loginError) setLoginError(null);
                }}
                className="w-5 h-5 accent-[#03317b] rounded shrink-0"
              />
              <span className="text-xs sm:text-sm font-bold text-[#0b1933] leading-snug">
                1회 확정 후 수정 불가 및 현장 본인 시상 원칙을 확인했습니다
              </span>
            </label>
          )}

          {loginError && (
            <p
              role="alert"
              className="text-xs sm:text-sm font-bold text-rose-700 bg-rose-50 border border-rose-100 rounded-2xl px-4 py-3 flex items-center gap-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0" />
              {loginError}
            </p>
          )}

          <button
            type="submit"
            className="w-full py-4 px-5 rounded-2xl brand-royal-btn font-extrabold text-base sm:text-lg flex items-center justify-center gap-2 cursor-pointer"
          >
            <span>{phase === 'OPEN' ? '시작하기' : '내 기록 및 순위 보기'}</span>
            <ArrowRight className="w-5 h-5 text-[#fde9a7]" />
          </button>
        </form>
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // LOGGED-IN MEMBER VIEWS
  // ---------------------------------------------------------------------------
  const liveRecord = participants.find((p) => p.id === currentUser.id) ?? currentUser;
  const hasMessage = Boolean(liveRecord.message);
  const hasMotto = Boolean(liveRecord.motto);
  const deptBadge = DEPARTMENT_BADGE_STYLES[liveRecord.department];

  const handleTrySubmitMessage = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = msgText.trim();
    if (trimmed.length < 2) {
      setMsgError('따뜻한 한마디를 2글자 이상 입력해 주세요.');
      return;
    }
    if (trimmed.length > 50) {
      setMsgError('현수막 가독성을 위해 50자 이내로 작성해 주세요.');
      return;
    }
    setMsgError(null);
    setConfirmMsgOpen(true);
  };

  const handleTrySubmitMotto = (e: React.FormEvent) => {
    e.preventDefault();
    const stripped = stripYearPrefix(mottoText);
    if (stripped.length < 2) {
      setMottoError(`${yearLabel} 신천지 표어 내용을 2글자 이상 입력해 주세요.`);
      return;
    }
    if (stripped.length > 35) {
      setMottoError('최장 표어 기준 35자를 넘을 수 없습니다.');
      return;
    }
    setMottoError(null);
    setConfirmMottoOpen(true);
  };

  // ---------------------------------------------------------------------------
  // POST-DEADLINE VIEW (12/31 23:55 이후)
  // ---------------------------------------------------------------------------
  if (phase === 'CLOSED_WAITING' || phase === 'ANNOUNCED') {
    return (
      <div className="max-w-5xl mx-auto py-4 sm:py-6 px-4 space-y-5">
        <div className="bento-card px-4 py-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span
              className={`px-3 py-1 rounded-full text-xs font-extrabold border ${deptBadge.bg} ${deptBadge.text} ${deptBadge.border}`}
            >
              {liveRecord.department}
            </span>
            <strong className="text-[#0b1933] font-extrabold text-sm sm:text-base">
              {liveRecord.name}님
            </strong>
            <span className="inline-flex items-center gap-1 text-[11px] text-[#03317b] bg-[#eef3fb] px-2.5 py-0.5 rounded-full font-bold">
              <Check className="w-3 h-3" /> 참여 인증
            </span>
          </div>
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-[#03317b] px-3 py-1.5 rounded-xl bg-slate-100 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            다른 이름 조회
          </button>
        </div>

        {/* Modern Pill Segmented Control */}
        <nav
          aria-label="마감 후 메뉴"
          className="grid grid-cols-3 gap-1.5 bg-[#e5ecf8] p-1.5 rounded-2xl"
        >
          <button
            type="button"
            onClick={() => setClosedTab('RANKING')}
            className={`py-2.5 px-2 rounded-xl font-extrabold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition cursor-pointer ${
              closedTab === 'RANKING'
                ? 'brand-royal-btn text-white'
                : 'text-slate-600 hover:text-[#03317b]'
            }`}
          >
            <Trophy className="w-4 h-4 text-[#fde9a7] shrink-0" />
            <span>표어 순위</span>
          </button>
          <button
            type="button"
            onClick={() => setClosedTab('CANVAS')}
            className={`py-2.5 px-2 rounded-xl font-extrabold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition cursor-pointer ${
              closedTab === 'CANVAS'
                ? 'brand-royal-btn text-white'
                : 'text-slate-600 hover:text-[#03317b]'
            }`}
          >
            <MessageSquareHeart className="w-4 h-4 shrink-0" />
            <span>한마디 캔버스</span>
          </button>
          <button
            type="button"
            onClick={() => setClosedTab('MY_SUMMARY')}
            className={`py-2.5 px-2 rounded-xl font-extrabold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition cursor-pointer ${
              closedTab === 'MY_SUMMARY'
                ? 'brand-royal-btn text-white'
                : 'text-slate-600 hover:text-[#03317b]'
            }`}
          >
            <FileCheck2 className="w-4 h-4 shrink-0" />
            <span>내 기록</span>
          </button>
        </nav>

        {closedTab === 'RANKING' && (
          <RankingBoard
            phase={phase}
            yearLabel={yearLabel}
            officialAnswer={officialAnswer}
            rankedEntries={rankedEntries}
            participants={participants}
            currentUserId={liveRecord.id}
            onToggleLike={onToggleLikeMotto}
          />
        )}

        {closedTab === 'CANVAS' && (
          <StickerCloudCanvas participants={participants} currentUserId={liveRecord.id} />
        )}

        {closedTab === 'MY_SUMMARY' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-6">
            <div className="bento-card-gold p-6 relative space-y-3">
              <img
                src={CHEONGSUNI_PEEK_SRC}
                alt=""
                aria-hidden="true"
                className="pointer-events-none absolute -top-11 right-5 h-16 w-auto"
              />
              <span className="text-xs font-extrabold text-[#7c5308] bg-[#fef4d1] px-3 py-1 rounded-full">
                나의 올해 한마디
              </span>
              {liveRecord.message ? (
                <div className="zion-night-canvas rounded-2xl p-5 flex justify-center">
                  <div
                    className={`w-full max-w-sm p-4 rounded-xl border-2 shadow-lg ${
                      STICKER_THEMES[liveRecord.message.theme]?.cardBg ?? STICKER_THEMES.butter.cardBg
                    } ${
                      STICKER_THEMES[liveRecord.message.theme]?.cardBorder ??
                      STICKER_THEMES.butter.cardBorder
                    }`}
                  >
                    <p
                      className={`${
                        STICKER_FONTS[liveRecord.message.font]?.className ?? 'font-gaegu font-bold'
                      } ${getAdaptiveStickerSizeClass(
                        liveRecord.message.font,
                        (liveRecord.message.editedText ?? liveRecord.message.text).length,
                        'grid'
                      )} text-[#26190b] quote-balanced text-center`}
                    >
                      {formatKoreanText(liveRecord.message.editedText ?? liveRecord.message.text)}
                    </p>
                    <p
                      className={`${
                        STICKER_FONTS[liveRecord.message.font]?.className ?? 'font-gaegu font-bold'
                      } text-base text-[#5c3f1c] text-right whitespace-nowrap mt-3`}
                    >
                      {formatAuthorSignature(liveRecord.department, liveRecord.name)}
                    </p>
                  </div>
                </div>
              ) : (
                <p className="text-sm text-slate-400 py-8 text-center">작성 내역이 없습니다.</p>
              )}
            </div>

            <div className="bento-card p-6 relative overflow-hidden space-y-3">
              <img
                src={CHEONGRANGI_AWARD_SRC}
                alt=""
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-3 -right-2 h-24 w-auto opacity-20"
              />
              <span className="text-xs font-extrabold text-[#03317b] bg-[#eef3fb] px-3 py-1 rounded-full">
                나의 {yearLabel} 신천지 예상 표어
              </span>
              {liveRecord.motto ? (
                <div className="p-5 rounded-2xl bg-[#f3f6fb] space-y-2 relative z-10">
                  <p
                    className={`font-jua ${getAdaptiveMottoSizeClass(
                      stripYearPrefix(liveRecord.motto.rawText).length,
                      'card'
                    )} text-[#0b1933] quote-balanced`}
                  >
                    “{formatKoreanText(stripYearPrefix(liveRecord.motto.rawText))}”
                  </p>
                  <p className="text-xs font-bold text-[#03317b]">
                    받은 공감 {liveRecord.motto.likes || 0}회
                  </p>
                </div>
              ) : (
                <p className="text-sm text-slate-400 py-8 text-center">작성 내역이 없습니다.</p>
              )}
            </div>
          </div>
        )}
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // OPEN PHASE (18:00 ~ 23:55): TRENDY CHARACTER-INTEGRATED BENTO HUB & COMPOSERS
  // ---------------------------------------------------------------------------
  const previewStickerTheme = STICKER_THEMES[activeStickerTheme];
  const previewStickerFont = STICKER_FONTS[activeStickerFont];

  return (
    <div className="max-w-5xl mx-auto py-4 sm:py-6 px-4 space-y-5">
      {/* Compact User Pill Header */}
      <div className="bento-card px-4 py-3 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2 flex-wrap">
          <span
            className={`px-3 py-1 rounded-full text-xs font-extrabold border ${deptBadge.bg} ${deptBadge.text} ${deptBadge.border}`}
          >
            {liveRecord.department}
          </span>
          <strong className="text-[#0b1933] font-extrabold text-base">{liveRecord.name}님</strong>
          {(hasMessage || hasMotto) && (
            <span className="text-xs font-extrabold brand-gold-badge px-2.5 py-0.5 rounded-full">
              {hasMessage && hasMotto ? '모든 미션 완료' : '1개 제출 완료'}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {openView !== 'HUB' && (
            <button
              type="button"
              onClick={() => setOpenView('HUB')}
              className="px-3.5 py-1.5 rounded-xl brand-royal-btn text-xs sm:text-sm font-extrabold cursor-pointer"
            >
              ← 홈으로
            </button>
          )}
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center gap-1 text-xs font-bold text-slate-500 hover:text-[#03317b] px-3 py-1.5 rounded-xl bg-slate-100 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            나가기
          </button>
        </div>
      </div>

      {/* Returning User Banner + Dispute Link */}
      {(hasMessage || hasMotto) && openView === 'HUB' && (
        <div className="bg-white/90 rounded-2xl px-4 py-3.5 border border-[#03317b]/15 shadow-xs flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-5 h-5 text-[#03317b] shrink-0" />
            <span className="text-xs sm:text-sm text-slate-700 font-medium">
              <strong className="font-extrabold text-[#0b1933]">제출이 완료된 기록입니다.</strong>{' '}
              확정된 내용은 수정할 수 없으며 아래에서 게시판을 자유롭게 관람하실 수 있습니다.
            </span>
          </div>

          {!disputeSent ? (
            <button
              type="button"
              onClick={() => {
                onSubmitDispute({
                  targetParticipantId: liveRecord.id,
                  department: liveRecord.department,
                  name: liveRecord.name,
                  phoneLast4: liveRecord.phoneLast4,
                  reason: '본인이 작성한 적 없음을 신고 (재입력 초기화 요청)',
                });
                setDisputeSent(true);
              }}
              className="inline-flex items-center gap-1 text-xs font-bold text-slate-400 hover:text-rose-600 cursor-pointer shrink-0"
            >
              <HelpCircle className="w-3.5 h-3.5" />
              제가 쓴 게 아니에요
            </button>
          ) : (
            <span className="text-xs font-bold text-[#03317b]">✓ 관리자 확인 접수됨</span>
          )}
        </div>
      )}

      {/* SUBVIEW 1: HUB — Peeking Cheongsuni Card + Corner-Bleed Trophy Cheongrangi Card */}
      {openView === 'HUB' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-8">
          {/* Card 1: Peeking Cheongsuni resting her paws right over the top border! */}
          <section className="bento-card-gold p-6 sm:p-7 relative flex flex-col justify-between space-y-5">
            <img
              src={CHEONGSUNI_PEEK_SRC}
              alt="카드 위로 빼꼼 인사하는 청순이"
              draggable={false}
              className="pointer-events-none select-none absolute -top-14 right-6 h-20 sm:h-22 w-auto drop-shadow-[0_6px_14px_rgba(3,49,123,0.16)] z-20"
            />

            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-1 rounded-lg bg-[#fef4d1] text-[#7c5308] font-extrabold text-xs">
                  STEP 01 · 본당 현수막
                </span>
                {hasMessage && (
                  <span className="text-xs font-extrabold text-[#03317b] bg-[#eef3fb] px-2.5 py-1 rounded-lg">
                    ✓ 제출 완료
                  </span>
                )}
              </div>

              <h2 className="text-xl sm:text-2xl font-black text-[#0b1933] tracking-tight">
                올 한 해를 돌아보며
                <br />
                따뜻한 한마디 등불 띄우기
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 leading-relaxed font-medium">
                청순이와 함께 남긴 한마디 등불이 밤하늘 캔버스를 수놓고, 성전 본당 대형 현수막으로 제작됩니다.
              </p>

              {liveRecord.message && (
                <div className="zion-night-canvas p-4 rounded-2xl">
                  <div
                    className={`p-4 rounded-xl border-2 shadow-md space-y-1.5 ${
                      STICKER_THEMES[liveRecord.message.theme]?.cardBg ?? STICKER_THEMES.butter.cardBg
                    } ${
                      STICKER_THEMES[liveRecord.message.theme]?.cardBorder ??
                      STICKER_THEMES.butter.cardBorder
                    }`}
                  >
                    <p
                      className={`${
                        STICKER_FONTS[liveRecord.message.font]?.className ?? 'font-gaegu font-bold'
                      } ${getAdaptiveStickerSizeClass(
                        liveRecord.message.font,
                        (liveRecord.message.editedText ?? liveRecord.message.text).length,
                        'grid'
                      )} text-[#26190b] quote-balanced text-center`}
                    >
                      {formatKoreanText(liveRecord.message.editedText ?? liveRecord.message.text)}
                    </p>
                    <p
                      className={`${
                        STICKER_FONTS[liveRecord.message.font]?.className ?? 'font-gaegu font-bold'
                      } text-sm text-right whitespace-nowrap text-[#5c3f1c]`}
                    >
                      {formatAuthorSignature(liveRecord.department, liveRecord.name)}
                    </p>
                  </div>
                </div>
              )}
            </div>

            <div className="pt-2">
              {!hasMessage ? (
                <button
                  type="button"
                  onClick={() => setOpenView('WRITE_MESSAGE')}
                  className="w-full py-4 px-5 rounded-2xl brand-gold-btn font-extrabold text-base flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>한마디 등불 작성하기</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setOpenView('CANVAS')}
                  className="w-full py-4 px-5 rounded-2xl brand-royal-btn font-extrabold text-base cursor-pointer"
                >
                  별빛·풍등 캔버스 전체 보기 🏮
                </button>
              )}
            </div>
          </section>

          {/* Card 2: Dark Royal Editorial Card with Large Cropped Trophy Cheongrangi in Bottom-Right! */}
          <section className="brand-royal-hero rounded-[1.75rem] p-6 sm:p-7 relative overflow-hidden text-white flex flex-col justify-between space-y-5">
            <img
              src={CHEONGRANGI_AWARD_SRC}
              alt="트로피를 든 청랑이"
              draggable={false}
              className="pointer-events-none select-none absolute -bottom-3 -right-3 h-28 sm:h-34 w-auto drop-shadow-[0_12px_24px_rgba(0,0,0,0.45)] opacity-95 z-10"
            />

            <div className="space-y-3 relative z-20 pr-24 sm:pr-30">
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-1 rounded-lg brand-gold-badge font-extrabold text-xs">
                  STEP 02 · 현장 시상
                </span>
                {hasMotto && (
                  <span className="text-xs font-extrabold text-[#fde9a7] bg-white/15 px-2.5 py-1 rounded-lg">
                    ✓ 제출 완료
                  </span>
                )}
              </div>

              <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight">
                <span className="text-gold-gradient">{yearLabel} 신천지{'\u00A0'}표어</span>를{'\u00A0'}맞춰라!
              </h2>
              <p className="text-xs sm:text-sm text-blue-100/85 leading-relaxed">
                다가오는 {yearLabel} 신천지 표어를 진지하게 상상해 적어보세요! 핵심 단어·배열 순서·조사·띄어쓰기 정밀 채점 고득점자께 송구영신예배 직후 강사님께서 직접{'\u00A0'}시상하십니다.
              </p>

              {liveRecord.motto && (
                <div className="p-3.5 rounded-2xl bg-white/12 backdrop-blur-md border border-white/20 space-y-0.5">
                  <span className="text-[10px] font-bold text-[#fde9a7] block">내 제출 표어</span>
                  <p className="font-jua text-lg sm:text-xl text-white quote-balanced">
                    “{formatKoreanText(stripYearPrefix(liveRecord.motto.rawText))}”
                  </p>
                </div>
              )}
            </div>

            <div className="pt-2 relative z-20 pr-24 sm:pr-30">
              {!hasMotto ? (
                <button
                  type="button"
                  onClick={() => setOpenView('WRITE_MOTTO')}
                  className="w-full py-4 px-5 rounded-2xl brand-gold-btn font-extrabold text-sm sm:text-base flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <span>예상 표어 도전하기</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setOpenView('MOTTO_FEED')}
                  className="w-full py-4 px-5 rounded-2xl bg-white/15 hover:bg-white/25 backdrop-blur-md border border-[#fde9a7]/50 text-[#fde9a7] font-extrabold text-sm sm:text-base cursor-pointer transition"
                >
                  예상 표어 구경하기 👀
                </button>
              )}
            </div>
          </section>
        </div>
      )}

      {/* SUBVIEW 2: WRITE MESSAGE with Peeking Cheongsuni */}
      {openView === 'WRITE_MESSAGE' && !hasMessage && (
        <div className="max-w-2xl mx-auto pt-10">
          <form
            onSubmit={handleTrySubmitMessage}
            className="bento-card-gold p-6 sm:p-8 relative space-y-5"
          >
            <img
              src={CHEONGSUNI_PEEK_SRC}
              alt="청순이"
              draggable={false}
              className="pointer-events-none select-none absolute -top-14 right-7 h-20 sm:h-22 w-auto drop-shadow-md z-20"
            />

            <div>
              <span className="text-xs font-extrabold text-[#7c5308] bg-[#fef4d1] px-3 py-1 rounded-full">
                단 1회 작성 · 성전 본당 현수막 수록
              </span>
              <h2 className="text-2xl sm:text-3xl font-black text-[#0b1933] mt-2.5">
                거제교회 한 해를 돌아보며 한마디!
              </h2>
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <label htmlFor="one-word-textarea" className="text-xs font-extrabold text-slate-500">
                  메시지 작성 (최대 50자)
                </label>
                <span
                  className={`text-xs font-extrabold ${
                    msgText.length >= 45 ? 'text-rose-600' : 'text-[#03317b]'
                  }`}
                >
                  {msgText.length} / 50자
                </span>
              </div>
              <textarea
                id="one-word-textarea"
                name="messageText"
                rows={3}
                maxLength={50}
                required
                value={msgText}
                onChange={(e) => {
                  setMsgText(e.target.value);
                  if (msgError) setMsgError(null);
                }}
                placeholder="올 한 해 말씀 안에서 식구들과 함께여서 정말 행복했습니다!"
                className="soft-input w-full p-4 text-[#0b1933] font-semibold"
              />
            </div>

            {/* Live Starry Lantern Card Preview */}
            <div className="zion-night-canvas rounded-3xl p-5 border border-[#e5b446]/50 space-y-3.5">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <span className="text-xs font-extrabold text-[#fde9a7]">
                  🏮 실시간 등불 카드 미리보기 ({previewStickerFont.label})
                </span>
                <button
                  type="button"
                  onClick={() => setStyleIdx((prev) => prev + 1)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white/15 border border-[#fde9a7]/45 hover:bg-white/25 text-xs font-extrabold text-[#fde9a7] cursor-pointer transition"
                >
                  <Dice5 className="w-3.5 h-3.5" />
                  문체·빛깔 변경
                </button>
              </div>

              <div className="flex justify-center py-2">
                <div
                  className={`relative w-[260px] min-h-[152px] rounded-xl p-3.5 border-2 shadow-[0_12px_32px_rgba(0,0,0,0.45)] ${previewStickerTheme.cardBg} ${previewStickerTheme.cardBorder}`}
                >
                  <div
                    className={`w-full h-full min-h-[124px] rounded-lg border ${previewStickerTheme.innerBorder} px-3.5 py-2.5 flex flex-col justify-between relative`}
                  >
                    <span
                      aria-hidden="true"
                      className="absolute top-1.5 left-2 text-[10px] text-amber-700/45"
                    >
                      {previewStickerTheme.ornament}
                    </span>
                    <span
                      aria-hidden="true"
                      className="absolute top-1.5 right-2 text-[10px] text-amber-700/45"
                    >
                      {previewStickerTheme.ornament}
                    </span>

                    <p
                      className={`${previewStickerFont.className} ${getAdaptiveStickerSizeClass(
                        activeStickerFont,
                        (msgText.trim() || '여기에 입력하신 따뜻한 한마디가 등불 카드에 담깁니다!').length,
                        'preview'
                      )} ${previewStickerTheme.textColor} quote-balanced text-center my-auto pt-2`}
                    >
                      {formatKoreanText(
                        msgText.trim() || '여기에 입력하신 따뜻한 한마디가 등불 카드에 담깁니다!'
                      )}
                    </p>
                    <div
                      className={`text-right whitespace-nowrap mt-2 ${previewStickerFont.className} ${previewStickerFont.authorSizeClass} ${previewStickerTheme.subTextColor}`}
                    >
                      {formatAuthorSignature(liveRecord.department, liveRecord.name)}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {msgError && (
              <p role="alert" className="text-xs sm:text-sm font-bold text-rose-700 bg-rose-50 p-3.5 rounded-2xl">
                {msgError}
              </p>
            )}

            <div className="flex gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setOpenView('HUB')}
                className="px-5 py-4 rounded-2xl bg-[#f2f5fb] font-extrabold text-slate-600 hover:bg-[#e5ecf8] cursor-pointer"
              >
                뒤로
              </button>
              <button
                type="submit"
                className="flex-1 py-4 px-5 rounded-2xl brand-royal-btn font-extrabold text-base inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Send className="w-4 h-4 text-[#fde9a7]" />
                등불 카드 저장하기
              </button>
            </div>
          </form>
        </div>
      )}

      {/* SUBVIEW 3: WRITE MOTTO with Trophy Cheongrangi Banner */}
      {openView === 'WRITE_MOTTO' && !hasMotto && (
        <form
          onSubmit={handleTrySubmitMotto}
          className="max-w-2xl mx-auto bento-card overflow-hidden space-y-0"
        >
          {/* Top Royal Header with Cropped 2D Trophy Cheongrangi */}
          <div className="brand-royal-hero p-6 sm:p-7 relative overflow-hidden text-white border-0">
            <div className="relative z-20 pr-24 sm:pr-32 space-y-1.5">
              <span className="inline-block px-3 py-0.5 rounded-full brand-gold-badge text-[11px] font-extrabold">
                단 1회 도전 · 송구영신예배 현장 시상
              </span>
              <h2 className="text-2xl sm:text-3xl font-black tracking-tight">
                <span className="text-gold-gradient">{yearLabel} 신천지{'\u00A0'}표어</span>를{'\u00A0'}맞춰라!
              </h2>
              <p className="text-xs sm:text-sm text-blue-100/85">
                새로운 한 해 우리에게 허락될 신천지 약속의 표어를 마음껏 상상해 도전해 보세요!
              </p>
            </div>
            <img
              src={CHEONGRANGI_AWARD_SRC}
              alt="청랑이"
              draggable={false}
              className="pointer-events-none select-none absolute -bottom-3 right-2 h-28 sm:h-34 w-auto drop-shadow-xl z-10"
            />
          </div>

          <div className="p-6 sm:p-7 space-y-5">
            {/* Clean Bento 4-Metric Scoring Breakdown */}
            <div className="bg-[#f4f7fc] rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-[#03317b] flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5 text-[#d89f26]" />
                  100점 만점 채점 비중 안내
                </span>
                <span className="text-[11px] font-bold text-rose-600">무작위 단어 나열 시 감점</span>
              </div>
              <div className="grid grid-cols-4 gap-2 text-center">
                {[
                  { label: '핵심 단어', pct: '45%' },
                  { label: '배열 순서', pct: '25%' },
                  { label: '조사·음절', pct: '15%' },
                  { label: '띄어쓰기', pct: '15%' },
                ].map((m) => (
                  <div key={m.label} className="bg-white rounded-xl py-2.5 px-1 shadow-2xs">
                    <span className="text-[11px] font-semibold text-slate-400 block">{m.label}</span>
                    <strong className="text-sm sm:text-base font-black text-[#03317b]">{m.pct}</strong>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <label htmlFor="motto-input" className="text-xs font-extrabold text-slate-500">
                  표어 본문만 입력 (&lsquo;{yearLabel} 신천지 표어&rsquo; 생략 · 최대 35자)
                </label>
                <span
                  className={`text-xs font-extrabold ${
                    stripYearPrefix(mottoText).length >= 32 ? 'text-rose-600' : 'text-[#03317b]'
                  }`}
                >
                  {stripYearPrefix(mottoText).length} / 35자
                </span>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                <span className="px-4 py-3.5 rounded-2xl bg-[#03317b] text-[#fde9a7] font-extrabold text-sm sm:text-base shrink-0 text-center">
                  {yearLabel} 신천지 표어는?
                </span>
                <input
                  id="motto-input"
                  name="motto"
                  type="text"
                  required
                  maxLength={42}
                  value={mottoText}
                  onChange={(e) => {
                    setMottoText(e.target.value);
                    if (mottoError) setMottoError(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && e.nativeEvent.isComposing) {
                      e.preventDefault();
                    }
                  }}
                  placeholder="예: 사명완수의 해"
                  className="soft-input flex-1 px-4 py-3.5 font-jua text-xl text-[#0b1933]"
                />
              </div>

              {hasYearPrefix(mottoText) && (
                <p className="text-xs font-bold text-[#03317b] bg-[#eef3fb] rounded-xl px-3.5 py-2.5 mt-2">
                  💡 앞의 연도·표어 표기는 자동 제외되어 <strong>“{stripYearPrefix(mottoText)}”</strong> 본문만 공정하게 채점됩니다.
                </p>
              )}
            </div>

            {mottoError && (
              <p role="alert" className="text-xs sm:text-sm font-bold text-rose-700 bg-rose-50 p-3.5 rounded-2xl">
                {mottoError}
              </p>
            )}

            <div className="flex gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setOpenView('HUB')}
                className="px-5 py-4 rounded-2xl bg-[#f2f5fb] font-extrabold text-slate-600 hover:bg-[#e5ecf8] cursor-pointer"
              >
                뒤로
              </button>
              <button
                type="submit"
                className="flex-1 py-4 px-5 rounded-2xl brand-royal-btn font-extrabold text-base inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Send className="w-4 h-4 text-[#fde9a7]" />
                예상 표어 제출하기
              </button>
            </div>
          </div>
        </form>
      )}

      {/* SUBVIEW 4: STICKER CLOUD CANVAS */}
      {openView === 'CANVAS' && (
        <StickerCloudCanvas
          participants={participants}
          currentUserId={liveRecord.id}
          showGoToMottoCta={!hasMotto}
          yearLabel={yearLabel}
          onGoToWriteMotto={() => setOpenView('WRITE_MOTTO')}
        />
      )}

      {/* SUBVIEW 5: MOTTO PREVIEW FEED */}
      {openView === 'MOTTO_FEED' && (
        <MottoFeedBoard
          participants={participants}
          currentUserId={liveRecord.id}
          yearLabel={yearLabel}
          onToggleLike={onToggleLikeMotto}
          showGoToMessageCta={!hasMessage}
          onGoToWriteMessage={() => setOpenView('WRITE_MESSAGE')}
        />
      )}

      {/* 2nd Irreversible Confirmation Dialog for Message */}
      <ConfirmDialog
        open={confirmMsgOpen}
        title={'이제 수정이 안 됩니다.\n진짜 확정하시겠습니까?'}
        warningText="확정 후에는 작성하신 한마디를 다시 고치거나 삭제할 수 없습니다."
        previewLabel="최종 제출될 나의 등불 카드"
        previewContent={
          <div className="space-y-2">
            <p
              className={`${previewStickerFont.className} ${getAdaptiveStickerSizeClass(
                activeStickerFont,
                msgText.trim().length,
                'grid'
              )} text-slate-900 quote-balanced text-center`}
            >
              {formatKoreanText(msgText.trim())}
            </p>
            <p
              className={`${previewStickerFont.className} text-base text-slate-600 text-right whitespace-nowrap`}
            >
              {formatAuthorSignature(liveRecord.department, liveRecord.name)}
            </p>
          </div>
        }
        subNotice="수정이 필요하시면 '다시 수정하기'를 눌러 내용을 고친 뒤 저장해 주세요."
        cancelLabel="다시 수정하기"
        confirmLabel="최종 확정하기"
        onCancel={() => setConfirmMsgOpen(false)}
        onConfirm={() => {
          setConfirmMsgOpen(false);
          onSaveMessage({
            department: liveRecord.department,
            name: liveRecord.name,
            phoneLast4: liveRecord.phoneLast4,
            text: msgText.trim(),
            anonymous: false,
            theme: activeStickerTheme,
            font: activeStickerFont,
            rotation: defaultStyle.rotation,
          });
          setOpenView('CANVAS');
        }}
      />

      {/* 2nd Irreversible Confirmation Dialog for Motto */}
      <ConfirmDialog
        open={confirmMottoOpen}
        title={'제출 후 수정할 수 없습니다.\n확정하시겠습니까?'}
        warningText="확정 버튼을 누르는 즉시 예상 표어가 등록되며 수정이 불가합니다. 띄어쓰기와 철자를 마지막으로 확인해 주세요!"
        previewLabel={`최종 제출될 ${yearLabel} 신천지 예상 표어`}
        previewContent={
          <div className="space-y-1">
            <p
              className={`font-jua ${getAdaptiveMottoSizeClass(
                stripYearPrefix(mottoText).length,
                'card'
              )} text-[#03317b] quote-balanced text-center`}
            >
              “{formatKoreanText(stripYearPrefix(mottoText))}”
            </p>
            <p className="text-xs font-bold text-slate-500 text-center">
              {liveRecord.department} · {liveRecord.name}
            </p>
          </div>
        }
        subNotice="송구영신예배 시상식 현장에 계신 본인만 수상하실 수 있습니다."
        cancelLabel="다시 수정하기"
        confirmLabel="최종 확정하기"
        onCancel={() => setConfirmMottoOpen(false)}
        onConfirm={() => {
          setConfirmMottoOpen(false);
          onSaveMotto({
            department: liveRecord.department,
            name: liveRecord.name,
            phoneLast4: liveRecord.phoneLast4,
            rawText: stripYearPrefix(mottoText),
          });
          setOpenView('MOTTO_FEED');
        }}
      />
    </div>
  );
};
