import React, { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  MonitorPlay,
  QrCode,
  RotateCcw,
  Send,
  Smartphone,
  Sparkles,
  Wand2,
} from 'lucide-react';
import {
  CHEONGRANGI_AWARD_SRC,
  CHEONGRANGI_SRC,
  CHEONGSUNI_PEEK_SRC,
  CHEONGSUNI_SRC,
} from '../lib/mascots';
import { broadcastSfx } from '../lib/soundEffects';
import {
  DEPARTMENT_BADGE_STYLES,
  formatAuthorSignature,
  formatKoreanText,
  STICKER_FONTS,
  STICKER_THEMES,
} from '../lib/styles';
import {
  DEPARTMENTS,
  type Department,
  type StickerFontId,
  type StickerThemeId,
} from '../lib/types';
import { ConfirmDialog } from './ConfirmDialog';

const REHEARSAL_STORAGE_KEY = 'zion_night_rehearsal_v1';
const REHEARSAL_CHANNEL_NAME = 'zion_night_rehearsal_bus';

interface RehearsalEntry {
  id: string;
  department: Department;
  name: string;
  messageText: string;
  mottoText: string;
  theme: StickerThemeId;
  font: StickerFontId;
  createdAt: string;
}

const INITIAL_REHEARSAL_SAMPLES: RehearsalEntry[] = [
  {
    id: 'reh-sample-1',
    department: '자문회',
    name: '김은혜',
    messageText: '브리핑 따라 해보니 글씨도 크고 참 쉽네요! 시온의 밤 기대됩니다!',
    mottoText: '하나 되어 완성하는 영광의 해',
    theme: 'butter',
    font: 'jua',
    createdAt: new Date().toISOString(),
  },
  {
    id: 'reh-sample-2',
    department: '장년회',
    name: '박믿음',
    messageText: '올 한 해 거제 식구들과 함께 달려서 정말 든든했습니다!',
    mottoText: '합심과 도약으로 이루는 약속의 해',
    theme: 'sky-bubble',
    font: 'dodum',
    createdAt: new Date().toISOString(),
  },
];

interface RehearsalSubAppProps {
  yearLabel: string;
  onExitToMain?: () => void;
}

