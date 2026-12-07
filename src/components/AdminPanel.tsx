import React, { useMemo, useState } from 'react';
import {
  Check,
  Download,
  Eye,
  EyeOff,
  FileSpreadsheet,
  Image as ImageIcon,
  LogOut,
  Pencil,
  RotateCcw,
  Settings,
  ShieldAlert,
  Sparkles,
  Star,
  Trophy,
} from 'lucide-react';
import {
  BANNER_ASPECTS,
  downloadParticipantsCsv,
  downloadPngFromSvg,
  downloadSvgFile,
  generateBannerSvg,
} from '../lib/bannerGenerator';
import { computeRankedMottos } from '../lib/scoring';
import { DEPARTMENT_BADGE_STYLES } from '../lib/styles';
import type {
  AppConfig,
  BannerAspectId,
  BannerStyleId,
  DisputeRequest,
  EventPhase,
  ParticipantRecord,
  RankedMottoEntry,
} from '../lib/types';

interface AdminPanelProps {
  config: AppConfig;
  effectivePhase: EventPhase;
  participants: ParticipantRecord[];
  rankedEntries: RankedMottoEntry[];
  disputes: DisputeRequest[];
  onUpdateConfig: (patch: Partial<AppConfig>) => void;
  onUpdateMessageAdmin: (
    participantId: string,
    patch: { editedText?: string; hidden?: boolean; featured?: boolean }
  ) => void;
  onToggleStarredMotto: (participantId: string) => void;
  onResetParticipantRecord: (participantId: string) => void;
  onResolveDispute: (disputeId: string, alsoResetParticipant: boolean) => void;
  onExitRole: () => void;
}

