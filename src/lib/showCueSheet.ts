/**
 * 신 43년(2026) 거제교회 시온의 밤 — 전체 행사 식순 큐시트 + 음악 슬롯 정의
 * (오프닝·레크 → 하담스님 덕담 한마디 → 6개 부서 공연 + 사회자 멘트/조명 큐 → 빛 모으기·비전영상
 *  → 강사님 편지 → 장기자랑 시상 → 강사님 총평 → 포토카드 안내 → 클로징
 *  → [송구영신예배 후] 신 44년 표어 · 공감 시상)
 */
export interface EventShowCueItem {
  id: string;
  orderNo: string;
  timeHint: string;
  category: 'PRE' | 'OPENING' | 'CONGRATS' | 'PERFORMANCE' | 'FINALE' | 'AWARD' | 'CLOSING';
  title: string;
  subtitle: string;
  stageNotes: string;
  lightBadge?: string;
  audioSlotId: string;
  audioLabel: string;
  /** True for post-Watch-Night-service special ceremony (after Zion Night closing) */
  afterWatchNight?: boolean;
  /** Optional quick-jump target in BroadcastProjectorView cue deck */
  projectorJumpType?:
    | 'LANTERN_WALL'
    | 'TALENT_INTRO_VIDEO'
    | 'AWARD_INTRO_VIDEO'
    | 'RACE_STANDBY'
    | 'GRAND_ENDING';
  /** Special action tag (e.g., lock talent voting during pastor letter) */
  specialAction?: 'LOCK_TALENT_VOTING';
}