export const RehearsalSubApp: React.FC<RehearsalSubAppProps> = ({
  yearLabel,
  onExitToMain,
}) => {
  // Default to SCREEN on wide desktop monitors during briefing, or MOBILE on phones
  const [viewMode, setViewMode] = useState<'MOBILE_PRACTICE' | 'BRIEFING_SCREEN'>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('screen') === '1') return 'BRIEFING_SCREEN';
    }
    return 'MOBILE_PRACTICE';
  });

  const [entries, setEntries] = useState<RehearsalEntry[]>(() => {
    try {
      const raw = localStorage.getItem(REHEARSAL_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore
    }
    return INITIAL_REHEARSAL_SAMPLES;
  });

  // Persist & cross-tab sync (completely isolated from real event storage!)
  useEffect(() => {
    try {
      localStorage.setItem(REHEARSAL_STORAGE_KEY, JSON.stringify(entries));
    } catch {
      // ignore
    }
  }, [entries]);

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === REHEARSAL_STORAGE_KEY && e.newValue) {
        try {
          const parsed = JSON.parse(e.newValue);
          if (Array.isArray(parsed)) setEntries(parsed);
        } catch {
          // ignore
        }
      }
    };
    window.addEventListener('storage', onStorage);

    let bc: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      bc = new BroadcastChannel(REHEARSAL_CHANNEL_NAME);
      bc.onmessage = (ev) => {
        if (ev.data?.type === 'SYNC_REHEARSAL' && Array.isArray(ev.data.entries)) {
          setEntries(ev.data.entries);
          broadcastSfx.playLanternArrival();
        }
      };
    }

    return () => {
      window.removeEventListener('storage', onStorage);
      bc?.close();
    };
  }, []);

  const broadcastEntries = (next: RehearsalEntry[]) => {
    setEntries(next);
    if (typeof BroadcastChannel !== 'undefined') {
      const bc = new BroadcastChannel(REHEARSAL_CHANNEL_NAME);
      bc.postMessage({ type: 'SYNC_REHEARSAL', entries: next });
      bc.close();
    }
  };

  // Rehearsal URL & QR Code
  const rehearsalUrl = useMemo(() => {
    if (typeof window === 'undefined') return '';
    const u = new URL(window.location.href);
    u.search = '?rehearsal=1';
    return u.toString();
  }, []);

  const [qrDataUrl, setQrDataUrl] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!rehearsalUrl) return;
    QRCode.toDataURL(rehearsalUrl, {
      width: 360,
      margin: 2,
      color: { dark: '#03317b', light: '#ffffff' },
    })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(''));
  }, [rehearsalUrl]);

  // Step-by-Step Senior-Friendly Practice Wizard State
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [dept, setDept] = useState<Department>('장년회');
  const [name, setName] = useState('');
  const [last4, setLast4] = useState('');
  const [practiceMsg, setPracticeMsg] = useState('');
  const [practiceMotto, setPracticeMotto] = useState('');
  const [stepError, setStepError] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submittedEntry, setSubmittedEntry] = useState<RehearsalEntry | null>(null);

  const handleCopyRehearsalLink = async () => {
    try {
      await navigator.clipboard.writeText(rehearsalUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  const handleConfirmPracticeSubmit = () => {
    setConfirmOpen(false);
    const themes: StickerThemeId[] = ['butter', 'sky-bubble', 'mint', 'peach', 'lavender'];
    const fonts: StickerFontId[] = ['jua', 'dodum', 'gaegu'];
    const created: RehearsalEntry = {
      id: `reh-${Date.now()}`,
      department: dept,
      name: name.trim(),
      messageText: practiceMsg.trim() || '올 한 해 함께여서 정말 감사했습니다!',
      mottoText: practiceMotto.trim() || '하나 된 마음으로 비상하는 해',
      theme: themes[entries.length % themes.length],
      font: fonts[entries.length % fonts.length],
      createdAt: new Date().toISOString(),
    };
    setSubmittedEntry(created);
    broadcastSfx.playLanternArrival();
    broadcastEntries([created, ...entries]);
    setStep(4);
  };

  const handleSimulateIncoming = () => {
    const samplePool = [
      { d: '부녀회' as Department, n: '이소망', m: '브리핑 시간에 다 같이 따라 하니 너무 재밌어요!', t: '사랑과 합심으로 도약하는 해' },
      { d: '자문회' as Department, n: '정평강', m: '글자가 큼직해서 돋보기 없이도 잘 누르겠네요!', t: '말씀 안에서 하나 되어 완성하는 해' },
      { d: '청년회' as Department, n: '최하늘', m: '12월 31일 아침 6시에 제일 먼저 등불 띄우겠습니다!', t: '빛나는 비전으로 함께 나는 해' },
    ];
    const pick = samplePool[entries.length % samplePool.length];
    const sim: RehearsalEntry = {
      id: `reh-sim-${Date.now()}`,
      department: pick.d,
      name: pick.n,
      messageText: pick.m,
      mottoText: pick.t,
      theme: 'butter',
      font: 'jua',
      createdAt: new Date().toISOString(),
    };
    broadcastSfx.playLanternArrival();
    broadcastEntries([sim, ...entries]);
  };

  return (
    <div className="min-h-[100dvh] bg-[#f3f7fe] pb-16">
      {/* Top Distinct Rehearsal Mode Ribbon (Clearly distinguishes Practice from Real Event!) */}
      <header className="bg-emerald-900 text-white border-b-2 border-emerald-400/60 px-4 py-3 sticky top-0 z-40 shadow-md">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 flex-wrap">
            {onExitToMain && (
              <button
                type="button"
                onClick={onExitToMain}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-extrabold text-white cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                본 행사 앱으로
              </button>
            )}
            <span className="px-3 py-1 rounded-full bg-emerald-300 text-emerald-950 text-xs font-black">
              🎓 광고·브리핑 따라하기 연습용 서브앱
            </span>
            <span className="text-xs sm:text-sm font-bold text-emerald-100">
              여기에 적으시는 내용은 실제 본 행사 데이터에 섞이지 않으니 안심하고 눌러보세요!
            </span>
          </div>

          <div
            role="group"
            aria-label="리허설 화면 모드 전환"
            className="flex items-center gap-1.5 bg-emerald-950/80 p-1 rounded-xl border border-emerald-400/40"
          >
            <button
              type="button"
              aria-pressed={viewMode === 'MOBILE_PRACTICE'}
              onClick={() => setViewMode('MOBILE_PRACTICE')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer transition ${
                viewMode === 'MOBILE_PRACTICE'
                  ? 'bg-amber-300 text-slate-950'
                  : 'text-emerald-100 hover:bg-white/10'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" />
              성도님 따라하기 (왕글씨)
            </button>
            <button
              type="button"
              aria-pressed={viewMode === 'BRIEFING_SCREEN'}
              onClick={() => setViewMode('BRIEFING_SCREEN')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer transition ${
                viewMode === 'BRIEFING_SCREEN'
                  ? 'bg-amber-300 text-slate-950'
                  : 'text-emerald-100 hover:bg-white/10'
              }`}
            >
              <MonitorPlay className="w-3.5 h-3.5" />
              본당 브리핑 스크린 (QR+실시간)
            </button>
          </div>
        </div>
      </header>

      {/* =====================================================================
          MODE A: ELDER-FRIENDLY LARGE-FONT STEP-BY-STEP PRACTICE WIZARD
         ===================================================================== */}
      {viewMode === 'MOBILE_PRACTICE' ? (
        <div className="max-w-xl mx-auto px-4 py-6 space-y-5">
          {/* Friendly Mascot Guide Header */}
          <div className="brand-royal-hero rounded-3xl p-5 sm:p-6 text-white relative overflow-hidden">
            <div className="relative z-20 pr-20 sm:pr-28 space-y-1.5">
              <span className="inline-block px-3 py-1 rounded-full bg-emerald-400 text-slate-950 text-xs font-black">
                연습 {step} / 4 단계
              </span>
              <h1 className="text-2xl sm:text-3xl font-black leading-snug">
                시온의 밤 참여 리허설
              </h1>
              <p className="text-sm sm:text-base text-blue-100 font-semibold leading-relaxed">
                인도자의 안내에 맞춰 큰 버튼을 천천히 한 번씩 눌러보세요!
              </p>
            </div>
            <img
              src={CHEONGSUNI_SRC}
              alt="안내하는 청순이"
              className="pointer-events-none absolute -bottom-2 right-2 h-28 sm:h-32 w-auto drop-shadow-xl z-10"
            />
          </div>

          {/* Step Progress Bar */}
          <div className="grid grid-cols-4 gap-2" aria-label="리허설 진행 단계">
            {[
              { n: 1, label: '1. 소속 선택' },
              { n: 2, label: '2. 성함 입력' },
              { n: 3, label: '3. 글 적기' },
              { n: 4, label: '4. 연습 완료' },
            ].map((s) => (
              <div
                key={s.n}
                className={`py-2 px-1 rounded-xl text-center text-xs sm:text-sm font-extrabold border ${
                  step === s.n
                    ? 'bg-[#03317b] text-[#fde9a7] border-[#03317b] shadow-sm'
                    : step > s.n
                    ? 'bg-emerald-100 text-emerald-900 border-emerald-300'
                    : 'bg-white text-slate-400 border-slate-200'
                }`}
              >
                {s.label}
              </div>
            ))}
          </div>

          {/* STEP 1: GIANT DEPARTMENT BUTTONS */}
          {step === 1 && (
            <section className="bento-card p-6 sm:p-7 space-y-5">
              <div className="space-y-1">
                <span className="text-sm font-black text-[#03317b]">첫 번째 순서</span>
                <h2 className="text-xl sm:text-2xl font-black text-[#0b1933]">
                  본인의 소속 회를 한 번 눌러주세요
                </h2>
              </div>

              <div className="grid grid-cols-2 gap-3">
                {DEPARTMENTS.map((d) => {
                  const selected = dept === d;
                  return (
                    <button
                      key={d}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setDept(d)}
                      className={`py-4 px-3 rounded-2xl text-base sm:text-lg font-black border-2 transition cursor-pointer flex items-center justify-center gap-2 ${
                        selected
                          ? 'brand-royal-btn text-white border-[#03317b] shadow-md'
                          : 'bg-[#f4f7fc] text-slate-800 border-slate-200 hover:bg-[#e6eefc]'
                      }`}
                    >
                      {selected && <Check className="w-5 h-5 text-[#fde9a7] shrink-0" />}
                      <span>{d}</span>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => setStep(2)}
                className="w-full py-4 px-6 rounded-2xl brand-gold-btn text-lg sm:text-xl font-black flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>[{dept}] 선택 완료 · 다음으로</span>
                <ArrowRight className="w-6 h-6" />
              </button>
            </section>
          )}

          {/* STEP 2: LARGE NAME & LAST 4 DIGITS */}
          {step === 2 && (
            <section className="bento-card p-6 sm:p-7 space-y-5">
              <div className="space-y-1">
                <span className="text-sm font-black text-[#03317b]">두 번째 순서 ({dept})</span>
                <h2 className="text-xl sm:text-2xl font-black text-[#0b1933]">
                  성함과 전화번호 뒷자리 4자리를 적어주세요
                </h2>
                <p className="text-sm text-slate-600 font-semibold">
                  전화번호는 동명이인 구별에만 쓰이며 화면에 절대 공개되지 않습니다.
                </p>
              </div>

              <div className="space-y-4">
                <div>
                  <label htmlFor="reh-name" className="block text-base font-black text-[#0b1933] mb-2">
                    성함 (예: 홍길동)
                  </label>
                  <input
                    id="reh-name"
                    type="text"
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value);
                      setStepError(null);
                    }}
                    placeholder="여기를 눌러 성함을 적으세요"
                    className="soft-input w-full px-4 py-4 text-xl font-black text-[#0b1933]"
                  />
                </div>

                <div>
                  <label htmlFor="reh-last4" className="block text-base font-black text-[#0b1933] mb-2">
                    휴대폰 맨 뒤 숫자 4자리 (예: 1234)
                  </label>
                  <input
                    id="reh-last4"
                    type="text"
                    inputMode="numeric"
                    maxLength={4}
                    value={last4}
                    onChange={(e) => {
                      setLast4(e.target.value.replace(/\D/g, '').slice(0, 4));
                      setStepError(null);
                    }}
                    placeholder="숫자 4자리 입력"
                    className="soft-input w-full px-4 py-4 text-2xl font-black tracking-[0.25em] text-[#0b1933] placeholder:tracking-normal placeholder:text-lg"
                  />
                </div>
              </div>

              {stepError && (
                <p role="alert" className="p-3.5 rounded-2xl bg-rose-50 text-rose-800 text-sm font-extrabold">
                  {stepError}
                </p>
              )}

              <div className="flex gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="px-5 py-4 rounded-2xl bg-slate-100 text-slate-700 font-extrabold text-base cursor-pointer"
                >
                  이전
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (name.trim().length < 2) {
                      setStepError('성함을 두 글자 이상 적어주세요.');
                      return;
                    }
                    if (!/^\d{4}$/.test(last4)) {
                      setStepError('휴대폰 뒷자리 숫자 4자리를 적어주세요.');
                      return;
                    }
                    setStepError(null);
                    setStep(3);
                  }}
                  className="flex-1 py-4 px-5 rounded-2xl brand-royal-btn text-lg font-black flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>글 적으러 가기</span>
                  <ArrowRight className="w-5 h-5 text-[#fde9a7]" />
                </button>
              </div>
            </section>
          )}

          {/* STEP 3: PRACTICE MESSAGE & MOTTO + 1-TAP AUTOFILL HELPER FOR SENIORS */}
          {step === 3 && (
            <section className="bento-card-gold p-6 sm:p-7 relative space-y-5 pt-9">
              <img
                src={CHEONGSUNI_PEEK_SRC}
                alt=""
                aria-hidden="true"
                className="pointer-events-none absolute -top-12 right-6 h-20 w-auto"
              />

              <div className="space-y-1.5">
                <span className="text-sm font-black text-[#7c5308] bg-[#fef4d1] px-3 py-1 rounded-full">
                  세 번째 순서 · 연습 전송해보기
                </span>
                <h2 className="text-xl sm:text-2xl font-black text-[#0b1933] pt-1">
                  따뜻한 한마디와 예상 표어를 적어보세요!
                </h2>
                <p className="text-sm text-slate-600 font-semibold">
                  지금 타자가 느리신 분은 아래 <strong>&lsquo;예시 문구 자동 넣기&rsquo;</strong> 버튼을 눌러도 똑같이 체험하실 수 있습니다.
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  setPracticeMsg('올 한 해 거제교회 식구들과 함께여서 참 행복했습니다!');
                  setPracticeMotto('하나 된 마음으로 소망을 이루는 해');
                  setStepError(null);
                }}
                className="w-full py-3 px-4 rounded-2xl bg-emerald-50 hover:bg-emerald-100 border-2 border-emerald-300 text-emerald-900 font-black text-sm sm:text-base inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Wand2 className="w-5 h-5 text-emerald-700" />
                타자가 힘드시면 터치! (예시 문구 자동 넣기)
              </button>

              <div className="space-y-4">
                <div>
                  <label htmlFor="reh-msg" className="block text-base font-black text-[#0b1933] mb-1.5">
                    1) 올해의 감사 한마디 (현수막·등불 체험)
                  </label>
                  <textarea
                    id="reh-msg"
                    rows={2}
                    maxLength={50}
                    value={practiceMsg}
                    onChange={(e) => {
                      setPracticeMsg(e.target.value);
                      setStepError(null);
                    }}
                    placeholder="예: 올 한 해 함께여서 정말 감사했습니다!"
                    className="soft-input w-full p-4 text-lg font-bold text-[#0b1933]"
                  />
                </div>

                <div>
                  <label htmlFor="reh-motto" className="block text-base font-black text-[#0b1933] mb-1.5">
                    2) 내가 상상하는 {yearLabel} 신천지 표어 (하늘과 통했상 체험)
                  </label>
                  <input
                    id="reh-motto"
                    type="text"
                    maxLength={35}
                    value={practiceMotto}
                    onChange={(e) => {
                      setPracticeMotto(e.target.value);
                      setStepError(null);
                    }}
                    placeholder="예: 사명완수의 해"
                    className="soft-input w-full p-4 text-lg font-bold text-[#0b1933]"
                  />
                </div>
              </div>

              {stepError && (
                <p role="alert" className="p-3.5 rounded-2xl bg-rose-50 text-rose-800 text-sm font-extrabold">
                  {stepError}
                </p>
              )}

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="px-5 py-4 rounded-2xl bg-slate-100 text-slate-700 font-extrabold text-base cursor-pointer"
                >
                  이전
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (practiceMsg.trim().length < 2 && practiceMotto.trim().length < 2) {
                      setStepError('한마디 또는 예상 표어를 적거나 위의 [예시 문구 자동 넣기]를 눌러주세요!');
                      return;
                    }
                    setConfirmOpen(true);
                  }}
                  className="flex-1 py-4 px-5 rounded-2xl brand-royal-btn text-lg font-black flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Send className="w-5 h-5 text-[#fde9a7]" />
                  <span>연습 등불 띄워보기!</span>
                </button>
              </div>
            </section>
          )}

          {/* STEP 4: SUCCESS CELEBRATION */}
          {step === 4 && submittedEntry && (
            <section className="bento-card-gold p-6 sm:p-8 text-center space-y-5">
              <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-700 mx-auto flex items-center justify-center">
                <CheckCircle2 className="w-10 h-10" />
              </div>

              <div className="space-y-1.5">
                <span className="inline-block px-3 py-1 rounded-full bg-emerald-600 text-white text-xs font-extrabold">
                  🎉 따라하기 리허설 100% 성공!
                </span>
                <h2 className="text-2xl sm:text-3xl font-black text-[#0b1933]">
                  {submittedEntry.name} 성도님, 완벽하게 해내셨습니다!
                </h2>
                <p className="text-sm sm:text-base text-slate-600 font-semibold leading-relaxed">
                  방금 보내신 연습 등불이 본당 앞 브리핑 화면에도 실시간으로 떠올랐습니다!
                  <br />
                  <strong className="text-[#03317b]">
                    12월 31일 아침 06:00 ~ 밤 23:00
                  </strong>{' '}
                  본 행사 때도 똑같이 참여하시면 됩니다.
                </p>
              </div>

              <div className="zion-night-canvas rounded-3xl p-5 text-left space-y-3">
                <div className="bg-[#fffbeb] border-2 border-[#f5cc66] rounded-2xl p-4 shadow-lg">
                  <p className="font-jua text-xl text-[#26190b] text-center quote-balanced">
                    {formatKoreanText(submittedEntry.messageText)}
                  </p>
                  <p className="font-jua text-sm text-[#5c3f1c] text-right mt-2">
                    {formatAuthorSignature(submittedEntry.department, submittedEntry.name)}
                  </p>
                </div>
                <div className="bg-white/12 border border-[#fde9a7]/35 rounded-2xl p-3.5 text-center">
                  <span className="text-xs font-extrabold text-[#fde9a7] block">
                    연습 제출한 {yearLabel} 신천지 예상 표어
                  </span>
                  <p className="font-jua text-xl text-white mt-0.5">
                    “{formatKoreanText(submittedEntry.mottoText)}”
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setStep(1);
                  setPracticeMsg('');
                  setPracticeMotto('');
                }}
                className="w-full py-4 px-5 rounded-2xl brand-royal-btn font-black text-base sm:text-lg inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <RotateCcw className="w-5 h-5 text-[#fde9a7]" />
                처음부터 한 번 더 연습해보기
              </button>
            </section>
          )}

          {/* Same 2nd Confirmation Dialog Experience as Main Event */}
          <ConfirmDialog
            open={confirmOpen}
            title={'본 행사에서는 1회 확정 후\n수정이 안 됩니다! 확정해 볼까요?'}
            warningText="지금은 브리핑 연습 모드이므로 언제든 다시 연습하실 수 있습니다. 실제 당일에는 이 창에서 최종 확정됩니다!"
            previewLabel="본당 브리핑 화면에 띄울 내 연습 등불"
            previewContent={
              <div className="space-y-1.5 text-center">
                <p className="font-jua text-xl text-[#03317b] quote-balanced">
                  {formatKoreanText(practiceMsg.trim() || '올 한 해 함께여서 감사했습니다!')}
                </p>
                <p className="text-xs font-extrabold text-slate-500">
                  예상 표어: “{practiceMotto.trim() || '하나 된 마음으로 비상하는 해'}”
                </p>
              </div>
            }
            subNotice="아래 '최종 확정 체험하기' 버튼을 눌러보세요!"
            cancelLabel="다시 고쳐보기"
            confirmLabel="최종 확정 체험하기"
            onCancel={() => setConfirmOpen(false)}
            onConfirm={handleConfirmPracticeSubmit}
          />
        </div>
      ) : (
        /* =====================================================================
           MODE B: SANCTUARY BRIEFING PROJECTOR SCREEN (GIANT QR + LIVE LANTERNS)
           ===================================================================== */
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
          <div className="zion-night-canvas rounded-[2.25rem] border-2 border-[#e5b446]/60 p-6 sm:p-8 text-white shadow-2xl grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            {/* Left Column: Giant Rehearsal QR + 1-2-3 Visual Steps */}
            <div className="lg:col-span-5 bg-[#011638]/85 backdrop-blur-md rounded-3xl p-6 border border-[#fde9a7]/35 flex flex-col justify-between space-y-5 text-center">
              <div className="space-y-2">
                <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full brand-gold-badge text-xs font-black">
                  <QrCode className="w-3.5 h-3.5" />
                  지금 스마트폰 카메라로 비춰보세요!
                </span>
                <h1 className="font-jua text-3xl sm:text-4xl text-[#fde9a7]">
                  시온의 밤 실시간 참여 리허설
                </h1>
                <p className="text-sm text-blue-100/90 font-semibold">
                  본 행사(12/31 06:00 오픈) 전 미리 함께 연습해 보는 시간입니다
                </p>
              </div>

              {qrDataUrl && (
                <div className="mx-auto p-4 bg-white rounded-3xl border-4 border-[#f5cc66] shadow-xl">
                  <img
                    src={qrDataUrl}
                    alt="리허설 서브앱 접속 QR코드"
                    width={240}
                    height={240}
                    className="rounded-xl"
                  />
                </div>
              )}

              <div className="text-left bg-white/8 rounded-2xl p-4 space-y-2 border border-white/15 text-sm">
                <div className="font-extrabold text-[#fde9a7]">📌 3단계 따라하기 순서</div>
                <ol className="space-y-1.5 text-blue-50 font-semibold list-decimal pl-5">
                  <li><strong>소속 회</strong> 큰 버튼을 한 번 터치합니다.</li>
                  <li><strong>성함</strong>과 <strong>휴대폰 뒷자리 4자리</strong>를 입력합니다.</li>
                  <li><strong>연습 한마디·표어</strong>를 적고 최종 확정을 누르면 오른쪽 화면에 내 등불이 바로 뜹니다!</li>
                </ol>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={handleCopyRehearsalLink}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-extrabold text-[#fde9a7] border border-[#fde9a7]/40 cursor-pointer"
                >
                  {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  {copied ? '리허설 전용 링크 복사됨!' : '리허설 전용 링크 복사'}
                </button>
                <button
                  type="button"
                  onClick={handleSimulateIncoming}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl brand-gold-btn text-xs font-black cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" />
                  연습 등불 도착 시연
                </button>
                <button
                  type="button"
                  onClick={() => broadcastEntries(INITIAL_REHEARSAL_SAMPLES)}
                  className="inline-flex items-center gap-1 px-3 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold text-blue-200 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  초기화
                </button>
              </div>
            </div>

            {/* Right Column: Live Incoming Rehearsal Lanterns */}
            <div className="lg:col-span-7 flex flex-col justify-between space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 bg-[#011638]/75 px-5 py-3.5 rounded-2xl border border-[#fde9a7]/30">
                <div className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-full bg-emerald-400 animate-pulse" />
                  <strong className="text-base sm:text-lg font-black text-white">
                    실시간 도착 중인 성도님들의 연습 등불
                  </strong>
                </div>
                <span className="px-3.5 py-1 rounded-full brand-gold-badge text-sm font-black">
                  현재 {entries.length}명 리허설 성공!
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-h-[560px] overflow-y-auto pr-1">
                {entries.map((item, idx) => {
                  const theme = STICKER_THEMES[item.theme] ?? STICKER_THEMES.butter;
                  const font = STICKER_FONTS[item.font] ?? STICKER_FONTS.jua;
                  const badge = DEPARTMENT_BADGE_STYLES[item.department];
                  return (
                    <article
                      key={item.id}
                      className={`rounded-2xl p-4 border-2 shadow-xl transition ${theme.cardBg} ${theme.cardBorder} ${
                        idx === 0 ? 'ring-4 ring-emerald-400/80' : ''
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-xs font-extrabold border ${badge.bg} ${badge.text} ${badge.border}`}
                        >
                          {item.department}
                        </span>
                        {idx === 0 && (
                          <span className="px-2.5 py-0.5 rounded-full bg-emerald-600 text-white text-[11px] font-black">
                            방금 도착 ✨
                          </span>
                        )}
                      </div>

                      <p className={`${font.className} text-xl text-[#26190b] quote-balanced py-1`}>
                        {formatKoreanText(item.messageText)}
                      </p>

                      <div className="mt-2 pt-2 border-t border-amber-900/15 flex items-center justify-between gap-2">
                        <span className="text-xs font-extrabold text-[#03317b] truncate">
                          표어: “{item.mottoText}”
                        </span>
                        <span className="text-xs font-black text-[#5c3f1c] shrink-0">
                          {item.name} 성도님
                        </span>
                      </div>
                    </article>
                  );
                })}
              </div>

              <div className="flex items-center justify-between gap-3 bg-[#011638]/65 rounded-2xl px-5 py-3 border border-white/12">
                <div className="flex items-center gap-3">
                  <img src={CHEONGRANGI_AWARD_SRC} alt="" aria-hidden="true" className="h-11 w-auto" />
                  <p className="text-xs sm:text-sm text-blue-100 font-semibold">
                    본 행사는 <strong className="text-[#fde9a7]">12월 31일 오전 06:00 ~ 밤 23:00</strong>까지 열리며, 하루 종일 서로의 한마디와 예상 표어를 둘러보실 수 있습니다!
                  </p>
                </div>
                <img src={CHEONGRANGI_SRC} alt="" aria-hidden="true" className="hidden sm:block h-10 w-auto" />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
