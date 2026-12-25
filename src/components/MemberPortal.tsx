import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Award,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Dice5,
  Eye,
  FileCheck2,
  Gift,
  Heart,
  HelpCircle,
  Lock,
  LogOut,
  Megaphone,
  MessageSquareHeart,
  RefreshCw,
  Send,
  ShieldAlert,
  Sparkles,
  Users,
  Wifi,
} from 'lucide-react';
import {
  computeStaffLookupHash,
  lookupStaffAccountInCloud,
  setupStaffPinInCloud,
  verifyStaffPinInCloud,
  type CloudSyncHealth,
} from '../lib/firebaseSync';
import {
  CHEONGRANGI_AWARD_SRC,
  CHEONGRANGI_SRC,
  CHEONGSUNI_PEEK_SRC,
  CHEONGSUNI_SRC,
} from '../lib/mascots';
import { hasYearPrefix, makeParticipantId, normalizeName, stripYearPrefix } from '../lib/scoring';
import { ROLE_LABEL_KO } from '../lib/sessionGuard';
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
import { MOTTO_EMPATHY_TITLE, MOTTO_PROPHET_TITLE } from '../lib/talentScoring';
import {
  DEPARTMENTS,
  type AccountRoleType,
  type Department,
  type EventPhase,
  type JudgeAccount,
  type LoginSecurityState,
  type ParticipantRecord,
  type StickerFontId,
  type StickerThemeId,
} from '../lib/types';
import { useEventTimers } from '../lib/useCountdown';
import { ConfirmDialog } from './ConfirmDialog';
import { MottoFeedBoard } from './MottoFeedBoard';
import { StickerCloudCanvas } from './StickerCloudCanvas';

interface StaffPinChallenge {
  roleType: 'ADMIN' | 'PASTOR' | 'MC' | 'JUDGE';
  accountKey: string;
  displayName: string;
  inputName: string;
  phoneLast4: string;
  judge?: JudgeAccount | null;
  pinConfigured: boolean;
}

interface MemberPortalProps {
  phase: EventPhase;
  yearLabel: string;
  participants: ParticipantRecord[];
  judges: JudgeAccount[];
  currentUser: ParticipantRecord | null;
  deviceLockedUserId: string | null;
  isSampleMode: boolean;
  cloudDbUrl?: string;
  staffRosterHashes?: string[];
  mySessionToken: string;
  securityState: LoginSecurityState;
  revokedNotice?: string | null;
  onDismissRevokedNotice?: () => void;
  onAcquireAccountLease: (params: {
    accountKey: string;
    roleType: AccountRoleType;
    displayName: string;
    department?: Department;
  }) => void;
  onRequestLoginTakeover: (params: {
    accountKey: string;
    roleType: AccountRoleType;
    displayName: string;
    department?: Department;
    phoneLast4Masked: string;
  }) => void;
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
  onEnterRoleByShortcut: (role: 'ADMIN' | 'PASTOR' | 'MC' | 'CONTROL') => void;
  onEnterJudge: (judge: JudgeAccount) => void;
  adminName?: string;
  adminPasscode: string;
  pastorName?: string;
  pastorPasscode: string;
  mcName?: string;
  mcPasscode?: string;
  /** When true (e.g. Live Briefing presenter demo), NEVER jump to Admin/Pastor/MC/Judge screens! */
  disableRoleShortcuts?: boolean;
  /** When true (?staff=1), jump straight to Staff-only login gate even before 12/31 06:00 OPEN! */
  initialStaffGateOpen?: boolean;
  cloudSyncHealth?: CloudSyncHealth;
  onRetryCloudSync?: () => Promise<void> | void;
}

type OpenSubView =
  | 'HUB'
  | 'WRITE_MESSAGE'
  | 'CANVAS'
  | 'MOTTO_PROMO'
  | 'WRITE_MOTTO'
  | 'MOTTO_FEED';
type ClosedTab = 'MOTTO_FEED' | 'CANVAS' | 'MY_SUMMARY';