export const EVENT_SHOW_CUE_ITEMS: EventShowCueItem[] = [
  {
    id: 'cue-01-standby',
    orderNo: '01',
    timeHint: '20:00~21:00',
    category: 'PRE',
    title: '장내 정리 및 입장 대기',
    subtitle: '한마디 등불월 송출 · 로비 포토존 · 착석 안내',
    stageNotes: '1열 성도님 라이트봉 협조 안내 · 입장 BGM',
    audioSlotId: 'bgm_entrance',
    audioLabel: '입장 대기 BGM',
    projectorJumpType: 'LANTERN_WALL',
  },
  {
    id: 'cue-02-opening-rec',
    orderNo: '02',
    timeHint: '21:00~21:15',
    category: 'OPENING',
    title: '오프닝 · 아이스브레이킹 · 레크리에이션',
    subtitle: '사회자 성찬(농부)·민아(천사) 양손 미러볼 2봉 · 이 사람은 누구일까요? 퀴즈·상품',
    stageNotes: '무선마이크 2대 · 퀴즈 PPT 송출 · 상품 증정',
    lightBadge: '✨ MC 양손 2봉',
    audioSlotId: 'bgm_opening_rec',
    audioLabel: '오프닝 · 레크 음악',
  },
  {
    id: 'cue-03-monk-congrats',
    orderNo: '03',
    timeHint: '레크 직후',
    category: 'CONGRATS',
    title: '★ 하담스님 덕담 한마디',
    subtitle: '하담스님 등단 및 신 43년 시온의 밤 덕담 말씀',
    stageNotes: '단상 마이크 / 따뜻한 무대 조명 · 등퇴장 박수 유도',
    lightBadge: '🙏 덕담',
    audioSlotId: 'bgm_monk_congrats',
    audioLabel: '하담스님 덕담 등·퇴장 BGM',
  },
  {
    id: 'cue-04-perf-1-children',
    orderNo: '04',
    timeHint: '공연 ①',
    category: 'PERFORMANCE',
    title: '① 유년회 — (가제) 나로부터 시작되리',
    subtitle: '수화 · 율동 (약 10명) + 퇴장 후 MC 핀조명 1분 30초 멘트',
    stageNotes: '🟡 노랑 봉 ON 입장→1열 전달→공연→ON 퇴장 → MC 핀조명 ON/OFF',
    lightBadge: '🟡 노랑 빛',
    audioSlotId: 'perf_1_children',
    audioLabel: '① 유년회 공연 음원',
  },
  {
    id: 'cue-05-perf-2-women',
    orderNo: '05',
    timeHint: '공연 ②',
    category: 'PERFORMANCE',
    title: "② 부녀회 — God's Showman (This is Me)",
    subtitle: '쇼 콰이어 · 라이브·랩·댄스 (20명) + 퇴장 후 MC 핀조명 1분 30초 멘트',
    stageNotes: '🩷 핑크 봉 ON 입장→1열 전달→무선마이크 5대·영상암전→ON 퇴장',
    lightBadge: '🩷 핑크 빛',
    audioSlotId: 'perf_2_women',
    audioLabel: '② 부녀회 공연 음원',
  },
  {
    id: 'cue-06-perf-3-theology',
    orderNo: '06',
    timeHint: '공연 ③',
    category: 'PERFORMANCE',
    title: '③ 신학부 — 하나된 우리, 승리의 신천지',
    subtitle: '춤 · 차력 퍼포먼스 (15~18명) + 퇴장 후 MC 핀조명 1분 30초 멘트(전자칠판 세팅)',
    stageNotes: '🟣 보라 봉 ON 입장→1열 전달→마이크 없음→ON 퇴장',
    lightBadge: '🟣 보라 빛',
    audioSlotId: 'perf_3_theology',
    audioLabel: '③ 신학부 공연 음원',
  },
  {
    id: 'cue-07-perf-4-students',
    orderNo: '07',
    timeHint: '공연 ④',
    category: 'PERFORMANCE',
    title: '④ 학생회 — 나 사실 신천지야 (S-POP)',
    subtitle: '연극 · 인터뷰 · 찬양 (21명) + 퇴장 후 MC 핀조명 1분 30초 멘트',
    stageNotes: '🟢 초록 봉 ON 입장→1열 전달→무선마이크 4대·전자칠판·영상→ON 퇴장',
    lightBadge: '🟢 초록 빛',
    audioSlotId: 'perf_4_students',
    audioLabel: '④ 학생회 공연 음원',
  },
  {
    id: 'cue-08-perf-5-youth',
    orderNo: '08',
    timeHint: '공연 ⑤',
    category: 'PERFORMANCE',
    title: '⑤ 청년회 — 전도냐! 신앙관리냐!',
    subtitle: '콩트 · 춤 (약 12명) + 퇴장 후 MC 핀조명 1분 30초 멘트',
    stageNotes: '🔵 파랑 봉 ON 입장→1열 전달→무선마이크→ON 퇴장',
    lightBadge: '🔵 파랑 빛',
    audioSlotId: 'perf_5_youth',
    audioLabel: '⑤ 청년회 공연 음원',
  },
  {
    id: 'cue-09-perf-6-seniors',
    orderNo: '09',
    timeHint: '공연 ⑥',
    category: 'PERFORMANCE',
    title: '⑥ 중진 — 함께 달려간다 (합심 거제)',
    subtitle: '치어리딩 응원 (담임강사님 외 10명 · 1회 공연)',
    stageNotes: '🔴 빨강 봉 ON 입장→1열 전달→가사자막 송출→ON 퇴장(상자 6번 수거)',
    lightBadge: '🔴 빨강 빛',
    audioSlotId: 'perf_6_seniors',
    audioLabel: '⑥ 중진 공연 음원',
  },
  {
    id: 'cue-10-lightbox-vision',
    orderNo: '10',
    timeHint: '피날레',
    category: 'FINALE',
    title: '★ 6구 빛 모으기 퍼포먼스 → 비전영상',
    subtitle: 'MC 6구 빛 상자 뚜껑 오픈 → 의미 선포 → 뚜껑 닫힘과 동시 완전 암전 & 28컷 비전영상',
    stageNotes: 'MC 핀조명 · 상자 클로즈업 → 뚜껑 닫히면 즉시 암전 & 비전영상 송출',
    lightBadge: '📦 6구 빛 상자',
    audioSlotId: 'bgm_lightbox',
    audioLabel: '빛 모으기 감동 BGM',
  },
  {
    id: 'cue-11-pastor-letter',
    orderNo: '11',
    timeHint: '편지 낭독',
    category: 'FINALE',
    title: '담임강사님 편지 낭독 (★ 심사 최종 마감!)',
    subtitle: '강사님 등단·편지 낭독 (마친 후 무대 앞에 그대로 서 계심!) · 방송실 심사 마감',
    stageNotes: '편지 낭독 중 [장기자랑 심사 최종 마감] 눌러 자동 집계 완료!',
    audioSlotId: 'bgm_pastor_letter',
    audioLabel: '편지 낭독 잔잔한 BGM',
    specialAction: 'LOCK_TALENT_VOTING',
  },
  {
    id: 'cue-12-talent-award',
    orderNo: '12',
    timeHint: '공연 시상',
    category: 'AWARD',
    title: '장기자랑 시상식 (부문상 → 대상 거제 플라잉상)',
    subtitle: '강사님 무대 앞 대기 · 의전 1~2명 트레이 전달 · 부문상 선 수여 후 3D 트로피 대상',
    stageNotes: '송출화면 [장기자랑 시상] 전환 · 투명 시상 자막(.mov) 송출',
    audioSlotId: 'bgm_talent_award',
    audioLabel: '장기자랑 시상 BGM / 팡파르',
    projectorJumpType: 'TALENT_INTRO_VIDEO',
  },
  {
    id: 'cue-14-pastor-review',
    orderNo: '13',
    timeHint: '총평',
    category: 'CLOSING',
    title: '담임강사님 총평 말씀',
    subtitle: '장기자랑 시상 직후 강사님 그대로 서 계신 상태에서 새해 비전·총평 말씀 연속 진행',
    stageNotes: '따뜻한 무대 조명 · 강사님 무선마이크 유지',
    audioSlotId: 'bgm_pastor_review',
    audioLabel: '강사님 총평 마무리 BGM',
  },
  {
    id: 'cue-15-photocard-guide',
    orderNo: '14',
    timeHint: '기념품 안내',
    category: 'CLOSING',
    title: '문화부 총무 기념품(양면 포토카드) 소개 · 사용법',
    subtitle: '전 성도 착석 상태에서 양면 포토카드(총회장님·담임강사님 말씀) 소개 및 사용법 안내',
    stageNotes: '포토카드 안내 화면 · 무선마이크 1대',
    audioSlotId: 'bgm_photocard',
    audioLabel: '기념품 안내 BGM',
  },
  {
    id: 'cue-16-closing',
    orderNo: '15',
    timeHint: '시온의 밤 클로징',
    category: 'CLOSING',
    title: '사회자 클로징 (포토카드 수령 · 떡국 · 포토존 안내)',
    subtitle: '시온의 밤 본행사 마무리 · 문 앞 1인 1장 포토카드 수령 · 떡국 식사 · 로비 포토존 안내',
    stageNotes: '출구 스태프 포토카드 배부 대기 · 클로징/퇴장 BGM',
    audioSlotId: 'bgm_closing',
    audioLabel: '클로징 · 퇴장 BGM',
    projectorJumpType: 'GRAND_ENDING',
  },
  {
    id: 'cue-13-motto-award',
    orderNo: '16',
    timeHint: '송구영신예배 후',
    category: 'AWARD',
    afterWatchNight: true,
    title: '[송구영신예배 후] 신 44년 표어 · 공감 시상',
    subtitle: '공식 표어 발표 이후 진행 · 하늘과 통했상(1~3위) + 우리 마음 통했상(공감 1~3위 · 중복 제외)',
    stageNotes: '송구영신예배 종료 후 공식 표어 입력·확정 → [표어 시상 / 공감상] 전환 · 현장 불참 즉시 당김',
    lightBadge: '🌙 송구영신 후',
    audioSlotId: 'bgm_motto_award',
    audioLabel: '표어 · 공감 시상 BGM',
    projectorJumpType: 'AWARD_INTRO_VIDEO',
  },
];

