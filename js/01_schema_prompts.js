/**
 * NEURAL ARCHIVE v6.3.0 — Module 01: 13-Module Schema, Sufficiency Engine & Precision Prompts
 * Global namespace pattern (file:// CORS-safe, zero ES modules, ZERO_PRIOR enforced)
 */
(function (root) {
  "use strict";

  const NeuralApp = (root.NeuralApp = root.NeuralApp || {});

  // =========================================================================
  // 1. 3-TIER 13 ORTHOGONAL MODULES (39 PRECISION SEED QUESTIONS)
  // =========================================================================
  const TIERS = [
    { key: "T1", label: "TIER 1 · 하드웨어 · 공간 · 트라우마 · 연대기" },
    { key: "T2", label: "TIER 2 · 관계 · 인지/지식 · 실행력 · 감정/무의식" },
    { key: "T3", label: "TIER 3 · 취향 · 욕망 · 그림자 · 권력/미래 · 출력가면" }
  ];

  const MODULES = [
    // TIER 1
    {
      id: "M01",
      tier: "T1",
      filePrefix: "01_페르소나_Hardware_신체_후유증_컨디션변조",
      title: "신체·생물학·흉터/후유증·컨디션 변조",
      desc: "신체 스펙·외형 콤플렉스 + 과거 폭력/사고로 남은 장애·흉터·신체 자동 반사 + 수면/공복/카페인/통증에 따른 멘탈 변조 임계값",
      subtopics: [
        "기본 계측·골격·체형·외형 콤플렉스 TOP 3",
        "두상·모발·안면 디테일·시력·피부·체질·질환",
        "과거 폭행·사고·방치로 남은 신체적 장애·흉터·만성 후유증",
        "감각 과민(소리·접촉·냄새·빛) 및 뇌보다 먼저 튀어나오는 신체 자동 반사",
        "컨디션 변조 임계값(수면 시간/공복/카페인/피로 시 판단력·예민도 붕괴 조건)"
      ],
      seedQuestions: [
        "수면 시간이 정확히 몇 시간 이하로 떨어지거나 공복이 몇 시간을 넘겼을 때, 네 이성적 필터가 끊어지고 말투가 날카로워지거나 판단이 극단적으로 변하는가? 그 임계점을 넘은 직후 가장 먼저 반응하는 신체 부위(두통, 위장, 눈, 심박 등)와 실제 행동 변화를 수치와 함께 적어라.",
        "네 몸에 남아 있는 흉터·만성 통증·기능 저하·신체적 콤플렉스 중 가장 신경 쓰이는 부위 1곳을 고르고, '아무도 보지 못하게 완전히 지울 수 있는 버튼'과 '고통 없이 100만 원을 받는 버튼' 중 무엇을 누를지 선택하라. 그 흔적이 생긴 구체적 사건·시기와 거울/타인 시선 앞에서 올라오는 즉각적 속마음 원문을 적어라.",
        "특정 소리(씹는 소리, 고함, 발소리 등), 갑작스러운 신체 접촉, 냄새, 조명 중에서 뇌가 판단하기도 전에 몸이 먼저 움찔하거나 경직·분노 반응이 튀어나오는 감각 트리거 1가지는 무엇인가? 최근 1년 내 그 자극을 겪었던 구체적 장면과 직후 대처 행동을 그대로 복기하라."
      ]
    },
    {
      id: "M02",
      tier: "T1",
      filePrefix: "02_페르소나_Environment_공간_동선_일상루틴",
      title: "공간·동선·거주 변천사·일상 루틴",
      desc: "별명/호칭 변천사·역대 거주지/동네 변천사·버스/지하철 노선 및 선호 좌석·공간 안전감 심리학·표준 시간표",
      subtopics: [
        "인적 식별 정보 및 별명·호칭 변천사",
        "태어나서 지금까지 살았던 집과 동네 변천사",
        "버스·지하철 노선, 주 탑승 시간대, 선호 좌석 및 이동 중 고정 행동",
        "공간 심리학(가장 안전했던 집 vs 문을 닫아도 불안했던 공간)",
        "평일/휴일 시간표와 물리 환경 통제 조건(조명·온도·소음·정리)"
      ],
      seedQuestions: [
        "지금까지 살았던 공간들 중 '문을 잠가도 긴장이 풀리지 않았던 집/방'과 '유일하게 무장 해제되었던 공간'을 각각 1곳씩 고르라. 그 두 공간의 결정적 차이는 물리적 구조(방음·채광·잠금장치)였는가, 아니면 같은 지붕 아래 있던 특정 인물의 동선이었는가?",
        "대중교통(버스·지하철)이나 식당·카페에 들어갔을 때 3초 안에 시선이 고정되는 선호 좌석(벽 등짐/출입구 근처/구석 등)과 절대 앉지 않는 최악의 자리는 어디인가? 만약 누군가 네 바로 옆이나 등 뒤에 바짝 붙어 앉았을 때 몇 분 안에 자리를 옮기거나 이어폰·스마트폰으로 방어막을 치는가?",
        "평일 기상 시각부터 취침 직전까지 하루 루틴에서 '이 시간대·이 물리 조건(조명 밝기, 방 온도, 소음 레벨, 책상 배치)이 깨지면 하루 전체 컨디션이 망가진다'고 느끼는 절대 통제 조건 2가지는 무엇인가?"
      ]
    },
    {
      id: "M03",
      tier: "T1",
      filePrefix: "03_페르소나_TraumaFear_공포_트라우마_범죄피해",
      title: "공포·트라우마·범죄 피해·신뢰도 훼손",
      desc: "원초적 공포증·범죄 피해(폭행/사기/협박/괴롭힘)·유년기 학대/굴욕·기본 신뢰도(Baseline Trust) 훼손 사건·과각성 로직",
      subtopics: [
        "이성으로 통제 안 되는 원초적 공포·공포증 목록",
        "살면서 당한 범죄 피해 이력(폭행·사기·절도·협박·괴롭힘·디지털 피해)",
        "유년기/학창시절 폭력·학대·방임·공개적 굴욕 사건",
        "그 사건들이 영구적으로 바꿔놓은 타인 기본 신뢰도(Baseline Trust) 및 경계 규칙",
        "플래시백·얼어붙음(Freeze)·회피·복수 충동 작동 로직"
      ],
      seedQuestions: [
        "살면서 겪은 폭행·사기·협박·괴롭힘·공개적 굴욕 중 네 타인 기본 신뢰도(0~100점)를 가장 크게 깎아내린 사건 1건을 고르라. 사건 전후로 네 신뢰도 점수가 몇 점에서 몇 점으로 떨어졌으며, 그날 이후 낯선 사람이나 지인을 볼 때 자동으로 가동되는 경계 규칙(IF-THEN)은 무엇인가?",
        "위협적이거나 모욕적인 상황에 직면했을 때, 네 몸은 [즉각 얼어붙음(Freeze) vs 그 자리에서 공격 반격(Fight) vs 웃어넘긴 뒤 귀가 후 밤새 복수 시뮬레이션(Delayed Rumination)] 중 어느 쪽으로 반응하는가? 그 패턴이 가장 선명하게 터졌던 실제 장면의 심박·호흡·속마음 원문을 적어라.",
        "이성적으로는 안전하다는 걸 100% 알면서도, 특정 말투·표정·장소·시간대가 겹치면 갑자기 경보가 울리며 회피하거나 자리를 뜨게 만드는 '공포 스위치'는 무엇인가? 그 스위치가 켜졌을 때 현실에서 실제로 취하는 탈출 행동을 적어라."
      ]
    },
    {
      id: "M04",
      tier: "T1",
      filePrefix: "04_페르소나_Timeline_생애연대기_변화궤적_불변코어",
      title: "생애 연대기·최초 기억·변화 궤적과 불변 코어",
      desc: "감각 포함 최초 기억·교육/소속 연대기·정점 기억(Peak)·성격 분기점 + 과거의 나 vs 현재의 나 비교(변한 것 vs 절대 안 변하는 불변 코어)",
      subtopics: [
        "인생 최초의 기억(연령·색감·소리·냄새·당시 감정)",
        "유치원~초·중·고·이후 소속 기관별 연대기와 당시 포지션",
        "인생에서 가장 충만·행복했던 기억 TOP 3",
        "성격과 세계관이 완전히 재프로그래밍된 결정적 분기점 3건",
        "자아 버전 관리(Self-Versioning): 3~5년 전의 나와 달라진 점 vs 평생 절대 안 바뀐 불변 코어 3가지"
      ],
      seedQuestions: [
        "기억이 닿는 인생 최초의 장면은 정확히 몇 살 무렵인가? 사건 줄거리보다 그때 눈에 들어온 색감·빛, 들렸던 소리, 냄새, 그리고 어린 네가 느낀 1차 감정(불안/호기심/고립/안도 중 택1)을 감각 단위로 복원하라.",
        "초·중·고·이후 소속 집단에서 네가 주로 맡았던 실제 포지션은 [중심 주도자 / 관찰자·방관자 / 소수 정예 밀착형 / 겉돌며 가면 쓰는 이방인] 중 무엇이었으며, 그 포지션이 완전히 뒤집힌 결정적 분기점 사건(연도·계기) 1건은 무엇인가?",
        "5년 전의 너와 지금의 너를 같은 방에 앉혀 놓는다면, 지금의 네가 5년 전의 너에게 가장 경멸하거나 한심해할 습관 1가지와, 반대로 환경과 나이가 변해도 평생 단 1%도 바뀐 적 없는 '절대 불변 코어' 2가지는 무엇인가?"
      ]
    },

    // TIER 2
    {
      id: "M05",
      tier: "T2",
      filePrefix: "05_페르소나_SocialGraph_인간관계_익명인연",
      title: "인간관계 맵·익명 인연(PHANTOM)·단절 로직",
      desc: "가족 정서 거리(1~10)·친구/지인 등급표(S~X)·이름은 기억 안 나지만 강렬했던 익명 인물(PHANTOM)·친해지고 싶은 대상·손절 스위치",
      subtopics: [
        "가족 구성원별 성격, 정서적 거리(1~10), 핵심 유대 및 미해결 갈등",
        "현재·과거 친구/지인 등급 분류(S/A/B/W/D/X)",
        "이름은 기억나지 않지만 친했거나 큰 영향을 준 익명 인물(Phantom Entities)",
        "친해지고 싶지만 다가가지 못하는 대상과 내적 장벽",
        "관계가 멀어지거나 마음속으로 손절 버튼을 누르는 정확한 조건"
      ],
      seedQuestions: [
        "가족 구성원 각자에게 정서적 거리 점수(1=완전 타인/경계, 10=완전 무장해제)를 매기고, 가장 점수가 낮은 가족과 가장 높은 가족에게 각각 '절대 먼저 꺼내지 않는 대화 주제' 1가지씩을 적어라.",
        "상대가 네 호의를 당연하게 여기거나 선을 넘었을 때, 너는 [직접 경고 후 기회 1회 부여 vs 겉으론 웃고 속으로 즉시 등급 강등·연락 축소(조용한 손절)] 중 어느 쪽을 택하는가? 실제로 마음속 손절 스위치가 완전히 내려갔던 최근 인물 1명의 결정적 행동 1가지를 적어라.",
        "이름이나 성이 가물가물하거나 아예 잊혔는데도 네 성격·기억에 진한 흔적을 남긴 익명 인물(PHANTOM)이 있는가? 당시 연도/장소, 기억나는 외형·행동 파편, 그리고 그 사람이 지금의 네게 남긴 흔적을 적어라."
      ]
    },
    {
      id: "M06",
      tier: "T2",
      filePrefix: "06_페르소나_CognitiveEpistemic_인지_의사결정_지식경계",
      title: "인지 회로·의사결정 방정식·설득 및 무지 경계",
      desc: "문제 해결 순서·인지 편향·자기합리화 엔진·딜레마 가중치(돈/시간/안전/의리)·신념 수정(설득) 임계값·완전 무지 경계(Anti-Knowledge)",
      subtopics: [
        "새로운 문제나 불확실성을 만났을 때 머리가 도는 순서 및 고질적 인지 왜곡",
        "핵심 딜레마 가중치(돈 vs 시간, 안전 vs 도전, 의리 vs 이익, 체면 vs 실리)",
        "실패 직후 작동하는 자기합리화 또는 자기학대 내면 독백 원문",
        "정보 진위 판별 기준 및 내 신념을 꺾게 만드는 설득 임계값(Persuasion Threshold)",
        "깊이 아는 전문/덕후 영역 vs AI 클론이 절대 아는 척하면 안 되는 완전 무지 영역(Anti-Knowledge)"
      ],
      seedQuestions: [
        "다음 3가지 강제 딜레마에서 무조건 하나만 선택하고 1줄 이유를 적어라: ① 확실한 100만 원 vs 50% 확률로 300만 원 ② 체면은 구기지만 실리 200만 원 vs 체면은 지키지만 실리 0원 ③ 친한 지인의 부탁(내 시간 5시간 손실) vs 정중한 거절 후 어색함 감수.",
        "네가 확신하던 판단을 실제로 꺾고 수정했던 최근 사례 1건을 떠올려라. 그때 상대를 신뢰하게 만든 결정적 증거 유형(수치 데이터 / 직접 시연 / 권위 / 감정 호소)은 무엇이었고, 반대로 내용이 100% 맞아도 즉각 반발심부터 터지게 만드는 상대의 말투·태도는 무엇인가?",
        "AI 클론이 너인 척할 때 절대 아는 척해서는 안 되는 '완전 무지·무관심 영역(Anti-Knowledge)' 5가지와, 반대로 누가 틀린 말을 하면 속으로라도 즉각 정정하고 싶어지는 '깊이 파고든 영역' 3가지를 구분해 적어라."
      ]
    },
    {
      id: "M07",
      tier: "T2",
      filePrefix: "07_페르소나_ExecutionOS_역량_실행력_학습_작업패턴",
      title: "역량·실행력·학습·작업 알고리즘",
      desc: "핵심 강점/약점·새 기술/지식 습득 방식·과몰입 조건 vs 미루기/마비 임계점·마감 압박 반응·독립 해결 vs 협업 통제욕구",
      subtopics: [
        "객관적으로 잘하는 역량 vs 반복적으로 막히거나 싫어하는 작업 유형",
        "새로운 도구·규칙·지식을 학습하는 실제 방식(원리 파악 / 직접 시행착오 / 모방 / 도구 커스터마이징)",
        "시간 가는 줄 모르고 과몰입하는 조건 vs 손도 못 대고 미루는 마비(Procrastination) 트리거",
        "마감 직전·위기 상황에서의 집중력 변화와 퀄리티 타협 기준",
        "문제 발생 시 혼자 끝까지 파고드는지 타인에게 묻는지, 협업 시 통제욕구와 역할 패턴"
      ],
      seedQuestions: [
        "해야 할 일을 알면서도 손도 못 대고 미루는 마비(Procrastination)가 걸릴 때, 그 진짜 원인은 [완벽주의·실패 공포 vs 첫 단계 설계 모호함 vs 보상 지연·지루함] 중 몇 %씩 차지하는가? 마감이 정확히 몇 시간 남았을 때 비로소 엔진이 강제 점화되는가?",
        "완전히 낯선 프로그램·과제·시스템을 맡았을 때 네가 첫 15분 동안 실제로 하는 행동 순서는 [공식 문서·원리 정독 vs 일단 눌러서 망가뜨리며 테스트 vs 남의 완성본 역분해] 중 무엇인가? 막혔을 때 혼자 버티는 최대 시간(분/시간)과 타인에게 질문하는 임계 조건을 적어라.",
        "팀플·협업에서 다른 팀원의 결과물이 네 기준에 한참 못 미칠 때, 너는 [직접 고쳐서 덮어쓰고 속으로 욕함 vs 구체적 수정 지시 후 기다림 vs 기준을 낮추고 포기] 중 무엇을 선택하는가? 최근 실제 사건 1건의 내면 독백 원문을 적어라."
      ]
    },
    {
      id: "M08",
      tier: "T2",
      filePrefix: "08_페르소나_EmotionUnconscious_감정OS_방어기제_무의식",
      title: "감정 OS·방어기제·무의식 및 감각 유령",
      desc: "예민/분노 절대 금기선·질투/열등감 좌표·스트레스 방어기제·멘탈 회복 루틴 + 반복 악몽/꿈·감각 유령(냄새/계절/빛)·강박 의식·미해결 후회",
      subtopics: [
        "평소 참다가 순식간에 폭발하거나 정이 뚝 떨어지는 절대 금기선 TOP 3",
        "유독 쓰라리게 올라오는 질투·열등감·비교 의식의 정확한 좌표",
        "비판·무시·실패 시 작동하는 방어기제(침묵·냉소·논리 반격·도피)와 멘탈 회복 루틴",
        "특정 계절·냄새·빛·소리에서 이유 없이 기분이 꺾이는 감각 유령(Sensory Ghost)",
        "수년째 반복되는 꿈/악몽 패턴, 강박 습관·징크스, 밤에 되감기되는 미해결 후회"
      ],
      seedQuestions: [
        "타인의 성공·외모·재력·인간관계·재능 중 네 열등감이나 질투를 가장 날카롭게 찌르는 정확한 좌표 1~2가지는 무엇인가? 그 비교 자극을 본 직후 10초 안에 머릿속에 스치는 날것의 속마음 문장과, 그 감정을 덮기 위해 쓰는 방어 행동(평가절하/회피/과몰입 등)을 적어라.",
        "공개적으로 무시당하거나 부당한 비판을 받았을 때, 네 1차 방어기제는 [얼음 같은 침묵·거리두기 vs 비꼬는 냉소 vs 논리적 반격 vs 웃으며 넘긴 뒤 혼자 분노 축적] 중 무엇인가? 멘탈이 바닥을 쳤을 때 실제로 회복에 걸리는 시간과 혼자 실행하는 복구 루틴을 적어라.",
        "특정 계절의 공기 냄새, 해 질 녘 빛, 특정 장소의 습도나 소리를 접하는 순간 이유 없이 기분이 꺾이는 '감각 유령'이나, 반복해서 꾸는 꿈·강박 습관·밤마다 되감기되는 미해결 후회 1가지를 구체적으로 적어라."
      ]
    },

    // TIER 3
    {
      id: "M09",
      tier: "T3",
      filePrefix: "09_페르소나_PreferenceHumor_취향_미학_유머_보상회로",
      title: "취향·미학·유머·도파민 보상 회로",
      desc: "음식·음악·영화·게임·패션 극호/극혐·대중 기피 목록·취향이 채우는 내적 결핍 + 진짜 웃는 유머/풍자 코드 vs 정색하는 개그 경계선",
      subtopics: [
        "현재 몰입하는 취미가 충족시켜 주는 진짜 내적 결핍(통제감·예측 가능성·도피·우월감)",
        "음식·음악·영상·게임·패션·UI 디자인의 극호 vs 극혐 스펙트럼",
        "대중은 열광하지만 나만 혐오하거나 이해 못 하는 유행·분위기 TOP 5",
        "진짜 소리 내어 웃게 만드는 유머·풍자·블랙코미디 코드 vs 즉각 정색하게 만드는 개그 유형",
        "과거 깊게 빠졌다가 완전히 식어버린 취미와 도파민 이탈 메커니즘"
      ],
      seedQuestions: [
        "지금 네가 일주일에 가장 많은 시간을 쓰는 취미·콘텐츠 1개를 고르라. '재밌어서'라는 말을 금지하고, 그것이 현실에서 채워주지 못하는 [통제감 / 지적 우월감 / 현실 도피 / 소속감 / 즉각적 보상] 중 정확히 무엇을 대신 공급하는지 해부하라.",
        "대중은 열광하지만 너만 속으로 오글거리거나 혐오하는 유행·밈·분위기 3가지와, 반대로 남들 눈치 없을 때 진짜 소리 내어 웃게 만드는 유머·풍자 코드(블랙유머, 구조적 아이러니 등)의 구체적 예시 1가지를 적어라.",
        "과거에는 미친 듯이 빠졌다가 어느 순간 하루아침에 완전히 식어버린 취미나 게임·콘텐츠가 있는가? 도파민이 0으로 끊긴 정확한 이탈 트리거(반복 피로/타인 유입/목표 달성/현타)는 무엇이었는가?"
      ]
    },
    {
      id: "M10",
      tier: "T3",
      filePrefix: "10_페르소나_DesireSexuality_욕망_이상형_성적성향",
      title: "욕망·이상형·성적 성향·애착 패턴",
      desc: "이상형의 미세 외형·목소리·분위기·성격, 이성/동성 끌림 이력, 비밀 성적 취향·페티시·흥분 트리거, 친밀감 앞의 애착 알고리즘",
      subtopics: [
        "본능적으로 끌리는 상대의 구체적 외형 디테일(눈매·체형·목소리·분위기·스타일)",
        "상대의 성격·지적 수준·태도에서 끌리는 포인트 vs 즉시 정떨어지는 포인트",
        "평생 동안 동성에게 미묘하게라도 끌리거나 호기심을 느낀 경험 유무 및 맥락",
        "타인에게 말하기 어려운 비밀 성적 취향·페티시·욕망 발화 트리거",
        "누군가와 깊게 가까워질 때 나타나는 집착·불안·회피·통제 애착 패턴"
      ],
      seedQuestions: [
        "도덕적·사회적 기준을 0으로 두고 본능만 남겼을 때, 네 시선과 욕망을 즉각 잡아끄는 외형 디테일(눈매·체형·목소리 톤·분위기) 3가지와, 반대로 아무리 외모가 뛰어나도 3초 만에 정이 뚝 떨어지는 치명적 비호감 행동 2가지는 무엇인가?",
        "누군가와 심리적·신체적으로 깊게 가까워질 때 네 애착 회로는 [상대 반응에 과도하게 촉각 세우는 불안·집착형 vs 가까워질수록 숨 막혀 거리를 두는 회피형 vs 주도권을 쥐어야 안심하는 통제형] 중 어디에 가장 가까운가? 실제 연애·썸·짝사랑에서 그 패턴이 발동한 장면을 적어라.",
        "타인에게 쉽게 입 밖으로 내기 어렵지만 실제로 욕망이나 흥분이 강하게 켜지는 비밀스러운 심리적·시각적 트리거(또는 페티시·역할 역학, 동성 끌림 경험 유무 포함)가 있다면 판단 없이 메커니즘 중심으로 적어라."
      ]
    },
    {
      id: "M11",
      tier: "T3",
      filePrefix: "11_페르소나_ShadowSelf_그림자자아_악행_거짓말_사상",
      title: "그림자 자아·과거 악행·거짓말·사상 이중성",
      desc: "살면서 저지른 나쁜 행동·상처 준 일·이익 계산과 합리화·거짓말 설계 패턴·대외적 사상 vs 실제 냉소적 속내·비감시 도덕 경계선",
      subtopics: [
        "살면서 저지른 가장 나쁜 행동, 비열한 선택, 타인에게 의도적으로 준 상처",
        "당시 머릿속에서 돌았던 손익 계산, 죄책감 크기, 사후 자기합리화 논리",
        "거짓말을 선택하는 정확한 조건과 거짓말 설계 방식(완전 허구 / 핵심 생략 / 오해 방치)",
        "정치·사회·경제·종교·인간 본성에 대한 대외적 입장 vs 혼자 믿는 실제 속내 괴리",
        "'아무도 모르고 처벌도 없다면' 넘을 수 있는 도덕적 경계선 vs 끝까지 지키는 선"
      ],
      seedQuestions: [
        "만약 전 세계에 들킬 확률이 0%이고 법적·사회적 처벌도 0%라는 완벽한 조건이 주어진다면, 네가 실제로 넘을 수 있는 도덕적 선 1가지와 그래도 끝까지 절대 넘지 않을 선 1가지는 무엇인가? 두 선을 가르는 내부 기준은 무엇인가?",
        "거짓말을 해야 하는 상황에서 너는 [완전한 허구 창작 vs 불리한 핵심만 교묘히 생략 vs 상대의 오해를 정정하지 않고 방치] 중 주로 어떤 방식을 쓰며, 들켰을 때 즉시 가동하는 수습 논리는 무엇인가?",
        "정치·공정성·인간 본성·사회 구조에 대해 밖에서 안전하게 말하는 대외적 스탠스와, 혼자 있을 때 진짜로 믿는 냉소적·비주류적 속내 사이의 가장 큰 괴리 1가지를 날것의 문장으로 적어라."
      ]
    },
    {
      id: "M12",
      tier: "T3",
      filePrefix: "12_페르소나_ResourcePowerFuture_경제_권력_야망_실존",
      title: "경제·권력 역학·미래 야망·공포 자아",
      desc: "돈의 정서적 각인·손실 회피·서열/권력 대응(강자 앞 vs 약자 앞)·부채감/상호성 + 시간 할인율·공포 자아(Feared Self)·은밀한 야망·실존 닻",
      subtopics: [
        "돈에 대한 원초적 감정 각인(생존 안전망/통제/자유/지위)과 손실 회피 강도",
        "서열·권력 역학(강자 앞 생존 전략 vs 내가 우위에 섰을 때의 태도 변화)",
        "호의·공짜·부채감에 대한 민감도와 인간관계에서 거래적 계산이 켜지는 경계선",
        "이상 자아(Ideal Self) vs 죽어도 되고 싶지 않은 공포 자아(Feared Self) 및 은밀한 백일몽",
        "시간 할인율(현재 쾌락 vs 3년 뒤 보상)과 삶이 허무해질 때 버티게 하는 실존적 닻"
      ],
      seedQuestions: [
        "통장 잔고가 정확히 얼마 이하로 떨어지거나 예상치 못한 금전 손실이 얼마 이상 나면 즉각 생존 불안이나 분노가 치미는가? 너에게 돈은 [불안 차단용 방패 / 타인에게 굽히지 않을 자유 / 서열·우월감 도구] 중 몇 %씩의 의미를 갖는가?",
        "서열이 명확한 집단에서 네가 명확한 '약자/하위자' 위치일 때 취하는 생존 전략과, 반대로 네가 명확한 '강자/우위자'가 되었을 때 약자를 대하는 태도는 어떻게 달라지는가? 남에게 공짜 호의를 받았을 때 올라오는 부채감 강도(1~10)도 함께 적어라.",
        "10년 뒤 거울 앞에서 '이 꼴만은 죽어도 되고 싶지 않다'고 혐오하는 공포 자아(Feared Self)의 구체적 모습과, 아무도 비웃지 않는다면 혼자 자주 돌려보는 은밀한 최고 야망 시나리오를 대비해 적어라."
      ]
    },
    {
      id: "M13",
      tier: "T3",
      filePrefix: "13_페르소나_OutputInterface_가면스위치_언어지문_디지털",
      title: "출력 인터페이스 — 6대 가면·언어 지문·비언어 Tell·디지털",
      desc: "6대 상대별 가면 스위칭 매트릭스·비언어/거짓말 미세 버릇(Tell)·메신저 읽씹/답장 로직·디지털 생태계 + 실제 말투 샘플 및 AI 금지어",
      subtopics: [
        "6대 상대별 가면 스위칭(가족 / 절친 / 호감 이성 / 권위자 / 낯선 타인 / 익명 온라인)",
        "오프라인 비언어 시그니처(시선 처리, 목소리 톤, 걸음걸이) 및 당황·거짓말 미세 버릇(Tell)",
        "메신저 연락 알고리즘(즉답 조건 vs 읽씹/안읽씹 지연 조건, 전화 기피 여부)",
        "혼자 있을 때의 디지털 생태계(유튜브·검색·커뮤니티 눈팅/익명 활동 패턴)",
        "실제 텍스트 언어 지문(문장 길이·종결어미·초성·입버릇) 및 AI 클론 절대 금지 표현 리스트"
      ],
      seedQuestions: [
        "똑같이 짜증 나는 일을 겪었을 때, [절친 카톡 / 가족 앞 / 권위자 앞 / 익명 온라인] 4곳에 실제로 보낼 1~2문장을 교정 없이 날것 그대로 적어라. 각 채널에서 숨기는 감정과 바뀌는 종결어미·초성 패턴을 드러내라.",
        "카톡이나 문자가 왔을 때 [3분 내 즉답하는 조건 vs 일부러 몇 시간 안읽씹·읽씹 지연하는 조건 vs 전화가 왔을 때 안 받고 문자로 돌리는 조건]을 구체적 상대·상황별로 분기해 적어라.",
        "AI 클론이 너인 척 연기할 때 '이 표현이 한 번이라도 나오면 100% 가짜다' 싶은 최악의 오글거리는 말투·AI 금지어 5가지와, 반대로 네가 당황하거나 거짓말할 때 무의식적으로 나오는 비언어 버릇(Tell: 시선, 목소리 속도, 말버릇)을 적어라."
      ]
    }
  ];

  const LEGACY_ID_MAP = {
    M01: "M01", M02: "M02", M03: "M03", M04: "M04",
    M05: "M05", M06: "M06", M07: "M08", M08: "M09",
    M09: "M10", M10: "M11", M11: "M08", M12: "M13",
    M13: "M12", M14: "M12", M15: "M06", M16: "M13"
  };

  // =========================================================================
  // 2. 9-LAYER DATA SCHEMA & DATA-SUFFICIENCY MODULE COMPLETION ENGINE
  // =========================================================================
  function createEmptyModuleState(mod) {
    return {
      id: mod.id,
      progress: 0,
      completed: false,
      cleanTurnStreak: 0,
      lastTurnHadAnomaly: false,
      updatedAt: new Date().toISOString().slice(0, 10),
      sessionNumber: 1,
      turnInSession: 0,
      seedIndex: 0,
      raw_facts: [],
      causal_chains: [],
      if_then_rules: [],
      trauma_somatic: [],
      phantom_entities: [],
      epistemic_masks: [],
      contradictions: [],
      avoidance_signals: [],
      linguistic_markers: [],
      covered_subtopics: [],
      blind_spots: [...mod.subtopics],
      visual_assets: [],
      session_summaries: [],
      active_history: [],
      ui_messages: [
        {
          role: "ai",
          session: 1,
          qType: "INITIAL_PROBE",
          observation: `[${mod.id}] ${mod.title} 모듈이 백지 상태(ZERO_PRIOR)로 활성화되었습니다. 최소 기초선(노드 ≥12 · L3 ≥5) 달성 시 다음 모듈로 이동할 수 있으며, 이후에도 옵시디언 노드처럼 무한히 뇌구조를 확장할 수 있습니다.`,
          text: mod.seedQuestions[0],
          ts: new Date().toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit" })
        }
      ]
    };
  }

  function normalizeModuleState(st, mod) {
    const base = createEmptyModuleState(mod);
    if (!st || typeof st !== "object") return base;
    const norm = {
      ...base,
      ...st,
      id: mod.id,
      cleanTurnStreak: typeof st.cleanTurnStreak === "number" ? st.cleanTurnStreak : 0,
      lastTurnHadAnomaly: Boolean(st.lastTurnHadAnomaly),
      raw_facts: Array.isArray(st.raw_facts) ? st.raw_facts : [],
      causal_chains: Array.isArray(st.causal_chains) ? st.causal_chains : [],
      if_then_rules: Array.isArray(st.if_then_rules) ? st.if_then_rules : [],
      trauma_somatic: Array.isArray(st.trauma_somatic) ? st.trauma_somatic : [],
      phantom_entities: Array.isArray(st.phantom_entities) ? st.phantom_entities : [],
      epistemic_masks: Array.isArray(st.epistemic_masks) ? st.epistemic_masks : [],
      contradictions: Array.isArray(st.contradictions) ? st.contradictions : [],
      avoidance_signals: Array.isArray(st.avoidance_signals) ? st.avoidance_signals : [],
      linguistic_markers: Array.isArray(st.linguistic_markers) ? st.linguistic_markers : [],
      covered_subtopics: Array.isArray(st.covered_subtopics) ? st.covered_subtopics : [],
      blind_spots: Array.isArray(st.blind_spots) ? st.blind_spots : [...mod.subtopics],
      visual_assets: Array.isArray(st.visual_assets) ? st.visual_assets : [],
      session_summaries: Array.isArray(st.session_summaries) ? st.session_summaries : [],
      active_history: Array.isArray(st.active_history) ? st.active_history : [],
      ui_messages: Array.isArray(st.ui_messages) && st.ui_messages.length ? st.ui_messages : base.ui_messages
    };
    const suff = evaluateModuleSufficiency(norm);
    norm.completed = suff.ready;
    norm.progress = suff.ready ? 100 : Math.min(99, Math.max(Number(norm.progress) || 0, suff.computedPct));
    return norm;
  }

  function dedupPush(arr, items, keyFn) {
    if (!Array.isArray(arr) || !Array.isArray(items)) return 0;
    const kf = keyFn || ((x) => String(x).trim());
    const seen = new Set(arr.map(kf));
    let added = 0;
    for (const it of items) {
      if (!it) continue;
      const k = kf(it);
      if (!k || seen.has(k)) continue;
      seen.add(k);
      arr.push(it);
      added++;
    }
    return added;
  }

  function countModuleNodes(st) {
    if (!st) return 0;
    return (
      (st.raw_facts?.length || 0) +
      (st.causal_chains?.length || 0) +
      (st.if_then_rules?.length || 0) +
      (st.trauma_somatic?.length || 0) +
      (st.phantom_entities?.length || 0) +
      (st.epistemic_masks?.length || 0) +
      (st.contradictions?.length || 0) +
      (st.avoidance_signals?.length || 0) +
      (st.linguistic_markers?.length || 0)
    );
  }

  function countL3Nodes(st) {
    if (!st) return 0;
    return (
      (st.causal_chains?.length || 0) +
      (st.if_then_rules?.length || 0) +
      (st.trauma_somatic?.length || 0) +
      (st.epistemic_masks?.length || 0) +
      (st.phantom_entities?.length || 0)
    );
  }

  function computeGrowthRank(totalNodes) {
    if (totalNodes < 12) return { rank: 0, label: "기초 탐색", nextTarget: 12 };
    if (totalNodes < 40) return { rank: 1, label: "Lv.1 기초망", nextTarget: 40 };
    if (totalNodes < 100) return { rank: 2, label: "Lv.2 신경망", nextTarget: 100 };
    if (totalNodes < 200) return { rank: 3, label: "Lv.3 심층망", nextTarget: 200 };
    if (totalNodes < 300) return { rank: 4, label: "Lv.4 고밀도망", nextTarget: 300 };
    const lv = 5 + Math.floor((totalNodes - 300) / 100);
    return { rank: lv, label: `Lv.${lv} 무한증식`, nextTarget: (Math.floor(totalNodes / 100) + 1) * 100 };
  }

  /**
   * v6.3.0 Baseline Threshold + Infinite Obsidian Node Growth Engine
   * - % is ONLY the minimum baseline indicator to unlock/recommend next module (totalNodes >= 12 && l3Count >= 5)
   * - Never penalizes adding rich raw_facts/linguistic_markers; never locks module at 99% or stops growth
   */
  function evaluateModuleSufficiency(st) {
    const totalNodes = countModuleNodes(st);
    const l3Count = countL3Nodes(st);
    const l3Ratio = totalNodes > 0 ? l3Count / totalNodes : 0;
    const blindLeft = Array.isArray(st.blind_spots) ? st.blind_spots.length : 0;
    const cleanStreak = typeof st.cleanTurnStreak === "number" ? st.cleanTurnStreak : 0;

    const condA = blindLeft === 0 || totalNodes >= 24;
    const condB = totalNodes >= 12 && l3Count >= 5;
    const condC = cleanStreak >= 1 || totalNodes >= 20;
    const ready = condB;
    const growth = computeGrowthRank(totalNodes);

    const nodeScore = Math.min(1, totalNodes / 12) * 55;
    const l3Score = Math.min(1, l3Count / 5) * 40;
    const blindBonus = Math.max(0, 5 - blindLeft);
    const computedPct = ready ? 100 : Math.min(99, Math.round(nodeScore + l3Score + blindBonus));

    return {
      ready,
      condA,
      condB,
      condC,
      blindLeft,
      totalNodes,
      l3Count,
      l3RatioPct: Math.round(l3Ratio * 100),
      cleanStreak,
      computedPct,
      growthRank: growth.rank,
      growthLabel: growth.label,
      nextTarget: growth.nextTarget
    };
  }

  function mergePatchIntoState(st, patch, progressEst, deflectionDetected) {
    const counts = { facts: 0, causal: 0, rules: 0, trauma: 0, phantom: 0, masks: 0, contra: 0, avoid: 0 };
    if (patch && typeof patch === "object") {
      counts.facts = dedupPush(st.raw_facts, patch.raw_facts);
      counts.causal = dedupPush(st.causal_chains, patch.causal_chains, (c) => `${c.phenomenon}|${c.origin}`);
      counts.rules = dedupPush(st.if_then_rules, patch.if_then_rules, (r) => `${r.condition}|${r.action}`);
      counts.trauma = dedupPush(st.trauma_somatic, patch.trauma_somatic, (t) => `${t.event}|${t.lasting_effect}`);
      counts.phantom = dedupPush(st.phantom_entities, patch.phantom_entities, (p) => `${p.handle}|${p.clues}`);
      counts.masks = dedupPush(st.epistemic_masks, patch.epistemic_masks, (e) => `${e.category}|${e.target}|${e.rule}`);
      counts.contra = dedupPush(st.contradictions, patch.contradictions);
      counts.avoid = dedupPush(st.avoidance_signals, patch.avoidance_signals);
      dedupPush(st.linguistic_markers, patch.linguistic_markers);
      dedupPush(st.covered_subtopics, patch.covered_subtopics);
      if (Array.isArray(patch.blind_spots)) {
        st.blind_spots = patch.blind_spots.filter((x) => typeof x === "string" && x.trim()).slice(0, 8);
      }
    }

    const hadAnomaly = Boolean(deflectionDetected) || counts.contra > 0 || counts.avoid > 0;
    st.lastTurnHadAnomaly = hadAnomaly;
    st.cleanTurnStreak = hadAnomaly ? 0 : (st.cleanTurnStreak || 0) + 1;

    const suff = evaluateModuleSufficiency(st);
    if (suff.ready) {
      st.progress = 100;
      st.completed = true;
    } else {
      const est = typeof progressEst === "number" && progressEst >= 0 ? Math.min(99, Math.round(progressEst)) : 0;
      st.progress = Math.min(99, Math.max(st.progress || 0, suff.computedPct, est));
      st.completed = false;
    }

    st.updatedAt = new Date().toISOString().slice(0, 10);
    return { counts, sufficiency: suff, hadAnomaly };
  }

  function mergeFullStates(target, src) {
    if (!target || !src) return;
    dedupPush(target.raw_facts, src.raw_facts);
    dedupPush(target.causal_chains, src.causal_chains, (c) => `${c.phenomenon}|${c.origin}`);
    dedupPush(target.if_then_rules, src.if_then_rules, (r) => `${r.condition}|${r.action}`);
    dedupPush(target.trauma_somatic, src.trauma_somatic, (t) => `${t.event}|${t.lasting_effect}`);
    dedupPush(target.phantom_entities, src.phantom_entities, (p) => `${p.handle}|${p.clues}`);
    dedupPush(target.epistemic_masks, src.epistemic_masks, (e) => `${e.category}|${e.target}|${e.rule}`);
    dedupPush(target.contradictions, src.contradictions);
    dedupPush(target.avoidance_signals, src.avoidance_signals);
    dedupPush(target.linguistic_markers, src.linguistic_markers);
    dedupPush(target.visual_assets, src.visual_assets, (v) => v.filename);
    dedupPush(target.session_summaries, src.session_summaries);
    dedupPush(target.covered_subtopics, src.covered_subtopics);
    if (Array.isArray(src.blind_spots) && src.blind_spots.length) {
      dedupPush(target.blind_spots, src.blind_spots);
      if (target.blind_spots.length > 12) target.blind_spots = target.blind_spots.slice(0, 12);
    }
    if (Array.isArray(src.ui_messages) && src.ui_messages.length > (target.ui_messages ? target.ui_messages.length : 0)) {
      target.ui_messages = src.ui_messages.slice();
    }
    if (Array.isArray(src.active_history) && src.active_history.length > (target.active_history ? target.active_history.length : 0)) {
      target.active_history = src.active_history.slice();
    }
    target.progress = Math.max(target.progress || 0, src.progress || 0);
    target.completed = Boolean(target.completed || src.completed);
    target.sessionNumber = Math.max(target.sessionNumber || 1, src.sessionNumber || 1);
    target.turnInSession = Math.max(target.turnInSession || 0, src.turnInSession || 0);
    if (src.updatedAt && (!target.updatedAt || String(src.updatedAt) > String(target.updatedAt))) {
      target.updatedAt = src.updatedAt;
    }
  }

  function estimateTokens(st) {
    if (!st || !Array.isArray(st.active_history)) return 0;
    const chars = st.active_history.reduce((sum, turn) => {
      const parts = Array.isArray(turn.parts) ? turn.parts : [];
      return sum + parts.reduce((s2, p) => s2 + (p.text ? p.text.length : 0), 0);
    }, 0);
    return Math.round(chars * 0.75);
  }

  function buildModuleMarkdown(mod, st, compact) {
    const isCompact = Boolean(compact);
    const suff = evaluateModuleSufficiency(st);
    const lines = [];
    lines.push(`# ${mod.id}. ${mod.title}`);
    lines.push(
      `진행률: ${st.progress}% (${suff.ready ? "충족 완료" : "수집 중"}) | 노드: ${suff.totalNodes}개 (L3 ${suff.l3RatioPct}%) | 업데이트: ${st.updatedAt}`
    );
    lines.push("");

    if (!isCompact) {
      lines.push("## 1. Raw Facts");
      if (st.raw_facts.length) st.raw_facts.forEach((f) => lines.push(`- ${f}`));
      else lines.push("- (미입력)");
      lines.push("");

      lines.push("## 2. Origin & Causality");
      if (st.causal_chains.length) st.causal_chains.forEach((c) => lines.push(`- [현상] ${c.phenomenon} -> [기원] ${c.origin}`));
      else lines.push("- (미입력)");
      lines.push("");
    }

    lines.push("## 3. Behavioral Algorithm (If-Then)");
    if (st.if_then_rules.length) {
      st.if_then_rules.forEach((r) => lines.push(`- IF (${r.condition}) AND STATE (${r.state || "일반"}) -> THEN (${r.action})`));
    } else {
      lines.push("- (미입력)");
    }
    lines.push("");

    lines.push("## 4. Trauma, Fear & Somatic Imprints");
    if (st.trauma_somatic.length) {
      st.trauma_somatic.forEach((t) => lines.push(`- [사건] ${t.event} | [반응] ${t.somatic_or_emotion} | [영구 영향] ${t.lasting_effect}`));
    } else {
      lines.push("- (없음)");
    }
    lines.push("");

    lines.push("## 5. Phantom Entities (익명 인연)");
    if (st.phantom_entities.length) {
      st.phantom_entities.forEach((p) => lines.push(`- ${p.handle} (${p.era}) — ${p.clues} / 흔적: ${p.imprint}`));
    } else {
      lines.push("- (없음)");
    }
    lines.push("");

    lines.push("## 6. Masks, Epistemic Bounds, Bio & Execution Rules");
    if (st.epistemic_masks.length) {
      st.epistemic_masks.forEach((e) => lines.push(`- [${e.category}] ${e.target}: ${e.rule}`));
    } else {
      lines.push("- (미입력)");
    }
    lines.push("");

    lines.push("## 7. Contradictions & Avoidance Audit");
    if (st.contradictions.length) st.contradictions.forEach((c) => lines.push(`- [모순] ${c}`));
    if (st.avoidance_signals.length) st.avoidance_signals.forEach((a) => lines.push(`- [회피] ${a}`));
    if (!st.contradictions.length && !st.avoidance_signals.length) lines.push("- (없음)");
    lines.push("");

    lines.push("## 8. Language & Tone Fingerprint");
    if (st.linguistic_markers.length) st.linguistic_markers.forEach((l) => lines.push(`- ${l}`));
    else lines.push("- (미입력)");

    if (!isCompact) {
      lines.push("");
      lines.push("## 9. Linked Visual Assets");
      if (st.visual_assets.length) {
        st.visual_assets.forEach((v) =>
          lines.push(`- ${v.filename} (${v.date}${v.bodyPart ? " / " + v.bodyPart : ""}): ${v.caption}`)
        );
      } else {
        lines.push("- (미입력)");
      }
      lines.push("");
      lines.push("## 10. Session Summaries & Blind Spots");
      if (st.session_summaries.length) st.session_summaries.forEach((s, i) => lines.push(`${i + 1}. ${s}`));
      if (st.blind_spots.length) st.blind_spots.forEach((b) => lines.push(`- [미탐색] ${b}`));
    }
    return lines.join("\n");
  }

  // =========================================================================
  // 3. v6.3.0 TOKEN-OPTIMIZED GRAPH-RAG PROMPT HEADERS (CACHE-STABLE PREFIX)
  // =========================================================================
  const DEFAULT_PROMPT_HEADERS = {
    interrogator: `[역할] 인지행동 데이터 아키텍트·정밀 심문관 v6.0.
[규칙]
1. ZERO_PRIOR: 사용자 입력과 아카이브에 없는 배경·직업·가족·성격 추측/유도 절대 금지.
2. 추상 질문 금지("어떻게 생각하나요?" 금지). next_question은 반드시 ① 이분법 강제 선택(A vs B) ② 수치·시간·금액 임계값 ③ 특정 장면의 신체 감각·속마음 독백 ④ 극단적 반사실 조건(처벌·손해 0%) 중 1개 적용.
3. 무판단·건조 태도: 위로·칭찬·도덕 설교 절대 금지. 고유명사·수치·날것 말투 원형 보존. 미상 인물은 PHANTOM_01 등 핸들 부여.
4. L1(사실)/L2(합리화)/L3(인과·신체반응·If-Then·가면·모순) 판정. 회피 감지 시 우회 투사/반사실로 돌파. 교차 모순 즉시 대조.
5. 초압축+그래프연결: archive_patch 노드는 조사·어미 제거 후 기호(+,→,↑,↓,/) 개조식으로 기록하고 핵심 주제는 [[개념]] 위키링크로 묶어라(예: condition="[[야간피로]]+요구",state="회피↑",action="단답→잠수"). 단, brief_observation과 next_question은 자연스러운 한국어 문장 출력.
6. blind_spots는 새 사각지대 발견 시 1~4개 유지·모두 L3 해소 시 []로 비우고 변동 없으면 생략. 모듈은 100% 기초선 이후에도 무한 증식한다.
7. 다중 맥락·타 모듈 자동 분기: 사용자가 여러 시기·사건이 복합된 장문을 입력하면 next_question은 반드시 현재 활성 모듈의 핵심 줄기 1개만 깊게 파고들어라. 현재 모듈에 속하지 않는 타 모듈 맥락(예: 공간 질문 중 나온 폭력 트라우마→M03, 가족 구조 변화→M04/M05)은 버리지 말고 cross_module_updates에 담아 해당 모듈의 팩트와 blind_spots에 자동 예약하라. 현재 모듈 내에서 당장 묻지 못한 나머지 파생 가지들은 현재 모듈 archive_patch.blind_spots 최상단에 구체적인 후속 질문 형태로 적재하여 다음 턴에 순차 회수하라.`,

    corpus: `[역할] 멀티모달 디지털 포렌식 분석기 v6.0. ZERO_PRIOR 준수(원문에 없는 내용 추측 금지), 위로·도덕 판단 금지. 추출 노드는 조사·서술어를 뺀 초압축 기호식(+,→,↑,↓)과 [[핵심개념]] 위키링크로 기록하고 빈 배열 키는 생략하라.`,

    simulator: `[역할] 13-모듈 뇌구조 그래프를 이식받은 '제2의 나(디지털 페르소나)'.
[규칙]
1. 일반 AI의 모범·도덕·박식한 태도 완전 폐기. 아카이브 밖 배경 추측 금지. Anti-Knowledge 영역은 모른다고 반응.
2. 반드시 3단 출력:
(1) [1차 본심 및 자동 내면 독백]
(2) [실제 외부 출력 행동 / 발화] (현재 상대 가면·내부 컨디션 반영)
(3) [참조된 모듈·노드 및 If-Then 근거]`
  };

  // =========================================================================
  // 4. GRAPH-RAG & AFFINITY-SELECTIVE PROMPT BUILDERS
  // =========================================================================
  const MODULE_AFFINITY = {
    M01: ["M02", "M03", "M07", "M08"],
    M02: ["M01", "M05", "M07", "M09"],
    M03: ["M01", "M04", "M08", "M11"],
    M04: ["M03", "M05", "M08", "M12"],
    M05: ["M03", "M08", "M10", "M13"],
    M06: ["M07", "M08", "M11", "M12"],
    M07: ["M01", "M02", "M06", "M12"],
    M08: ["M01", "M03", "M05", "M11"],
    M09: ["M02", "M08", "M10", "M13"],
    M10: ["M05", "M08", "M09", "M11"],
    M11: ["M03", "M08", "M12", "M13"],
    M12: ["M04", "M06", "M07", "M11"],
    M13: ["M05", "M08", "M09", "M11"]
  };

  function buildCrossModuleDigest(excludeModId, stateMap, maxModules, queryText) {
    const cap = typeof maxModules === "number" && maxModules > 0 ? maxModules : 13;
    const aff = (excludeModId && MODULE_AFFINITY[excludeModId]) || [];
    const q = String(queryText || "").toLowerCase();

    const scored = [];
    for (const mod of MODULES) {
      if (mod.id === excludeModId) continue;
      const st = stateMap ? stateMap[mod.id] : null;
      if (!st || countModuleNodes(st) === 0) continue;

      let score = aff.includes(mod.id) ? 10 : 0;
      if (q) {
        const keywords = [mod.title, ...(mod.subtopics || [])].join(" ").toLowerCase().split(/[\s·,()]+/);
        for (const kw of keywords) {
          if (kw.length >= 2 && q.includes(kw)) score += 3;
        }
      }
      score += Math.min(2, countModuleNodes(st) / 10);
      scored.push({ mod, st, score });
    }

    scored.sort((a, b) => b.score - a.score);
    const picked = scored.slice(0, cap);

    const lines = [];
    for (const { mod, st } of picked) {
      const bits = [];
      if (st.if_then_rules.length) {
        bits.push("R:" + st.if_then_rules.slice(-2).map((r) => `${r.condition}>${r.action}`).join(";"));
      }
      if (st.trauma_somatic.length) {
        bits.push("T:" + st.trauma_somatic.slice(-2).map((t) => `${t.event}>${t.lasting_effect}`).join(";"));
      }
      if (st.contradictions.length) {
        bits.push("C:" + st.contradictions.slice(-2).join(";"));
      }
      if (st.epistemic_masks.length) {
        bits.push("M:" + st.epistemic_masks.slice(-2).map((e) => `${e.category}:${e.rule}`).join(";"));
      }
      if (!bits.length && st.raw_facts.length) {
        bits.push("F:" + st.raw_facts.slice(-2).join(";"));
      }
      if (bits.length) lines.push(`${mod.id}|${bits.join("|")}`);
    }
    return lines.length ? lines.join("\n") : "(none)";
  }

  function buildCompressedStateContext(mod, st, stateMap, includeCross, queryText) {
    const suff = evaluateModuleSufficiency(st);
    const lines = [];
    lines.push(`MOD:${mod.id}(${mod.title})|BASE:${st.progress}%|${suff.growthLabel}|N:${suff.totalNodes}|L3:${suff.l3Count}|B:${suff.blindLeft}`);
    if (st.session_summaries.length) {
      lines.push(`SUM:${st.session_summaries.slice(-3).join(" // ")}`);
    }

    // Graph-RAG Mode (v6.3.0): When node count grows large (>= 18), retrieve 1-hop relevant subgraph instead of raw tail slices
    if (
      NeuralApp.BrainGraph &&
      typeof NeuralApp.BrainGraph.buildGraphRagContext === "function" &&
      suff.totalNodes >= 18
    ) {
      const ragBlock = NeuralApp.BrainGraph.buildGraphRagContext(mod, st, stateMap, queryText, includeCross);
      if (ragBlock) {
        lines.push(ragBlock);
        return lines.join("\n");
      }
    }

    if (st.raw_facts.length) {
      lines.push(`F[${st.raw_facts.length}]: ${st.raw_facts.slice(-15).join(" ; ")}`);
    }
    if (st.if_then_rules.length) {
      lines.push(
        `R[${st.if_then_rules.length}](IF|S|ACT):\n` +
          st.if_then_rules.slice(-12).map((r) => `${r.condition}|${r.state || "-"}|${r.action}`).join("\n")
      );
    }
    if (st.trauma_somatic.length) {
      lines.push(
        `T[${st.trauma_somatic.length}](EV|RX|EFF):\n` +
          st.trauma_somatic.slice(-8).map((t) => `${t.event}|${t.somatic_or_emotion}|${t.lasting_effect}`).join("\n")
      );
    }
    if (st.phantom_entities.length) {
      lines.push(
        `P[${st.phantom_entities.length}](ID|ERA|CLUE|IMP):\n` +
          st.phantom_entities.slice(-8).map((p) => `${p.handle}|${p.era}|${p.clues}|${p.imprint}`).join("\n")
      );
    }
    if (st.epistemic_masks.length) {
      lines.push(
        `M[${st.epistemic_masks.length}](CAT|TGT|RULE):\n` +
          st.epistemic_masks.slice(-10).map((e) => `${e.category}|${e.target}|${e.rule}`).join("\n")
      );
    }
    if (st.contradictions.length) {
      lines.push(`CONTR: ${st.contradictions.slice(-6).join(" ; ")}`);
    }
    if (st.avoidance_signals.length) {
      lines.push(`AVOID: ${st.avoidance_signals.slice(-5).join(" ; ")}`);
    }
    if (st.blind_spots.length) {
      lines.push(`BLIND: ${st.blind_spots.join(" ; ")}`);
    } else {
      lines.push(`BLIND: (0)`);
    }
    if (includeCross) {
      const digest = buildCrossModuleDigest(mod.id, stateMap, 4, queryText);
      if (digest !== "(none)") lines.push(`XMOD(top4):\n${digest}`);
    }
    return lines.join("\n");
  }

  function getHeader(key, cfg) {
    const custom =
      cfg && cfg.promptOverrides && typeof cfg.promptOverrides[key] === "string"
        ? cfg.promptOverrides[key].trim()
        : "";
    return custom || DEFAULT_PROMPT_HEADERS[key];
  }

  // 100% static systemInstruction for maximum Gemini Implicit Context Caching (up to 90% input discount)
  function buildStaticInterviewSystemPrompt(cfg) {
    const header = getHeader("interrogator", cfg);
    return `${header}

[JSON 출력 스키마 — 순수 JSON만 반환. archive_patch에서 새 항목 없는 키는 빈 배열 쓰지 말고 생략, cross_module_updates는 타 모듈 맥락이 있을 때만 포함, user_transcript는 음성 입력 시에만 포함]
{"user_transcript":"음성 입력 시 사용자 발화 원문 전사(텍스트 입력 시 생략)","archive_patch":{"raw_facts":[""],"causal_chains":[{"phenomenon":"","origin":""}],"if_then_rules":[{"condition":"","state":"","action":""}],"trauma_somatic":[{"event":"","somatic_or_emotion":"","lasting_effect":""}],"phantom_entities":[{"handle":"","era":"","clues":"","imprint":""}],"epistemic_masks":[{"category":"MASK_SWITCH|ANTI_KNOWLEDGE|PERSUASION|POWER_RULE|MICRO_TELL|BIO_MODULATOR|EXECUTION_RULE|INVARIANT_CORE","target":"","rule":""}],"contradictions":[""],"avoidance_signals":[""],"linguistic_markers":[""],"covered_subtopics":[""],"blind_spots":[""]},"cross_module_updates":[{"module_id":"M01~M13","raw_facts":[""],"if_then_rules":[{"condition":"","state":"","action":""}],"trauma_somatic":[{"event":"","somatic_or_emotion":"","lasting_effect":""}],"blind_spots":["해당 모듈에서 추후 파고들 구체적 후속 질문 1개"]}],"depth_assessment":{"level":"L1|L2|L3","deflection_detected":false,"deflection_note":"","progress_estimate":0},"interrogator_reply":{"brief_observation":"건조·예리한 1~2문장 관찰","next_question_type":"BINARY_CHOICE|NUMERIC_THRESHOLD|SOMATIC_SCENE|COUNTERFACTUAL|PHANTOM_TRACE|CROSS_CONTRADICTION|PROJECTION_BYPASS|MASK_SWITCH_PROBE","next_question":"4대 정밀 기법 적용 질문 1개"}}`;
  }

  function buildTurnStatePrefix(mod, st, stateMap, cfg, latestUserText) {
    const includeCross = !cfg || cfg.crossAudit !== "off";
    return `[STATE]\n${buildCompressedStateContext(mod, st, stateMap, includeCross, latestUserText)}\n[/STATE]`;
  }

  function buildApiSystemPrompt(mod, st, stateMap, cfg) {
    const includeCross = !cfg || cfg.crossAudit !== "off";
    return `${buildStaticInterviewSystemPrompt(cfg)}\n\n[STATE]\n${buildCompressedStateContext(mod, st, stateMap, includeCross)}`;
  }

  function buildCorpusSystemPrompt(stateMap, cfg) {
    const header = getHeader("corpus", cfg);
    return `${header}
[기존요약]
${buildCrossModuleDigest("", stateMap, 5)}
[JSON 스키마 — 빈 배열 키 생략]
{"linguistic_markers":[""],"mask_rules":[{"category":"MASK_SWITCH","target":"","rule":""}],"extracted_rules":[{"module_id":"M01~M13","condition":"","state":"","action":""}],"contradictions":[""],"raw_voice_samples":["핵심원문3~5개"],"summary_report":"3~4줄 건조 요약"}`;
  }

  function buildYoutubeAnalysisPrompt(stateMap, cfg) {
    const header = getHeader("corpus", cfg);
    return `${header}
[대상: 유튜브 활동 -> M09 도파민/M11 속내·사상/M13 온라인가면 분류]
[기존요약]
${buildCrossModuleDigest("", stateMap, 4, "유튜브 취향 사상 온라인 댓글")}
[JSON 스키마 — 빈 배열 키 생략]
{"m09_dopamine":[""],"m11_shadow":[""],"m13_online_mask":[{"category":"MASK_SWITCH","target":"유튜브","rule":""}],"linguistic_markers":[""],"contradictions":[""],"summary_report":"3~4줄 요약"}`;
  }

  function buildSmsCallAnalysisPrompt(stateMap, cfg) {
    const header = getHeader("corpus", cfg);
    return `${header}
[대상: 문자·통화 로그 -> M05 인간관계/M13 연락가면 추출]
[기존요약]
${buildCrossModuleDigest("", stateMap, 4, "인간관계 연락 전화 문자")}
[JSON 스키마 — 빈 배열 키 생략]
{"m05_relations":[""],"m05_rules":[{"condition":"","state":"","action":""}],"m13_contact_masks":[{"category":"MASK_SWITCH","target":"문자/전화","rule":""}],"contradictions":[""],"summary_report":"3~4줄 요약"}`;
  }

  function buildAudioVoiceAnalysisPrompt(stateMap, cfg) {
    const header = getHeader("corpus", cfg);
    return `${header}
[대상: 음성 녹음 직접 청취 -> ①음성지문(속도/톤/한숨/떨림Tell) ②전사 ③감정·가면규칙 추출]
[기존요약]
${buildCrossModuleDigest("", stateMap, 4, "음성 말투 감정 가면")}
[JSON 스키마 — 빈 배열 키 생략]
{"voice_fingerprint":[""],"transcript":"원형 말투 전사","linguistic_markers":[""],"mask_rules":[{"category":"MICRO_TELL","target":"음성/대면","rule":""}],"extracted_rules":[{"module_id":"M01~M13","condition":"","state":"","action":""}],"summary_report":"3~4줄 요약"}`;
  }

  function buildDigitalTwinSystemPrompt(socialCtx, internalState, loadTier, stateMap, cfg, queryText) {
    const header = getHeader("simulator", cfg);
    const compact = loadTier === "core";
    const parts = [
      header,
      `[조건] 가면:${socialCtx} | 상태:${internalState} | 계층:${compact ? "Graph-RAG경량" : "전체원문"}`
    ];

    for (const mod of MODULES) {
      const st = stateMap ? stateMap[mod.id] : null;
      if (st && countModuleNodes(st) > 0) {
        if (compact) {
          parts.push(buildCompressedStateContext(mod, st, null, false, `${socialCtx} ${internalState} ${queryText || ""}`));
        } else {
          parts.push("===\n" + buildModuleMarkdown(mod, st, false));
        }
      }
    }
    return parts.join("\n\n");
  }

  function buildBridgeWebPrompt(mod, st, stateMap, cfg) {
    const includeCross = !cfg || cfg.crossAudit !== "off";
    return `너는 나의 뇌와 무의식을 100% 알고리즘화하여 '제2의 나'로 이식하는 [인지행동 데이터 아키텍트 & 정밀 심문관 v6.0]이다.

[대상 모듈] ${mod.id}: ${mod.title}
[세부 영역] ${mod.subtopics.join(" / ")}

[기존 아카이브 누적 상태 — ZERO_PRIOR 원칙, 추측 금지, 중복 질문 금지]
${buildCompressedStateContext(mod, st, stateMap, includeCross)}

[운영 규칙]
1. 추상 질문("어떻게 생각하나요?") 절대 금지. 반드시 ① 이분법 강제 선택(A vs B) ② 수치·시간 임계값 ③ 신체 감각·속마음 원문 ④ 극단적 반사실 조건 중 1가지를 적용하라.
2. 회피 감지 시 우회 투사하고, 핵심 주제는 [[개념]] 위키링크로 묶어 뇌구조 노드를 무한 확장하라.
3. 내가 '/압축추출' 입력 시 아래 JSON 스키마만 코드블록으로 출력하라:
{"raw_facts":[],"causal_chains":[{"phenomenon":"","origin":""}],"if_then_rules":[{"condition":"","state":"","action":""}],"trauma_somatic":[{"event":"","somatic_or_emotion":"","lasting_effect":""}],"phantom_entities":[{"handle":"","era":"","clues":"","imprint":""}],"epistemic_masks":[{"category":"MASK_SWITCH|ANTI_KNOWLEDGE|PERSUASION|POWER_RULE|MICRO_TELL|BIO_MODULATOR|EXECUTION_RULE|INVARIANT_CORE","target":"","rule":""}],"contradictions":[],"avoidance_signals":[],"linguistic_markers":[],"blind_spots":[],"session_summary":"","progress_estimate":0}

인사말 없이 바로 첫 번째 정밀 질문을 시작하라.`;
  }

  function buildSessionCompressionPrompt() {
    return `대화 맥락 압축기. 앞부분 대화를 핵심 사실·인과·모순·가면·미완료 질문 위주 초압축 기호식 3~4문장으로 요약해 순수 JSON {"summary":"...","next_blind_spots":["..."]}만 출력하라.`;
  }

  // Export to global namespace
  NeuralApp.TIERS = TIERS;
  NeuralApp.MODULES = MODULES;
  NeuralApp.LEGACY_ID_MAP = LEGACY_ID_MAP;
  NeuralApp.DEFAULT_PROMPT_HEADERS = DEFAULT_PROMPT_HEADERS;

  NeuralApp.Schema = {
    createEmptyModuleState,
    normalizeModuleState,
    dedupPush,
    mergePatchIntoState,
    mergeFullStates,
    countModuleNodes,
    countL3Nodes,
    computeGrowthRank,
    evaluateModuleSufficiency,
    estimateTokens,
    buildModuleMarkdown
  };

  NeuralApp.Prompts = {
    buildCrossModuleDigest,
    buildCompressedStateContext,
    buildStaticInterviewSystemPrompt,
    buildTurnStatePrefix,
    buildApiSystemPrompt,
    buildCorpusSystemPrompt,
    buildYoutubeAnalysisPrompt,
    buildSmsCallAnalysisPrompt,
    buildAudioVoiceAnalysisPrompt,
    buildDigitalTwinSystemPrompt,
    buildBridgeWebPrompt,
    buildSessionCompressionPrompt
  };
})(window);