export const MemberPortal: React.FC<MemberPortalProps> = ({
  phase,
  yearLabel,
  participants,
  judges,
  currentUser,
  deviceLockedUserId,
  isSampleMode,
  cloudDbUrl = '',
  staffRosterHashes = [],
  onDismissRevokedNotice,
  loginPrefill,
  onLoginSuccess,
  onLogout,
  onSaveMessage,
  onSaveMotto,
  onToggleLikeMotto,
  onSubmitDispute,
  onEnterRoleByShortcut,
  onEnterJudge,
  adminName = '정지남',
  adminPasscode,
  pastorName = '강사님',
  pastorPasscode,
  mcName = '사회자',
  mcPasscode = '2026',
  disableRoleShortcuts = false,
  initialStaffGateOpen = false,
  cloudSyncHealth = 'OK',
  onRetryCloudSync,
}) => {
  const [dept, setDept] = useState<Department>(loginPrefill?.department ?? '장년회');
  const [nameInput, setNameInput] = useState(loginPrefill?.name ?? '');
  const [last4Input, setLast4Input] = useState(loginPrefill?.phoneLast4 ?? '');
  const [agreedNotice, setAgreedNotice] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [blockedReason, setBlockedReason] = useState<
    'NOT_REGISTERED_BEFORE_DEADLINE' | 'DEVICE_LOCKED' | null
  >(null);
  const [staffPinChallenge, setStaffPinChallenge] = useState<StaffPinChallenge | null>(null);
  const [staffPinInput, setStaffPinInput] = useState('');
  const [staffPinConfirm, setStaffPinConfirm] = useState('');
  const [staffPinError, setStaffPinError] = useState<string | null>(null);
  const [staffPinBusy, setStaffPinBusy] = useState(false);
  const [staffEarlyLoginOpen, setStaffEarlyLoginOpen] = useState<boolean>(
    Boolean(initialStaffGateOpen)
  );
  const [disputeSent, setDisputeSent] = useState(false);

  useEffect(() => {
    if (loginPrefill) {
      setDept(loginPrefill.department);
      setNameInput(loginPrefill.name);
      setLast4Input(loginPrefill.phoneLast4);
      setAgreedNotice(true);
      setLoginError(null);
      setBlockedReason(null);
      setStaffPinChallenge(null);
    }
  }, [loginPrefill]);

  const [openView, setOpenView] = useState<OpenSubView>('HUB');
  const [closedTab, setClosedTab] = useState<ClosedTab>('MOTTO_FEED');
  const [mottoPromoSeen, setMottoPromoSeen] = useState(false);
  const [retryingSync, setRetryingSync] = useState(false);

  const handleOpenMottoEntry = () => {
    if (!mottoPromoSeen) {
      setOpenView('MOTTO_PROMO');
    } else {
      setOpenView('WRITE_MOTTO');
    }
  };

  const handleTriggerManualRetry = async () => {
    if (!onRetryCloudSync || retryingSync) return;
    setRetryingSync(true);
    try {
      await onRetryCloudSync();
    } finally {
      setRetryingSync(false);
    }
  };

  useEffect(() => {
    setOpenView('HUB');
    setMottoPromoSeen(false);
    setMsgText('');
    setMottoText('');
    setStyleIdx(0);
    setMsgError(null);
    setMottoError(null);
    setConfirmMsgOpen(false);
    setConfirmMottoOpen(false);
    setDisputeSent(false);
  }, [currentUser?.id]);

  useEffect(() => {
    setLoginError(null);
    setBlockedReason(null);
    if (phase === 'CLOSED_WAITING' || phase === 'ANNOUNCED') {
      setClosedTab('MOTTO_FEED');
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

  const timers = useEventTimers(isSampleMode);
  const activeParticipantCount = useMemo(
    () => participants.filter((p) => Boolean(p.message || p.motto)).length,
    [participants]
  );
  const isDeadlineClosed = phase === 'CLOSED_WAITING' || phase === 'ANNOUNCED';

  const renderDeadlineStatusBadge = (variant: 'dark' | 'light') => {
    if (isDeadlineClosed) {
      return (
        <div
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-full font-extrabold text-xs sm:text-sm ${
            variant === 'dark'
              ? 'bg-rose-950/85 border border-rose-300/45 text-rose-200 shadow-lg'
              : 'bg-rose-50 border border-rose-200 text-rose-800'
          }`}
        >
          <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>작성이 종료되었습니다 (23:00 마감)</span>
        </div>
      );
    }

    return (
      <div
        className={`inline-flex items-center gap-2 px-4 py-2 rounded-full font-extrabold text-xs sm:text-sm ${
          variant === 'dark'
            ? 'bg-[#011333]/85 border border-[#fde9a7]/45 text-[#fde9a7] shadow-lg'
            : 'bg-[#eef3fb] border border-[#03317b]/20 text-[#03317b]'
        }`}
      >
        <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span className={variant === 'dark' ? 'text-blue-100' : 'text-slate-600'}>
          작성 마감(23:00)까지
        </span>
        <time className="font-black tabular-nums tracking-wider">
          {timers.closeCountdownText}
        </time>
      </div>
    );
  };

  const renderSyncRetryAlert = () => {
    if (cloudSyncHealth !== 'RETRY_NEEDED') return null;
    return (
      <div
        role="alert"
        className="bg-amber-50 border-2 border-amber-400 rounded-3xl p-4 sm:p-5 text-amber-950 space-y-3 shadow-md"
      >
        <div className="flex items-start gap-2.5">
          <AlertCircle className="w-5 h-5 shrink-0 text-amber-700 mt-0.5" aria-hidden="true" />
          <div className="space-y-1">
            <strong className="block font-black text-sm sm:text-base text-amber-950">
              서버 연결이 잠시 불안정합니다 — 다시 시도해 주세요!
            </strong>
            <p className="text-xs sm:text-sm leading-relaxed text-amber-900/95 font-semibold">
              입력·작성하신 내용은 휴대폰에 안전하게 보관되어 지워지지 않습니다. 동시 접속이 많을 때는{' '}
              <strong className="text-[#03317b] underline">
                Wi-Fi를 끄고 모바일 데이터(LTE/5G)로 전환
              </strong>
              하신 뒤 아래 버튼을 눌러 다시 시도해 주세요.
            </p>
          </div>
        </div>
        {onRetryCloudSync && (
          <button
            type="button"
            onClick={handleTriggerManualRetry}
            disabled={retryingSync}
            className="w-full sm:w-auto px-5 py-3 rounded-2xl bg-[#03317b] hover:bg-[#053f9e] disabled:opacity-60 text-[#fde9a7] font-black text-xs sm:text-sm inline-flex items-center justify-center gap-2 cursor-pointer shadow-sm"
          >
            <RefreshCw
              className={`w-4 h-4 ${retryingSync ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>{retryingSync ? '서버에 다시 연결하는 중...' : '지금 다시 시도하기'}</span>
          </button>
        )}
      </div>
    );
  };

  const renderConnectionGuidanceTip = (mode: 'entry' | 'submit') => (
    <div className="rounded-2xl bg-[#eef4ff] border border-[#03317b]/15 px-3.5 py-2.5 flex items-start gap-2.5 text-xs text-[#0b1933]">
      <Wifi className="w-4 h-4 text-[#03317b] shrink-0 mt-0.5" aria-hidden="true" />
      <p className="leading-relaxed font-semibold text-slate-700">
        {mode === 'entry' ? (
          <>
            <strong className="font-extrabold text-[#03317b]">접속 안내:</strong> 본당 동시 접속으로 화면이 느리거나 연결 오류가 뜨면{' '}
            <strong className="text-[#03317b]">Wi-Fi 대신 모바일 데이터(LTE/5G)</strong>로 켜고 다시 시도해 주세요!
          </>
        ) : (
          <>
            <strong className="font-extrabold text-[#03317b]">전송 안심 안내:</strong> 저장 시 연결 지연 안내가 뜨더라도 작성하신 글은 자동 보관되니, 안심하고{' '}
            <strong className="text-[#03317b]">[다시 시도하기]</strong>를 눌러주세요.
          </>
        )}
      </p>
    </div>
  );

  // ---------------------------------------------------------------------------
  // PHASE 1: BEFORE OPEN (전날 배포 ~ 12/31 05:59:59) — Countdown to 06:00 AM!
  // (Staff / MC / Pastor / Judge can still enter via ?staff=1 or bottom button!)
  // ---------------------------------------------------------------------------
  if (phase === 'BEFORE_OPEN' && !staffEarlyLoginOpen) {
    return (
      <div className="max-w-4xl mx-auto py-6 sm:py-10 px-4">
        <div className="brand-royal-hero rounded-[2.25rem] relative overflow-hidden text-white pt-9 pb-40 sm:pb-52 md:pb-56 px-6 sm:px-14 text-center">
          <span className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full brand-gold-badge font-extrabold text-xs sm:text-sm mb-5">
            <Clock className="w-4 h-4" aria-hidden="true" />
            COMING SOON · 12.31 AM 06:00 OPEN
          </span>

          <p className="text-xs sm:text-sm font-extrabold tracking-[0.16em] text-[#fde9a7]/90 mb-2">
            신 43년 거제교회 시온의 밤 · 『하나 된 마음, 함께 날다』
          </p>

          <h1 className="text-3xl sm:text-5xl font-black tracking-tight leading-tight">
            새벽 6시부터
            <br />
            <span className="text-gold-gradient">시온의 밤 소통 공간</span>이 열립니다
          </h1>

          <p className="text-blue-100/95 text-[0.95rem] sm:text-xl font-medium leading-relaxed mt-4">
            청랑이·청순이와 함께{' '}
            <br className="sm:hidden" />
            한 해의 감사를 등불로 띄우고
            <br />
            <strong className="text-[#fde9a7] font-extrabold">{yearLabel} 신천지{'\u00A0'}표어</strong>의{' '}
            <strong className="text-white font-extrabold">🔮{'\u00A0'}{MOTTO_PROPHET_TITLE}</strong>에 도전하세요!
          </p>

          <div className="relative z-20 mt-7 max-w-lg mx-auto bg-[#011536]/68 backdrop-blur-md rounded-3xl p-5 sm:p-6 text-left space-y-3.5 border border-[#fde9a7]/30 shadow-xl">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 pb-3 border-b border-white/12">
              <span className="text-sm sm:text-base text-blue-200 font-bold">⏰ 참여 시간</span>
              <strong className="text-base sm:text-xl font-black text-[#fde9a7]">
                12월 31일 오전 06:00 ~ 밤 23:00
              </strong>
            </div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 pb-3 border-b border-white/12">
              <span className="text-sm sm:text-base text-blue-200 font-bold">✍️ 작성 및 관람</span>
              <strong className="text-base sm:text-xl font-black text-white">
                각 항목 1회 확정{' '}
                <span className="text-sm font-semibold text-blue-200 whitespace-nowrap">
                  (온종일 둘러보기 가능)
                </span>
              </strong>
            </div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
              <span className="text-sm sm:text-base text-blue-200 font-bold">🏆 현장 시상</span>
              <strong className="text-base sm:text-xl font-black text-[#fde9a7]">
                송구영신예배 현장 참석 본인{'\u00A0'}한정
              </strong>
            </div>
          </div>

          <div className="relative z-20 mt-7 sm:mt-11 px-2 sm:px-20 flex flex-col items-center gap-2.5">
            <p className="font-jua text-[clamp(1.2rem,0.85rem+2vw,2.25rem)] text-gold-gradient whitespace-nowrap drop-shadow-[0_4px_14px_rgba(0,0,0,0.55)]">
              06시 정각에 선택창이 자동으로 열립니다!{'\u00A0'}✨
            </p>
            <div className="inline-flex items-center gap-2.5 px-5 py-2 rounded-full bg-[#011333]/90 border-2 border-[#fde9a7]/55 shadow-xl">
              <span
                aria-hidden="true"
                className="w-2.5 h-2.5 rounded-full bg-amber-300 animate-pulse shrink-0"
              />
              <span className="text-xs sm:text-sm font-extrabold text-blue-100 whitespace-nowrap">
                오픈까지 남은 시간
              </span>
              <time className="text-base sm:text-2xl font-black text-[#fde9a7] tabular-nums tracking-wider whitespace-nowrap">
                {timers.openCountdownText}
              </time>
            </div>
          </div>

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

        {!disableRoleShortcuts && (
          <div className="mt-5 flex justify-center">
            <button
              type="button"
              onClick={() => setStaffEarlyLoginOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white/80 hover:bg-white border border-slate-200/90 text-slate-500 hover:text-[#03317b] text-xs font-bold shadow-xs transition cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5" aria-hidden="true" />
              <span>운영진 · 사회자 · 심사위원 사전 입장</span>
            </button>
          </div>
        )}
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // ENTRY GATE (성도는 어떤 기기든 자유 재접속 · 운영진/심사위원은 전용 4자리 PIN 인증!)
  // ---------------------------------------------------------------------------
  if (!currentUser) {
    const enterVerifiedStaffRole = (
      roleType: 'ADMIN' | 'PASTOR' | 'MC' | 'JUDGE',
      judge?: JudgeAccount | null
    ) => {
      setStaffPinChallenge(null);
      setStaffPinInput('');
      setStaffPinConfirm('');
      setStaffPinError(null);
      if (roleType === 'ADMIN') {
        onEnterRoleByShortcut('CONTROL');
      } else if (roleType === 'PASTOR') {
        onEnterRoleByShortcut('PASTOR');
      } else if (roleType === 'MC') {
        onEnterRoleByShortcut('MC');
      } else if (roleType === 'JUDGE' && judge) {
        onEnterJudge(judge);
      }
    };

    const handleStaffPinSubmit = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!staffPinChallenge || staffPinBusy) return;
      setStaffPinError(null);

      const pin = staffPinInput.trim();
      if (!/^\d{4}$/.test(pin)) {
        setStaffPinError('비밀번호는 숫자 4자리로 정확히 입력해 주세요.');
        return;
      }

      if (!staffPinChallenge.pinConfigured) {
        if (pin !== staffPinConfirm.trim()) {
          setStaffPinError('비밀번호 확인 4자리가 서로 일치하지 않습니다.');
          return;
        }
        setStaffPinBusy(true);
        try {
          if (cloudDbUrl) {
            const res = await setupStaffPinInCloud(
              cloudDbUrl,
              staffPinChallenge.inputName,
              staffPinChallenge.phoneLast4,
              pin
            );
            if (!res.ok) {
              setStaffPinError(res.error || '비밀번호 설정에 실패했습니다. 다시 시도해 주세요.');
              return;
            }
            enterVerifiedStaffRole(
              res.roleType ?? staffPinChallenge.roleType,
              res.judge ?? staffPinChallenge.judge
            );
          } else {
            enterVerifiedStaffRole(staffPinChallenge.roleType, staffPinChallenge.judge);
          }
        } finally {
          setStaffPinBusy(false);
        }
        return;
      }

      setStaffPinBusy(true);
      try {
        if (cloudDbUrl) {
          const res = await verifyStaffPinInCloud(
            cloudDbUrl,
            staffPinChallenge.inputName,
            staffPinChallenge.phoneLast4,
            pin
          );
          if (!res.ok) {
            if (res.needsSetup) {
              setStaffPinChallenge((prev) => (prev ? { ...prev, pinConfigured: false } : null));
            }
            setStaffPinError(res.error || '비밀번호 4자리가 일치하지 않습니다.');
            return;
          }
          enterVerifiedStaffRole(
            res.roleType ?? staffPinChallenge.roleType,
            res.judge ?? staffPinChallenge.judge
          );
        } else {
          enterVerifiedStaffRole(staffPinChallenge.roleType, staffPinChallenge.judge);
        }
      } finally {
        setStaffPinBusy(false);
      }
    };

    const handleEntrySubmit = async (e: React.FormEvent) => {
      e.preventDefault();
      setLoginError(null);
      setBlockedReason(null);
      setStaffPinChallenge(null);
      setStaffPinError(null);
      onDismissRevokedNotice?.();

      const cleanName = normalizeName(nameInput);
      const cleanLast4 = last4Input.trim();
      const targetAdminName = normalizeName(adminName || '정지남');
      const targetPastorName = normalizeName(pastorName || '강사님');
      const targetMcName = normalizeName(mcName || '사회자');

      // 1~4) Registered Staff / Judge Account Check -> 4-Digit Personal PIN Setup or Verify!
      // (ALWAYS disabled during Live Congregation Briefing!)
      if (!disableRoleShortcuts && cleanName.length >= 2 && /^\d{4}$/.test(cleanLast4)) {
        // Fast local match check (0ms for 300+ regular members -> ZERO extra network calls!)
        const localAdminMatch =
          (cleanName === '관리자' || (targetAdminName.length >= 2 && cleanName === targetAdminName)) &&
          cleanLast4 === adminPasscode;
        const localPastorMatch =
          (cleanName === '강사님' || (targetPastorName.length >= 2 && cleanName === targetPastorName)) &&
          cleanLast4 === pastorPasscode;
        const localMcMatch =
          (cleanName === '사회자' || (targetMcName.length >= 2 && cleanName === targetMcName)) &&
          cleanLast4 === (mcPasscode || '2026');
        const localJudgeMatch = judges.find(
          (j) => normalizeName(j.name) === cleanName && j.phoneLast4.trim() === cleanLast4
        );

        let hashMatchedCloudRoster = false;
        if (cloudDbUrl && staffRosterHashes.length > 0) {
          const digest = await computeStaffLookupHash(cleanName, cleanLast4);
          if (digest && staffRosterHashes.includes(digest)) {
            hashMatchedCloudRoster = true;
          }
        }

        if (
          hashMatchedCloudRoster ||
          localAdminMatch ||
          localPastorMatch ||
          localMcMatch ||
          localJudgeMatch
        ) {
          if (cloudDbUrl) {
            setStaffPinBusy(true);
            try {
              const lookup = await lookupStaffAccountInCloud(cloudDbUrl, cleanName, cleanLast4);
              if (lookup?.matched && lookup.roleType && lookup.accountKey) {
                setStaffPinInput('');
                setStaffPinConfirm('');
                setStaffPinError(null);
                setStaffPinChallenge({
                  roleType: lookup.roleType,
                  accountKey: lookup.accountKey,
                  displayName: lookup.displayName || cleanName,
                  inputName: cleanName,
                  phoneLast4: cleanLast4,
                  judge: lookup.judge ?? localJudgeMatch ?? null,
                  pinConfigured: Boolean(lookup.pinConfigured),
                });
                return;
              }
            } finally {
              setStaffPinBusy(false);
            }
          }
          // Offline / local fallback
          if (localAdminMatch) {
            enterVerifiedStaffRole('ADMIN');
            return;
          }
          if (localPastorMatch) {
            enterVerifiedStaffRole('PASTOR');
            return;
          }
          if (localMcMatch) {
            enterVerifiedStaffRole('MC');
            return;
          }
          if (localJudgeMatch) {
            enterVerifiedStaffRole('JUDGE', localJudgeMatch);
            return;
          }
        }
      }

      // 5) Regular Congregation Member Account — STRICTLY BLOCKED BEFORE 12/31 06:00 OPEN!
      if (phase === 'BEFORE_OPEN') {
        setLoginError(
          '일반 성도 참여는 12월 31일 오전 06:00부터 열립니다. (등록된 사회자·강사님·심사위원·관리자 계정만 사전 접속 가능합니다.)'
        );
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

      // Already registered/written -> immediately enter from ANY PC, phone, or browser!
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

    const isPreOpenStaffMode = phase === 'BEFORE_OPEN';

    return (
      <div className="max-w-xl lg:max-w-5xl mx-auto py-3 sm:py-5 px-4">
        {isPreOpenStaffMode && (
          <div className="mb-4 flex items-center justify-between gap-2 rounded-2xl bg-[#031d4d] text-white px-4 py-3 border border-[#f2c75c]/50 shadow-md">
            <div className="min-w-0">
              <span className="inline-flex items-center gap-1.5 text-xs font-black text-[#fde9a7]">
                <Lock className="w-3.5 h-3.5" />
                운영진 · 사회자 · 심사위원 사전 입장 모드
              </span>
              <p className="text-[11px] sm:text-xs text-blue-100/90 mt-0.5">
                일반 성도 참여는 12월 31일 06:00 오픈 전까지 차단되어 있습니다. 등록된 스태프 성함과 뒷자리 4자리를 입력하세요.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setStaffEarlyLoginOpen(false);
                setLoginError(null);
                setStaffPinChallenge(null);
              }}
              className="px-3 py-1.5 rounded-xl bg-white/12 hover:bg-white/20 text-xs font-extrabold text-white shrink-0 cursor-pointer whitespace-nowrap"
            >
              ← 대기화면
            </button>
          </div>
        )}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6 items-start">
          {/* LEFT COLUMN (Desktop/Projector): Welcome Hero Banner + Giant 5678 Example Card */}
          <div className="lg:col-span-5 space-y-4">
            <section
              aria-label="시온의 밤 환영 배너"
              className="brand-royal-hero rounded-[2rem] relative overflow-hidden text-white pt-6 pb-26 sm:pb-28 lg:pb-24 px-5 text-center"
            >
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full brand-gold-badge text-[11px] font-extrabold tracking-wide mb-2.5">
                <Sparkles className="w-3 h-3" />
                {phase === 'OPEN'
                  ? '하나 된 마음, 함께 날다 · 06:00~23:00 OPEN'
                  : '하나 된 마음, 함께 날다 · 23:00 마감 완료'}
              </span>

              <h1 className="text-2xl sm:text-4xl font-black tracking-tight leading-tight">
                거제교회 <span className="text-gold-gradient">시온의 밤</span>
              </h1>
              <p className="text-xs sm:text-sm text-blue-100/85 mt-1.5 max-w-md mx-auto leading-relaxed">
                한 해의 은혜를 등불로 남기고
                <br /> {yearLabel} 신천지 표어 <strong>🔮{'\u00A0'}{MOTTO_PROPHET_TITLE}</strong>에 도전하세요
              </p>

              <div className="relative z-20 mt-4 flex justify-center">
                {renderDeadlineStatusBadge('dark')}
              </div>

              <img
                src={CHEONGRANGI_SRC}
                alt="청랑이"
                draggable={false}
                className="pointer-events-none select-none absolute -bottom-3 -left-4 h-26 sm:h-32 w-auto drop-shadow-[0_10px_20px_rgba(0,0,0,0.48)] z-10"
              />
              <img
                src={CHEONGSUNI_SRC}
                alt="청순이"
                draggable={false}
                className="pointer-events-none select-none absolute -bottom-3 -right-4 h-26 sm:h-32 w-auto drop-shadow-[0_10px_20px_rgba(0,0,0,0.48)] z-10"
              />
            </section>

            {/* Desktop/Projector Side Sample Card (always visible right beside the form without scrolling!) */}
            <div className="hidden lg:block rounded-3xl bg-[#fffbeb] border-2 border-[#f2c75c] p-5 space-y-3 shadow-md">
              <div className="flex items-center justify-between flex-wrap gap-1.5">
                <span className="inline-flex items-center gap-1.5 text-sm font-black text-[#855b08]">
                  💡 이렇게 적으시면 됩니다! (작성 예시)
                </span>
                <span className="text-[11px] font-extrabold text-amber-800/85 bg-amber-100 px-2.5 py-0.5 rounded-full">
                  맨 뒤 4자리 숫자만!
                </span>
              </div>
              <div className="bg-white rounded-2xl border border-amber-200 px-4 py-3 flex items-center justify-between">
                <span className="text-xs font-bold text-slate-400">성함 예시</span>
                <strong className="text-2xl font-black text-[#03317b] tracking-tight">
                  홍길동
                </strong>
              </div>
              <div className="bg-white rounded-2xl border border-amber-200 px-4 py-3 space-y-1.5">
                <span className="block text-xs font-bold text-slate-400">
                  휴대폰 번호 예시 → <strong className="text-[#03317b]">뒷 4자리만 입력!</strong>
                </span>
                <div className="flex items-center flex-wrap gap-2">
                  <span className="text-base font-bold text-slate-400 line-through decoration-slate-300">
                    010 - 1234 -
                  </span>
                  <span className="inline-flex items-center px-3.5 py-1 rounded-xl bg-[#03317b] text-[#fde9a7] text-3xl font-black tracking-[0.16em] shadow-sm ring-2 ring-[#f2c75c]">
                    5678
                  </span>
                  <span className="text-xs font-black text-[#b45309]">← 이 4자리만!</span>
                </div>
              </div>
            </div>
          </div>

          {/* RIGHT COLUMN (Desktop/Projector): Alerts + Entry Form (fits 100% on 1080p screen!) */}
          <div className="lg:col-span-7 space-y-4">
        {renderSyncRetryAlert()}

        {/* Staff / Judge 4-Digit Personal PIN Setup or Verify Card (works from ANY PC or phone!) */}
        {staffPinChallenge && (
          <form
            onSubmit={handleStaffPinSubmit}
            className="bg-[#081a3d] text-white border-2 border-[#f2c75c] rounded-3xl p-5 sm:p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="space-y-1">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full brand-gold-badge text-xs font-black">
                  <Lock className="w-3.5 h-3.5" />
                  {ROLE_LABEL_KO[staffPinChallenge.roleType]} 전용 계정 · {staffPinChallenge.displayName}
                </span>
                <h3 className="text-lg sm:text-xl font-black text-white pt-1">
                  {staffPinChallenge.pinConfigured
                    ? '전용 비밀번호 4자리를 입력해 주세요'
                    : '최초 1회: 전용 비밀번호 4자리를 설정해 주세요'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setStaffPinChallenge(null);
                  setStaffPinError(null);
                }}
                className="px-3 py-1 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold text-blue-100 cursor-pointer"
              >
                취소
              </button>
            </div>

            <p className="text-xs sm:text-sm text-blue-100/90 leading-relaxed">
              {staffPinChallenge.pinConfigured
                ? '설정해 두신 4자리 비밀번호를 입력하시면 어떤 컴퓨터나 휴대폰에서도 바로 입장하실 수 있습니다.'
                : '관리자가 등록한 계정입니다. 본인이 사용할 숫자 4자리 비밀번호를 한 번 설정해 두시면 앞으로 어떤 기기에서든 자유롭게 접속할 수 있습니다.'}
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-extrabold text-[#fde9a7] mb-1.5">
                  {staffPinChallenge.pinConfigured ? '전용 비밀번호 4자리' : '새 비밀번호 숫자 4자리'}
                </label>
                <input
                  type="password"
                  inputMode="numeric"
                  pattern="\d{4}"
                  maxLength={4}
                  autoFocus
                  required
                  value={staffPinInput}
                  onChange={(e) => {
                    setStaffPinInput(e.target.value.replace(/\D/g, '').slice(0, 4));
                    if (staffPinError) setStaffPinError(null);
                  }}
                  placeholder="••••"
                  className="w-full px-4 py-3.5 rounded-2xl bg-white text-[#0b1933] text-center text-2xl font-black tracking-[0.4em]"
                />
              </div>

              {!staffPinChallenge.pinConfigured && (
                <div>
                  <label className="block text-xs font-extrabold text-[#fde9a7] mb-1.5">
                    비밀번호 4자리 재확인
                  </label>
                  <input
                    type="password"
                    inputMode="numeric"
                    pattern="\d{4}"
                    maxLength={4}
                    required
                    value={staffPinConfirm}
                    onChange={(e) => {
                      setStaffPinConfirm(e.target.value.replace(/\D/g, '').slice(0, 4));
                      if (staffPinError) setStaffPinError(null);
                    }}
                    placeholder="••••"
                    className="w-full px-4 py-3.5 rounded-2xl bg-white text-[#0b1933] text-center text-2xl font-black tracking-[0.4em]"
                  />
                </div>
              )}
            </div>

            {staffPinError && (
              <p
                role="alert"
                className="text-xs sm:text-sm font-bold text-rose-200 bg-rose-950/80 border border-rose-400/50 rounded-2xl px-4 py-2.5 flex items-center gap-2"
              >
                <AlertCircle className="w-4 h-4 shrink-0" />
                {staffPinError}
              </p>
            )}

            <button
              type="submit"
              disabled={staffPinBusy}
              className="w-full py-3.5 px-5 rounded-2xl brand-gold-btn font-black text-base flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              <span>
                {staffPinBusy
                  ? '확인 중...'
                  : staffPinChallenge.pinConfigured
                  ? `${ROLE_LABEL_KO[staffPinChallenge.roleType]} 화면 입장하기`
                  : '비밀번호 4자리 설정 후 바로 입장하기'}
              </span>
              <ArrowRight className="w-5 h-5" />
            </button>
          </form>
        )}

        {/* Blocked Alerts */}
        {blockedReason === 'NOT_REGISTERED_BEFORE_DEADLINE' && (
          <div
            role="alert"
            className="bg-rose-50 border border-rose-200 rounded-3xl p-5 text-rose-950 space-y-1.5 shadow-sm"
          >
            <div className="flex items-center gap-2 font-extrabold text-base text-rose-800">
              <ShieldAlert className="w-5 h-5 shrink-0" />
              참여 기간(06:00~23:00) 내 등록된 기록이 없습니다
            </div>
            <p className="text-xs sm:text-sm leading-relaxed text-rose-900/90">
              입력하신 <strong>[{nameInput || '성함'}]</strong>님 정보로 12월 31일 06:00 ~ 23:00 사이에 제출된 기록이 없어 게시판을 열람하실 수 없습니다. (동명이인 알파벳 A·B 해당자는 포함해 다시 조회해 주세요)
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
                💡 상단 시연 바의 &lsquo;샘플 리셋&rsquo; 버튼을 누르면 잠금이 즉시 해제됩니다.
              </p>
            )}
          </div>
        )}

        {/* Trendy Bento Entry Card with One-Tap Department Chips */}
        <form
          onSubmit={handleEntrySubmit}
          aria-labelledby="entry-form-heading"
          className="bento-card p-5 sm:p-6 space-y-4 lg:space-y-3.5"
        >
          <div className="flex items-center justify-between">
            <h2 id="entry-form-heading" className="font-extrabold text-lg sm:text-xl text-[#0b1933]">
              {isPreOpenStaffMode
                ? '스태프 · 사회자 사전 인증'
                : phase === 'OPEN'
                ? '소속 선택 및 본인 확인'
                : '참여 성도 둘러보기 인증'}
            </h2>
            <span className="text-[11px] font-bold text-slate-400">번호 외부 비공개</span>
          </div>

          {!isPreOpenStaffMode && (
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
          )}

          {!isPreOpenStaffMode && (
          <div className="flex items-center justify-center gap-2 py-2.5 px-4 rounded-2xl bg-[#eef4ff] border border-[#03317b]/15 text-[#03317b]">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0" aria-hidden="true" />
            <Users className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="text-xs sm:text-sm font-extrabold">
              현재 <strong className="text-base font-black text-[#011c4a]">{activeParticipantCount}명</strong>의 성도님이 함께 참여 중입니다!
            </span>
          </div>
          )}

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
                  if (staffPinChallenge) setStaffPinChallenge(null);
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
                  if (staffPinChallenge) setStaffPinChallenge(null);
                }}
                placeholder="5678"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                enterKeyHint="done"
                className="soft-input w-full px-4 py-3.5 font-black tracking-[0.2em] text-[#0b1933] placeholder:text-slate-400 placeholder:tracking-normal placeholder:font-medium"
              />
            </div>
          </div>

          {/* Giant Senior-Friendly Input Sample Card (Mobile/Tablet inline; Desktop shows in left column so full form fits without scrolling!) */}
          <div className="lg:hidden rounded-2xl bg-[#fffbeb] border-2 border-[#f2c75c] p-4 sm:p-5 space-y-2.5 shadow-xs">
            <div className="flex items-center justify-between flex-wrap gap-1.5">
              <span className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-black text-[#855b08]">
                💡 이렇게 적으시면 됩니다! (작성 예시)
              </span>
              <span className="text-[11px] font-extrabold text-amber-800/80 bg-amber-100/80 px-2.5 py-0.5 rounded-full">
                전화번호는 맨 뒤 4자리 숫자만!
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-stretch">
              <div className="sm:col-span-4 bg-white rounded-xl border border-amber-200 px-3.5 py-2.5 flex flex-col justify-center">
                <span className="text-[11px] font-bold text-slate-400">성함 예시</span>
                <strong className="text-xl sm:text-2xl font-black text-[#03317b] tracking-tight mt-0.5">
                  홍길동
                </strong>
              </div>
              <div className="sm:col-span-8 bg-white rounded-xl border border-amber-200 px-3.5 py-2.5 flex flex-col justify-center">
                <span className="text-[11px] font-bold text-slate-400">
                  휴대폰 번호 예시 → <strong className="text-[#03317b]">뒷 4자리만 입력!</strong>
                </span>
                <div className="flex items-center flex-wrap gap-1.5 mt-1">
                  <span className="text-sm sm:text-base font-bold text-slate-400 line-through decoration-slate-300">
                    010 - 1234 -
                  </span>
                  <span className="inline-flex items-center px-3 py-0.5 rounded-xl bg-[#03317b] text-[#fde9a7] text-2xl sm:text-3xl font-black tracking-[0.16em] shadow-sm ring-2 ring-[#f2c75c]">
                    5678
                  </span>
                  <span className="text-xs font-black text-[#b45309] ml-0.5">
                    ← 이 4자리만!
                  </span>
                </div>
              </div>
            </div>
          </div>

          <details className="group bg-[#f7f9fd] rounded-2xl border border-slate-200/70 px-4 py-3 text-xs text-slate-600">
            <summary className="font-bold text-slate-700 cursor-pointer flex items-center justify-between list-none">
              <span>📌 참여 및 현장 시상 유의사항 자세히 보기</span>
              <ChevronDown className="w-4 h-4 text-slate-400 group-open:rotate-180 transition-transform" />
            </summary>
            <ul className="mt-2.5 pt-2.5 border-t border-slate-200/70 space-y-1.5 leading-relaxed list-disc pl-4">
              <li>한마디 등불과 예상 표어 중 <strong>원하시는 1개만 작성하셔도</strong> 되고, <strong>작성 전 먼저 구경·공감만</strong> 하셔도 됩니다.</li>
              <li>작성 완료 후에는 사무실 PC·휴대폰 등 <strong>어떤 기기에서든 이름과 뒷자리 4자리로 자유롭게 재접속</strong>하여 내 글과 다른 성도님들의 한마디·표어를 보실 수 있습니다. (혹시 본인이 작성하지 않았는데 이미 작성되어 있다면 안에서 바로 <strong>관리자에게 확인 요청</strong>을 보낼 수 있습니다.)</li>
              <li>표어 채점 순위(🔮 {MOTTO_PROPHET_TITLE})는 현장 기대감을 위해 송구영신예배 본당 스크린에서만 최초 공개됩니다.</li>
              <li className="text-rose-700 font-bold">
                표어 시상은 송구영신예배 현장에 계신 본인만 수상 가능합니다. (불참 시 차순위 성도님께 자동 승계)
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

          {renderConnectionGuidanceTip('entry')}

          <button
            type="submit"
            className="w-full py-3.5 sm:py-4 px-5 rounded-2xl brand-royal-btn font-extrabold text-base sm:text-lg flex items-center justify-center gap-2 cursor-pointer"
          >
            <span>
              {isPreOpenStaffMode
                ? '스태프 · 사회자 사전 입장'
                : phase === 'OPEN'
                ? '참여 및 둘러보기 시작'
                : '한마디·표어 게시판 둘러보기'}
            </span>
            <ArrowRight className="w-5 h-5 text-[#fde9a7]" />
          </button>
        </form>
          </div>
        </div>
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
  // POST-DEADLINE VIEW (12/31 23:00 이후) — CONGREGATION SECRECY ENFORCED!
  // ---------------------------------------------------------------------------
  if (phase === 'CLOSED_WAITING' || phase === 'ANNOUNCED') {
    return (
      <div className="max-w-5xl mx-auto py-4 sm:py-6 px-4 space-y-5">
        <div className="bento-card px-4 py-3 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 flex-wrap">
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

          <div className="flex items-center gap-2 flex-wrap">
            {renderDeadlineStatusBadge('light')}
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-[#03317b] px-3 py-1.5 rounded-xl bg-slate-100 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              로그아웃
            </button>
          </div>
        </div>

        <div className="brand-royal-hero rounded-2xl p-4 sm:px-6 text-white flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <span className="inline-block px-2.5 py-0.5 rounded-full brand-gold-badge text-[11px] font-extrabold">
              현장 발표 안내
            </span>
            <p className="text-sm sm:text-base font-extrabold text-white pt-1">
              {yearLabel} 신천지 표어 <span className="text-[#fde9a7]">🔮 {MOTTO_PROPHET_TITLE}</span> 및{' '}
              <span className="text-rose-200">💓 {MOTTO_EMPATHY_TITLE}</span> 순위는 송구영신예배 본당 스크린에서 공개됩니다!
            </p>
          </div>
        </div>

        <nav
          aria-label="마감 후 둘러보기 메뉴"
          className="grid grid-cols-3 gap-1.5 bg-[#e5ecf8] p-1.5 rounded-2xl"
        >
          <button
            type="button"
            onClick={() => setClosedTab('MOTTO_FEED')}
            className={`py-2.5 px-2 rounded-xl font-extrabold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition cursor-pointer ${
              closedTab === 'MOTTO_FEED'
                ? 'brand-royal-btn text-white'
                : 'text-slate-600 hover:text-[#03317b]'
            }`}
          >
            <Heart className="w-4 h-4 text-[#fde9a7] shrink-0" />
            <span>예상 표어·공감</span>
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
            <span>한마디 등불</span>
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
            <span>내 제출 기록</span>
          </button>
        </nav>

        {closedTab === 'MOTTO_FEED' && (
          <MottoFeedBoard
            participants={participants}
            currentUserId={liveRecord.id}
            yearLabel={yearLabel}
            phase={phase}
            hasMyMotto={hasMotto}
            onToggleLike={onToggleLikeMotto}
          />
        )}

        {closedTab === 'CANVAS' && (
          <StickerCloudCanvas
            participants={participants}
            currentUserId={liveRecord.id}
            hasMyMessage={hasMessage}
          />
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
                    받은 성도 공감 ❤️ {liveRecord.motto.likes || 0}회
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
  // OPEN PHASE (06:00 ~ 23:00): ALL 5 USER PATHS SEAMLESSLY SUPPORTED!
  // ---------------------------------------------------------------------------
  const previewStickerTheme = STICKER_THEMES[activeStickerTheme];
  const previewStickerFont = STICKER_FONTS[activeStickerFont];

  return (
    <div className="max-w-5xl mx-auto py-4 sm:py-6 px-4 space-y-5">
      {renderSyncRetryAlert()}

      {/* Compact User Pill Header + 23:00 Discount Timer */}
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
              {hasMessage && hasMotto
                ? '한마디 · 표어 모두 완료'
                : hasMessage
                ? '한마디 완료 (표어는 자유 선택)'
                : '표어 완료 (한마디는 자유 선택)'}
            </span>
          )}
          <span className="text-xs font-bold text-slate-500 hidden sm:inline">
            · 현재 {activeParticipantCount}명 참여 중
          </span>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {renderDeadlineStatusBadge('light')}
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
            로그아웃
          </button>
        </div>
      </div>

      {/* Returning User Banner + Dispute Link */}
      {(hasMessage || hasMotto) && openView === 'HUB' && (
        <div className="bg-white/90 rounded-2xl px-4 py-3.5 border border-[#03317b]/15 shadow-xs flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-5 h-5 text-[#03317b] shrink-0" />
            <span className="text-xs sm:text-sm text-slate-700 font-medium">
              <strong className="font-extrabold text-[#0b1933]">
                {hasMessage && hasMotto
                  ? '두 가지 모두 참여 완료되었습니다!'
                  : '1개 항목 참여가 정상 등록되었습니다! (1개만 참여하셔도 됩니다)'}
              </strong>{' '}
              온종일 언제든 다른 성도님들의 한마디 등불과 예상 표어를 둘러보고 공감(❤️)을 누르실 수 있습니다.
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
                  reason: '본인이 작성한 적 없는데 이미 작성되어 있습니다 (관리자 확인 및 초기화 요청)',
                });
                setDisputeSent(true);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-xs font-extrabold text-rose-700 cursor-pointer shrink-0 transition"
            >
              <HelpCircle className="w-3.5 h-3.5" />
              제가 쓴 게 아니에요 (관리자 확인 요청)
            </button>
          ) : (
            <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#eef4ff] border border-[#03317b]/20 text-xs font-extrabold text-[#03317b]">
              ✓ 관리자에게 확인 메시지가 전송되었습니다
            </span>
          )}
        </div>
      )}

      {/* SUBVIEW 1: HUB */}
      {openView === 'HUB' && (
        <div className="space-y-5 pt-8">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Card 1: Warm Message Lantern */}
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
                    자유 참여 01 · 본당 현수막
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
                  청순이와 함께 남긴 한마디 등불이 본당 스크린과 대형 현수막을 아름답게 수놓습니다.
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

              <div className="pt-2 space-y-2">
                {!hasMessage ? (
                  <>
                    <button
                      type="button"
                      onClick={() => setOpenView('WRITE_MESSAGE')}
                      className="w-full py-4 px-5 rounded-2xl brand-gold-btn font-extrabold text-base flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <span>한마디 등불 작성하기</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setOpenView('CANVAS')}
                      className="w-full py-2.5 px-4 rounded-xl bg-[#f3f6fb] hover:bg-[#e5ecf9] text-xs sm:text-sm font-extrabold text-[#03317b] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Eye className="w-4 h-4" />
                      작성 전 성도님들 한마디 등불 먼저 구경하기
                    </button>
                  </>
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

            {/* Card 2: Motto Prediction & Empathy */}
            <section className="brand-royal-hero rounded-[1.75rem] p-6 sm:p-7 relative overflow-hidden text-white flex flex-col justify-between space-y-5">
              <img
                src={CHEONGRANGI_AWARD_SRC}
                alt="트로피를 든 청랑이"
                draggable={false}
                className="pointer-events-none select-none absolute -bottom-3 -right-3 h-28 sm:h-34 w-auto drop-shadow-[0_12px_24px_rgba(0,0,0,0.45)] opacity-95 z-10"
              />

              <div className="space-y-3 relative z-20 pr-24 sm:pr-30">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="px-2.5 py-1 rounded-lg brand-gold-badge font-extrabold text-xs">
                    자유 참여 02 · 총 6명 특별 시상!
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
                <p className="text-xs sm:text-sm text-blue-100/90 leading-relaxed">
                  적중률 1~3위 <strong>🔮{'\u00A0'}{MOTTO_PROPHET_TITLE}</strong>뿐 아니라,{' '}
                  <strong className="text-[#fde9a7] underline decoration-rose-400 underline-offset-4">
                    정답과 달라도 하트(❤️)를 많이 받으면 💓{'\u00A0'}{MOTTO_EMPATHY_TITLE}(공감상 1~3위)
                  </strong>
                  을 받아가실 수 있습니다!
                </p>

                <button
                  type="button"
                  onClick={() => setOpenView('MOTTO_PROMO')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-500/25 hover:bg-rose-500/35 border border-rose-300/45 text-xs font-extrabold text-rose-100 cursor-pointer transition"
                >
                  <Gift className="w-3.5 h-3.5 text-[#fde9a7] shrink-0" aria-hidden="true" />
                  <span>2대 시상 &amp; 공감상 혜택 공지 보기</span>
                </button>

                {liveRecord.motto && (
                  <div className="p-3.5 rounded-2xl bg-white/12 backdrop-blur-md border border-white/20 space-y-0.5">
                    <span className="text-[10px] font-bold text-[#fde9a7] block">내 제출 표어</span>
                    <p className="font-jua text-lg sm:text-xl text-white quote-balanced">
                      “{formatKoreanText(stripYearPrefix(liveRecord.motto.rawText))}”
                    </p>
                  </div>
                )}
              </div>

              <div className="pt-2 relative z-20 pr-24 sm:pr-30 space-y-2">
                {!hasMotto ? (
                  <>
                    <button
                      type="button"
                      onClick={handleOpenMottoEntry}
                      className="w-full py-4 px-5 rounded-2xl brand-gold-btn font-extrabold text-sm sm:text-base flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <span>예상 표어 도전하기</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setOpenView('MOTTO_FEED')}
                      className="w-full py-2.5 px-4 rounded-xl bg-white/12 hover:bg-white/22 border border-white/20 text-xs sm:text-sm font-extrabold text-[#fde9a7] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Heart className="w-3.5 h-3.5" />
                      작성 전 예상 표어 구경 &amp; 공감 투표하기
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => setOpenView('MOTTO_FEED')}
                    className="w-full py-4 px-5 rounded-2xl bg-white/15 hover:bg-white/25 backdrop-blur-md border border-[#fde9a7]/50 text-[#fde9a7] font-extrabold text-sm sm:text-base cursor-pointer transition"
                  >
                    성도님들 표어 보고 공감(❤️) 투표하기
                  </button>
                )}
              </div>
            </section>
          </div>
        </div>
      )}

      {/* SUBVIEW 2: WRITE MESSAGE */}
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

            <div className="rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3 flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs sm:text-sm font-bold text-rose-950 flex items-center gap-2">
                <Heart className="w-4 h-4 fill-rose-600 text-rose-600 shrink-0" aria-hidden="true" />
                <span>
                  정답과 달라도 성도님들 하트(❤️)를 많이 받으면{' '}
                  <strong className="text-rose-700 font-black">💓 『{MOTTO_EMPATHY_TITLE}』(1~3위)</strong>을 수상합니다!
                </span>
              </p>
              <button
                type="button"
                onClick={() => setOpenView('MOTTO_PROMO')}
                className="text-xs font-extrabold text-[#03317b] underline underline-offset-2 cursor-pointer shrink-0"
              >
                시상 안내 보기
              </button>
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

            {renderConnectionGuidanceTip('submit')}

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

      {/* SUBVIEW 2.5: PRE-MOTTO SPECIAL AWARD PROMOTIONAL NOTICE (하늘과 통했상 & 우리 마음 통했상!) */}
      {openView === 'MOTTO_PROMO' && (
        <div className="max-w-4xl mx-auto space-y-5">
          <div className="brand-royal-hero rounded-[2rem] p-6 sm:p-8 text-white relative overflow-hidden shadow-xl border-2 border-[#f2c75c]/55">
            <div className="relative z-20 text-center max-w-2xl mx-auto space-y-3">
              <span className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full brand-gold-badge text-xs sm:text-sm font-black shadow-md">
                <Megaphone className="w-4 h-4 shrink-0" aria-hidden="true" />
                시온의 밤 특별 시상 공지 · 꼭 참여해서 받아가세요!
              </span>
              <h2 className="text-2xl sm:text-4xl font-black tracking-tight leading-tight">
                정답을 못 맞혀도{' '}
                <span className="text-gold-gradient">수상의 주인공</span>이 될 수 있습니다!
              </h2>
              <p className="text-xs sm:text-base text-blue-100/95 font-semibold leading-relaxed">
                {yearLabel} 새해 표어 이벤트는 <strong className="text-[#fde9a7]">두 가지 부문에서 각각 1~3위(총 6명!)</strong>를 송구영신예배 현장에서 특별 시상합니다.
              </p>
            </div>

            {/* 2 Award Promotional Cards */}
            <div className="relative z-20 grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5 mt-6">
              {/* Award 1: 하늘과 통했상 */}
              <article className="rounded-3xl bg-[#011536]/90 border-2 border-[#fde9a7]/50 p-5 sm:p-6 flex flex-col justify-between gap-4 shadow-lg">
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-3 py-1 rounded-full bg-[#fde9a7]/20 border border-[#fde9a7]/45 text-[#fde9a7] text-xs font-black">
                      시상 부문 01 · 1~3위 (3명)
                    </span>
                    <span className="text-xs font-extrabold text-amber-200">적중 예언자상</span>
                  </div>

                  <div className="flex items-center gap-3.5 bg-white/8 rounded-2xl p-3.5 border border-white/12">
                    <img
                      src={CHEONGRANGI_AWARD_SRC}
                      alt="황금 트로피를 든 청랑이"
                      width={88}
                      height={95}
                      className="w-20 sm:w-22 h-auto shrink-0 drop-shadow-[0_8px_16px_rgba(0,0,0,0.45)]"
                    />
                    <div className="space-y-1">
                      <span className="text-[11px] font-extrabold text-[#fde9a7] block">
                        🔮 공식 표어 정밀 채점 본상
                      </span>
                      <h3 className="font-jua text-2xl sm:text-3xl text-white tracking-tight">
                        『{MOTTO_PROPHET_TITLE}』
                      </h3>
                      <p className="text-xs font-bold text-amber-200">
                        “새해 표어, 내가 제일 비슷하게 맞혔다!”
                      </p>
                    </div>
                  </div>

                  <p className="text-xs sm:text-sm text-blue-100/95 leading-relaxed font-medium">
                    송구영신예배에서 발표될 <strong className="text-white">{yearLabel} 공식 표어</strong>와 핵심 단어·어순·띄어쓰기 일치 점수가 가장 높은 <strong className="text-[#fde9a7]">1~3위 성도님</strong>께 수여됩니다! 완벽히 똑같지 않아도 부분 점수 최고점이면 수상합니다.
                  </p>
                </div>

                <div className="rounded-xl bg-white/8 px-3.5 py-2.5 text-[11px] sm:text-xs font-bold text-blue-200 flex items-center gap-2">
                  <Award className="w-4 h-4 text-[#fde9a7] shrink-0" aria-hidden="true" />
                  <span>현장 참석 본인 시상 (불참 시 다음 순위 자동 승계!)</span>
                </div>
              </article>

              {/* Award 2: 우리 마음 통했상 (Empathy Spotlight!) */}
              <article className="rounded-3xl bg-gradient-to-br from-[#fff5f7] via-[#fff9fb] to-[#fef3c7] text-[#0b1933] border-3 border-rose-400 p-5 sm:p-6 flex flex-col justify-between gap-4 shadow-xl relative">
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="px-3 py-1 rounded-full bg-rose-600 text-white text-xs font-black shadow-xs">
                      ★ 주목! 시상 부문 02 · 1~3위 (3명)
                    </span>
                    <span className="text-xs font-black text-rose-700">정답 달라도 수상 OK!</span>
                  </div>

                  <div className="flex items-center gap-3 bg-white rounded-2xl p-3.5 border-2 border-rose-200 shadow-xs">
                    <div className="relative shrink-0 flex items-end">
                      <img
                        src={CHEONGSUNI_SRC}
                        alt="소망 등불과 함께 응원하는 청순이"
                        width={84}
                        height={96}
                        className="w-19 sm:w-21 h-auto drop-shadow-md"
                      />
                      {/* Vector Rose-Gold Heart Empathy Trophy Emblem */}
                      <svg
                        aria-hidden="true"
                        viewBox="0 0 64 64"
                        className="w-11 h-11 -ml-4 mb-0.5 drop-shadow-md shrink-0"
                      >
                        <defs>
                          <linearGradient id="empHeartGrad" x1="0" y1="0" x2="1" y2="1">
                            <stop offset="0%" stopColor="#fb7185" />
                            <stop offset="55%" stopColor="#e11d48" />
                            <stop offset="100%" stopColor="#be123c" />
                          </linearGradient>
                          <linearGradient id="empGoldGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#fde68a" />
                            <stop offset="100%" stopColor="#d97706" />
                          </linearGradient>
                        </defs>
                        <circle cx="32" cy="32" r="30" fill="#fff1f2" stroke="#f43f5e" strokeWidth="3" />
                        <path
                          d="M32 45 C32 45 15 34.5 15 23.5 C15 17.8 19.5 13.5 24.8 13.5 C28.1 13.5 30.8 15.2 32 17.8 C33.2 15.2 35.9 13.5 39.2 13.5 C44.5 13.5 49 17.8 49 23.5 C49 34.5 32 45 32 45 Z"
                          fill="url(#empHeartGrad)"
                          stroke="#881337"
                          strokeWidth="2.2"
                        />
                        <path
                          d="M23 20.5 C21 22 20.8 25 22 27"
                          stroke="#ffe4e6"
                          strokeWidth="2.4"
                          strokeLinecap="round"
                          fill="none"
                        />
                        <rect x="27" y="45" width="10" height="5" rx="2" fill="url(#empGoldGrad)" stroke="#78350f" strokeWidth="1.8" />
                        <rect x="21" y="50" width="22" height="5.5" rx="2.5" fill="url(#empGoldGrad)" stroke="#78350f" strokeWidth="1.8" />
                      </svg>
                    </div>

                    <div className="space-y-1">
                      <span className="text-[11px] font-black text-rose-600 block">
                        💓 성도 실시간 하트(❤️) 투표상
                      </span>
                      <h3 className="font-jua text-2xl sm:text-3xl text-[#0b1933] tracking-tight">
                        『{MOTTO_EMPATHY_TITLE}』
                      </h3>
                      <p className="text-xs font-extrabold text-rose-700">
                        “성도님들 마음을 울린 인기 원픽 표어!”
                      </p>
                    </div>
                  </div>

                  <p className="text-xs sm:text-sm text-slate-700 leading-relaxed font-semibold">
                    공식 표어 정답을 못 맞히셔도 괜찮습니다! 하루 동안{' '}
                    <strong className="text-rose-700 font-extrabold">
                      우리 성도님들이 눌러주신 실시간 공감 하트(❤️)를 가장 많이 받은 1~3위 성도님
                    </strong>
                    께 드리는 인기 공감상입니다!
                  </p>
                </div>

                <div className="rounded-xl bg-rose-100/85 border border-rose-200 px-3.5 py-2.5 text-[11px] sm:text-xs font-extrabold text-rose-900 flex items-center gap-2">
                  <Heart className="w-4 h-4 fill-rose-600 text-rose-600 shrink-0" aria-hidden="true" />
                  <span>‘{MOTTO_PROPHET_TITLE}’ 수상자 제외 → 더 많은 성도님께 수상 기회!</span>
                </div>
              </article>
            </div>

            {/* Extra Participation Tip Banner */}
            <div className="relative z-20 mt-5 rounded-2xl bg-white/12 border border-[#fde9a7]/35 px-4 py-3.5 text-center space-y-1">
              <p className="text-xs sm:text-sm font-extrabold text-[#fde9a7]">
                💡 참여 꿀팁: 내 표어도 1회 꼭 남기고, 다른 성도님들의 표어에도 공감 하트(❤️)를 듬뿍 눌러주세요!
              </p>
              <p className="text-[11px] sm:text-xs text-blue-100/90 font-medium">
                성도님들이 눌러주시는 하트 하나하나가 실시간으로 집계되어 『{MOTTO_EMPATHY_TITLE}』 수상자를 결정합니다.
              </p>
            </div>

            {/* Action CTA Buttons */}
            <div className="relative z-20 mt-6 flex flex-col sm:flex-row items-stretch justify-center gap-3">
              {!hasMotto ? (
                <button
                  type="button"
                  onClick={() => {
                    setMottoPromoSeen(true);
                    setOpenView('WRITE_MOTTO');
                  }}
                  className="flex-1 py-4 px-6 rounded-2xl brand-gold-btn font-black text-base sm:text-lg inline-flex items-center justify-center gap-2 cursor-pointer shadow-lg"
                >
                  <span>✍️ 지금 표어 작성하고 2가지 상 도전하기</span>
                  <ArrowRight className="w-5 h-5 shrink-0" aria-hidden="true" />
                </button>
              ) : (
                <div className="flex-1 py-4 px-6 rounded-2xl bg-emerald-500/20 border border-emerald-300/45 text-emerald-100 font-extrabold text-sm sm:text-base flex items-center justify-center gap-2">
                  <CheckCircle2 className="w-5 h-5 shrink-0" aria-hidden="true" />
                  <span>내 예상 표어 응모 완료! 이제 하트 투표에 참여해 보세요</span>
                </div>
              )}

              <button
                type="button"
                onClick={() => {
                  setMottoPromoSeen(true);
                  setOpenView('MOTTO_FEED');
                }}
                className="sm:w-auto py-4 px-5 rounded-2xl bg-rose-600 hover:bg-rose-500 text-white font-extrabold text-sm sm:text-base inline-flex items-center justify-center gap-2 cursor-pointer shadow-md transition"
              >
                <Heart className="w-4 h-4 fill-current shrink-0" aria-hidden="true" />
                <span>표어 게시판 구경 &amp; 공감(❤️) 투표하기</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SUBVIEW 3: WRITE MOTTO */}
      {openView === 'WRITE_MOTTO' && !hasMotto && (
        <form
          onSubmit={handleTrySubmitMotto}
          className="max-w-2xl mx-auto bento-card overflow-hidden space-y-0"
        >
          <div className="brand-royal-hero p-6 sm:p-7 relative overflow-hidden text-white border-0">
            <div className="relative z-20 pr-24 sm:pr-32 space-y-1.5">
              <span className="inline-block px-3 py-0.5 rounded-full brand-gold-badge text-[11px] font-extrabold">
                단 1회 도전 · 🔮 {MOTTO_PROPHET_TITLE} & 💓 {MOTTO_EMPATHY_TITLE}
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

            <div className="rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3 flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs sm:text-sm font-bold text-rose-950 flex items-center gap-2">
                <Heart className="w-4 h-4 fill-rose-600 text-rose-600 shrink-0" aria-hidden="true" />
                <span>
                  정답과 달라도 성도님들 하트(❤️)를 많이 받으면{' '}
                  <strong className="text-rose-700 font-black">💓 『{MOTTO_EMPATHY_TITLE}』(1~3위)</strong>을 수상합니다!
                </span>
              </p>
              <button
                type="button"
                onClick={() => setOpenView('MOTTO_PROMO')}
                className="text-xs font-extrabold text-[#03317b] underline underline-offset-2 cursor-pointer shrink-0"
              >
                시상 안내 보기
              </button>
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

            {renderConnectionGuidanceTip('submit')}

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

      {/* SUBVIEW 4: STICKER CLOUD CANVAS (Supports all 5 navigation paths!) */}
      {openView === 'CANVAS' && (
        <StickerCloudCanvas
          participants={participants}
          currentUserId={liveRecord.id}
          hasMyMessage={hasMessage}
          showGoToMottoCta={!hasMotto}
          yearLabel={yearLabel}
          onGoToWriteMessage={() => setOpenView('WRITE_MESSAGE')}
          onGoToWriteMotto={handleOpenMottoEntry}
          onGoToMottoFeed={() => setOpenView('MOTTO_FEED')}
        />
      )}

      {/* SUBVIEW 5: MOTTO PREVIEW FEED (Supports all 5 navigation paths!) */}
      {openView === 'MOTTO_FEED' && (
        <MottoFeedBoard
          participants={participants}
          currentUserId={liveRecord.id}
          yearLabel={yearLabel}
          phase={phase}
          hasMyMotto={hasMotto}
          onToggleLike={onToggleLikeMotto}
          showGoToMessageCta={!hasMessage}
          onGoToWriteMotto={handleOpenMottoEntry}
          onGoToWriteMessage={() => setOpenView('WRITE_MESSAGE')}
          onGoToCanvas={() => setOpenView('CANVAS')}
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