/**
 * One-Shot Cue Audio Engine (NO looping! Smooth 1.6s fade-out on manual stop,
 * smooth 1.1s underbed ducking fade down/up for speech, auto-reset on end!)
 */
export class OneShotFadeAudioEngine {
  private audio: HTMLAudioElement | null = null;
  private currentSlotId: string | null = null;
  private fadeRafId: number | null = null;
  private targetVolume = 0.85;
  private ducked = false;
  private readonly duckRatio = 0.28; // Speech underbed level (~28% of base volume)
  private onEndedCallback: ((slotId: string) => void) | null = null;

  public setOnEnded(cb: (slotId: string) => void) {
    this.onEndedCallback = cb;
  }

  private computeEffectiveVolume(): number {
    return Math.max(0, Math.min(1, this.targetVolume * (this.ducked ? this.duckRatio : 1)));
  }

  public setVolume(vol: number) {
    this.targetVolume = Math.max(0, Math.min(1, vol));
    if (this.audio && !this.fadeRafId) {
      this.audio.volume = this.computeEffectiveVolume();
    }
  }

  /** Smoothly fades currently playing music down to 28% (ducked=true) or back up to 100% (ducked=false). */
  public setDucked(ducked: boolean, durationMs = 1100) {
    if (this.ducked === ducked) return;
    this.ducked = ducked;
    const el = this.audio;
    if (!el) return;
    this.fadeToVolume(this.computeEffectiveVolume(), durationMs);
  }

