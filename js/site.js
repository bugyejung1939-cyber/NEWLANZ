/* ========== 사이트 동작 ==========
   시작 화면 → 메뉴 → 본 화면(선내 지도 / 선원 목록 / 항해 기록), 그리고 설정 창 */
const $ = id => document.getElementById(id);

/* 키보드로 움직일 때만 html에 'kbd'를 붙임 → 버튼 강조(포커스 표시)는 그때만 보임.
   화면이 열릴 때 버튼에 자동으로 포커스를 주는데, 마우스 사용자에겐 그게 마우스를 올린 것처럼 보이지 않게 */
const KBD_KEYS = ["Tab", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Enter", " ", "Home", "End"];
addEventListener("keydown", e => { if (KBD_KEYS.includes(e.key)) document.documentElement.classList.add("kbd"); }, true);
addEventListener("pointerdown", () => document.documentElement.classList.remove("kbd"), true);

/* ----- 음악 플레이어 (레코드판) -----
   곡 목록: data.js 의 MUSIC. 없으면 원래 배경음악(bgm.mp3) 한 곡.
   재생·멈춤은 배경음악처럼 서서히 커지고 작아짐 */
let music = typeof MUSIC !== "undefined" && Array.isArray(MUSIC) ? MUSIC : [{ title: "WE ARE NEWLANDS!", src: "bgm.mp3" }];
const player = RecordPlayer.create($("player"), {
  audio: $("bgm"), tracks: music,
  play: () => Sound.playBgm(), pause: () => Sound.stopBgm(),
  sfx: name => Sound.sfx(name)
});

/* ----- 화면 바꾸기 ----- */
let screen = "loading";
function showScreen(name) {
  screen = name;
  document.documentElement.dataset.screen = name;
  $("player").hidden = !(name === "menu" || name === "app") || !music.length;
  if (name !== "menu" && name !== "app") player.close();
  ["title", "menu", "app"].forEach(id => $(id).hidden = id !== name);
  const s = $(name);
  s.classList.remove("in"); void s.offsetWidth; s.classList.add("in");
}
function flash(dark) {
  const f = $("flash");
  f.classList.toggle("dark", !!dark);
  f.classList.remove("on"); void f.offsetWidth; f.classList.add("on");
}

/* 시작 화면: 마우스로 아무 곳이나 누르거나 화면을 터치하면 시작 (키보드로는 시작 안 함).
   우주 환경음이 흐르다가, 시작하면 배경음악이 그 위에 서서히 얹힙니다. */
let starting = false;
/* 모바일(터치 화면): 시작할 때 전체 화면으로 바꾸고 가로로 고정.
   (안드로이드 크롬 등 지원하는 브라우저만. 아이폰 사파리는 안 되므로 세로일 때 안내 화면이 대신 뜸) */
function lockLandscape() {
  if (!matchMedia("(pointer: coarse)").matches) return;
  const el = document.documentElement;
  const req = el.requestFullscreen || el.webkitRequestFullscreen;
  if (!req || document.fullscreenElement || document.webkitFullscreenElement) return;
  try {
    Promise.resolve(req.call(el, { navigationUI: "hide" }))
      .then(() => { const o = window.screen.orientation; return o && o.lock && o.lock("landscape"); })
      .catch(() => {});
  } catch (e) {}
}
function start() {
  if (starting || screen !== "title" || settingsOpen()) return;
  starting = true;
  lockLandscape();
  Sound.sfx("start");
  Sound.playBgm();        // 사용자가 누른 순간에 재생해야 브라우저가 막지 않음
  // 지평선 빛이 번지는 사이 흰 로딩 화면이 올라오고 → 바가 다 차면 걷히며 메뉴
  $("title").classList.add("leaving");
  screen = "loading";
  showLoading({
    text: "「니베리우스」호 승선 중",
    minMs: document.documentElement.classList.contains("calm") ? 600 : LOAD_MENU_MS,
    then() {
      $("title").classList.remove("leaving");
      starting = false;
      goMenu();
    }
  });
}
// e.detail 이 0 이면 키보드(Enter·스페이스)로 버튼을 누른 것 → 마우스·터치일 때만 시작
$("title").addEventListener("click", e => { if (e.detail > 0 && !e.target.closest(".open-settings")) start(); });

function goTitle() {
  Sound.sfx("back");
  Sound.stopBgm();        // 배경음악은 물러나고 우주 소리만 남음
  flash(true);
  Space.pause(false); Space.dim(0);
  showScreen("title");
  document.activeElement?.blur();   // 시작 버튼은 미리 선택해 두지 않음 (마우스를 올려야 강조)
}
function goMenu() {
  Space.pause(false); Space.dim(0);
  showScreen("menu");
  document.querySelector(".menu-list button").focus();
}

/* 메뉴: 위·아래 화살표로도 고를 수 있음 */
const menuBtns = [...document.querySelectorAll(".menu-list button")];
$("to-title").addEventListener("click", goTitle);
menuBtns.forEach(b => b.addEventListener("click", () => {
  const go = b.dataset.go;
  if (go === "settings") openSettings();
  else { Sound.sfx("select"); openView(go); }
}));
$("menu").addEventListener("keydown", e => {
  const i = menuBtns.indexOf(document.activeElement);
  if (e.key === "ArrowDown" || e.key === "ArrowUp") {
    e.preventDefault();
    const n = menuBtns.length, d = e.key === "ArrowDown" ? 1 : -1;
    menuBtns[((i < 0 ? (d > 0 ? -1 : 0) : i) + d + n) % n].focus();
    Sound.sfx("hover");
  }
});

/* ----- 본 화면 ----- */
const VIEWS = ["map", "crew", "lore"];
let view = null;
function openView(name) {
  // 다른 화면(탭·메인 메뉴)에 다녀오면 선원 상세는 닫고 목록부터 보여 줌
  if (crewPick && (name !== view || screen !== "app")) pickCrew(null, true);
  if (screen !== "app") { flash(true); showScreen("app"); }
  view = name;
  if (name !== "crew") detail.stop();   // 다른 화면으로 가면 대사 멈춤
  VIEWS.forEach(v => {
    const box = $("view-" + v);
    box.hidden = v !== name;
    if (v === name) { box.classList.remove("in"); void box.offsetWidth; box.classList.add("in"); }
  });
  document.querySelectorAll("#tabs button").forEach(b => b.setAttribute("aria-current", b.dataset.go === name));
  Space.pause(name === "map");        // 지도 안에 자기 우주가 있으므로 뒤 배경은 쉼
  Space.dim(name === "lore" ? .35 : .15);
  if (name === "map") ensureMap();
}
document.querySelectorAll("#tabs button").forEach(b => b.addEventListener("click", () => {
  if (b.dataset.go !== view) Sound.sfx("select");
  openView(b.dataset.go);
}));
$("to-menu").addEventListener("click", () => { Sound.sfx("back"); goMenu(); });

/* ----- 선내 지도: 처음 볼 때 map.html 을 불러옴 ----- */
let mapReady = null;
function ensureMap() {
  if (!mapReady) {
    const f = $("map-frame");
    mapReady = new Promise(r => f.addEventListener("load", r, { once: true }));
    f.src = "map.html";
  }
  return mapReady;
}
/* 선원 정보의 "지도에서 보기": 지도를 열고 그 구역으로 확대 */
function showOnMap(area) {
  Sound.sfx("select");
  openView("map");
  ensureMap().then(() => setTimeout(() => $("map-frame").contentWindow.postMessage({ openArea: area }, "*"), 120));
}

/* ----- 선원 목록 -----
   카드(프로필 일러스트)를 누르면 상세 페이지(스탠딩 일러스트 + 대사)로 넘어감 */
let crewPick = null;
let crew = CREW;     // 지금 보여 주는 선원 목록 (선원 프로필 만들기에서 작업 중이면 그 내용)
let cards = [];

function renderCards() {
  cards = crew.map((p, i) => {
    const li = document.createElement("li");
    const b = document.createElement("button");
    b.type = "button"; b.className = "card";
    b.style.setProperty("--i", i);
    const meta = document.createElement("span");
    meta.className = "meta";
    const strong = document.createElement("strong"); strong.textContent = p.name;
    const small = document.createElement("small"); small.textContent = p.role || "";
    meta.append(strong, small);
    b.append(CrewProfile.face(p, i), meta);
    b.addEventListener("click", () => { Sound.sfx("open"); pickCrew(p); });
    li.append(b);
    return li;
  });
  $("crew-grid").replaceChildren(...cards);
  $("crew-count").textContent = `총 ${crew.length}명`;
}

/* 선원 프로필 만들기에서 작업하면 바로 반영
   만들기 툴이 저장 안 한 작업을 이 브라우저(localStorage)에 보관하는데, 그걸 읽어서 보여 줌.
   같은 브라우저·같은 주소에서 열었을 때만 해당 — 사이트를 보러 온 다른 사람에게는 data.js 내용 그대로 */
const DRAFT_KEY = "newlands-crew-draft";
function readDraft() {
  try {
    const d = JSON.parse(localStorage.getItem(DRAFT_KEY) || "null");
    return d && Array.isArray(d.crew) ? d : null;
  } catch (e) { return null; }
}
function applyCrewData(list, types, live) {
  const at = crewPick ? crew.indexOf(crewPick) : -1;
  crew = list;
  if (types) CrewProfile.setStarTypes(types);
  renderCards();
  $("live-badge").hidden = !live;
  // 보고 있던 상세 페이지도 새 내용으로 (같은 번호, 없어졌으면 목록으로)
  if (at >= 0) {
    const p = crew[Math.min(at, crew.length - 1)];
    if (!p) { crewPick = null; pickCrew(null, true); }
    else { crewPick = p; showDetail(p, false); }
  }
}
const firstDraft = readDraft();
if (firstDraft) { crew = firstDraft.crew; if (firstDraft.types) CrewProfile.setStarTypes(firstDraft.types); setMusic(firstDraft.music); }
// 음악 목록도 작업 중인 내용으로
function setMusic(list) {
  if (!Array.isArray(list)) return;
  music = list;
  player.setTracks(music);
  if (screen === "menu" || screen === "app") $("player").hidden = !music.length;
}
renderCards();
$("live-badge").hidden = !firstDraft;
window.addEventListener("storage", e => {
  if (e.key !== DRAFT_KEY) return;
  const d = readDraft();
  // 저장해서 임시본이 지워진 경우: 마지막 내용 = 방금 저장한 data.js 이므로 그대로 두고 표시만 끔
  if (d) { applyCrewData(d.crew, d.types, true); setMusic(d.music); }
  else $("live-badge").hidden = true;
});

const detail = CrewProfile.create($("crew-detail"), {
  sfx: name => Sound.sfx(name),
  onBack: () => { Sound.sfx("back"); pickCrew(null); },
  onNav: d => stepCrew(d),
  onMap: area => { pickCrew(null, true); showOnMap(area); }
});

/* p: 볼 선원 (null 이면 목록으로), dir: 이전/다음으로 넘긴 방향 */
function pickCrew(p, quiet, dir) {
  const was = crewPick;
  crewPick = p;
  const box = $("crew-detail");
  if (!p) {
    detail.stop();
    box.hidden = true;
    $("crew-stage").hidden = false;
    // 보던 선원 카드로 돌아감
    if (was && !quiet) { const i = crew.indexOf(was); if (cards[i]) cards[i].firstChild.focus({ preventScroll: false }); }
    return;
  }
  box.hidden = false;
  $("crew-stage").hidden = true;
  showDetail(p, !was, dir);
  if (!was) detail.focus();
}
function showDetail(p, fresh, dir) {
  const i = crew.indexOf(p), n = crew.length;
  detail.show(p, i, {
    total: n,
    prevName: crew[(i - 1 + n) % n].name,
    nextName: crew[(i + 1) % n].name,
    dir, fresh, keepTab: !fresh
  });
}
function stepCrew(d) {
  if (!crewPick || crew.length < 2) return;
  Sound.sfx("swap");
  const n = crew.length;
  pickCrew(crew[(crew.indexOf(crewPick) + d + n) % n], false, d);
}

/* ----- 항해 기록 ----- */
let lorePick = LORE[0];
function pickLore(entry) {
  lorePick = entry;
  const page = $("lore-page");
  page.replaceChildren();
  const sub = document.createElement("p"); sub.className = "sub"; sub.textContent = entry.sub || "";
  const h = document.createElement("h2"); h.textContent = entry.title;
  page.append(sub, h, ...(entry.body || []).map(t => { const p = document.createElement("p"); p.textContent = t; return p; }));
  page.classList.remove("in"); void page.offsetWidth; page.classList.add("in");
  $("lore-list").replaceChildren(...LORE.map(e => {
    const li = document.createElement("li"), b = document.createElement("button");
    b.type = "button"; b.textContent = e.title;
    b.setAttribute("aria-current", e === lorePick);
    b.onclick = () => { if (e !== lorePick) Sound.sfx("select"); pickLore(e); };
    li.append(b);
    return li;
  }));
}
if (LORE.length) pickLore(LORE[0]);
// 목록 위 소개 문구 (data.js 의 LORE_INTRO, 없으면 index.html 에 적힌 그대로)
if (typeof LORE_INTRO !== "undefined" && LORE_INTRO) {
  if (LORE_INTRO.title != null) $("lore-intro-title").textContent = LORE_INTRO.title;
  if (LORE_INTRO.text != null) { $("lore-intro-text").textContent = LORE_INTRO.text; $("lore-intro-text").hidden = !String(LORE_INTRO.text).trim(); }
}

/* ========== 설정 창 ========== */
/* 소리 채널: [설정 이름, 화면에 보이는 이름, 작은 설명] */
const CHANNELS = [
  ["master", "마스터", "전체 소리"],
  ["bgm", "배경음악", "BGM"],
  ["amb", "환경음", "우주 소리"],
  ["sfx", "효과음", "버튼 소리"]
];
const rows = CHANNELS.map(([key, name, note]) => {
  const row = document.createElement("div");
  row.className = "row";
  const label = document.createElement("label");
  label.className = "label"; label.htmlFor = "vol-" + key;
  label.textContent = name;
  const small = document.createElement("small"); small.textContent = note;
  label.append(small);
  const range = document.createElement("input");
  range.type = "range"; range.id = "vol-" + key; range.min = 0; range.max = 100; range.step = 1;
  const out = document.createElement("output");
  out.htmlFor = range.id;
  const mute = document.createElement("button");
  mute.type = "button"; mute.className = "mute";
  mute.setAttribute("aria-label", name + " 켜기/끄기");
  let lastTick = 0;
  range.addEventListener("input", () => {
    Sound.set(key, +range.value);
    if (!Sound.get(key + "On")) Sound.set(key + "On", true);   // 슬라이더를 움직이면 다시 켜짐
    // 효과음 크기를 바로 들어 볼 수 있게 (너무 자주 나지 않게)
    const now = performance.now();
    if (now - lastTick > 90) { lastTick = now; Sound.sfx("tick"); }
  });
  mute.addEventListener("click", () => { Sound.set(key + "On", !Sound.get(key + "On")); Sound.sfx("select"); });
  row.append(label, range, out, mute);
  $("volumes").append(row);
  return { key, row, range, out, mute };
});

const root = document.documentElement;
Sound.onChange(s => {
  rows.forEach(({ key, row, range, out, mute }) => {
    range.value = s[key];
    range.style.setProperty("--p", s[key] + "%");
    out.textContent = s[key];
    const on = s[key + "On"];
    mute.setAttribute("aria-pressed", on);
    mute.textContent = on ? "켜짐" : "꺼짐";
    row.classList.toggle("off", !on);
  });
  $("calm").setAttribute("aria-pressed", s.calm);
  $("calm").textContent = s.calm ? "켜짐" : "꺼짐";
  root.classList.toggle("calm", s.calm);
});
$("calm").addEventListener("click", () => { Sound.set("calm", !Sound.get("calm")); Sound.sfx("select"); });
$("reset").addEventListener("click", () => { Sound.reset(); Sound.sfx("select"); });

let settingsReturn = null;
const settingsOpen = () => !$("settings").hidden;
function openSettings() {
  if (settingsOpen()) return;
  settingsReturn = document.activeElement;
  $("settings").hidden = false;
  Sound.sfx("open");
  $("vol-master").focus();
}
function closeSettings() {
  if (!settingsOpen()) return;
  $("settings").hidden = true;
  Sound.sfx("back");
  if (settingsReturn && document.contains(settingsReturn)) settingsReturn.focus();
}
document.querySelectorAll(".open-settings").forEach(b => b.addEventListener("click", e => { e.stopPropagation(); openSettings(); }));
$("settings").querySelector(".close").addEventListener("click", closeSettings);
$("settings-done").addEventListener("click", closeSettings);
// 창 바깥 어두운 곳을 누르면 닫힘
$("settings").addEventListener("click", e => { if (e.target === $("settings")) closeSettings(); });
// Tab 키가 창 밖으로 나가지 않게
$("settings").addEventListener("keydown", e => {
  if (e.key !== "Tab") return;
  const f = [...$("settings").querySelectorAll("button, input")];
  const first = f[0], last = f[f.length - 1];
  if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
  else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
});

/* ----- 버튼 위에 올리면 작은 소리 ----- */
document.addEventListener("pointerover", e => {
  const b = e.target.closest(".menu-list button, #to-title, .card, #tabs button, #start, .list button, .pf-back, .pf-nav button, .pf-zoom, .pf-tabs button, .pf-map, .pf-lines button, .rp-mini, .rp-btn, .rp-list button");
  if (b && !b.contains(e.relatedTarget)) Sound.sfx("hover");
});

/* ========== 로딩 화면 ==========
   흰 화면이 오른쪽에서 들어오고 → 하단 바가 차오르고 → 왼쪽으로 빠져나가며 다음 화면이 드러남.
   처음 열 때와, 시작 화면에서 메뉴로 넘어갈 때 둘 다 씁니다.
   진행 바는 실제 준비 상황과 '최소 시간' 중 더 느린 쪽을 따라갑니다. */
const LOAD_FIRST_MS = 3200;   // 처음 열 때 로딩 화면을 최소로 보여 주는 시간
const LOAD_MENU_MS = 2400;    // 메뉴로 넘어갈 때 로딩 화면을 보여 주는 시간
const LOAD_MAX_MS = 9000;     // 이보다 오래 걸리면 그냥 넘어감
const LOAD_RISE_MS = 420;     // 흰 화면이 오른쪽에서 들어오는 시간 (CSS의 rise 와 같게)

function showLoading({ text, minMs, jobs = [], then }) {
  const box = $("loading");
  $("load-kicker").textContent = text;
  $("load-fill").style.width = "0%";
  $("load-pct").textContent = "0";
  // 처음 상태(아래에 숨어 있음)로 되돌린 뒤 다시 올라오게 함
  box.style.transition = "none";
  box.style.animation = "none";
  box.classList.remove("done");
  void box.offsetWidth;
  box.style.animation = "";
  box.style.transition = "";

  const begin = performance.now() + LOAD_RISE_MS * .6;   // 흰 화면이 거의 올라온 뒤부터 차오름
  const wait = (p, ms) => Promise.race([p, new Promise(r => setTimeout(r, ms))]);
  let done = 0, shown = 0, finished = false;
  jobs.forEach(j => wait(j, LOAD_MAX_MS).then(() => done++));
  // 시간 진행: 그냥 일정하게 차오르지 않고, 중간중간 멈칫하며 차오름 (게임 로딩처럼)
  const timedAt = t => {
    if (t <= 0) return 0;
    if (t >= 1) return 1;
    return Math.min(1, t * .85 + Math.sin(t * Math.PI * 3) * .06 + t * t * .15);
  };

  const step = now => {
    const real = jobs.length ? done / jobs.length : 1;
    const timed = timedAt((now - begin) / minMs);
    const target = Math.min(real, timed);
    shown = Math.max(shown, shown + (target - shown) * .15);   // 뒤로 가지는 않음
    if (target === 1 && shown > .995) shown = 1;
    $("load-fill").style.width = (shown * 100).toFixed(1) + "%";
    $("load-pct").textContent = Math.floor(shown * 100);
    if (shown < 1) return requestAnimationFrame(step);
    if (finished) return;
    finished = true;
    // 흰 화면에 가려진 채로 다음 화면을 준비해 두고, 걷어 올림
    setTimeout(() => { if (then) then(); box.classList.add("done"); }, 300);
  };
  requestAnimationFrame(step);
}

/* 사이트 글꼴(css/fonts.css)을 굵기별로 직접 불러오기.
   document.fonts.ready 만으로는 부족함: 로딩 중엔 화면이 숨겨져 있어 브라우저가 글꼴을 아직 요청하지 않으므로
   '준비됨'으로 바로 넘어가 버림. 그래서 쓰는 굵기를 하나씩 직접 요청하고, 하나 받을 때마다 로딩 바가 한 칸씩 참.
   (보통 굵기 400 글자는 Medium 500 파일로, 600·700 글자는 Bold 700 파일로 나옴) */
const SITE_FONTS = ['500 1em "Gyeonggi Title"', '700 1em "Gyeonggi Title"'];
const fontJobs = () => document.fonts
  ? SITE_FONTS.map(f => document.fonts.load(f, "가A").catch(() => {}))   // 실패해도 로딩은 계속 (기본 글꼴로 보임)
  : [];

/* 처음 열 때: 글꼴·배경음악·성운·페이지가 준비되는 만큼 차오름 */
(() => {
  const bgm = $("bgm");
  const jobs = [
    new Promise(r => document.readyState === "complete" ? r() : addEventListener("load", r, { once: true })),
    ...fontJobs(),
    new Promise(r => bgm.readyState >= 3 ? r() : (bgm.addEventListener("canplaythrough", r, { once: true }), bgm.addEventListener("error", r, { once: true }))),
    new Promise(r => {
      const nb = $("nebula");
      if (nb.classList.contains("ready")) return r();
      new MutationObserver((_, o) => { if (nb.classList.contains("ready")) { o.disconnect(); r(); } }).observe(nb, { attributes: true });
    })
  ];
  showLoading({
    text: "「니베리우스」호 항로 계산 중",
    minMs: LOAD_FIRST_MS,
    jobs,
    then() { showScreen("title"); }
  });
})();

/* ----- 키보드 ----- */
document.addEventListener("keydown", e => {
  if (settingsOpen()) {
    if (e.key === "Escape") { e.preventDefault(); closeSettings(); }
    return;
  }
  if (e.target.closest && e.target.closest("#player")) return;   // 음악 플레이어 안에서는 플레이어 키만
  if (screen === "title") return;   // 시작 화면은 마우스·터치로만 시작 (키보드로는 시작 안 함)
  // 선원 상세 페이지: ←/→ 로 다른 선원, 스페이스로 다음 대사
  if (screen === "app" && view === "crew" && crewPick && !e.ctrlKey && !e.altKey && !e.metaKey) {
    const onBtn = document.activeElement && document.activeElement.matches("button, [role=button]");
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") { e.preventDefault(); stepCrew(e.key === "ArrowLeft" ? -1 : 1); return; }
    if (e.key === " " && !onBtn) { e.preventDefault(); detail.advance(); return; }
  }
  if (e.key !== "Escape") return;
  if (screen === "app") {
    Sound.sfx("back");
    if (view === "crew" && crewPick) pickCrew(null);
    else goMenu();
  }
});