export const AdminPanel: React.FC<AdminPanelProps> = ({
  config,
  effectivePhase,
  participants,
  rankedEntries,
  disputes,
  onUpdateConfig,
  onUpdateMessageAdmin,
  onToggleStarredMotto,
  onResetParticipantRecord,
  onResolveDispute,
  onExitRole,
}) => {
  const [adminTab, setAdminTab] = useState<'BANNER' | 'MESSAGES' | 'MOTTO_SCORING' | 'DISPUTES'>(
    'BANNER'
  );

  // Banner Generator States (Default: Concept B Starry Lanterns per user selection!)
  const [bannerStyle, setBannerStyle] = useState<BannerStyleId>('concept-b');
  const [bannerAspect, setBannerAspect] = useState<BannerAspectId>('500x120');
  const [bannerTitle, setBannerTitle] = useState('거제교회 한 해를 돌아보며 한마디!');
  const [bannerSubTitle, setBannerSubTitle] = useState(
    '신 43년 시온의 밤 · 성도님들의 은혜와 감사의 고백'
  );
  const [pngDownloading, setPngDownloading] = useState(false);

  // Message Curation States
  const [editingMsgId, setEditingMsgId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState('');
  const [msgSearch, setMsgSearch] = useState('');

  // Motto Scoring Preview State
  const [draftAnswer, setDraftAnswer] = useState(config.officialMottoAnswer);
  const [announceSavedMsg, setAnnounceSavedMsg] = useState<string | null>(null);

  // Pastor, MC & Admin Custom Account State (성함 + 번호 뒷자리 4자리)
  const [draftPastorName, setDraftPastorName] = useState(config.pastorName || '강사님');
  const [draftPastorCode, setDraftPastorCode] = useState(config.pastorPasscode || '1231');
  const [draftMcName, setDraftMcName] = useState(config.mcName || '사회자');
  const [draftMcCode, setDraftMcCode] = useState(config.mcPasscode || '2026');
  const [draftAdminName, setDraftAdminName] = useState(config.adminName || '관리자');
  const [draftAdminCode, setDraftAdminCode] = useState(config.adminPasscode || '4344');
  const [draftFirebaseUrl, setDraftFirebaseUrl] = useState(config.firebaseDbUrl || '');
  const [accountSavedMsg, setAccountSavedMsg] = useState<string | null>(null);

  React.useEffect(() => {
    setDraftAnswer(config.officialMottoAnswer);
  }, [config.officialMottoAnswer]);

  const previewRanked = useMemo(
    () => computeRankedMottos(participants, draftAnswer),
    [participants, draftAnswer]
  );

  const svgMarkup = useMemo(
    () =>
      generateBannerSvg({
        participants,
        style: bannerStyle,
        aspect: bannerAspect,
        centerTitle: bannerTitle,
        subTitle: bannerSubTitle,
      }),
    [participants, bannerStyle, bannerAspect, bannerTitle, bannerSubTitle]
  );

  const svgDataUri = useMemo(
    () => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgMarkup)}`,
    [svgMarkup]
  );

  const messageParticipants = useMemo(() => {
    const q = msgSearch.trim().toLowerCase();
    return participants
      .filter((p) => Boolean(p.message))
      .filter((p) => {
        if (!q) return true;
        const txt = (p.message!.editedText ?? p.message!.text).toLowerCase();
        return (
          p.name.toLowerCase().includes(q) ||
          p.department.toLowerCase().includes(q) ||
          txt.includes(q)
        );
      });
  }, [participants, msgSearch]);

  const rankedMap = useMemo(() => {
    const m = new Map<string, { rank: number; total: number }>();
    rankedEntries.forEach((r) => m.set(r.participantId, { rank: r.rank, total: r.score.total }));
    return m;
  }, [rankedEntries]);

  const unresolvedDisputes = disputes.filter((d) => !d.resolved);

  const handleDownloadPng = async () => {
    try {
      setPngDownloading(true);
      const dim = BANNER_ASPECTS[bannerAspect];
      await downloadPngFromSvg(
        svgMarkup,
        dim.width,
        dim.height,
        `거제교회_시온의밤_현수막_${bannerStyle}_${bannerAspect}.png`
      );
    } finally {
      setPngDownloading(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto py-4 px-4 space-y-5 pb-16">
      {/* Admin Header */}
      <header className="brand-royal-hero text-white rounded-3xl p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="px-3 py-1 rounded-full brand-gold-badge font-extrabold text-xs">
            🔒 관리자 전용 대시보드 (본인만 열람 및 다운로드 가능)
          </span>
          <h1 className="font-jua text-2xl sm:text-3xl text-white mt-2">
            시온의 밤 통합 관리 · <span className="text-[#fbe8a6]">성전 본당 현수막 제작소</span>
          </h1>
          <p className="text-xs sm:text-sm text-blue-100/90 mt-0.5">
            현재 참여 인원: <strong>{participants.length}명</strong> (한마디{' '}
            {participants.filter((p) => p.message).length}건 / 예상표어{' '}
            {participants.filter((p) => p.motto).length}건) · 현재 상태:{' '}
            <strong className="text-[#fbe8a6]">{effectivePhase}</strong>
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() =>
              downloadParticipantsCsv(
                participants,
                config.officialMottoAnswer,
                rankedMap,
                '거제교회_시온의밤_전체데이터.csv'
              )
            }
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl brand-gold-btn text-xs sm:text-sm font-extrabold cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4" />
            전체 엑셀(CSV) 다운로드
          </button>
          <button
            type="button"
            onClick={onExitRole}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-xs sm:text-sm font-bold text-white cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            성도 화면으로
          </button>
        </div>
      </header>

      {/* Phase Quick Override Bar */}
      <section className="bg-white rounded-2xl p-4 border border-[#03317b]/20 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Settings className="w-5 h-5 text-[#03317b]" />
          <span className="font-extrabold text-sm text-[#021c47]">행사 진행 단계 제어:</span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: 'AUTO', label: '⏰ 실제 시각 자동연동 (12/31 기준)' },
              { id: 'BEFORE_OPEN', label: '① 오픈 전 대기' },
              { id: 'OPEN', label: '② 참여 오픈중 (18:00~23:55)' },
              { id: 'CLOSED_WAITING', label: '③ 마감·발표대기 (23:55~)' },
              { id: 'ANNOUNCED', label: '④ 표어 발표·순위 공개' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onUpdateConfig({ phaseMode: item.id })}
              className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition cursor-pointer ${
                config.phaseMode === item.id
                  ? 'brand-royal-btn text-[#fbe8a6]'
                  : 'bg-[#eef3fb] text-[#03317b] hover:bg-[#dce7f7]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </section>

      {/* Pastor, MC & Admin Custom Account Bar + Cloud Sync URL */}
      <section className="bg-white rounded-2xl p-4 border border-[#03317b]/20 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-extrabold text-sm text-[#021c47]">
            🔑 담임강사님 · 사회자 · 관리자 전용 접속 계정 설정 (첫 로그인창에서 성함 + 번호 4자리로 바로 입장)
          </span>
          {accountSavedMsg && (
            <span className="text-xs font-extrabold text-emerald-700 bg-emerald-50 px-3 py-1 rounded-full">
              ✓ {accountSavedMsg}
            </span>
          )}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-center">
          <div className="md:col-span-4 flex items-center gap-2 bg-[#f4f7fc] p-2 rounded-xl border border-[#03317b]/15">
            <span className="text-xs font-extrabold text-[#03317b] px-1.5 shrink-0">🎤 강사님</span>
            <input
              type="text"
              value={draftPastorName}
              onChange={(e) => {
                setDraftPastorName(e.target.value);
                setAccountSavedMsg(null);
              }}
              placeholder="강사님 성함"
              aria-label="담임강사님 성함 설정"
              className="w-full rounded-lg bg-white border border-slate-300 px-2.5 py-1.5 text-xs sm:text-sm font-bold text-slate-900"
            />
            <input
              type="text"
              inputMode="numeric"
              maxLength={4}
              value={draftPastorCode}
              onChange={(e) => {
                setDraftPastorCode(e.target.value.replace(/\D/g, '').slice(0, 4));
                setAccountSavedMsg(null);
              }}
              placeholder="4자리"
              aria-label="담임강사님 번호 4자리 설정"
              className="w-20 shrink-0 rounded-lg bg-white border border-slate-300 px-2 py-1.5 text-xs sm:text-sm font-black text-[#03317b] text-center tracking-widest"
            />
          </div>

          <div className="md:col-span-4 flex items-center gap-2 bg-amber-50/70 p-2 rounded-xl border border-amber-200">
            <span className="text-xs font-extrabold text-amber-900 px-1.5 shrink-0">🎙️ 사회자</span>
            <input
              type="text"
              value={draftMcName}
              onChange={(e) => {
                setDraftMcName(e.target.value);
                setAccountSavedMsg(null);
              }}
              placeholder="사회자 성함"
              aria-label="사회자 성함 설정"
              className="w-full rounded-lg bg-white border border-slate-300 px-2.5 py-1.5 text-xs sm:text-sm font-bold text-slate-900"
            />
            <input
              type="text"
              inputMode="numeric"
              maxLength={4}
              value={draftMcCode}
              onChange={(e) => {
                setDraftMcCode(e.target.value.replace(/\D/g, '').slice(0, 4));
                setAccountSavedMsg(null);
              }}
              placeholder="4자리"
              aria-label="사회자 번호 4자리 설정"
              className="w-20 shrink-0 rounded-lg bg-white border border-slate-300 px-2 py-1.5 text-xs sm:text-sm font-black text-amber-900 text-center tracking-widest"
            />
          </div>

          <div className="md:col-span-4 flex items-center gap-2 bg-stone-50 p-2 rounded-xl border border-stone-200">
            <span className="text-xs font-extrabold text-stone-700 px-1.5 shrink-0">🔒 관리자</span>
            <input
              type="text"
              value={draftAdminName}
              onChange={(e) => {
                setDraftAdminName(e.target.value);
                setAccountSavedMsg(null);
              }}
              placeholder="관리자명"
              aria-label="관리자 성함 설정"
              className="w-full rounded-lg bg-white border border-slate-300 px-2.5 py-1.5 text-xs sm:text-sm font-bold text-slate-900"
            />
            <input
              type="text"
              inputMode="numeric"
              maxLength={4}
              value={draftAdminCode}
              onChange={(e) => {
                setDraftAdminCode(e.target.value.replace(/\D/g, '').slice(0, 4));
                setAccountSavedMsg(null);
              }}
              placeholder="4자리"
              aria-label="관리자 번호 4자리 설정"
              className="w-20 shrink-0 rounded-lg bg-white border border-slate-300 px-2 py-1.5 text-xs sm:text-sm font-black text-stone-800 text-center tracking-widest"
            />
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-1">
          <input
            type="url"
            value={draftFirebaseUrl}
            onChange={(e) => {
              setDraftFirebaseUrl(e.target.value);
              setAccountSavedMsg(null);
            }}
            placeholder="(선택) 실시간 스마트폰 연동 Firebase RTDB 주소: https://xxxx-default-rtdb.firebaseio.com"
            aria-label="실시간 클라우드 DB 주소"
            className="flex-1 rounded-xl bg-[#f4f7fc] border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-800"
          />
          <button
            type="button"
            onClick={() => {
              const pName = draftPastorName.trim() || '강사님';
              const pCode = /^\d{4}$/.test(draftPastorCode) ? draftPastorCode : '1231';
              const mName = draftMcName.trim() || '사회자';
              const mCode = /^\d{4}$/.test(draftMcCode) ? draftMcCode : '2026';
              const aName = draftAdminName.trim() || '관리자';
              const aCode = /^\d{4}$/.test(draftAdminCode) ? draftAdminCode : '4344';
              const dbClean = draftFirebaseUrl.trim().replace(/\/+$/, '');
              setDraftPastorName(pName);
              setDraftPastorCode(pCode);
              setDraftMcName(mName);
              setDraftMcCode(mCode);
              setDraftAdminName(aName);
              setDraftAdminCode(aCode);
              setDraftFirebaseUrl(dbClean);
              onUpdateConfig({
                pastorName: pName,
                pastorPasscode: pCode,
                mcName: mName,
                mcPasscode: mCode,
                adminName: aName,
                adminPasscode: aCode,
                firebaseDbUrl: dbClean,
              });
              setAccountSavedMsg(
                `강사님 [${pName}/${pCode}] · 사회자 [${mName}/${mCode}] · 관리자 [${aName}/${aCode}] 저장됨`
              );
            }}
            className="py-2.5 px-5 rounded-xl brand-royal-btn text-xs sm:text-sm font-extrabold text-[#fbe8a6] cursor-pointer shrink-0"
          >
            계정 · 연동 설정 저장
          </button>
        </div>
      </section>

      {/* Admin 4-Tab Bar */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
        <button
          type="button"
          onClick={() => setAdminTab('BANNER')}
          className={`p-3.5 rounded-2xl font-extrabold text-sm border-2 transition cursor-pointer ${
            adminTab === 'BANNER'
              ? 'brand-royal-btn text-[#fbe8a6]'
              : 'bg-white text-slate-700 border-[#03317b]/15 hover:border-[#03317b]'
          }`}
        >
          🎨 1. 본당 현수막 이미지 생성
        </button>
        <button
          type="button"
          onClick={() => setAdminTab('MESSAGES')}
          className={`p-3.5 rounded-2xl font-extrabold text-sm border-2 transition cursor-pointer ${
            adminTab === 'MESSAGES'
              ? 'brand-royal-btn text-[#fbe8a6]'
              : 'bg-white text-slate-700 border-[#03317b]/15 hover:border-[#03317b]'
          }`}
        >
          ✏️ 2. 한마디 선별·오타 수정
        </button>
        <button
          type="button"
          onClick={() => setAdminTab('MOTTO_SCORING')}
          className={`p-3.5 rounded-2xl font-extrabold text-sm border-2 transition cursor-pointer ${
            adminTab === 'MOTTO_SCORING'
              ? 'brand-royal-btn text-[#fbe8a6]'
              : 'bg-white text-slate-700 border-[#03317b]/15 hover:border-[#03317b]'
          }`}
        >
          🏆 3. 신천지 공식 표어 채점·이색표어 추천
        </button>
        <button
          type="button"
          onClick={() => setAdminTab('DISPUTES')}
          className={`p-3.5 rounded-2xl font-extrabold text-sm border-2 transition cursor-pointer ${
            adminTab === 'DISPUTES'
              ? 'brand-royal-btn text-[#fbe8a6]'
              : 'bg-white text-slate-700 border-[#03317b]/15 hover:border-[#03317b]'
          }`}
        >
          🛡️ 4. 오입력 초기화 ({unresolvedDisputes.length})
        </button>
      </div>

      {/* TAB 1: SANCTUARY BANNER GENERATOR */}
      {adminTab === 'BANNER' && (
        <div className="bg-white rounded-3xl p-5 sm:p-7 border border-stone-200 shadow-md space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2 className="font-jua text-2xl text-stone-900">
                성전 본당 게시용 대형 현수막 실시간 디자인 & 출력
              </h2>
              <p className="text-sm text-stone-600 mt-0.5">
                선택하신 <strong>시안 B(시온의 밤 별빛·풍등 감성형 + 하단 소속·성함 서명)</strong>를 기본으로 현수막 비율과 디자인 구성을 전환해 고화질 인쇄 파일로 추출할 수 있습니다.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() =>
                  downloadSvgFile(
                    svgMarkup,
                    `거제교회_시온의밤_현수막_${bannerStyle}_${bannerAspect}.svg`
                  )
                }
                className="inline-flex items-center gap-2 px-4 py-3 rounded-2xl bg-stone-900 hover:bg-stone-800 text-white font-extrabold text-sm shadow cursor-pointer"
              >
                <Download className="w-4 h-4" />
                인쇄소용 벡터(SVG) 다운로드
              </button>
              <button
                type="button"
                disabled={pngDownloading}
                onClick={handleDownloadPng}
                className="inline-flex items-center gap-2 px-4 py-3 rounded-2xl bg-amber-600 hover:bg-amber-700 text-white font-extrabold text-sm shadow cursor-pointer disabled:opacity-60"
              >
                <ImageIcon className="w-4 h-4" />
                {pngDownloading ? '고해상도 렌더링 중...' : '초고해상도 PNG 이미지 저장'}
              </button>
            </div>
          </div>

          {/* Controls */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-stone-50 p-4 rounded-2xl border border-stone-200">
            <div>
              <label className="block text-xs font-extrabold text-stone-600 mb-1.5">
                현수막 디자인 구성 선택
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {(
                  [
                    { id: 'concept-b', label: '🏮 시안 B (시온의밤 별빛·풍등)' },
                    { id: 'concept-a', label: '⭐ 시안 A (파스텔 클라우드)' },
                    { id: 'concept-c', label: '📋 시안 C (각 회별 타일)' },
                  ] as const
                ).map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setBannerStyle(st.id)}
                    className={`py-2.5 px-3 rounded-xl text-xs font-extrabold border transition cursor-pointer ${
                      bannerStyle === st.id
                        ? 'bg-amber-600 text-white border-amber-600'
                        : 'bg-white text-stone-700 border-stone-300'
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="banner-aspect" className="block text-xs font-extrabold text-stone-600 mb-1.5">
                성전 현수막 출력 규격 비율
              </label>
              <select
                id="banner-aspect"
                value={bannerAspect}
                onChange={(e) => setBannerAspect(e.target.value as BannerAspectId)}
                className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2.5 text-sm font-bold text-stone-800"
              >
                {(Object.keys(BANNER_ASPECTS) as BannerAspectId[]).map((key) => (
                  <option key={key} value={key}>
                    {BANNER_ASPECTS[key].label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="banner-title-input" className="block text-xs font-extrabold text-stone-600 mb-1">
                현수막 중앙 메인 문구
              </label>
              <input
                id="banner-title-input"
                type="text"
                value={bannerTitle}
                onChange={(e) => setBannerTitle(e.target.value)}
                className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm font-bold"
              />
            </div>

            <div>
              <label htmlFor="banner-sub-input" className="block text-xs font-extrabold text-stone-600 mb-1">
                현수막 보조 문구
              </label>
              <input
                id="banner-sub-input"
                type="text"
                value={bannerSubTitle}
                onChange={(e) => setBannerSubTitle(e.target.value)}
                className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm font-bold"
              />
            </div>
          </div>

          {/* Live Wide Banner Preview */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-bold text-stone-500">
              <span>실시간 현수막 미리보기 ({BANNER_ASPECTS[bannerAspect].desc})</span>
              <span>
                노출 중 메시지:{' '}
                {participants.filter((p) => p.message && !p.message.hidden).length}건
              </span>
            </div>
            <div className="rounded-2xl border-2 border-stone-300 bg-stone-200/60 p-3 overflow-x-auto">
              <img
                src={svgDataUri}
                alt="성전 본당 현수막 실시간 시안 미리보기"
                className="w-full h-auto rounded-xl shadow-lg"
              />
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: MESSAGE CURATION & TYPO EDITING */}
      {adminTab === 'MESSAGES' && (
        <div className="bg-white rounded-3xl p-5 sm:p-7 border border-stone-200 shadow-md space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-jua text-2xl text-stone-900">
                한마디 메시지 선별 및 현수막 문구 다듬기 ({messageParticipants.length}건)
              </h2>
              <p className="text-xs sm:text-sm text-stone-600">
                오타를 교정하거나 부적절한 메시지를 숨기면 웹 캔버스와 본당 현수막 이미지에 즉시 반영됩니다.
              </p>
            </div>
            <input
              type="search"
              value={msgSearch}
              onChange={(e) => setMsgSearch(e.target.value)}
              placeholder="성함 또는 한마디 검색..."
              className="rounded-xl border border-stone-300 px-3.5 py-2 text-sm"
            />
          </div>

          <div className="space-y-2.5">
            {messageParticipants.map((p) => {
              const msg = p.message!;
              const deptBadge = DEPARTMENT_BADGE_STYLES[p.department];
              const isEditing = editingMsgId === p.id;
              const currentTxt = msg.editedText ?? msg.text;

              return (
                <div
                  key={p.id}
                  className={`rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                    msg.hidden ? 'bg-stone-100 border-stone-300 opacity-60' : 'bg-stone-50/60 border-stone-200'
                  }`}
                >
                  <div className="space-y-1.5 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-xs font-extrabold border ${deptBadge.bg} ${deptBadge.text} ${deptBadge.border}`}
                      >
                        {p.department}
                      </span>
                      <strong className="text-sm font-extrabold text-stone-900">{p.name}</strong>
                      {msg.anonymous && (
                        <span className="text-xs text-stone-500 font-semibold">(익명 요청됨)</span>
                      )}
                      {msg.editedText && msg.editedText !== msg.text && (
                        <span className="text-[11px] bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full font-bold">
                          관리자 교정됨
                        </span>
                      )}
                    </div>

                    {isEditing ? (
                      <div className="flex gap-2 pt-1">
                        <input
                          type="text"
                          maxLength={55}
                          value={editingText}
                          onChange={(e) => setEditingText(e.target.value)}
                          className="flex-1 rounded-xl border-2 border-amber-500 bg-white px-3 py-1.5 text-sm font-bold"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            onUpdateMessageAdmin(p.id, { editedText: editingText.trim() });
                            setEditingMsgId(null);
                          }}
                          className="px-3.5 py-1.5 rounded-xl bg-amber-600 text-white text-xs font-extrabold cursor-pointer"
                        >
                          저장
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingMsgId(null)}
                          className="px-3 py-1.5 rounded-xl bg-stone-200 text-stone-700 text-xs font-bold cursor-pointer"
                        >
                          취소
                        </button>
                      </div>
                    ) : (
                      <p className="text-stone-800 font-semibold text-base">“{currentTxt}”</p>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingMsgId(p.id);
                        setEditingText(currentTxt);
                      }}
                      className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-white border border-stone-300 hover:bg-stone-100 text-xs font-bold text-stone-700 cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      문구 수정
                    </button>
                    <button
                      type="button"
                      onClick={() => onUpdateMessageAdmin(p.id, { hidden: !msg.hidden })}
                      className={`inline-flex items-center gap-1 px-3 py-2 rounded-xl border text-xs font-extrabold cursor-pointer ${
                        msg.hidden
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-white border-stone-300 text-stone-700 hover:bg-rose-50 hover:text-rose-700'
                      }`}
                    >
                      {msg.hidden ? (
                        <>
                          <Eye className="w-3.5 h-3.5" /> 다시 노출
                        </>
                      ) : (
                        <>
                          <EyeOff className="w-3.5 h-3.5" /> 숨김
                        </>
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 3: OFFICIAL MOTTO SCORING & PASTOR STARRING */}
      {adminTab === 'MOTTO_SCORING' && (
        <div className="bg-white rounded-3xl p-5 sm:p-7 border border-stone-200 shadow-md space-y-6">
          <div className="bg-amber-50 border-2 border-amber-300 rounded-2xl p-5 space-y-4">
            <div className="flex items-center gap-2">
              <Trophy className="w-5 h-5 text-amber-700" />
              <h2 className="font-extrabold text-lg text-amber-950">
                {config.officialMottoYearLabel} 신천지 공식 표어 입력 및 전체 채점·공개
              </h2>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="text"
                value={draftAnswer}
                onChange={(e) => {
                  setDraftAnswer(e.target.value);
                  setAnnounceSavedMsg(null);
                }}
                placeholder="발표된 신천지 공식 표어 본문 입력 (예: 사명완수의 해)"
                className="flex-1 rounded-xl border-2 border-amber-400 bg-white px-4 py-3 font-jua text-xl text-stone-900"
              />
              <button
                type="button"
                onClick={() => {
                  onUpdateConfig({
                    officialMottoAnswer: draftAnswer.trim(),
                    phaseMode: 'ANNOUNCED',
                  });
                  setAnnounceSavedMsg(
                    `“${draftAnswer.trim()}” 기준으로 전 인원 채점 및 순위 공개 상태 전환이 완료되었습니다!`
                  );
                }}
                className="px-6 py-3 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-extrabold text-sm sm:text-base shadow cursor-pointer shrink-0"
              >
                <Sparkles className="w-4 h-4 inline mr-1.5" />
                채점 확정 및 전 성도 순위 공개
              </button>
            </div>

            {announceSavedMsg && (
              <p className="text-sm font-extrabold text-emerald-800 bg-emerald-100 border border-emerald-300 rounded-xl px-4 py-2.5 flex items-center gap-2">
                <Check className="w-4 h-4" />
                {announceSavedMsg}
              </p>
            )}
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-stone-900">
                실시간 가채점 순위표 & 강사님 이색표어 추천(⭐) 지정 ({previewRanked.length}명)
              </h3>
              <span className="text-xs font-bold text-purple-800 bg-purple-50 px-3 py-1 rounded-full">
                ⭐ 별표를 누르면 강사님 화면 &lsquo;이색·재밌는 표어&rsquo; 최상단에 노출됩니다
              </span>
            </div>

            <div className="space-y-2 max-h-[540px] overflow-y-auto pr-1">
              {previewRanked.map((r) => (
                <div
                  key={r.participantId}
                  className="rounded-2xl border border-stone-200 p-3.5 flex flex-wrap items-center justify-between gap-2 bg-stone-50/50"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="px-2.5 py-1 rounded-lg bg-stone-200 text-stone-800 font-extrabold text-xs">
                      {r.isTied ? `공동 ${r.rank}위` : `${r.rank}위`}
                    </span>
                    <span className="text-xs font-bold text-stone-600">{r.department}</span>
                    <strong className="text-sm font-extrabold text-stone-900">{r.name}</strong>
                    <span className="font-jua text-lg text-stone-800 truncate">
                      “{r.mottoText}”
                    </span>
                  </div>

                  <div className="flex items-center gap-2 ml-auto">
                    <span className="text-xs font-bold text-stone-500">
                      {r.score.total}점 (단어{r.score.keywordScore}/어순{r.score.orderScore}/조사
                      {r.score.particleScore}/띄어쓰기{r.score.spacingScore})
                    </span>
                    <button
                      type="button"
                      onClick={() => onToggleStarredMotto(r.participantId)}
                      className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border text-xs font-extrabold cursor-pointer ${
                        r.pastorStarred
                          ? 'bg-amber-400 text-amber-950 border-amber-500'
                          : 'bg-white text-stone-600 border-stone-300 hover:bg-amber-50'
                      }`}
                    >
                      <Star className="w-3.5 h-3.5 fill-current" />
                      {r.pastorStarred ? '이색추천됨' : '이색추천'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: DISPUTES & RECORD RESET */}
      {adminTab === 'DISPUTES' && (
        <div className="bg-white rounded-3xl p-5 sm:p-7 border border-stone-200 shadow-md space-y-5">
          <div>
            <h2 className="font-jua text-2xl text-stone-900 flex items-center gap-2">
              <ShieldAlert className="w-6 h-6 text-rose-600" />
              명의 오입력·도용 확인 요청 및 개별 기록 초기화
            </h2>
            <p className="text-sm text-stone-600 mt-0.5">
              누군가 실수로 다른 성도님의 성함+뒷자리로 잘못 제출했을 때 1클릭으로 기존 데이터를 비워 본인이 다시 작성하게 도와줄 수 있습니다.
            </p>
          </div>

          {unresolvedDisputes.length > 0 ? (
            <div className="space-y-2.5">
              {unresolvedDisputes.map((d) => (
                <div
                  key={d.id}
                  className="p-4 rounded-2xl bg-rose-50 border border-rose-200 flex flex-wrap items-center justify-between gap-3"
                >
                  <div>
                    <strong className="text-rose-950 font-extrabold">
                      [{d.department}] {d.name} (뒷자리: {d.phoneLast4})
                    </strong>
                    <p className="text-xs text-rose-800 mt-0.5">{d.reason}</p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => onResolveDispute(d.id, true)}
                      className="px-3.5 py-2 rounded-xl bg-rose-600 text-white text-xs font-extrabold cursor-pointer"
                    >
                      기존 기록 삭제 및 재입력 허용
                    </button>
                    <button
                      type="button"
                      onClick={() => onResolveDispute(d.id, false)}
                      className="px-3 py-2 rounded-xl bg-white border border-stone-300 text-stone-700 text-xs font-bold cursor-pointer"
                    >
                      무시(완료처리)
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-stone-500 bg-stone-50 rounded-2xl p-6 text-center font-semibold">
              현재 접수된 명의 오입력/초기화 요청이 없습니다.
            </p>
          )}

          <div className="pt-4 border-t border-stone-200 space-y-2">
            <h3 className="font-extrabold text-sm text-stone-800">전체 참여자 수동 초기화 목록</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-64 overflow-y-auto">
              {participants.map((p) => (
                <div
                  key={p.id}
                  className="p-3 rounded-xl border border-stone-200 flex items-center justify-between text-xs"
                >
                  <span>
                    <strong>
                      [{p.department}] {p.name}
                    </strong>{' '}
                    ({p.phoneLast4})
                  </span>
                  <button
                    type="button"
                    onClick={() => onResetParticipantRecord(p.id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-stone-100 hover:bg-rose-100 hover:text-rose-800 font-bold cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    초기화
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
