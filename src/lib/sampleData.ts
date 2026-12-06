import { makeParticipantId } from './scoring';
import { pickStyleFromSeed } from './styles';
import type { Department, ParticipantRecord } from './types';

interface RawSeedItem {
  dept: Department;
  name: string;
  last4: string;
  minutesOffset: number;
  msg?: string;
  anon?: boolean;
  featured?: boolean;
  motto?: string;
  likes?: number;
  starred?: boolean;
}

const RAW_SEEDS: RawSeedItem[] = [
  // Top & High scorers around '사명완수의 해'
  {
    dept: '장년회',
    name: '홍길동',
    last4: '1234',
    minutesOffset: 8,
    msg: '올 한 해 말씀 안에서 식구들과 함께여서 정말 행복했습니다!',
    featured: true,
    motto: '사명완수의 해',
    likes: 14,
  },
  {
    dept: '부녀회',
    name: '김은혜',
    last4: '2468',
    minutesOffset: 15,
    msg: '서로 기도해주고 보듬어주셔서 큰 힘을 얻은 감사한 한 해였어요.',
    featured: true,
    motto: '사명 완수의해',
    likes: 11,
  },
  {
    dept: '청년회',
    name: '이요한',
    last4: '0124',
    minutesOffset: 19,
    msg: '함께 달려온 거제교회 청년회 식구들 진심으로 사랑합니다!',
    featured: true,
    motto: '사명 완수의 해',
    likes: 9,
  },
  {
    dept: '자문회',
    name: '박베드로',
    last4: '3579',
    minutesOffset: 22,
    msg: '가정과 교회의 건강을 지켜주신 은혜에 깊이 감사드립니다.',
    motto: '사명완수의해',
    likes: 7,
  },
  {
    dept: '중진 및 교역자',
    name: '최바울',
    last4: '1004',
    minutesOffset: 25,
    msg: '한 마음 한 뜻으로 빛을 발한 거제교회 모든 성도님들 축복합니다!',
    featured: true,
    motto: '사명 완수의해',
    likes: 8,
  },
  {
    dept: '신학부',
    name: '정다윗',
    last4: '5678',
    minutesOffset: 29,
    msg: '배움의 기쁨과 깨달음이 가득했던 값진 시간이었습니다.',
    motto: '사명완수하는 해',
    likes: 6,
  },
  {
    dept: '장년회',
    name: '홍길동A',
    last4: '4321',
    minutesOffset: 31,
    msg: '구역 식구들의 따뜻한 미소 덕분에 매주 힘을 냈습니다!',
    motto: '약속한 사명완수의 해',
    likes: 5,
  },
  {
    dept: '장년회',
    name: '홍길동B',
    last4: '8765',
    minutesOffset: 34,
    msg: '묵묵히 봉사하는 손길들 덕분에 성전이 늘 따뜻했습니다.',
    motto: '말씀과 사명완수의 해',
    likes: 4,
  },
  {
    dept: '부녀회',
    name: '강마리아',
    last4: '1122',
    minutesOffset: 37,
    msg: '눈물도 기쁨도 모두 은혜였음을 고백하는 연말입니다.',
    motto: '사명 완수하는 해',
    likes: 5,
  },
  {
    dept: '청년회',
    name: '윤디모데',
    last4: '3344',
    minutesOffset: 41,
    msg: '지칠 때마다 손 잡아준 우리 팀원들 새해에도 함께 뛰어요!',
    motto: '완수하자 사명의 해',
    likes: 10,
  },
  {
    dept: '학생회',
    name: '박지훈',
    last4: '5566',
    minutesOffset: 44,
    msg: '선생님들과 친구들이 있어서 일요일이 제일 기다려졌어요!',
    featured: true,
    motto: '사명과 약속 완수의 해',
    likes: 8,
  },
  {
    dept: '부녀회',
    name: '한사라',
    last4: '7788',
    minutesOffset: 48,
    msg: '찬양 소리가 울려 퍼질 때마다 마음이 평안해졌습니다.',
    motto: '흰무리 창조와 사명완수의 해',
    likes: 12,
  },
  {
    dept: '자문회',
    name: '오모세',
    last4: '9900',
    minutesOffset: 52,
    msg: '젊은 세대부터 어르신까지 하나 되는 거제교회가 자랑스럽습니다.',
    motto: '하나님 통치와 사명완수의 해',
    likes: 9,
  },
  {
    dept: '청년회',
    name: '최서연',
    last4: '2026',
    minutesOffset: 56,
    msg: '올해도 함께여서 감사하고 다가올 새해가 더욱 기대됩니다!',
    featured: true,
    motto: '사명완성의 해',
    likes: 6,
  },
  {
    dept: '신학부',
    name: '임에스더',
    last4: '1357',
    minutesOffset: 60,
    msg: '처음 내디딘 발걸음을 따뜻하게 맞아주셔서 감사합니다.',
    anon: true,
    motto: '뜻을 이루는 사명완수의 해',
    likes: 7,
  },
  {
    dept: '장년회',
    name: '송야곱',
    last4: '2460',
    minutesOffset: 65,
    msg: '어려운 순간마다 기도로 이겨낼 수 있어 참 다행이었습니다.',
    motto: '승리와 사명 완수의 해',
    likes: 5,
  },
  {
    dept: '부녀회',
    name: '김수진',
    last4: '3690',
    minutesOffset: 70,
    msg: '매주 예배의 기쁨이 가정까지 흘러넘친 복된 한 해였습니다!',
    featured: true,
    motto: '빛으로 사명 다하는 해',
    likes: 4,
  },
  {
    dept: '학생회',
    name: '이하은',
    last4: '4812',
    minutesOffset: 74,
    msg: '시험 기간에도 응원해주신 구역 식구들 최고예요!',
    motto: '마지막 사명 완수의 해',
    likes: 6,
  },
  {
    dept: '중진 및 교역자',
    name: '조여호수아',
    last4: '5923',
    minutesOffset: 79,
    msg: '보이지 않는 곳에서 헌신하신 모든 분께 존경과 감사를 전합니다.',
    motto: '창조완성과 사명의 해',
    likes: 8,
  },
  {
    dept: '청년회',
    name: '배다니엘',
    last4: '6034',
    minutesOffset: 84,
    msg: '새해에는 더 성숙하고 든든한 일꾼으로 성장하겠습니다!',
    motto: '일곱째 나팔과 사명의 해',
    likes: 5,
  },

  // 이색 / 엉뚱 / 재치 만점 표어 후보들 (강사님 특별상 시연용 ⭐)
  {
    dept: '청년회',
    name: '손오공',
    last4: '7777',
    minutesOffset: 88,
    msg: '근두운 타고 달려오듯 예배 자리에 일등으로 모인 한 해!',
    featured: true,
    motto: '졸지 않고 눈 번쩍 말씀 백독의 해',
    likes: 42,
    starred: true,
  },
  {
    dept: '장년회',
    name: '강인수',
    last4: '8145',
    minutesOffset: 92,
    msg: '거제교회 식구들 얼굴만 봐도 밥 안 먹어도 배부릅니다!',
    featured: true,
    motto: '신천지 전 성도 무병장수 만수무강의 해',
    likes: 38,
    starred: true,
  },
  {
    dept: '학생회',
    name: '정우성',
    last4: '9256',
    minutesOffset: 96,
    msg: '간식 챙겨주신 선생님들 사랑해요 내년에도 부탁드려요 ㅎㅎ',
    motto: '구역모임 간식 두 배로 풍성한 사랑의 해',
    likes: 35,
    starred: true,
  },
  {
    dept: '부녀회',
    name: '문루디아',
    last4: '1470',
    minutesOffset: 101,
    msg: '웃을 일 가득하게 해주신 우리 부녀회 자매님들 고마워요!',
    motto: '주름살 펴지고 웃음꽃만 만발하는 해',
    likes: 31,
    starred: true,
  },
  {
    dept: '청년회',
    name: '신갈렙',
    last4: '2581',
    minutesOffset: 105,
    msg: '체력도 믿음도 지치지 않고 끝까지 완주해서 뿌듯합니다!',
    motto: '새벽부터 밤까지 지치지 않는 에너자이저의 해',
    likes: 29,
    starred: true,
  },
  {
    dept: '자문회',
    name: '류아브라함',
    last4: '3692',
    minutesOffset: 110,
    msg: '나이는 숫자일 뿐! 마음만은 늘 청춘이었던 복된 해였습니다.',
    motto: '청춘으로 회춘하여 펄펄 날아다니는 해',
    likes: 33,
    starred: true,
  },
  {
    dept: '신학부',
    name: '권솔로몬',
    last4: '4703',
    minutesOffset: 115,
    msg: '말씀 한 구절 한 구절이 꿀송이 같았던 한 해였습니다.',
    motto: '암송 한 번에 척척 천재 성도 탄생의 해',
    likes: 27,
    starred: true,
  },
  {
    dept: '부녀회',
    name: '서한나',
    last4: '5814',
    minutesOffset: 120,
    msg: '식당 봉사에서 나눈 정과 웃음 평생 잊지 못할 거예요!',
    motto: '미루지 않고 오늘 할 사명 오늘 끝내는 해',
    likes: 26,
    starred: true,
  },

  // Additional realistic participants (including message-only or motto-only!)
  {
    dept: '유년회',
    name: '박하늘',
    last4: '6925',
    minutesOffset: 125,
    msg: '새해에도 은혜가 넘치길 소망합니다 사랑해요!',
    motto: '사랑과 평화가 가득한 해',
    likes: 15,
  },
  {
    dept: '장년회',
    name: '안기드온',
    last4: '7036',
    minutesOffset: 130,
    msg: '비바람 속에서도 든든한 방주가 되어준 거제교회 감사합니다.',
    motto: '약속 성취와 영광의 해',
    likes: 4,
  },
  {
    dept: '부녀회',
    name: '장드보라',
    last4: '8147',
    minutesOffset: 135,
    msg: '작은 섬김에도 큰 칭찬으로 격려해주셔서 행복했습니다.',
    anon: true,
    motto: '은혜와 진리로 하나 되는 해',
    likes: 5,
  },
  {
    dept: '청년회',
    name: '홍스데반',
    last4: '9258',
    minutesOffset: 140,
    msg: '함께 찬양하고 울고 웃던 모든 밤이 보석 같습니다.',
    motto: '하늘 문화로 세상을 밝히는 해',
    likes: 9,
  },
  {
    dept: '신학부',
    name: '노빌립',
    last4: '0369',
    minutesOffset: 145,
    motto: '말씀 통달과 사명 달성의 해', // 한마디 안 남기고 표어만 작성한 케이스!
    likes: 3,
  },
  {
    dept: '장년회',
    name: '구노아',
    last4: '1593',
    minutesOffset: 150,
    motto: '소망 이루는 축복의 해', // 표어만 작성한 케이스!
    likes: 2,
  },
  {
    dept: '부녀회',
    name: '민리브가',
    last4: '2604',
    minutesOffset: 155,
    msg: '조용히 뒤에서 기도해주신 모든 분들께 진심으로 감사드려요.', // 한마디만 남긴 케이스!
    anon: true,
  },
  {
    dept: '자문회',
    name: '전엘리야',
    last4: '3715',
    minutesOffset: 160,
    msg: '한 해의 끝자락에서 돌아보니 모든 발걸음이 기적이었습니다.',
    motto: '권능과 승리로 완성하는 해',
    likes: 6,
  },
  {
    dept: '학생회',
    name: '김민준',
    last4: '4826',
    minutesOffset: 165,
    msg: '친구들이랑 성경 퀴즈 대회 준비할 때 진짜 재밌었어요!',
    motto: '열두 지파 일등 전도 우주최강 부흥의 해',
    likes: 24,
    starred: true,
  },
  {
    dept: '중진 및 교역자',
    name: '양디도',
    last4: '5937',
    minutesOffset: 170,
    msg: '성도님들의 환한 인사가 매주 가장 큰 비타민이었습니다.',
    motto: '사랑과 감사가 넘치는 사명의 해',
    likes: 7,
  },
  {
    dept: '청년회',
    name: '차실라',
    last4: '6048',
    minutesOffset: 175,
    msg: '내년에도 거제교회의 든든한 보배가 되겠습니다!',
    motto: '보배로운 알곡 추수 완성의 해',
    likes: 8,
  },
  {
    dept: '부녀회',
    name: '고라헬',
    last4: '7159',
    minutesOffset: 180,
    msg: '따뜻한 차 한 잔 건네주던 그 손길이 참 고마웠습니다.',
    motto: '화평과 거룩함을 이루는 해',
    likes: 5,
  },
];