  public fadeToVolume(destVol: number, durationMs = 1100): Promise<void> {
    return new Promise((resolve) => {
      this.cancelFade();
      const el = this.audio;
      if (!el) {
        resolve();
        return;
      }
      const clampedDest = Math.max(0, Math.min(1, destVol));
      const startVol = el.volume;
      const startTime = performance.now();

      const step = (now: number) => {
        const progress = Math.min(1, (now - startTime) / Math.max(100, durationMs));
        // Smooth cubic ease-in-out curve for broadcast-quality volume transition
        const eased =
          progress < 0.5
            ? 4 * progress * progress * progress
            : 1 - Math.pow(-2 * progress + 2, 3) / 2;
        try {
          el.volume = Math.max(0, Math.min(1, startVol + (clampedDest - startVol) * eased));
        } catch {
          // ignore
        }
        if (progress < 1) {
          this.fadeRafId = requestAnimationFrame(step);
        } else {
          this.fadeRafId = null;
          resolve();
        }
      };

      this.fadeRafId = requestAnimationFrame(step);
    });
  }

  public getCurrentSlotId(): string | null {
    return this.currentSlotId;
  }

  private cancelFade() {
    if (this.fadeRafId !== null) {
      cancelAnimationFrame(this.fadeRafId);
      this.fadeRafId = null;
    }
  }

  /** Plays a URL exactly ONCE (`loop = false`). Respects current underbed ducking state. */
  public async playOneShot(slotId: string, url: string, volume?: number, ducked?: boolean): Promise<boolean> {
    if (typeof volume === 'number') {
      this.targetVolume = Math.max(0, Math.min(1, volume));
    }
    if (typeof ducked === 'boolean') {
      this.ducked = ducked;
    }
    this.cancelFade();
    if (this.audio) {
      try {
        this.audio.pause();
        this.audio.currentTime = 0;
        this.audio.onended = null;
      } catch {
        // ignore
      }
      this.audio = null;
    }

    const el = new Audio(url);
    el.crossOrigin = 'anonymous';
    el.loop = false; // STRICTLY ONE-SHOT (NEVER LOOP!)
    el.volume = this.computeEffectiveVolume();
    this.audio = el;
    this.currentSlotId = slotId;

    el.onended = () => {
      const finishedSlot = this.currentSlotId;
      this.currentSlotId = null;
      this.audio = null;
      if (finishedSlot && this.onEndedCallback) {
        this.onEndedCallback(finishedSlot);
      }
    };

    try {
      await el.play();
      return true;
    } catch {
      return false;
    }
  }

  /** Smoothly fades volume down to 0 over `durationMs` (default 1600ms) and stops playback. */
  public fadeOutAndStop(durationMs = 1600): Promise<void> {
    return new Promise((resolve) => {
      this.cancelFade();
      const el = this.audio;
      if (!el) {
        this.currentSlotId = null;
        resolve();
        return;
      }
      const startVol = el.volume;
      const startTime = performance.now();

      const step = (now: number) => {
        const progress = Math.min(1, (now - startTime) / Math.max(100, durationMs));
        // Smooth ease-out curve
        const eased = 1 - progress * progress;
        try {
          el.volume = Math.max(0, startVol * eased);
        } catch {
          // ignore
        }
        if (progress < 1) {
          this.fadeRafId = requestAnimationFrame(step);
        } else {
          this.fadeRafId = null;
          try {
            el.pause();
            el.currentTime = 0;
            el.onended = null;
          } catch {
            // ignore
          }
          if (this.audio === el) {
            this.audio = null;
            this.currentSlotId = null;
          }
          resolve();
        }
      };

      this.fadeRafId = requestAnimationFrame(step);
    });
  }

  public dispose() {
    this.cancelFade();
    if (this.audio) {
      try {
        this.audio.pause();
        this.audio.onended = null;
      } catch {
        // ignore
      }
      this.audio = null;
    }
    this.currentSlotId = null;
  }
}
