/* ========== 사이트 내용 ==========
   여기만 고치면 선원 목록·음악·항해 기록(세계관)이 바뀝니다.
   선원 목록·음악·항해 기록은 crew-maker.html (만들기 도구)로도 고칠 수 있어요. */

/* ----- 별의 종류 -----
   name: 이름, color: 표 색, desc: 설명 (상세 페이지에서 별 표에 마우스를 올리면 나옴)
   선원의 star 에 여기 있는 이름을 적으면 이름 옆·카드에 표가 붙어요 */
const STAR_TYPES = [
  { name: "큰 별", color: "#0D92F8", desc: "" },
  { name: "뭇별", color: "#0091FF", desc: "" }
];

/* ----- 선원 목록 -----
   name: 이름, en: 영문 이름·별칭 (상세 페이지 뒤에 크게 비침, 없으면 ""),
   star: 별의 종류 (위 STAR_TYPES 의 이름, 없으면 ""), role: 직책, color: 카드 색,
   img: 프로필 일러스트 — 목록 카드에 나옴 (예: "img/선장.png")
   stand: 스탠딩 일러스트 — 카드를 눌렀을 때 상세 페이지에 크게 나옴 (투명 배경 PNG 추천)
        (둘 중 하나만 넣으면 다른 쪽도 그 그림을 씀. 둘 다 "" 이면 이름 첫 글자),
   area: 주로 머무는 구역 — 선내 지도의 구역 이름과 똑같이 적으면 "지도에서 보기" 버튼이 생깁니다
         ("무역·경제구역", "「호텔 노바」", "생활구역", "연구구역"),
   desc: 소개, tags: 키워드 ["키워드", …] — 이름 아래 작은 표로,
   facts: 추가 정보 [항목, 내용],
   lines: 대사 [상황, 대사] — 상세 페이지 대사창에 한 글자씩 나옴 (첫 번째 대사는 들어오자마자),
   sky: 별자리 — 상세 페이지에서 캐릭터 뒤를 공전. null 이면 이름으로 자동으로 만듦
        { spin: 한 바퀴 초(0=멈춤), dir: 1 시계 / -1 반시계, color: 별 색, lines: 선 잇기, moons: 궤도 위 별 개수,
          stars: [[x, y, 크기1~3], …] (x·y 는 -100~100, 가운데가 캐릭터), links: [[별 번호, 별 번호], …] }
   voice: 목소리 — 대사가 한 글자씩 나올 때 나는 소리. null 이면 기본 목소리
        { pitch: 높이 Hz, range: 글자마다 흔들리는 폭 Hz, wave: "sine" 부드럽게 / "triangle" 맑게 / "square" 삑삑 / "sawtooth" 거칠게,
          len: 소리 길이 ms, vol: 크기 0~100, every: 몇 글자마다 소리 (1~4, 0 이면 소리 없음), speed: 한 글자 나오는 ms,
          src: 소리 파일 (예: "sound/목소리.wav", 없으면 "") — 넣으면 높이·모양·길이 대신 이 파일이 나옴 } */
const CREW = [
  { name: "선장", en: "", star: "큰 별", role: "「니베리우스」호 선장", color: "#8FA8FF",
    img: "img/159_3.png", stand: "img/선장.png", area: "",
    desc: "설명은 아직 비어 있어요.",
    tags: ["별", "선장", "길잡이"],
    facts: [["나이", "?"], ["승선", "?"]],
    lines: [],
    sky: null,
    voice: null },
  { name: "레츠", en: "", star: "뭇별", role: "함상경비대 대장", color: "#FED271",
    img: "img/20261127_4.png", stand: "img/20261127_2.png", area: "생활구역",
    desc: "함삼경비대의 대장을 밑고 있는 레츠, 언니와는 다르게 엄격하게 일을 처리한다.",
    tags: ["쌍둥이 별", "함상경비대", "대장", "뉴랜즈 호"],
    facts: [["좋아하는 것", "질서,바이올린"], ["싫어하는 것", "혼돈"]],
    lines: [["첫 만남", "테스트 1"]],
    sky: null,
    voice: { pitch: 1250, range: 0, wave: "triangle", len: 30, vol: 50, every: 1, speed: 10, src: "sound/snd_text.wav" } }
];

/* ----- 음악 (오른쪽 위 레코드판 플레이어) -----
   title: 곡 제목, artist: 부른 사람·설명, src: 음악 파일 (예: "music/노래.mp3"), 첫 곡이 시작할 때 나옴
   cover: 레코드판 그림, style: "label" 가운데 동그란 라벨에 / "picture" 판 전체에,
   disc: 판 색, label: 라벨 색 (그림이 없을 때), rpm: 도는 빠르기 33 / 45 */
const MUSIC = [
  { title: "WE ARE NEWLANDS!", artist: "", src: "bgm.mp3",
    cover: "", style: "label", disc: "#16182A", label: "#FFD98A", rpm: 33 },
  { title: "별바다 항해", artist: "", src: "music/WE ARE NEWLANDS!(ED).mp3",
    cover: "img/3_20241125011809.jpg", style: "label", disc: "#2B2E4A", label: "#73C5FF", rpm: 45 },
  { title: "대충 서부 곡", artist: "", src: "music/md1.mp3",
    cover: "img/3_20241125011809.jpg", style: "label", disc: "#123A5C", label: "#A9DBFF", rpm: 45 },
  { title: "카드동화2", artist: "", src: "music/카드동화2.mp3",
    cover: "img/3_20241125011809.jpg", style: "label", disc: "#123A5C", label: "#FFB8D9", rpm: 33 },
  { title: "", artist: "", src: "",
    cover: "img/3_20241125011809.jpg", style: "label", disc: "#123A5C", label: "#A9DBFF", rpm: 33 },
  { title: "", artist: "", src: "",
    cover: "img/3_20241125011809.jpg", style: "label", disc: "#123A5C", label: "#A9DBFF", rpm: 33 },
  { title: "", artist: "", src: "",
    cover: "img/3_20241125011809.jpg", style: "label", disc: "#123A5C", label: "#A9DBFF", rpm: 33 }
];

/* ----- 항해 기록 (세계관) -----
   title: 제목, sub: 작은 분류, body: 문단 목록 (문단마다 따옴표로 하나씩) */
const LORE = [
  { title: "「니베리우스」호", sub: "용어",
    body: ["나라 규모의 거대한 섬이자 배. 평소 「별바다 해역」을 순회합니다.",
           "설명은 아직 비어 있어요."] },
  { title: "별", sub: "용어",
    body: [] },
  { title: "별바다 해역", sub: "해역",
    body: ["「니베리우스」호가 평소 순회하는 해역.",
           "설명은 아직 비어 있어요."] },
  { title: "뉴랜즈", sub: "용어",
    body: ["설명은 아직 비어 있어요."] }
];
