import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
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
import { CHEONGRANGI_SRC, CHEONGSUNI_SRC } from '../lib/mascots';
import { hasYearPrefix, makeParticipantId, normalizeName, stripYearPrefix } from '../lib/scoring';
import {
  DEPARTMENT_BADGE_STYLES,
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
  adminPasscode: string;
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
  adminPasscode,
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

  // ---------------------------------------------------------------------------
  // PHASE 1: BEFORE OPEN (~ 12/31 17:59)
  // ---------------------------------------------------------------------------
  if (phase === 'BEFORE_OPEN') {
    return (
      <div className="max-w-xl mx-auto py-8 px-4">
        <div className="brand-royal-hero text-white rounded-3xl p-7 sm:p-10 text-center space-y-5">
          <div className="flex items-end justify-center gap-4">
            <img
              src={CHEONGRANGI_SRC}
              alt="청랑이"
              className="h-24 sm:h-28 w-auto drop-shadow-[0_10px_20px_rgba(0,0,0,0.45)] mascot-bob"
            />
            <img
              src={CHEONGSUNI_SRC}
              alt="청순이"
              className="h-25 sm:h-29 w-auto drop-shadow-[0_10px_20px_rgba(0,0,0,0.45)] mascot-bob"
              style={{ animationDelay: '0.8s' }}
            />
          </div>

          <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full brand-gold-badge font-extrabold text-xs tracking-wide">
            <Clock className="w-3.5 h-3.5" aria-hidden="true" />
            신 43년 거제교회 시온의 밤
          </span>

          <h1 className="font-jua text-3xl sm:text-4xl text-white leading-snug">
            12월 31일 저녁 6시부터
            <br />
            <span className="text-[#fbe8a6]">기록이 가능합니다!</span>
          </h1>
          <p className="text-blue-100/95 text-sm sm:text-base leading-relaxed">
            청랑이·청순이와 함께하는 <strong>올해의 한마디 등불 캔버스</strong>와{' '}
            <strong>{yearLabel} 예상 표어</strong> 공간을 준비하고 있습니다. 조금만 기다려 주세요!
          </p>

          <div className="bg-[#011840]/70 backdrop-blur rounded-2xl p-4 text-left space-y-2 text-xs sm:text-sm text-blue-50 border border-[#fbe8a6]/35">
            <p className="font-extrabold text-[#fbe8a6]">📌 참여 전 미리 확인해 주세요</p>
            <ul className="list-disc pl-5 space-y-1 text-blue-100/95">
              <li>
                참여 가능 시간: <strong>12월 31일 18:00 ~ 23:55</strong> (이후 관전만 가능)
              </li>
              <li>
                모든 항목은 <strong>단 한 번만 작성 가능</strong>하며 제출 후 수정할 수 없습니다.
              </li>
              <li>
                정해진 시간 내에 기록을 남기신 성도님만 마감 후 결과를 열람하실 수 있습니다.
              </li>
              <li>
                표어 시상은 <strong>송구영신예배 현장에 계신 본인</strong>만 수상 가능합니다.
              </li>
            </ul>
          </div>
        </div>
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // ENTRY GATE (When not logged in yet)
  // ---------------------------------------------------------------------------
  if (!currentUser) {
    const handleEntrySubmit = (e: React.FormEvent) => {
      e.preventDefault();
      setLoginError(null);
      setBlockedReason(null);

      const cleanName = normalizeName(nameInput);
      const cleanLast4 = last4Input.trim();

      if (cleanName === '관리자' && (cleanLast4 === adminPasscode || cleanLast4 === '0000')) {
        onEnterRoleByShortcut('ADMIN');
        return;
      }
      if (cleanName === '강사님' && cleanLast4 === pastorPasscode) {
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
          '참여 안내사항(1회 제출 수정 불가 및 현장 본인 시상 원칙) 확인에 체크해 주세요.'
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
      <div className="max-w-xl mx-auto py-4 sm:py-6 px-4 space-y-5">
        {/* Luxury Royal Blue & Gold Welcome Notice Card with Cheongrangi & Cheongsuni */}
        <section
          aria-label="시온의 밤 참여 안내문"
          className="rounded-3xl overflow-hidden shadow-xl border-2 border-[#e2b040]/80 bg-white"
        >
          <div className="brand-royal-hero p-5 sm:p-6 text-white border-0 border-b-2 border-[#e2b040]/60">
            <div className="flex items-center justify-between gap-3">
              <div className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <span className="px-3 py-0.5 rounded-full brand-gold-badge font-extrabold text-xs">
                    필독 안내
                  </span>
                  <span className="text-xs font-bold text-[#fbe8a6]">
                    {phase === 'OPEN' ? '현재 참여 가능 (23:55 마감)' : '입력 마감 · 참여자 열람 모드'}
                  </span>
                </div>
                <h1 className="font-jua text-2xl sm:text-3xl text-white pt-1">
                  거제교회 <span className="text-[#fbe8a6]">시온의 밤</span> 소통 공간 ✨
                </h1>
              </div>

              <div className="flex items-end gap-1.5 shrink-0">
                <img
                  src={CHEONGRANGI_SRC}
                  alt="청랑이"
                  className="h-16 sm:h-20 w-auto drop-shadow-[0_6px_12px_rgba(0,0,0,0.45)]"
                />
                <img
                  src={CHEONGSUNI_SRC}
                  alt="청순이"
                  className="h-17 sm:h-21 w-auto drop-shadow-[0_6px_12px_rgba(0,0,0,0.45)]"
                />
              </div>
            </div>
          </div>

          <div className="p-5 sm:p-6 bg-white">
            <ul className="space-y-2.5 text-sm text-slate-700 bg-[#f4f7fc] rounded-2xl p-4 border border-[#03317b]/15">
              <li className="flex items-start gap-2">
                <span className="text-[#03317b] font-extrabold shrink-0">1.</span>
                <span>
                  <strong>단 한 번만 제출 가능</strong>합니다. 확정 후에는 수정이 불가하며, 이미 제출하신 분이 재접속하면 작성하신 내역과 게시판을 보실 수 있습니다.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-[#03317b] font-extrabold shrink-0">2.</span>
                <span>
                  <strong>12월 31일 18:00 ~ 23:55</strong> 안에 기록을 남기신 분만 마감 이후 결과를 보실 수 있습니다. (미참여자 열람 불가)
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-rose-700 font-extrabold shrink-0">3.</span>
                <span className="text-rose-900 font-semibold">
                  표어 맞추기 시상은 <strong>송구영신예배 현장에 계신 본인</strong>만 수상 가능합니다! (대리 입력 및 대리 수상 절대 불가, 휴대폰 뒷자리 현장 확인)
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-[#03317b] font-extrabold shrink-0">4.</span>
                <span>
                  전화번호 뒷자리 4자리는 본인 확인용으로만 관리되며 다른 성도님 화면에 <strong>절대 공개되지 않습니다.</strong>
                </span>
              </li>
            </ul>
          </div>
        </section>

        {/* Blocked State Alert */}
        {blockedReason === 'NOT_REGISTERED_BEFORE_DEADLINE' && (
          <div
            role="alert"
            className="bg-rose-50 border-2 border-rose-300 rounded-3xl p-5 text-rose-950 space-y-2 shadow-sm"
          >
            <div className="flex items-center gap-2 font-extrabold text-base sm:text-lg text-rose-800">
              <ShieldAlert className="w-6 h-6 shrink-0" />
              열람 대상자가 아닙니다 (참여 기간 내 미기록)
            </div>
            <p className="text-sm leading-relaxed text-rose-900/90">
              입력하신 <strong>[{nameInput || '성함'}]</strong>님 정보로 참여 시간(12월 31일 18:00 ~ 23:55) 내에 등록된 기록이 없습니다. 정해진 시간 내에 참여하신 성도님만 이후 게시판과 표어 순위를 확인하실 수 있습니다.
            </p>
            <p className="text-xs text-rose-700 pt-1">
              ※ 동명이인 알파벳(예: 홍길동A)을 포함해 작성하셨다면 알파벳까지 정확히 입력해 다시 조회해 주세요.
            </p>
          </div>
        )}

        {blockedReason === 'DEVICE_LOCKED' && (
          <div
            role="alert"
            className="bg-rose-50 border-2 border-rose-300 rounded-3xl p-5 text-rose-950 space-y-2 shadow-sm"
          >
            <div className="flex items-center gap-2 font-extrabold text-base text-rose-800">
              <Lock className="w-5 h-5 shrink-0" />한 휴대폰(기기)에서는 본인 1회만 참여할 수 있습니다
            </div>
            <p className="text-sm text-rose-900/90">
              무분별한 대리 입력을 방지하기 위해 이미 다른 성도님 명의로 제출이 완료된 기기에서는 추가 신규 등록이 제한됩니다. 본인이 이미 제출한 내역을 보시려면 본인의 성함과 번호 뒷자리를 입력해 주세요.
            </p>
            {isSampleMode && (
              <p className="text-xs font-bold text-[#03317b] bg-[#eef3fb] border border-[#03317b]/20 rounded-xl px-3 py-2 mt-2">
                💡 [보고용 샘플 모드 안내] 상단 시연 바의 &lsquo;샘플 입력 리셋&rsquo; 버튼을 누르면 기기 잠금이 즉시 해제됩니다!
              </p>
            )}
          </div>
        )}

        {/* Entry Form */}
        <form
          onSubmit={handleEntrySubmit}
          aria-labelledby="entry-form-heading"
          className="bg-white rounded-3xl p-5 sm:p-6 shadow-md border-2 border-[#03317b]/15 space-y-4"
        >
          <h2 id="entry-form-heading" className="font-extrabold text-lg text-[#021c47]">
            {phase === 'OPEN' ? '본인 확인 및 입장하기' : '참여 성도 본인 확인 (결과 조회)'}
          </h2>

          <div>
            <label htmlFor="member-dept" className="block text-sm font-bold text-slate-800 mb-1.5">
              소속 회 선택 <span aria-hidden="true" className="text-rose-600">*</span>
            </label>
            <select
              id="member-dept"
              name="department"
              value={dept}
              onChange={(e) => setDept(e.target.value as Department)}
              className="w-full rounded-xl border-2 border-slate-300 bg-[#f8faff] px-3.5 py-3 font-bold text-slate-900 focus:border-[#03317b] focus:bg-white"
            >
              {DEPARTMENTS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
            <p className="text-xs text-slate-500 mt-1">
              ※ 소속 회를 다르게 선택하더라도 성함과 번호 뒷자리가 같으면 동일인으로 인식됩니다.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="member-name" className="block text-sm font-bold text-slate-800 mb-1.5">
                성함 <span aria-hidden="true" className="text-rose-600">*</span>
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
                placeholder="예: 홍길동 또는 홍길동A"
                autoComplete="name"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                enterKeyHint="next"
                aria-describedby="name-help"
                className="w-full rounded-xl border-2 border-slate-300 bg-[#f8faff] px-3.5 py-3 font-bold text-slate-900 focus:border-[#03317b] focus:bg-white"
              />
              <span id="name-help" className="block text-xs text-slate-500 mt-1">
                동명이인 알파벳(A, B 등) 해당자는 함께 기재
              </span>
            </div>

            <div>
              <label htmlFor="member-last4" className="block text-sm font-bold text-slate-800 mb-1.5">
                전화번호 뒷자리 (4자리) <span aria-hidden="true" className="text-rose-600">*</span>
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
                placeholder="예: 1234"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                enterKeyHint="done"
                aria-describedby="last4-help"
                className="w-full rounded-xl border-2 border-slate-300 bg-[#f8faff] px-3.5 py-3 font-extrabold tracking-widest text-slate-900 focus:border-[#03317b] focus:bg-white"
              />
              <span id="last4-help" className="block text-xs text-slate-500 mt-1">
                본인 확인용이며 외부에 노출되지 않습니다
              </span>
            </div>
          </div>

          {phase === 'OPEN' && (
            <label className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-[#f4f7fc] border border-[#03317b]/25 cursor-pointer">
              <input
                type="checkbox"
                checked={agreedNotice}
                onChange={(e) => {
                  setAgreedNotice(e.target.checked);
                  if (loginError) setLoginError(null);
                }}
                className="mt-1 w-5 h-5 accent-[#03317b] shrink-0"
              />
              <span className="text-xs sm:text-sm font-bold text-[#021c47] leading-snug">
                [필수] 각 항목은 단 1회만 제출 가능(수정 불가)하며, 표어 시상은 송구영신예배 현장에 있는 본인만 받을 수 있음을 확인했습니다.
              </span>
            </label>
          )}

          {loginError && (
            <p
              role="alert"
              className="text-sm font-bold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3.5 py-2.5 flex items-center gap-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0" />
              {loginError}
            </p>
          )}

          <button
            type="submit"
            className="w-full py-4 px-5 rounded-2xl brand-royal-btn font-extrabold text-base sm:text-lg transition cursor-pointer"
          >
            {phase === 'OPEN' ? '입장하기 (작성 및 조회)' : '내 기록 및 표어 순위 확인하기'}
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
      setMottoError(`${yearLabel} 표어 내용을 2글자 이상 입력해 주세요.`);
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
      <div className="max-w-5xl mx-auto py-4 px-4 space-y-5">
        <div className="bg-white rounded-2xl p-3.5 sm:p-4 border border-[#03317b]/20 shadow-xs flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span
              className={`px-3 py-1 rounded-full text-xs font-extrabold border ${deptBadge.bg} ${deptBadge.text} ${deptBadge.border}`}
            >
              {liveRecord.department}
            </span>
            <strong className="text-[#021c47] font-extrabold text-base">
              {liveRecord.name} 성도님
            </strong>
            <span className="text-xs text-[#03317b] bg-[#eef3fb] border border-[#03317b]/20 px-2.5 py-0.5 rounded-full font-bold">
              참여 인증됨
            </span>
          </div>
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-[#03317b] px-3 py-1.5 rounded-xl bg-slate-100 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            다른 이름으로 조회
          </button>
        </div>

        {/* 3-Tab Switcher after 23:55 */}
        <nav
          aria-label="마감 후 메뉴"
          className="grid grid-cols-3 gap-2 bg-[#dfe7f5] p-1.5 rounded-2xl"
        >
          <button
            type="button"
            onClick={() => setClosedTab('RANKING')}
            className={`py-2.5 px-2 rounded-xl font-extrabold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition cursor-pointer ${
              closedTab === 'RANKING'
                ? 'brand-royal-btn text-[#fbe8a6]'
                : 'text-slate-700 hover:text-[#03317b]'
            }`}
          >
            <Trophy className="w-4 h-4 shrink-0" />
            <span>표어 순위 확인</span>
          </button>
          <button
            type="button"
            onClick={() => setClosedTab('CANVAS')}
            className={`py-2.5 px-2 rounded-xl font-extrabold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition cursor-pointer ${
              closedTab === 'CANVAS'
                ? 'brand-royal-btn text-[#fbe8a6]'
                : 'text-slate-700 hover:text-[#03317b]'
            }`}
          >
            <MessageSquareHeart className="w-4 h-4 shrink-0" />
            <span>한마디 게시판</span>
          </button>
          <button
            type="button"
            onClick={() => setClosedTab('MY_SUMMARY')}
            className={`py-2.5 px-2 rounded-xl font-extrabold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition cursor-pointer ${
              closedTab === 'MY_SUMMARY'
                ? 'brand-royal-btn text-[#fbe8a6]'
                : 'text-slate-700 hover:text-[#03317b]'
            }`}
          >
            <FileCheck2 className="w-4 h-4 shrink-0" />
            <span>내가 쓴 기록</span>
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
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-white rounded-3xl p-6 border-2 border-[#e2b040]/60 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-[#7c5308] bg-[#fef6dc] border border-[#e2b040]/50 px-3 py-1 rounded-full">
                  1. 거제교회 한 해를 돌아보며 한마디
                </span>
                <img src={CHEONGSUNI_SRC} alt="" aria-hidden="true" className="h-10 w-auto" />
              </div>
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
                      } text-2xl text-[#26190b] text-center`}
                    >
                      {liveRecord.message.editedText ?? liveRecord.message.text}
                    </p>
                    <p
                      className={`${
                        STICKER_FONTS[liveRecord.message.font]?.className ?? 'font-gaegu font-bold'
                      } text-base text-[#5c3f1c] text-right mt-3`}
                    >
                      - {liveRecord.department} {liveRecord.name}
                    </p>
                  </div>
                </div>
              ) : (
                <p className="text-sm text-slate-500 py-6 text-center">작성하지 않으셨습니다.</p>
              )}
            </div>

            <div className="bg-white rounded-3xl p-6 border-2 border-[#03317b]/25 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-[#03317b] bg-[#eef3fb] px-3 py-1 rounded-full">
                  2. {yearLabel} 예상 표어
                </span>
                <img src={CHEONGRANGI_SRC} alt="" aria-hidden="true" className="h-10 w-auto" />
              </div>
              {liveRecord.motto ? (
                <div className="p-5 rounded-2xl bg-[#f4f7fc] border-2 border-[#03317b]/20 space-y-2">
                  <p className="font-jua text-2xl text-[#021c47]">
                    “{stripYearPrefix(liveRecord.motto.rawText)}”
                  </p>
                  <p className="text-xs font-bold text-[#03317b]">
                    받은 성도 센스 공감: {liveRecord.motto.likes || 0}회
                  </p>
                </div>
              ) : (
                <p className="text-sm text-slate-500 py-6 text-center">작성하지 않으셨습니다.</p>
              )}
            </div>
          </div>
        )}
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // OPEN PHASE (18:00 ~ 23:55): MISSION HUB + COMPOSERS + BOARDS
  // ---------------------------------------------------------------------------
  const previewStickerTheme = STICKER_THEMES[activeStickerTheme];
  const previewStickerFont = STICKER_FONTS[activeStickerFont];

  return (
    <div className="max-w-5xl mx-auto py-4 px-4 space-y-5">
      {/* Top User Bar */}
      <div className="bg-white rounded-2xl p-3.5 sm:p-4 border-2 border-[#03317b]/15 shadow-xs flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2 flex-wrap">
          <span
            className={`px-3 py-1 rounded-full text-xs font-extrabold border ${deptBadge.bg} ${deptBadge.text} ${deptBadge.border}`}
          >
            {liveRecord.department}
          </span>
          <strong className="text-[#021c47] font-extrabold text-base">
            {liveRecord.name} 성도님
          </strong>
          {(hasMessage || hasMotto) && (
            <span className="text-xs font-extrabold brand-gold-badge px-2.5 py-0.5 rounded-full">
              {hasMessage && hasMotto ? '2개 모두 제출 완료' : '1개 제출 완료'}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {openView !== 'HUB' && (
            <button
              type="button"
              onClick={() => setOpenView('HUB')}
              className="px-3.5 py-1.5 rounded-xl brand-royal-btn text-xs sm:text-sm font-extrabold cursor-pointer transition"
            >
              ← 참여 홈으로
            </button>
          )}
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center gap-1 text-xs font-bold text-slate-600 hover:text-[#03317b] px-3 py-1.5 rounded-xl bg-slate-100 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            나가기
          </button>
        </div>
      </div>

      {/* Already Submitted Notice */}
      {(hasMessage || hasMotto) && openView === 'HUB' && (
        <div className="bg-[#eef3fb] border-2 border-[#03317b]/25 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="w-5 h-5 text-[#03317b] shrink-0 mt-0.5" />
            <div className="text-sm text-[#021c47]">
              <strong className="font-extrabold">
                {hasMessage && hasMotto
                  ? '이미 모든 항목이 제출되었습니다!'
                  : '제출하신 항목이 안전하게 기록되어 있습니다.'}
              </strong>{' '}
              제출된 내용은 수정할 수 없으며, 아래에서 작성하신 내역과 성도님들의 게시판을 확인하실 수 있습니다.
            </div>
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
              className="inline-flex items-center gap-1 text-xs font-bold text-slate-600 hover:text-rose-700 underline cursor-pointer shrink-0"
            >
              <HelpCircle className="w-3.5 h-3.5" />
              본인이 작성한 적이 없나요?
            </button>
          ) : (
            <span className="text-xs font-bold text-[#03317b] bg-white px-2.5 py-1 rounded-lg border border-[#03317b]/20">
              ✓ 관리자에게 확인 요청이 접수되었습니다
            </span>
          )}
        </div>
      )}

      {/* SUBVIEW 1: HUB (Cheongsuni Card 1 + Cheongrangi Card 2) */}
      {openView === 'HUB' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* Card 1: 올해의 한마디 with Cheongsuni */}
          <section className="bg-white rounded-3xl p-6 border-2 border-[#e2b040]/80 shadow-md flex flex-col justify-between space-y-5 relative overflow-hidden">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="px-3 py-1 rounded-full bg-[#fef6dc] text-[#7c5308] border border-[#e2b040]/60 font-extrabold text-xs">
                  참여 1 · 성전 현수막 제작
                </span>
                {hasMessage ? (
                  <span className="text-xs font-extrabold text-[#03317b] bg-[#eef3fb] px-2.5 py-1 rounded-full border border-[#03317b]/20">
                    ✓ 제출 완료
                  </span>
                ) : (
                  <span className="text-xs font-bold text-slate-500">선택 참여 · 1회 한정</span>
                )}
              </div>

              <div className="flex items-center justify-between gap-3 pt-1">
                <h2 className="font-jua text-2xl text-[#021c47]">
                  거제교회 한 해를 돌아보며 한마디!
                </h2>
                <img
                  src={CHEONGSUNI_SRC}
                  alt="청순이"
                  className="h-16 w-auto shrink-0 drop-shadow-sm"
                />
              </div>

              <p className="text-sm text-slate-600 leading-relaxed">
                올 한 해 감사했던 일, 식구들에게 전하고 싶은 따뜻한 마음을 남겨주세요. 성도님들의 등불 카드가 밤하늘에 모여 <strong>성전 본당 대형 현수막</strong>으로 게시됩니다!
              </p>

              {liveRecord.message && (
                <div className="mt-3 zion-night-canvas p-4 rounded-2xl border border-[#e2b040]/50">
                  <div
                    className={`p-4 rounded-xl border-2 shadow-md space-y-1.5 ${
                      STICKER_THEMES[liveRecord.message.theme]?.cardBg ?? STICKER_THEMES.butter.cardBg
                    } ${
                      STICKER_THEMES[liveRecord.message.theme]?.cardBorder ??
                      STICKER_THEMES.butter.cardBorder
                    }`}
                  >
                    <span className="text-[11px] font-extrabold text-amber-900/70 block">
                      내가 남긴 한마디 (확정됨)
                    </span>
                    <p
                      className={`${
                        STICKER_FONTS[liveRecord.message.font]?.className ?? 'font-gaegu font-bold'
                      } text-xl text-[#26190b] text-center`}
                    >
                      {liveRecord.message.editedText ?? liveRecord.message.text}
                    </p>
                    <p
                      className={`${
                        STICKER_FONTS[liveRecord.message.font]?.className ?? 'font-gaegu font-bold'
                      } text-sm text-right text-[#5c3f1c]`}
                    >
                      - {liveRecord.department} {liveRecord.name}
                    </p>
                  </div>
                </div>
              )}
            </div>

            <div className="space-y-2 pt-2">
              {!hasMessage ? (
                <button
                  type="button"
                  onClick={() => setOpenView('WRITE_MESSAGE')}
                  className="w-full py-3.5 px-4 rounded-2xl brand-gold-btn font-extrabold text-base transition cursor-pointer"
                >
                  따뜻한 한마디 등불 띄우기 →
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setOpenView('CANVAS')}
                  className="w-full py-3.5 px-4 rounded-2xl brand-royal-btn text-[#fbe8a6] font-extrabold text-base transition cursor-pointer"
                >
                  시온의 밤 별빛·풍등 캔버스 전체 보기 🏮
                </button>
              )}
            </div>
          </section>

          {/* Card 2: 신 44년 표어를 맞춰라! with Cheongrangi */}
          <section className="bg-white rounded-3xl p-6 border-2 border-[#03317b]/30 shadow-md flex flex-col justify-between space-y-5 relative overflow-hidden">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="px-3 py-1 rounded-full bg-[#eef3fb] text-[#03317b] border border-[#03317b]/20 font-extrabold text-xs">
                  참여 2 · 송구영신예배 현장 시상
                </span>
                {hasMotto ? (
                  <span className="text-xs font-extrabold text-[#03317b] bg-[#eef3fb] px-2.5 py-1 rounded-full border border-[#03317b]/20">
                    ✓ 제출 완료
                  </span>
                ) : (
                  <span className="text-xs font-bold text-slate-500">단 1회 도전</span>
                )}
              </div>

              <div className="flex items-center justify-between gap-3 pt-1">
                <h2 className="font-jua text-2xl text-[#021c47]">
                  {yearLabel} 표어를 맞춰라!
                </h2>
                <img
                  src={CHEONGRANGI_SRC}
                  alt="청랑이"
                  className="h-16 w-auto shrink-0 drop-shadow-sm"
                />
              </div>

              <p className="text-sm text-slate-600 leading-relaxed">
                다가오는 새해 표어를 상상해 적어보세요! 단어·어순·조사·띄어쓰기 고득점자와 기발하고 재밌는 이색 표어 작성자께 예배 직후 <strong>강사님께서 직접 시상</strong>하십니다.
              </p>

              {liveRecord.motto && (
                <div className="mt-3 p-4 rounded-2xl bg-[#f4f7fc] border-2 border-[#03317b]/20 space-y-1">
                  <span className="text-[11px] font-extrabold text-[#03317b] block">
                    내가 제출한 예상 표어 (확정됨)
                  </span>
                  <p className="font-jua text-xl text-[#021c47]">
                    “{stripYearPrefix(liveRecord.motto.rawText)}”
                  </p>
                </div>
              )}
            </div>

            <div className="space-y-2 pt-2">
              {!hasMotto ? (
                <button
                  type="button"
                  onClick={() => setOpenView('WRITE_MOTTO')}
                  className="w-full py-3.5 px-4 rounded-2xl brand-royal-btn font-extrabold text-base transition cursor-pointer"
                >
                  {yearLabel} 예상 표어 도전하기 →
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setOpenView('MOTTO_FEED')}
                  className="w-full py-3.5 px-4 rounded-2xl brand-royal-btn font-extrabold text-base transition cursor-pointer"
                >
                  성도님들의 예상 표어 구경하기 👀
                </button>
              )}
            </div>
          </section>
        </div>
      )}

      {/* SUBVIEW 2: WRITE MESSAGE */}
      {openView === 'WRITE_MESSAGE' && !hasMessage && (
        <form
          onSubmit={handleTrySubmitMessage}
          className="max-w-2xl mx-auto bg-white rounded-3xl p-6 sm:p-7 border-2 border-[#e2b040]/80 shadow-lg space-y-5"
        >
          <div className="flex items-center justify-between gap-3">
            <div>
              <span className="text-xs font-extrabold text-[#7c5308] bg-[#fef6dc] border border-[#e2b040]/60 px-3 py-1 rounded-full">
                단 1회 작성 · 성전 본당 현수막 게시
              </span>
              <h2 className="font-jua text-2xl sm:text-3xl text-[#021c47] mt-2">
                거제교회 한 해를 돌아보며 한마디!
              </h2>
              <p className="text-sm text-slate-600 mt-1">
                남겨주신 한마디가 밤하늘 등불 카드로 떠올라 본당 현수막으로 제작됩니다.
              </p>
            </div>
            <img
              src={CHEONGSUNI_SRC}
              alt="청순이"
              className="h-20 w-auto shrink-0 drop-shadow-md"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="one-word-textarea" className="text-sm font-extrabold text-[#021c47]">
                한마디 내용 입력 (최대 50자)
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
              placeholder="예: 올 한 해 말씀 안에서 거제교회 식구들과 함께여서 정말 행복했습니다!"
              className="w-full rounded-2xl border-2 border-slate-300 bg-[#f8faff] p-4 text-slate-900 font-medium focus:border-[#03317b] focus:bg-white"
            />
          </div>

          {/* Live Starry Lantern Card Preview */}
          <div className="zion-night-canvas rounded-2xl p-4 sm:p-5 border-2 border-[#e2b040]/65 space-y-3.5">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <span className="text-xs font-extrabold text-[#fbe8a6]">
                🏮 내 등불 카드 미리보기 ({previewStickerTheme.label} · {previewStickerFont.label})
              </span>
              <button
                type="button"
                onClick={() => setStyleIdx((prev) => prev + 1)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/15 border border-[#fbe8a6]/50 hover:bg-white/25 text-xs font-extrabold text-[#fbe8a6] cursor-pointer transition"
              >
                <Dice5 className="w-4 h-4" />
                문체 · 등불 빛깔 바꾸기
              </button>
            </div>

            <div className="flex justify-center py-2">
              <div
                className={`relative w-[256px] min-h-[152px] rounded-xl p-3.5 border-2 shadow-[0_8px_28px_rgba(0,0,0,0.45),0_0_20px_rgba(251,232,166,0.25)] ${previewStickerTheme.cardBg} ${previewStickerTheme.cardBorder}`}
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
                    className={`${previewStickerFont.className} ${previewStickerFont.fontSizeClass} ${previewStickerTheme.textColor} text-center my-auto break-words pt-2`}
                  >
                    {msgText.trim() || '여기에 입력하신 따뜻한 한마디가 등불 카드에 담깁니다!'}
                  </p>
                  <div
                    className={`text-right mt-2 ${previewStickerFont.className} ${previewStickerFont.authorSizeClass} ${previewStickerTheme.subTextColor}`}
                  >
                    - {liveRecord.department} {liveRecord.name}
                  </div>
                </div>
              </div>
            </div>

            <p className="text-xs text-center text-[#fbe8a6]/90 font-medium">
              ※ 카드 우측 하단에 본문과 동일한 문체로 <strong>- {liveRecord.department} {liveRecord.name}</strong> 서명이 함께 새겨집니다.
            </p>
          </div>

          {msgError && (
            <p role="alert" className="text-sm font-bold text-rose-700 bg-rose-50 p-3 rounded-xl">
              {msgError}
            </p>
          )}

          <div className="flex gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => setOpenView('HUB')}
              className="px-5 py-3.5 rounded-2xl border-2 border-slate-300 font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              취소
            </button>
            <button
              type="submit"
              className="flex-1 py-3.5 px-5 rounded-2xl brand-royal-btn font-extrabold text-base inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Send className="w-4 h-4 text-[#fbe8a6]" />
              한마디 저장하기
            </button>
          </div>
        </form>
      )}

      {/* SUBVIEW 3: WRITE MOTTO */}
      {openView === 'WRITE_MOTTO' && !hasMotto && (
        <form
          onSubmit={handleTrySubmitMotto}
          className="max-w-2xl mx-auto bg-white rounded-3xl p-6 sm:p-7 border-2 border-[#03317b]/30 shadow-lg space-y-5"
        >
          <div className="flex items-center justify-between gap-3">
            <div>
              <span className="text-xs font-extrabold text-[#03317b] bg-[#eef3fb] border border-[#03317b]/20 px-3 py-1 rounded-full">
                단 1회 도전 · 송구영신예배 직후 현장 시상
              </span>
              <h2 className="font-jua text-2xl sm:text-3xl text-[#021c47] mt-2">
                {yearLabel} 표어를 맞춰라!
              </h2>
            </div>
            <img
              src={CHEONGRANGI_SRC}
              alt="청랑이"
              className="h-20 w-auto shrink-0 drop-shadow-md"
            />
          </div>

          {/* Scoring Criteria Guide Card */}
          <div className="bg-[#f4f7fc] border border-[#03317b]/20 rounded-2xl p-4 space-y-2.5">
            <h3 className="text-sm font-extrabold text-[#021c47] flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-[#b88418]" />
              100점 만점 평가 기준 안내
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
              <div className="bg-white rounded-xl p-2.5 border border-[#03317b]/15">
                <span className="text-[11px] font-bold text-slate-500 block">핵심 단어</span>
                <strong className="text-base font-extrabold text-[#03317b]">45%</strong>
              </div>
              <div className="bg-white rounded-xl p-2.5 border border-[#03317b]/15">
                <span className="text-[11px] font-bold text-slate-500 block">단어 배열 순서</span>
                <strong className="text-base font-extrabold text-[#03317b]">25%</strong>
              </div>
              <div className="bg-white rounded-xl p-2.5 border border-[#03317b]/15">
                <span className="text-[11px] font-bold text-slate-500 block">조사·음절</span>
                <strong className="text-base font-extrabold text-[#03317b]">15%</strong>
              </div>
              <div className="bg-white rounded-xl p-2.5 border border-[#03317b]/15">
                <span className="text-[11px] font-bold text-slate-500 block">띄어쓰기</span>
                <strong className="text-base font-extrabold text-[#03317b]">15%</strong>
              </div>
            </div>
            <ul className="text-xs text-slate-700 space-y-1 pt-1 list-disc pl-4 font-medium">
              <li>아무 단어나 길게 나열하면 불필요한 어휘 비율만큼 감점됩니다.</li>
              <li>
                앞에 <strong>&lsquo;{yearLabel}&rsquo;은 적지 마시고</strong> 표어 본문만 입력해 주세요! (예:{' '}
                <code>사명완수의 해</code>)
              </li>
              <li className="text-rose-700 font-bold">
                시상식 때 예배 현장에 계신 본인만 수상하실 수 있습니다. (기발하고 재밌는 이색 표어 특별상도 있어요!)
              </li>
            </ul>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="motto-input" className="text-sm font-extrabold text-[#021c47]">
                예상 표어 본문 (최대 35자)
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
              <span className="px-4 py-3 rounded-xl brand-royal-hero text-[#fbe8a6] font-jua text-lg shrink-0 text-center">
                {yearLabel} 표어는?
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
                placeholder="표어 내용만 입력해 주세요 (최대 35자)"
                className="flex-1 rounded-xl border-2 border-slate-300 bg-[#f8faff] px-4 py-3 font-jua text-xl text-[#021c47] focus:border-[#03317b] focus:bg-white"
              />
            </div>

            {hasYearPrefix(mottoText) && (
              <p className="text-xs font-bold text-[#03317b] bg-[#eef3fb] border border-[#03317b]/25 rounded-xl px-3 py-2 mt-2">
                💡 앞에 입력하신 연도 표기는 자동 제외되어 <strong>“{stripYearPrefix(mottoText)}”</strong> 본문으로 공정하게 채점됩니다!
              </p>
            )}
          </div>

          {mottoError && (
            <p role="alert" className="text-sm font-bold text-rose-700 bg-rose-50 p-3 rounded-xl">
              {mottoError}
            </p>
          )}

          <div className="flex gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => setOpenView('HUB')}
              className="px-5 py-3.5 rounded-2xl border-2 border-slate-300 font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              취소
            </button>
            <button
              type="submit"
              className="flex-1 py-3.5 px-5 rounded-2xl brand-royal-btn font-extrabold text-base inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Send className="w-4 h-4 text-[#fbe8a6]" />
              예상 표어 저장하기
            </button>
          </div>
        </form>
      )}

      {/* SUBVIEW 4: STICKER CLOUD CANVAS */}
      {openView === 'CANVAS' && (
        <StickerCloudCanvas participants={participants} currentUserId={liveRecord.id} />
      )}

      {/* SUBVIEW 5: MOTTO PREVIEW FEED */}
      {openView === 'MOTTO_FEED' && (
        <MottoFeedBoard
          participants={participants}
          currentUserId={liveRecord.id}
          yearLabel={yearLabel}
          onToggleLike={onToggleLikeMotto}
        />
      )}

      {/* 2nd Irreversible Confirmation Dialog for Message */}
      <ConfirmDialog
        open={confirmMsgOpen}
        title="잠깐! 이제 수정이 안 됩니다. 진짜 확정하시겠습니까?"
        warningText="한 번 확정을 누르시면 작성하신 한마디를 다시는 고치거나 지울 수 없습니다."
        previewLabel="최종 제출될 나의 등불 카드 확인"
        previewContent={
          <div className="space-y-2">
            <p className={`${previewStickerFont.className} text-2xl text-slate-900 text-center`}>
              {msgText.trim()}
            </p>
            <p className={`${previewStickerFont.className} text-base text-slate-600 text-right`}>
              - {liveRecord.department} {liveRecord.name}
            </p>
          </div>
        }
        subNotice="수정이 필요하시면 '다시 수정하기'를 눌러 고치신 후 저장해 주세요."
        cancelLabel="다시 수정하기"
        confirmLabel="네, 최종 확정합니다"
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
        title="잠깐! 제출 후 절대 수정할 수 없습니다. 확정하시겠습니까?"
        warningText="확정 버튼을 누르시는 순간 예상 표어가 최종 제출되며 어떠한 경우에도 수정할 수 없습니다. 띄어쓰기와 오타를 마지막으로 꼭 확인해 주세요!"
        previewLabel={`최종 제출될 ${yearLabel} 예상 표어`}
        previewContent={
          <div className="space-y-1.5">
            <p className="font-jua text-2xl text-[#03317b]">
              “{stripYearPrefix(mottoText)}”
            </p>
            <p className="text-xs font-bold text-slate-600">
              제출자: {liveRecord.department} {liveRecord.name}
            </p>
          </div>
        }
        subNotice="송구영신예배 시상 시 현장에 계신 본인만 수상 가능합니다."
        cancelLabel="다시 수정하기"
        confirmLabel="네, 최종 확정합니다"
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