export function createInitialSampleParticipants(): ParticipantRecord[] {
  // Anchor sample timestamps ~3.5 hours in the past so any live demo submission is always #1 newest!
  const baseTime = Date.now() - 210 * 60_000;

  return RAW_SEEDS.map((seed, index) => {
    const id = makeParticipantId(seed.name, seed.last4);
    const createdIso = new Date(baseTime + seed.minutesOffset * 60_000 + index * 1300).toISOString();
    const style = pickStyleFromSeed(`${id}-${index}`);

    const record: ParticipantRecord = {
      id,
      department: seed.dept,
      name: seed.name,
      normalizedName: seed.name.replace(/\s+/g, '').toUpperCase(),
      phoneLast4: seed.last4,
      createdAt: createdIso,
    };

    if (seed.msg) {
      record.message = {
        text: seed.msg,
        anonymous: false,
        theme: style.theme,
        font: style.font,
        rotation: style.rotation,
        submittedAt: createdIso,
        featured: Boolean(seed.featured),
      };
    }

    if (seed.motto) {
      record.motto = {
        rawText: seed.motto,
        normalizedText: seed.motto,
        submittedAt: createdIso,
        likes: seed.likes ?? 0,
        pastorStarred: Boolean(seed.starred),
      };
    }

    return record;
  });
}
