/* ========== 선원 프로필 만들기 ==========
   js/data.js 의 CREW 를 불러와 고치고, 다시 data.js 로 저장합니다.
   항해 기록(LORE)은 건드리지 않고 그대로 함께 저장돼요.
   상세 페이지 미리보기는 사이트와 같은 js/crew-profile.js 로 그립니다. */
(() => {
const $ = id => document.getElementById(id);
const { pad } = CrewProfile;

/* 사이트(site.js)와 같이: 키보드로 움직일 때만 html에 'kbd'를 붙여 포커스 테두리를 보여 줌 */
const KBD_KEYS = ["Tab", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Enter", " ", "Home", "End"];
// 글을 쓰는 칸에서는 화살표·Enter·스페이스가 그냥 입력이라 Tab 만 셈
addEventListener("keydown", e => {
  const typing = e.target.matches?.("input, textarea, select");
  if (e.key === "Tab" || (!typing && KBD_KEYS.includes(e.key))) document.documentElement.classList.add("kbd");
}, true);
addEventListener("pointerdown", () => document.documentElement.classList.remove("kbd"), true);

const DRAFT_KEY = "newlands-crew-draft";
const AREAS = ["무역·경제구역", "「호텔 노바」", "생활구역", "연구구역"];
const SWATCHES = ["#73C5FF", "#A9DBFF", "#BFE4FF", "#E8F6FF", "#8FA8FF", "#B9A8FF", "#FFB8D9", "#FFD98A", "#A8E8C8", "#45496E"];
const QUICK_FACTS = ["나이", "승선", "출신", "키", "좋아하는 것", "싫어하는 것", "특기"];
const QUICK_LINES = ["첫 만남", "인사", "잡담", "기분 좋을 때", "작별"];

const SKY_SWATCHES = ["#4FAEF5", "#FFFFFF", "#FFD98A", "#FFB8D9", "#B9A8FF", "#A8E8C8", "#123A5C"];

const clone = v => JSON.parse(JSON.stringify(v));
const pairs = list => (list || []).map(x => Array.isArray(x) ? [String(x[0] ?? ""), String(x[1] ?? "")] : ["", String(x ?? "")]);
// 별자리: 없으면 null (= 이름으로 자동)
const normSky = s => s ? {
  stars: (s.stars || []).map(t => [Math.round(+t[0] || 0), Math.round(+t[1] || 0), Math.min(3, Math.max(1, Math.round(+t[2] || 2)))]),
  links: (s.links || []).map(l => [+l[0], +l[1]]).filter(([a, b]) => a !== b && a >= 0 && b >= 0),
  spin: Math.max(0, Math.round(+(s.spin ?? CrewProfile.SKY_BASE.spin))),
  dir: +s.dir < 0 ? -1 : 1,
  color: /^#[0-9a-f]{6}$/i.test(s.color || "") ? s.color.toUpperCase() : CrewProfile.SKY_BASE.color,
  lines: s.lines !== false,
  moons: Math.max(0, Math.min(8, Math.round(+(s.moons ?? CrewProfile.SKY_BASE.moons))))
} : null;
const norm = list => list.map(p => ({
  name: p.name || "", en: p.en || "", star: p.star || "", role: p.role || "", color: p.color || "#E8F6FF",
  img: p.img || "", stand: p.stand || "", area: p.area || "",
  desc: p.desc || "", tags: CrewProfile.tagsOf(p), facts: pairs(p.facts), lines: pairs(p.lines), sky: normSky(p.sky),
  voice: p.voice ? CrewProfile.voiceOf(p) : null   // null = 기본 목소리
}));
const normTypes = list => (list || []).map(r => ({
  name: String(r.name || ""), color: /^#[0-9a-f]{6}$/i.test(r.color || "") ? r.color.toUpperCase() : "#123A5C", desc: String(r.desc || "")
}));

let crew = norm(clone(typeof CREW !== "undefined" ? CREW : []));
let types = normTypes(typeof STAR_TYPES !== "undefined" ? STAR_TYPES : []);   // 별의 종류 목록
CrewProfile.setStarTypes(types);
// 음악 (레코드판 플레이어). data.js 에 MUSIC 이 아직 없으면 원래 배경음악 한 곡으로 시작
let music = RecordPlayer.list(typeof MUSIC !== "undefined" ? MUSIC : [{ title: "WE ARE NEWLANDS!", src: "bgm.mp3" }]);
// 항해 기록 (세계관): { title, sub, body: [문단, …] }
const normLore = list => (list || []).map(l => ({
  title: String(l.title || ""), sub: String(l.sub || ""),
  body: (Array.isArray(l.body) ? l.body : [l.body]).filter(t => t != null).map(String)
}));
let lore = normLore(typeof LORE !== "undefined" ? LORE : []);
// 항해 기록 화면 오른쪽 목록 위 제목·소개 (data.js 에 LORE_INTRO 가 없으면 원래 문구)
const INTRO_BASE = { title: "항해 기록", text: "「니베리우스」호와 별바다 해역에 대해 남겨진 기록들." };
const normIntro = o => ({ title: String(o?.title ?? INTRO_BASE.title), text: String(o?.text ?? INTRO_BASE.text) });
let loreIntro = normIntro(typeof LORE_INTRO !== "undefined" ? LORE_INTRO : null);
const snapshot = () => JSON.stringify({ crew, types, music, lore, loreIntro });
let saved = snapshot();   // 마지막으로 data.js 에 저장한 상태
let pick = 0;
const previews = {};                // 이번에 고른 그림 파일: 경로 → 미리보기 주소
const resolve = path => previews[path] || path;
const pendingImgs = {};             // 아직 프로젝트 폴더에 안 넣은 파일 (그림·음악): 경로 → File
let dir = null;                     // 연결한 프로젝트 폴더 (크롬/엣지) — 여기에 data.js·그림·음악을 바로 저장
let autoOn = localStorage.getItem("newlands-autosave") !== "off";   // 폴더가 연결돼 있으면 고칠 때마다 저장
let autoTimer = null;
// 지금 쓰이는 파일만 (골랐다가 지운 건 빼고)
const usedPending = () => Object.keys(pendingImgs).filter(path =>
  crew.some(p => p.img === path || p.stand === path || (p.voice && p.voice.src === path)) ||
  music.some(t => t.src === path || t.cover === path));
const hasPendingImgs = () => usedPending().length > 0;

/* ----- 저장 안 한 작업 ----- */
try {
  const draft = JSON.parse(localStorage.getItem(DRAFT_KEY) || "null");
  const draftTypes = draft && Array.isArray(draft.types) ? normTypes(draft.types) : types;
  const draftMusic = draft && Array.isArray(draft.music) ? RecordPlayer.list(draft.music) : music;
  const draftLore = draft && Array.isArray(draft.lore) ? normLore(draft.lore) : lore;
  const draftIntro = draft && draft.loreIntro ? normIntro(draft.loreIntro) : loreIntro;
  if (draft && Array.isArray(draft.crew) && JSON.stringify({ crew: norm(draft.crew), types: draftTypes, music: draftMusic, lore: draftLore, loreIntro: draftIntro }) !== saved) {
    const fromFile = crew, typesFromFile = types, musicFromFile = music, loreFromFile = lore, introFromFile = loreIntro;
    crew = norm(draft.crew);
    types = draftTypes; CrewProfile.setStarTypes(types);
    music = draftMusic;
    lore = draftLore;
    loreIntro = draftIntro;
    $("draft-bar").hidden = false;
    $("draft-keep").onclick = () => { $("draft-bar").hidden = true; };
    $("draft-drop").onclick = () => {
      if (!confirm("저장하지 않은 작업을 버리고 data.js 내용으로 새로 시작할까요?")) return;
      crew = fromFile; types = typesFromFile; CrewProfile.setStarTypes(types);
      music = musicFromFile; mpick = 0;
      lore = loreFromFile; lpick = 0; loreIntro = introFromFile;
      pick = 0; $("draft-bar").hidden = true; changed(); renderAll(true); renderMusic(); renderLore();
    };
  }
} catch (e) { /* 저장소를 못 쓰는 환경이면 그냥 넘어감 */ }

const face = (p, i) => CrewProfile.face(p, i, resolve);

/* ----- 왼쪽 목록 ----- */
function renderRoster() {
  const ol = $("roster");
  ol.replaceChildren(...crew.map((p, i) => {
    const li = document.createElement("li"), b = document.createElement("button");
    b.type = "button";
    b.setAttribute("aria-current", i === pick);
    const who = document.createElement("span"); who.className = "who";
    const s = document.createElement("strong");
    s.append(p.name || "(이름 없음)");
    const r = document.createElement("small"); r.textContent = p.role || " ";
    who.append(s, r);
    b.append(face(p), who);
    b.onclick = () => select(i);
    li.append(b);
    return li;
  }));
  $("roster-count").textContent = `${crew.length}명`;
}
function select(i) { pick = i; renderAll(true); }

/* ----- 가운데 입력판 ----- */
const fields = ["name", "en", "role", "img", "stand", "area", "desc"];
function renderForm() {
  const p = crew[pick];
  const has = !!p;
  $("editor").querySelectorAll("input, select, textarea, .tools button, .fact-add button, .swatches button, .img-row button")
    .forEach(el => { el.disabled = !has; });
  if (!has) {
    fields.forEach(f => { $("f-" + f).value = ""; });
    $("tags").replaceChildren(); $("facts").replaceChildren(); $("lines").replaceChildren();
    renderTypeSelect();
    $("editor-title").textContent = "선원을 추가해 주세요";
    return;
  }
  $("editor-title").textContent = `${p.name || "새 선원"} 프로필`;
  fields.forEach(f => { $("f-" + f).value = p[f]; });
  // 목록에 없는 구역이 적혀 있으면 그대로 보여 주기
  const sel = $("f-area");
  if (p.area && !AREAS.includes(p.area) && ![...sel.options].some(o => o.value === p.area)) {
    const o = document.createElement("option"); o.value = o.textContent = p.area; sel.append(o);
    sel.value = p.area;
  }
  setColorInputs(p.color);
  $("move-up").disabled = pick === 0;
  $("move-down").disabled = pick === crew.length - 1;
  renderTypeSelect();
  renderTags();
  renderFacts();
  renderLines();
  renderImgNotes();
  renderDescCount();
  skySel = null;
  renderSky();
  renderVoice();
}

function setColorInputs(c) {
  const valid = /^#[0-9a-f]{6}$/i.test(c);
  if (valid) $("f-color").value = c.toLowerCase();
  if (document.activeElement !== $("f-color-text")) $("f-color-text").value = c.toUpperCase();
  $("swatches").querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", b.dataset.c.toLowerCase() === (c || "").toLowerCase()));
}

/* 추가 정보·대사: [항목, 내용] 줄 편집 (모양만 조금 다름) */
function pairRows(box, list, { keyPh, valPh, multiline, onPlay, onFocus }) {
  box.replaceChildren(...list.map((f, i) => {
    const row = document.createElement("div"); row.className = multiline ? "fact-row line-row" : "fact-row";
    const k = document.createElement("input"); k.value = f[0]; k.placeholder = keyPh; k.setAttribute("aria-label", `${i + 1}번째 ${keyPh}`);
    const v = document.createElement(multiline ? "textarea" : "input");
    if (multiline) v.rows = 2;
    v.value = f[1]; v.placeholder = valPh; v.setAttribute("aria-label", `${i + 1}번째 ${valPh}`);
    k.oninput = () => { f[0] = k.value; update(false); };
    v.oninput = () => { f[1] = v.value; update(false); };
    if (onFocus) { k.onfocus = v.onfocus = () => onFocus(i); }
    row.append(k, v);
    if (onPlay) {
      const play = document.createElement("button"); play.type = "button"; play.className = "play";
      play.textContent = "▶"; play.title = "미리보기에서 재생"; play.setAttribute("aria-label", "미리보기에서 이 대사 재생");
      play.onclick = () => onPlay(i);
      row.append(play);
    }
    const x = document.createElement("button"); x.type = "button"; x.textContent = "✕"; x.title = "지우기"; x.setAttribute("aria-label", "이 줄 지우기");
    x.onclick = () => { list.splice(i, 1); renderFacts(); renderLines(); update(false); };
    row.append(x);
    return row;
  }));
}
function quickButtons(box, names, used, add) {
  box.replaceChildren(...names.filter(q => !used.has(q)).map(q => {
    const b = document.createElement("button"); b.type = "button"; b.textContent = "+ " + q;
    b.onclick = () => add(q);
    return b;
  }));
}

/* ----- 키워드: ["키워드", …] ----- */
function renderTags() {
  const list = crew[pick].tags;
  $("tags").replaceChildren(...list.map((t, i) => {
    const chip = document.createElement("span"); chip.className = "tag-chip";
    const k = document.createElement("input"); k.value = t; k.placeholder = "키워드"; k.maxLength = 20;
    k.size = Math.max(4, t.length + 1); k.setAttribute("aria-label", `${i + 1}번째 키워드`);
    k.oninput = () => { list[i] = k.value; k.size = Math.max(4, k.value.length + 1); update(false); };
    k.onkeydown = e => { if (e.key === "Enter") { e.preventDefault(); $("tag-add").click(); } };
    const x = document.createElement("button"); x.type = "button"; x.textContent = "✕"; x.setAttribute("aria-label", `키워드 "${t}" 지우기`);
    x.onclick = () => { list.splice(i, 1); renderTags(); update(false); };
    chip.append(k, x);
    return chip;
  }));
}
$("tag-add").onclick = () => {
  crew[pick].tags.push("");
  renderTags(); update(false);
  const ins = $("tags").querySelectorAll("input");
  ins[ins.length - 1].focus();
};

/* ----- 별의 종류 ----- */
function renderTypeSelect() {
  const sel = $("f-star"), p = crew[pick];
  const opts = [["", "(없음)"], ...types.filter(r => r.name.trim()).map(r => [r.name, r.name])];
  // 목록에 없는 종류가 적혀 있으면 그대로 보여 주기
  if (p && p.star && !types.some(r => r.name === p.star)) opts.push([p.star, p.star + " (목록에 없음)"]);
  sel.replaceChildren(...opts.map(([v, t]) => { const o = document.createElement("option"); o.value = v; o.textContent = t; return o; }));
  sel.value = p ? p.star : "";
}
$("f-star").addEventListener("change", e => { crew[pick].star = e.target.value; update(); });

const TYPE_PRESET = [
  { name: "주계열성", color: "#FFD98A", desc: "가장 흔하고 안정적인 별. 오랫동안 한결같이 빛난다." },
  { name: "적색거성", color: "#E8735A", desc: "크게 부풀어 오른 붉은 별. 따뜻하고 존재감이 크다." },
  { name: "청색거성", color: "#4FAEF5", desc: "뜨겁고 밝게 타오르는 푸른 별. 짧고 강렬하게 빛난다." },
  { name: "백색왜성", color: "#E8F6FF", desc: "작지만 단단하게 빛나는 하얀 별." },
  { name: "중성자별", color: "#6C5CE7", desc: "아주 작고 무거운 별. 겉보기보다 훨씬 강하다." },
  { name: "쌍성", color: "#A9DBFF", desc: "서로의 둘레를 도는 두 개의 별." }
];
function renderTypeList() {
  const box = $("type-list");
  if (!types.length) { box.replaceChildren(Object.assign(document.createElement("p"), { className: "type-empty", textContent: "아직 별의 종류가 없어요. 아래에서 추가해 주세요." })); return; }
  box.replaceChildren(...types.map((r, i) => {
    const row = document.createElement("div"); row.className = "type-row";
    const color = document.createElement("input"); color.type = "color"; color.value = r.color.toLowerCase();
    color.title = "별 색"; color.setAttribute("aria-label", `${i + 1}번째 별 종류 색`);
    const name = document.createElement("input"); name.value = r.name; name.placeholder = "이름 (예: 적색거성)"; name.maxLength = 20;
    name.setAttribute("aria-label", `${i + 1}번째 별 종류 이름`);
    const desc = document.createElement("textarea"); desc.rows = 2; desc.value = r.desc; desc.placeholder = "설명 (상세 페이지에서 마우스를 올리면 나와요)";
    desc.setAttribute("aria-label", `${i + 1}번째 별 종류 설명`);
    const used = crew.filter(p => p.star && p.star === r.name).length;
    const count = document.createElement("small"); count.className = "type-count"; count.textContent = used ? `${used}명` : "";
    const tools = document.createElement("div"); tools.className = "type-tools";
    const up = document.createElement("button"); up.type = "button"; up.textContent = "↑"; up.disabled = i === 0; up.setAttribute("aria-label", "위로");
    const down = document.createElement("button"); down.type = "button"; down.textContent = "↓"; down.disabled = i === types.length - 1; down.setAttribute("aria-label", "아래로");
    const del = document.createElement("button"); del.type = "button"; del.textContent = "✕"; del.className = "danger"; del.setAttribute("aria-label", "이 종류 지우기");
    tools.append(up, down, del);

    color.oninput = () => { r.color = color.value.toUpperCase(); typesChanged(false); };
    name.onfocus = () => { name.dataset.old = r.name; };
    name.oninput = () => {
      const old = name.dataset.old ?? r.name;
      r.name = name.value;
      crew.forEach(p => { if (old && p.star === old) p.star = r.name; });   // 이 별인 선원들도 같이
      name.dataset.old = r.name;
      typesChanged(false);
    };
    desc.oninput = () => { r.desc = desc.value; typesChanged(false); };
    up.onclick = () => { [types[i - 1], types[i]] = [types[i], types[i - 1]]; typesChanged(); };
    down.onclick = () => { [types[i + 1], types[i]] = [types[i], types[i + 1]]; typesChanged(); };
    del.onclick = () => {
      if (used && !confirm(`"${r.name}"인 선원이 ${used}명 있어요. 지우면 그 선원들은 별의 종류가 비어요. 지울까요?`)) return;
      crew.forEach(p => { if (p.star === r.name) p.star = ""; });
      types.splice(i, 1); typesChanged();
    };
    row.append(color, name, count, tools, desc);
    return row;
  }));
}
// 종류가 바뀌면: 목록(다시 그릴 때만)·고르는 칸·카드·미리보기 갱신
function typesChanged(redrawList = true) {
  CrewProfile.setStarTypes(types);
  if (redrawList) renderTypeList();
  renderTypeSelect();
  update();
}
$("type-add").onclick = () => {
  types.push({ name: "", color: "#4FAEF5", desc: "" });
  typesChanged();
  const rows = $("type-list").querySelectorAll(".type-row");
  rows[rows.length - 1].querySelector("input:not([type])").focus();
};
$("type-preset").onclick = () => {
  const have = new Set(types.map(r => r.name));
  TYPE_PRESET.filter(r => !have.has(r.name)).forEach(r => types.push({ ...r }));
  typesChanged();
};
let typeReturn = null;
function openTypes() { typeReturn = document.activeElement; renderTypeList(); $("type-modal").hidden = false; ($("type-list").querySelector("input:not([type])") || $("type-add")).focus(); }
function closeTypes() {
  // 이름이 빈 종류는 정리
  if (types.some(r => !r.name.trim())) { types = types.filter(r => r.name.trim()); typesChanged(false); }
  $("type-modal").hidden = true;
  if (typeReturn) typeReturn.focus();
}
$("star-manage").onclick = openTypes;
$("type-modal").querySelectorAll(".close, .ok").forEach(b => b.onclick = closeTypes);
$("type-modal").addEventListener("keydown", e => { if (e.key === "Escape") { e.preventDefault(); closeTypes(); } });

function renderFacts() {
  const p = crew[pick];
  pairRows($("facts"), p.facts, { keyPh: "항목", valPh: "내용" });
  quickButtons($("fact-quick"), QUICK_FACTS, new Set(p.facts.map(f => f[0].trim())), addFact);
}
function addFact(key = "") {
  crew[pick].facts.push([key, ""]);
  renderFacts(); update(false);
  const rows = $("facts").querySelectorAll(".fact-row");
  rows[rows.length - 1].querySelectorAll("input")[key ? 1 : 0].focus();
}

function renderLines() {
  const p = crew[pick];
  pairRows($("lines"), p.lines, {
    keyPh: "상황", valPh: "대사", multiline: true,
    onPlay: i => playLine(i),
    onFocus: () => preview.setTab("lines")
  });
  quickButtons($("line-quick"), QUICK_LINES, new Set(p.lines.map(f => f[0].trim())), addLine);
}
function addLine(key = "") {
  crew[pick].lines.push([key, ""]);
  renderLines(); update(false);
  const rows = $("lines").querySelectorAll(".line-row");
  rows[rows.length - 1].querySelector(key ? "textarea" : "input").focus();
}
// 비어 있는 대사는 건너뛰므로, 편집 줄 번호 → 실제 대사 번호로 바꿔서 재생
function playLine(i) {
  const filled = crew[pick].lines.slice(0, i + 1).filter(l => l[1].trim()).length;
  if (!crew[pick].lines[i][1].trim()) return;
  preview.setTab("lines");
  preview.play(filled - 1);
}

/* ========== 별자리 그리기판 ==========
   좌표는 -100~100 (가운데 = 캐릭터). 선원의 sky 가 null 이면 이름으로 만든 자동 별자리를 보여 주고,
   손대는 순간 그 모양을 복사해 이 선원 전용으로 저장 */
const pad$ = $("sky-pad");
const SVGNS = "http://www.w3.org/2000/svg";
const svgEl = (tag, attrs = {}) => { const e = document.createElementNS(SVGNS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); return e; };
let skySel = null;     // 선택한 별 번호
let drag = null;       // 끌고 있는 별 { i, moved, x0, y0 }

const viewSky = () => crew[pick] ? CrewProfile.skyOf(crew[pick]) : null;
function ownSky() {    // 고칠 때: 자동 별자리면 복사해서 이 선원 것으로
  const p = crew[pick];
  if (!p.sky) p.sky = normSky(CrewProfile.autoSky(p.name));
  return p.sky;
}

// 그리기판 배경: 별이 놓일 수 있는 원, 궤도, 캐릭터 자리
const padBack = svgEl("g", { class: "pad-back" });
padBack.append(
  svgEl("circle", { class: "pad-area", r: 100 }),
  svgEl("circle", { class: "pad-orbit", r: 104 }),
  svgEl("circle", { class: "pad-halo", r: 42 }),
  svgEl("line", { class: "pad-cross", x1: -100, y1: 0, x2: 100, y2: 0 }),
  svgEl("line", { class: "pad-cross", x1: 0, y1: -100, x2: 0, y2: 100 })
);
const padLabel = svgEl("text", { class: "pad-label", x: 0, y: 4, "text-anchor": "middle" });
padLabel.textContent = "캐릭터";
padBack.append(padLabel);
const padMoons = svgEl("g", { class: "pad-moons" });
const padStars = svgEl("g", { class: "pad-stars" });
const padRing = svgEl("circle", { class: "pad-sel", r: 9 });
pad$.append(padBack, padMoons, padStars, padRing);

function renderSky() {
  const p = crew[pick];
  if (!p) return;
  const s = viewSky();
  pad$.style.setProperty("--sky-c", s.color);
  CrewProfile.drawSky(padStars, s, { twinkle: false });
  padMoons.replaceChildren();
  for (let k = 0; k < s.moons; k++) {
    const a = (k / s.moons) * Math.PI * 2 - Math.PI / 2;
    padMoons.append(svgEl("circle", { class: "moon", cx: (Math.cos(a) * 104).toFixed(1), cy: (Math.sin(a) * 104).toFixed(1), r: 2.6 }));
  }
  if (skySel != null && !s.stars[skySel]) skySel = null;
  padRing.style.display = skySel == null ? "none" : "";
  if (skySel != null) { padRing.setAttribute("cx", s.stars[skySel][0]); padRing.setAttribute("cy", s.stars[skySel][1]); }
  $("sky-sel").hidden = skySel == null;
  if (skySel != null) $("sky-sel").querySelectorAll("[data-size]").forEach(b => b.setAttribute("aria-pressed", +b.dataset.size === s.stars[skySel][2]));
  // 설정 칸
  $("sky-spin").value = s.spin;
  $("sky-spin-out").textContent = s.spin > 0 ? `한 바퀴 ${s.spin}초` : "멈춤";
  $("sky-cw").setAttribute("aria-pressed", s.dir >= 0);
  $("sky-ccw").setAttribute("aria-pressed", s.dir < 0);
  $("sky-color").value = s.color.toLowerCase();
  $("sky-swatches").querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", b.dataset.c.toLowerCase() === s.color.toLowerCase()));
  $("sky-moons").value = s.moons;
  $("sky-moons-out").textContent = s.moons ? `${s.moons}개` : "없음";
  $("sky-lines").checked = s.lines !== false;
  $("sky-note").textContent = p.sky
    ? `별 ${s.stars.length}개 · 선 ${s.links.length}개 — 이 선원 전용 별자리`
    : `이름 "${p.name || "?"}" 으로 자동으로 만든 별자리예요. 고치면 이 선원 전용으로 저장돼요.`;
  $("sky-auto").disabled = !p.sky;
}
function skyChanged() { renderSky(); update(false); }

// 화면 좌표 → 그리기판 좌표 (원 밖으로는 못 나가게)
function padPoint(e) {
  const m = pad$.getScreenCTM().inverse();
  const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(m);
  let x = pt.x, y = pt.y;
  const d = Math.hypot(x, y);
  if (d > 100) { x = x / d * 100; y = y / d * 100; }
  return [Math.round(x), Math.round(y)];
}
function hitStar(x, y) {
  const s = viewSky();
  let best = null, bd = 10;
  s.stars.forEach(([sx, sy], i) => { const d = Math.hypot(sx - x, sy - y); if (d < bd) { bd = d; best = i; } });
  return best;
}
function toggleLink(a, b) {
  const s = ownSky();
  const k = s.links.findIndex(([x, y]) => (x === a && y === b) || (x === b && y === a));
  if (k >= 0) s.links.splice(k, 1); else s.links.push([a, b]);
}
function removeStar(i) {
  const s = ownSky();
  s.stars.splice(i, 1);
  s.links = s.links.filter(([a, b]) => a !== i && b !== i).map(([a, b]) => [a > i ? a - 1 : a, b > i ? b - 1 : b]);
  skySel = null;
}

pad$.addEventListener("pointerdown", e => {
  if (!crew[pick] || e.button !== 0) return;
  e.preventDefault();
  pad$.focus();
  const [x, y] = padPoint(e);
  const hit = hitStar(x, y);
  drag = { i: hit, moved: false, x0: e.clientX, y0: e.clientY };
  pad$.setPointerCapture(e.pointerId);
});
pad$.addEventListener("pointermove", e => {
  if (!drag || drag.i == null) return;
  if (!drag.moved && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 4) return;
  drag.moved = true;
  const s = ownSky();
  const [x, y] = padPoint(e);
  s.stars[drag.i][0] = x; s.stars[drag.i][1] = y;
  skySel = drag.i;
  skyChanged();
});
pad$.addEventListener("pointerup", e => {
  if (!drag) return;
  const d = drag; drag = null;
  if (d.moved) return;
  if (d.i != null) {
    // 별 누르기: 다른 별이 선택돼 있으면 잇기/끊기, 같은 별이면 선택 해제
    if (skySel != null && skySel !== d.i) { toggleLink(skySel, d.i); skySel = d.i; skyChanged(); }
    else { skySel = skySel === d.i ? null : d.i; renderSky(); }
    return;
  }
  // 빈 곳: 별 추가 (선택한 별과 이어짐)
  const s = ownSky();
  const [x, y] = padPoint(e);
  s.stars.push([x, y, 2]);
  const n = s.stars.length - 1;
  if (skySel != null) s.links.push([skySel, n]);
  skySel = n;
  skyChanged();
});
pad$.addEventListener("pointercancel", () => { drag = null; });
pad$.addEventListener("keydown", e => {
  if ((e.key === "Delete" || e.key === "Backspace") && skySel != null) { e.preventDefault(); removeStar(skySel); skyChanged(); }
  else if (e.key === "Escape" && skySel != null) { e.preventDefault(); skySel = null; renderSky(); }
});

$("sky-sel").querySelectorAll("[data-size]").forEach(b => b.onclick = () => {
  if (skySel == null) return;
  ownSky().stars[skySel][2] = +b.dataset.size; skyChanged();
});
$("sky-del").onclick = () => { if (skySel != null) { removeStar(skySel); skyChanged(); } };
$("sky-unsel").onclick = () => { skySel = null; renderSky(); };

$("sky-spin").addEventListener("input", e => { ownSky().spin = +e.target.value; skyChanged(); });
$("sky-cw").onclick = () => { ownSky().dir = 1; skyChanged(); };
$("sky-ccw").onclick = () => { ownSky().dir = -1; skyChanged(); };
$("sky-swatches").append(...SKY_SWATCHES.map(c => {
  const b = document.createElement("button");
  b.type = "button"; b.dataset.c = c; b.style.setProperty("--c", c); b.title = c; b.setAttribute("aria-label", c);
  b.onclick = () => { ownSky().color = c; skyChanged(); };
  return b;
}));
$("sky-color").addEventListener("input", e => { ownSky().color = e.target.value.toUpperCase(); skyChanged(); });
$("sky-moons").addEventListener("input", e => { ownSky().moons = +e.target.value; skyChanged(); });
$("sky-lines").addEventListener("change", e => { ownSky().lines = e.target.checked; skyChanged(); });
$("sky-random").onclick = () => {
  const s = ownSky();
  const fresh = CrewProfile.autoSky(Math.random().toString(36));
  s.stars = fresh.stars; s.links = fresh.links; skySel = null; skyChanged();
};
$("sky-clear").onclick = () => {
  if (viewSky().stars.length && !confirm("별자리의 별을 모두 지울까요?")) return;
  const s = ownSky(); s.stars = []; s.links = []; skySel = null; skyChanged();
};
$("sky-auto").onclick = () => {
  if (!confirm("이 선원 전용 별자리를 지우고, 이름으로 만든 자동 별자리로 되돌릴까요?")) return;
  crew[pick].sky = null; skySel = null; skyChanged();
};

/* ========== 목소리 (대사 글자 소리) ==========
   선원의 voice 가 null 이면 기본 목소리. 손대는 순간 이 선원 전용으로 저장 */
let actx = null, aout = null;
function voiceAudio() {
  if (!actx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    actx = new AC();
    aout = actx.createGain(); aout.gain.value = .56;   // 사이트 기본 소리 크기 (마스터 80 × 효과음 70)
    aout.connect(actx.destination);
  }
  if (actx.state === "suspended") actx.resume().catch(() => {});
  return actx;
}
// 미리보기 소리: 이번에 고른 파일은 미리보기 주소로 바꿔서
const makerSfx = (name, v) => {
  if (name !== "talk" && name !== "talk-load") return;
  if (!voiceAudio()) return;
  const url = v && v.src ? resolve(v.src) : "";
  if (name === "talk") CrewProfile.blip(actx, aout, v, url);
  else if (url) CrewProfile.loadVoice(actx, url);
};

const VOICE_PRESETS = [
  ["기본", null],
  ["높고 귀엽게", { pitch: 1900, range: 300, wave: "sine", len: 28, vol: 50, every: 2, speed: 30 }],
  ["낮고 묵직하게", { pitch: 260, range: 60, wave: "triangle", len: 55, vol: 70, every: 2, speed: 46 }],
  ["또박또박", { pitch: 880, range: 0, wave: "square", len: 30, vol: 45, every: 1, speed: 52 }],
  ["기계음", { pitch: 620, range: 0, wave: "sawtooth", len: 22, vol: 40, every: 1, speed: 26 }],
  ["수다스럽게", { pitch: 1400, range: 700, wave: "triangle", len: 22, vol: 50, every: 1, speed: 20 }],
  ["속삭이듯", { pitch: 1100, range: 150, wave: "sine", len: 40, vol: 18, every: 3, speed: 44 }],
  ["소리 없음", { ...CrewProfile.VOICE_BASE, every: 0 }]
];
const WAVE_NAME = { sine: "부드럽게", triangle: "맑게", square: "삑삑", sawtooth: "거칠게" };
const viewVoice = () => CrewProfile.voiceOf(crew[pick]);
function ownVoice() {
  const p = crew[pick];
  if (!p.voice) p.voice = { ...CrewProfile.VOICE_BASE };
  return p.voice;
}
// 예시와 같은지 (소리 파일은 빼고 비교)
const sameVoice = (a, b) => {
  const x = CrewProfile.voiceOf({ voice: a }), y = CrewProfile.voiceOf({ voice: b });
  x.src = y.src = "";
  return JSON.stringify(x) === JSON.stringify(y);
};

$("v-presets").append(...VOICE_PRESETS.map(([name, v]) => {
  const b = document.createElement("button"); b.type = "button"; b.textContent = name;
  b.onclick = () => {
    const src = crew[pick].voice?.src || "";
    // 넣어 둔 소리 파일은 예시를 골라도 그대로 (기본은 파일도 지움)
    crew[pick].voice = v ? { ...v, src } : null;
    voiceChanged(); testVoice();
  };
  return b;
}));

/* 소리 파일 */
$("v-file").addEventListener("change", e => {
  const file = e.target.files[0];
  if (!file) return;
  const path = "sound/" + file.name;
  previews[path] = URL.createObjectURL(file);
  pendingImgs[path] = file;
  ownVoice().src = path;
  e.target.value = "";
  if (voiceAudio()) Promise.resolve(CrewProfile.loadVoice(actx, previews[path])).then(() => makerSfx("talk", viewVoice()));
  voiceChanged();
});
$("v-src").addEventListener("input", e => { ownVoice().src = e.target.value; voiceChanged(); });
$("v-src").addEventListener("change", () => makerSfx("talk-load", viewVoice()));
$("v-src-clear").onclick = () => { if (crew[pick].voice) { crew[pick].voice.src = ""; voiceChanged(); } };
// 경로에 파일이 실제로 있는지 확인해서 알려 줌
let srcCheck = 0;
function renderVoiceFile(v) {
  const note = $("v-src-note"), path = v.src;
  $("v-src-clear").disabled = !path;
  if (!path) { note.textContent = ""; return; }
  if (pendingImgs[path]) {
    note.textContent = dir ? `저장할 때 sound 폴더에 "${path.split("/").pop()}" 로 같이 넣어 드려요.`
      : "저장할 때 프로젝트 폴더를 고르면 sound 폴더에 자동으로 넣어 드려요.";
    return;
  }
  const my = ++srcCheck;
  note.textContent = "";
  fetch(resolve(path), { method: "HEAD" }).then(r => { if (!r.ok) throw 0; }).catch(() => {
    if (my === srcCheck) note.textContent = `"${path}" 파일을 찾을 수 없어요. 경로를 확인해 주세요.`;
  });
}
function renderVoice() {
  const p = crew[pick];
  if (!p) return;
  const v = viewVoice();
  $("v-pitch").value = v.pitch; $("v-pitch-out").textContent = `${v.pitch}Hz`;
  $("v-range").value = v.range; $("v-range-out").textContent = v.range ? `±${v.range}Hz` : "없음";
  $("v-len").value = v.len; $("v-len-out").textContent = `${v.len}ms`;
  $("v-vol").value = v.vol; $("v-vol-out").textContent = `${v.vol}`;
  $("v-speed").value = v.speed; $("v-speed-out").textContent = `한 글자 ${v.speed}ms`;
  document.querySelectorAll("#v-wave button").forEach(b => b.setAttribute("aria-pressed", b.dataset.v === v.wave));
  document.querySelectorAll("#v-every button").forEach(b => b.setAttribute("aria-pressed", +b.dataset.v === v.every));
  const match = VOICE_PRESETS.findIndex(([, pv]) => pv ? sameVoice(p.voice || null, pv) && !!p.voice : !p.voice);
  $("v-presets").querySelectorAll("button").forEach((b, i) => b.setAttribute("aria-pressed", i === match));
  $("v-reset").disabled = !p.voice;
  if (document.activeElement !== $("v-src")) $("v-src").value = v.src;
  $("v-src").closest(".voice-edit").classList.toggle("has-file", !!v.src);
  $("v-src").closest(".v-file").classList.toggle("on", !!v.src);
  renderVoiceFile(v);
  $("v-note").textContent = !p.voice ? "기본 목소리예요. 고치면 이 선원 전용 목소리로 저장돼요."
    : v.every === 0 ? "이 선원은 대사가 나올 때 소리가 나지 않아요."
    : `${v.src ? "소리 파일" : WAVE_NAME[v.wave]} · ${v.every === 1 ? "매 글자" : v.every + "글자마다"} 소리 — 이 선원 전용 목소리`;
}
function voiceChanged() { renderVoice(); update(false); }
const vSlider = (id, key) => $(id).addEventListener("input", e => { ownVoice()[key] = +e.target.value; voiceChanged(); });
vSlider("v-pitch", "pitch"); vSlider("v-range", "range"); vSlider("v-len", "len"); vSlider("v-vol", "vol"); vSlider("v-speed", "speed");
// 슬라이더를 놓으면 한 번 들려줌
["v-pitch", "v-range", "v-len", "v-vol"].forEach(id => $(id).addEventListener("change", () => makerSfx("talk", viewVoice())));
document.querySelectorAll("#v-wave button").forEach(b => b.onclick = () => { ownVoice().wave = b.dataset.v; voiceChanged(); makerSfx("talk", viewVoice()); });
document.querySelectorAll("#v-every button").forEach(b => b.onclick = () => { ownVoice().every = +b.dataset.v; voiceChanged(); });
$("v-reset").onclick = () => { crew[pick].voice = null; voiceChanged(); };
// 들어 보기: 첫 대사(없으면 예시 문장)를 대사창 미리보기에서 재생
function testVoice() {
  voiceAudio();
  const p = crew[pick];
  if (p.lines.some(l => l[1].trim())) { preview.setTab("lines"); preview.play(0); return; }
  // 대사가 없으면 예시 문장 길이만큼 소리만
  const v = viewVoice(), sample = "안녕하세요, 잘 부탁드려요!";
  if (!v.every) return;
  let said = 0;
  [...sample].forEach((ch, i) => {
    if (!ch.trim()) return;
    if (said++ % v.every === 0) setTimeout(() => makerSfx("talk", v), i * v.speed);
  });
}
$("v-test").onclick = testVoice;

/* 그림 칸 두 개 (프로필 / 스탠딩) */
const IMG_HINT = {
  img: ["비우면 스탠딩 일러스트 윗부분이 카드에 나와요.", "둘 다 없으면 이름 첫 글자가 나와요."],
  stand: ["비우면 프로필 일러스트가 상세 페이지에 나와요.", "둘 다 없으면 실루엣이 나와요."]
};
function renderImgNotes() {
  const p = crew[pick];
  document.querySelectorAll(".img-field").forEach(box => {
    const key = box.dataset.key, other = key === "img" ? "stand" : "img";
    const note = box.querySelector(".note"), thumb = box.querySelector(".thumb");
    const path = p[key];
    thumb.replaceChildren();
    if (!path) {
      note.textContent = IMG_HINT[key][p[other] ? 0 : 1];
      thumb.classList.add("empty");
      return;
    }
    thumb.classList.remove("empty");
    const img = new Image();
    img.alt = "";
    img.onerror = () => {
      if (crew[pick] !== p || p[key] !== path) return;
      note.textContent = `"${path}" 파일을 찾을 수 없어요. 경로를 확인해 주세요.`;
      thumb.classList.add("empty"); img.remove();
    };
    img.src = resolve(path);
    thumb.append(img);
    note.textContent = !pendingImgs[path] ? ""
      : dir ? `저장할 때 img 폴더에 "${path.replace(/^img\//, "")}" 로 같이 넣어 드려요.`
      : `저장할 때 프로젝트 폴더를 고르면 img 폴더에 자동으로 넣어 드려요.`;
  });
}
function renderDescCount() {
  const n = (crew[pick]?.desc || "").length;
  $("desc-count").textContent = n ? `${n}자` : "";
}

/* ----- 오른쪽 미리보기 ----- */
const neighbors = i => {
  const n = crew.length;
  return { total: n, prevName: crew[(i - 1 + n) % n]?.name || "", nextName: crew[(i + 1) % n]?.name || "" };
};
const preview = CrewProfile.create($("pv-page"), {
  resolve, sfx: makerSfx,
  onBack: () => {},
  onNav: d => select((pick + d + crew.length) % crew.length),
  onMap: () => {}
});
// 크게 보기: 실제 사이트 크기 그대로
const big = CrewProfile.create($("pv-modal-page"), {
  resolve, sfx: makerSfx,
  onBack: () => closeBig(),
  onNav: d => { select((pick + d + crew.length) % crew.length); showBig(d); },
  onMap: () => {}
});
function showBig(dir) { big.show(crew[pick], pick, { ...neighbors(pick), fresh: !dir, dir }); }
function openBig() { if (!crew[pick]) return; $("pv-modal").hidden = false; showBig(); big.focus(); }
function closeBig() { big.stop(); $("pv-modal").hidden = true; $("pv-full").focus(); }
$("pv-full").onclick = openBig;
$("pv-modal").addEventListener("keydown", e => {
  if (e.key === "Escape") { e.preventDefault(); closeBig(); }
  else if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
    e.preventDefault();
    const d = e.key === "ArrowLeft" ? -1 : 1;
    select((pick + d + crew.length) % crew.length); showBig(d);
  }
});

// 1280×720 화면을 미리보기 칸 폭에 맞게 줄임
const PAGE_W = 1280, PAGE_H = 720;
new ResizeObserver(([e]) => {
  const k = e.contentRect.width / PAGE_W;
  $("pv-page").style.transform = `scale(${k})`;
  $("pv-frame").style.height = PAGE_H * k + "px";
}).observe($("pv-frame"));

function renderPreview(fresh) {
  const p = crew[pick];
  const card = $("pv-card");
  card.replaceChildren();
  if (!p) return;
  const b = document.createElement("div"); b.className = "card";
  const meta = document.createElement("span"); meta.className = "meta";
  const strong = document.createElement("strong"); strong.textContent = p.name || "(이름)";
  const small = document.createElement("small"); small.textContent = p.role;
  meta.append(strong, small);
  b.append(face(p, pick), meta);
  card.append(b);
  preview.show(p, pick, { ...neighbors(pick), fresh, keepTab: !fresh });
}

function renderAll(fresh) { renderRoster(); renderForm(); renderPreview(!!fresh); }

/* ----- 바뀔 때마다 ----- */
function changed() {
  const dirty = snapshot() !== saved;
  try {
    if (dirty) localStorage.setItem(DRAFT_KEY, JSON.stringify({ crew, types, music, lore, loreIntro, at: Date.now() }));
    else localStorage.removeItem(DRAFT_KEY);
  } catch (e) {}
  const st = $("status");
  const auto = dir && autoOn;
  st.textContent = !dirty ? "✓ data.js 와 같아요"
    : auto ? "● 곧 자동 저장해요…"
    : "● 저장 안 됨 (작업은 이 브라우저에 임시 보관 중)";
  st.classList.toggle("dirty", dirty);
  if (dirty || hasPendingImgs()) scheduleAuto();
}
function update(roster = true) {
  if (roster) renderRoster();
  renderPreview(false);
  changed();
}

fields.forEach(f => {
  $("f-" + f).addEventListener("input", e => {
    crew[pick][f] = e.target.value;
    if (f === "img" || f === "stand") { renderImgNotes(); preview.setView(f === "stand" ? "stand" : "card"); }
    if (f === "name") $("editor-title").textContent = `${crew[pick].name || "새 선원"} 프로필`;
    if (f === "name" && !crew[pick].sky) renderSky();   // 자동 별자리는 이름 따라 바뀜
    if (f === "desc") { renderDescCount(); preview.setTab("profile"); }
    update(["name", "role", "img", "stand"].includes(f));
  });
});
$("f-area").addEventListener("change", e => { crew[pick].area = e.target.value; preview.setTab("profile"); update(false); });

// 색
$("swatches").append(...SWATCHES.map(c => {
  const b = document.createElement("button");
  b.type = "button"; b.dataset.c = c; b.style.setProperty("--c", c); b.title = c; b.setAttribute("aria-label", c);
  b.onclick = () => setColor(c);
  return b;
}));
function setColor(c) { crew[pick].color = c.toUpperCase(); setColorInputs(c); update(); }
$("f-color").addEventListener("input", e => setColor(e.target.value));
$("f-color-text").addEventListener("input", e => {
  let v = e.target.value.trim();
  if (v && v[0] !== "#") v = "#" + v;
  if (/^#[0-9a-f]{6}$/i.test(v)) setColor(v);
});
$("f-color-text").addEventListener("blur", () => setColorInputs(crew[pick]?.color || ""));

// 그림 파일 고르기 / 지우기
document.querySelectorAll(".img-field").forEach(box => {
  const key = box.dataset.key;
  box.querySelector("input[type=file]").addEventListener("change", e => {
    const file = e.target.files[0];
    if (!file) return;
    const path = "img/" + file.name;
    previews[path] = URL.createObjectURL(file);
    pendingImgs[path] = file;
    crew[pick][key] = path;
    $("f-" + key).value = path;
    e.target.value = "";
    renderImgNotes(); update();
    preview.setView(key === "stand" ? "stand" : "card");
  });
  box.querySelector(".img-clear").onclick = () => { crew[pick][key] = ""; $("f-" + key).value = ""; renderImgNotes(); update(); };
});

$("fact-add").onclick = () => addFact();
$("line-add").onclick = () => addLine();

// 목록 다루기
function blank() {
  return { name: "", en: "", star: "", role: "", color: "#E8F6FF", img: "", stand: "", area: "", desc: "",
           tags: [], facts: [["나이", ""], ["승선", ""]], lines: [["인사", ""]], sky: null, voice: null };
}
$("add").onclick = () => {
  crew.push(blank()); pick = crew.length - 1; renderAll(true); changed();
  $("f-name").focus();
};
$("dup").onclick = () => {
  const c = clone(crew[pick]); c.name = c.name ? c.name + " (복사)" : "";
  crew.splice(pick + 1, 0, c); pick++; renderAll(true); changed();
};
$("del").onclick = () => {
  const p = crew[pick];
  if (!confirm(`"${p.name || "이름 없는 선원"}" 프로필을 지울까요?`)) return;
  crew.splice(pick, 1); pick = Math.min(pick, crew.length - 1); renderAll(true); changed();
};
function move(d) {
  const j = pick + d;
  if (j < 0 || j >= crew.length) return;
  [crew[pick], crew[j]] = [crew[j], crew[pick]]; pick = j; renderAll(); changed();
}
$("move-up").onclick = () => move(-1);
$("move-down").onclick = () => move(1);

/* ----- data.js 만들기 ----- */
const q = s => JSON.stringify(String(s ?? ""));
const pairCode = (list, indent) => {
  const rows = list.filter(([k, v]) => k.trim() || v.trim()).map(([k, v]) => `[${q(k.trim())}, ${q(v.trim())}]`);
  if (rows.join(", ").length < 80) return `[${rows.join(", ")}]`;
  return `[\n${rows.map(r => indent + "  " + r).join(",\n")}\n${indent}]`;
};
function skyCode(s) {
  if (!s) return "null";
  const stars = s.stars.map(t => `[${t.join(", ")}]`).join(", ");
  const links = s.links.map(l => `[${l.join(", ")}]`).join(", ");
  return `{ spin: ${s.spin}, dir: ${s.dir}, color: ${q(s.color)}, lines: ${s.lines}, moons: ${s.moons},\n` +
         `      stars: [${stars}],\n` +
         `      links: [${links}] }`;
}
function voiceCode(v) {
  if (!v) return "null";
  const n = CrewProfile.voiceOf({ voice: v });
  return `{ pitch: ${n.pitch}, range: ${n.range}, wave: ${q(n.wave)}, len: ${n.len}, vol: ${n.vol}, every: ${n.every}, speed: ${n.speed}, src: ${q(n.src)} }`;
}
function crewCode() {
  const items = crew.map(p =>
    `  { name: ${q(p.name.trim())}, en: ${q(p.en.trim())}, star: ${q(p.star)}, role: ${q(p.role.trim())}, color: ${q(p.color)},\n` +
    `    img: ${q(p.img.trim())}, stand: ${q(p.stand.trim())}, area: ${q(p.area)},\n` +
    `    desc: ${q(p.desc.trim())},\n` +
    `    tags: [${p.tags.map(t => t.trim()).filter(Boolean).map(q).join(", ")}],\n` +
    `    facts: ${pairCode(p.facts, "    ")},\n` +
    `    lines: ${pairCode(p.lines.filter(l => l[1].trim()), "    ")},\n` +
    `    sky: ${skyCode(p.sky)},\n` +
    `    voice: ${voiceCode(p.voice)} }`);
  return `const CREW = [\n${items.join(",\n")}\n];`;
}
function typesCode() {
  const items = types.filter(r => r.name.trim()).map(r => `  { name: ${q(r.name.trim())}, color: ${q(r.color)}, desc: ${q(r.desc.trim())} }`);
  return items.length ? `const STAR_TYPES = [\n${items.join(",\n")}\n];` : "const STAR_TYPES = [];";
}
function musicCode() {
  const items = music.map(t =>
    `  { title: ${q(t.title.trim())}, artist: ${q(t.artist.trim())}, src: ${q(t.src.trim())},\n` +
    `    cover: ${q(t.cover.trim())}, style: ${q(t.style)}, disc: ${q(t.disc)}, label: ${q(t.label)}, rpm: ${t.rpm} }`);
  return items.length ? `const MUSIC = [\n${items.join(",\n")}\n];` : "const MUSIC = [];";
}
function loreCode() {
  const items = lore.filter(l => l.title.trim() || l.body.some(t => t.trim())).map(l => {
    const body = l.body.map(t => t.trim()).filter(Boolean).map(q).join(",\n           ");
    return `  { title: ${q(l.title.trim())}, sub: ${q(l.sub.trim())},\n    body: [${body}] }`;
  });
  return items.length ? `const LORE = [\n${items.join(",\n")}\n];` : "const LORE = [];";
}
function loreIntroCode() {
  return `const LORE_INTRO = { title: ${q(loreIntro.title.trim())}, text: ${q(loreIntro.text.trim())} };`;
}
function dataJs() {
  return `/* ========== 사이트 내용 ==========
   여기만 고치면 선원 목록·음악·항해 기록(세계관)이 바뀝니다.
   선원 목록·음악·항해 기록은 crew-maker.html (만들기 도구)로도 고칠 수 있어요. */

/* ----- 별의 종류 -----
   name: 이름, color: 표 색, desc: 설명 (상세 페이지에서 별 표에 마우스를 올리면 나옴)
   선원의 star 에 여기 있는 이름을 적으면 이름 옆·카드에 표가 붙어요 */
${typesCode()}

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
${crewCode()}

/* ----- 음악 (오른쪽 위 레코드판 플레이어) -----
   title: 곡 제목, artist: 부른 사람·설명, src: 음악 파일 (예: "music/노래.mp3"), 첫 곡이 시작할 때 나옴
   cover: 레코드판 그림, style: "label" 가운데 동그란 라벨에 / "picture" 판 전체에,
   disc: 판 색, label: 라벨 색 (그림이 없을 때), rpm: 도는 빠르기 33 / 45 */
${musicCode()}

/* ----- 항해 기록 (세계관) -----
   LORE_INTRO: 항해 기록 화면 오른쪽 목록 위 제목(title)·소개(text, "" 이면 소개 없이)
   LORE: title: 제목, sub: 작은 분류, body: 문단 목록 (문단마다 따옴표로 하나씩) */
${loreIntroCode()}

${loreCode()}
`;
}

function check() {
  const noName = crew.findIndex(p => !p.name.trim());
  if (noName >= 0) {
    pick = noName; renderAll(); $("f-name").focus();
    alert(`목록에서 ${noName + 1}번째 선원의 이름이 비어 있어요.`);
    return false;
  }
  const noTitle = lore.findIndex(l => !l.title.trim() && l.body.some(t => t.trim()));
  if (noTitle >= 0) {
    lpick = noTitle; lintro = false; setMode("lore"); $("l-title").focus();
    alert(`항해 기록 ${noTitle + 1}번째의 제목이 비어 있어요.`);
    return false;
  }
  return true;
}
function markSaved() { saved = snapshot(); changed(); }
function showHelp(title, text) {
  $("save-help-title").textContent = title;
  $("save-help-text").textContent = text;
  $("save-help").hidden = false;
  $("save-help").querySelector(".ok").focus();
}
$("save-help").querySelectorAll(".close, .ok").forEach(b => b.onclick = () => { $("save-help").hidden = true; });
$("save-help").addEventListener("keydown", e => { if (e.key === "Escape") $("save-help").hidden = true; });

/* ----- 프로젝트 폴더에 바로 저장 (크롬·엣지) -----
   처음 한 번 프로젝트 폴더(index.html 이 있는 곳)를 고르면
   js/data.js 를 덮어쓰고, 새로 고른 그림은 img 폴더에 복사해요. 폴더는 기억해 두었다가 다음에도 씀 */
const canDir = !!window.showDirectoryPicker;
function idb(mode, fn) {
  return new Promise((res, rej) => {
    const r = indexedDB.open("newlands-maker", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("kv");
    r.onerror = () => rej(r.error);
    r.onsuccess = () => {
      const tx = r.result.transaction("kv", mode), q = fn(tx.objectStore("kv"));
      tx.oncomplete = () => res(q.result);
      tx.onerror = () => rej(tx.error);
    };
  });
}
const idbGet = k => idb("readonly", s => s.get(k));
const idbSet = (k, v) => idb("readwrite", s => s.put(v, k));

async function isProject(h) {
  try { await (await h.getDirectoryHandle("js")).getFileHandle("data.js"); return true; } catch (e) { return false; }
}
async function pickFolder() {
  const h = await showDirectoryPicker({ id: "newlands", mode: "readwrite" });
  if (!(await isProject(h))) {
    alert(`"${h.name}" 폴더에는 js/data.js 가 없어요.\nindex.html 이 들어 있는 프로젝트 폴더를 골라 주세요.`);
    return false;
  }
  dir = h;
  idbSet("dir", h).catch(() => {});
  renderFolder(); renderImgNotes();
  return true;
}
async function permitted(ask) {
  if (!dir) return false;
  const o = { mode: "readwrite" };
  if ((await dir.queryPermission(o)) === "granted") return true;
  return ask && (await dir.requestPermission(o)) === "granted";
}
async function writeFile(folder, name, data) {
  const w = await (await folder.getFileHandle(name, { create: true })).createWritable();
  await w.write(data); await w.close();
}
// 그림 먼저 넣고 data.js 를 씀 (사이트가 data.js 를 읽을 때 그림이 이미 있게)
async function saveToFolder() {
  const files = usedPending();
  for (const path of files) {
    // "img/a.png", "music/b.mp3" → 폴더를 (없으면 만들어) 따라 들어가서 씀
    const parts = path.split("/"), name = parts.pop();
    let folder = dir;
    for (const p of parts) folder = await folder.getDirectoryHandle(p, { create: true });
    await writeFile(folder, name, pendingImgs[path]);
    delete pendingImgs[path];
  }
  await writeFile(await dir.getDirectoryHandle("js"), "data.js", dataJs());
  markSaved(); renderImgNotes(); renderMusicNotes();
  return files.length;
}

function scheduleAuto() {
  if (!dir || !autoOn) return;
  clearTimeout(autoTimer);
  autoTimer = setTimeout(autoSave, 1000);
}
let autoBusy = false;
async function autoSave() {
  if (!dir || !autoOn || autoBusy) return;
  if (snapshot() === saved && !hasPendingImgs()) return;
  const st = $("status");
  if (crew.some(p => !p.name.trim())) { st.textContent = "● 이름이 빈 선원이 있어서 자동 저장을 잠깐 멈췄어요"; return; }
  if (!(await permitted(false))) { st.textContent = "● 폴더에 저장하려면 [지금 저장]을 한 번 눌러 허락해 주세요"; return; }
  autoBusy = true;
  try { await saveToFolder(); flash("자동 저장했어요 — 사이트를 새로고침하면 반영돼요"); }
  catch (e) { st.textContent = "● 자동 저장이 안 됐어요: " + e.message; }
  finally { autoBusy = false; }
}

function renderFolder() {
  $("folder").hidden = !dir;
  if (dir) $("folder-name").textContent = dir.name;
  $("auto-save").checked = autoOn;
  $("save-file").textContent = dir ? "지금 저장" : canDir ? "프로젝트 폴더에 저장" : "data.js 저장";
  $("save-file").title = dir ? `"${dir.name}" 폴더의 js/data.js 에 저장 (Ctrl+S)` : "처음 한 번 프로젝트 폴더를 고르면 다음부터 바로 저장돼요";
}
$("auto-save").onchange = e => {
  autoOn = e.target.checked;
  try { localStorage.setItem("newlands-autosave", autoOn ? "on" : "off"); } catch (err) {}
  changed();
};
$("folder-change").onclick = async () => { try { if (await pickFolder()) changed(); } catch (e) { if (e.name !== "AbortError") alert(e.message); } };

$("save-file").onclick = async () => {
  if (!check()) return;
  if (canDir) {
    try {
      if (!dir && !(await pickFolder())) return;
      if (!(await permitted(true))) { alert("폴더에 저장할 권한을 받지 못했어요. 다시 눌러 [허용]을 골라 주세요."); return; }
      const n = await saveToFolder();
      flash(`저장했어요${n ? ` (고른 파일 ${n}개도 같이)` : ""} — 사이트를 새로고침하면 반영돼요`);
      return;
    } catch (e) {
      if (e.name === "AbortError") return;
      console.warn(e);   // 권한 문제 등 → 내려받기로
    }
  }
  const newImgs = usedPending();
  const imgTip = newImgs.length ? `\n\n새로 고른 파일도 프로젝트 폴더의 이 자리에 넣어 주세요:\n${newImgs.map(s => "· " + s).join("\n")}` : "";
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([dataJs()], { type: "text/javascript" }));
  a.download = "data.js";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  markSaved();
  showHelp("data.js 를 내려받았어요", `이 브라우저는 폴더에 바로 저장할 수 없어서 내려받았어요 (크롬·엣지에서는 바로 저장돼요).\n내려받은 data.js 를 프로젝트의 js 폴더에 넣어 원래 파일을 바꿔 주세요.${imgTip}`);
};

// 지난번에 연결한 폴더 다시 쓰기
if (canDir) idbGet("dir").then(async h => {
  if (!h || dir) return;
  dir = h; renderFolder(); renderImgNotes();
  if (await permitted(false)) changed();
  else if (snapshot() !== saved || hasPendingImgs()) $("status").textContent = "● 폴더에 저장하려면 [지금 저장]을 한 번 눌러 허락해 주세요";
}).catch(() => {});

$("copy-code").onclick = async () => {
  if (!check()) return;
  const code = typesCode() + "\n\n" + crewCode() + "\n\n" + musicCode() + "\n\n" + loreIntroCode() + "\n\n" + loreCode();
  try { await navigator.clipboard.writeText(code); flash("코드를 복사했어요 — data.js 의 STAR_TYPES·CREW·MUSIC·LORE_INTRO·LORE 부분을 바꿔 붙여 넣으세요"); }
  catch (e) { showHelp("복사가 안 됐어요", code); }
};

let flashTimer;
function flash(msg) {
  const st = $("status");
  st.textContent = "✓ " + msg; st.classList.remove("dirty");
  clearTimeout(flashTimer);
  flashTimer = setTimeout(changed, 4000);
}

// 닫기 전에 경고
window.addEventListener("beforeunload", e => { if (snapshot() !== saved) { e.preventDefault(); e.returnValue = ""; } });
// Ctrl+S 로 저장
window.addEventListener("keydown", e => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") { e.preventDefault(); $("save-file").click(); }
});

/* ========== 음악 (레코드판 플레이어) ========== */
let mpick = 0;
const DISC_SWATCHES = ["#16182A", "#2B2E4A", "#123A5C", "#4FAEF5", "#A9DBFF", "#FFB8D9", "#B9A8FF", "#FFD98A", "#A8E8C8", "#F4F4F4"];
const LABEL_SWATCHES = ["#FFD98A", "#FFB8D9", "#A9DBFF", "#73C5FF", "#B9A8FF", "#A8E8C8", "#FFFFFF", "#123A5C"];
const mAudio = $("m-audio");
const mPlayer = RecordPlayer.create($("m-player"), { audio: mAudio, tracks: music, resolve, inline: true });

/* 위쪽 탭: 선원 / 음악 / 항해 기록 */
function setMode(m) {
  const isMusic = m === "music", isLore = m === "lore";
  $("crew-body").hidden = m !== "crew";
  $("music-body").hidden = !isMusic;
  $("lore-body").hidden = !isLore;
  document.querySelectorAll(".mode-tabs button").forEach(b => {
    const on = b.dataset.mode === m;
    b.setAttribute("aria-selected", on); b.tabIndex = on ? 0 : -1;
  });
  if (!isMusic) mPlayer.pause();
  if (m !== "crew") preview.stop && preview.stop();
  if (isMusic) renderMusic();
  if (isLore) renderLore();
  try { localStorage.setItem("newlands-maker-mode", m); } catch (e) {}
}
document.querySelectorAll(".mode-tabs button").forEach(b => b.onclick = () => setMode(b.dataset.mode));
// ←/→ 로 탭 옮기기
document.querySelector(".mode-tabs").addEventListener("keydown", e => {
  if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
  const tabs = [...document.querySelectorAll(".mode-tabs button")];
  const i = tabs.indexOf(document.activeElement), j = (i + (e.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length;
  e.preventDefault(); tabs[j].focus(); setMode(tabs[j].dataset.mode);
});

function renderMusicList() {
  const ol = $("m-list");
  ol.replaceChildren(...music.map((t, i) => {
    const li = document.createElement("li"), b = document.createElement("button");
    b.type = "button"; b.setAttribute("aria-current", i === mpick);
    const who = document.createElement("span"); who.className = "who";
    const s = document.createElement("strong"); s.textContent = t.title || "(제목 없음)";
    const r = document.createElement("small"); r.textContent = t.artist || t.src || " ";
    who.append(s, r);
    b.append(RecordPlayer.disc(t, resolve, "tiny"), who);
    b.onclick = () => { mpick = i; renderMusic(); mPlayer.select(i, false); };
    li.append(b);
    return li;
  }));
  $("m-count").textContent = `${music.length}곡`;
}
function swatchRow(box, colors, onPick) {
  box.replaceChildren(...colors.map(c => {
    const b = document.createElement("button");
    b.type = "button"; b.dataset.c = c; b.style.setProperty("--c", c); b.title = c; b.setAttribute("aria-label", c);
    b.onclick = () => onPick(c);
    return b;
  }));
}
function renderMusicForm() {
  const t = music[mpick], has = !!t;
  $("m-editor").querySelectorAll("input, button").forEach(e => { e.disabled = !has; });
  if (!has) { $("m-editor-title").textContent = "곡을 추가해 주세요"; return; }
  $("m-editor-title").textContent = t.title || "새 곡";
  ["title", "artist", "src", "cover"].forEach(k => { if (document.activeElement !== $("m-" + k)) $("m-" + k).value = t[k]; });
  $("m-disc").value = t.disc.toLowerCase();
  $("m-label").value = t.label.toLowerCase();
  $("m-disc-swatches").querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", b.dataset.c === t.disc));
  $("m-label-swatches").querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", b.dataset.c === t.label));
  document.querySelectorAll("#m-style button").forEach(b => b.setAttribute("aria-pressed", b.dataset.v === t.style));
  document.querySelectorAll("#m-rpm button").forEach(b => b.setAttribute("aria-pressed", +b.dataset.v === t.rpm));
  $("m-up").disabled = mpick === 0;
  $("m-down").disabled = mpick === music.length - 1;
  $("m-label-row").classList.toggle("dim", !!t.cover && t.style === "picture");
  renderMusicNotes();
}
function renderMusicNotes() {
  const t = music[mpick];
  if (!t) return;
  const note = (k, folder) => {
    const p = t[k];
    $("m-" + k + "-note").textContent = !p || !pendingImgs[p] ? ""
      : dir ? `저장할 때 ${folder} 폴더에 "${p.split("/").pop()}" 로 같이 넣어 드려요.`
      : `저장할 때 프로젝트 폴더를 고르면 ${folder} 폴더에 자동으로 넣어 드려요.`;
  };
  note("src", "music"); note("cover", "img");
  const th = $("m-cover-thumb");
  th.replaceChildren();
  if (t.cover) { const img = new Image(); img.alt = ""; img.src = resolve(t.cover); img.onerror = () => img.remove(); th.append(img); }
}
function renderMusic() { renderMusicList(); renderMusicForm(); }
// 고치면: 목록·미리보기 플레이어 갱신 + 저장 상태
function musicChanged(list = true) {
  if (list) renderMusicList();
  mPlayer.setTracks(music, mpick);
  if (mPlayer.index !== mpick) mPlayer.select(mpick, false);
  changed();
}

["title", "artist", "src", "cover"].forEach(k => $("m-" + k).addEventListener("input", e => {
  music[mpick][k] = e.target.value;
  if (k === "title") $("m-editor-title").textContent = music[mpick].title || "새 곡";
  if (k === "cover" || k === "src") renderMusicNotes();
  if (k === "cover") renderMusicForm();
  musicChanged();
}));
swatchRow($("m-disc-swatches"), DISC_SWATCHES, c => { music[mpick].disc = c; renderMusicForm(); musicChanged(); });
swatchRow($("m-label-swatches"), LABEL_SWATCHES, c => { music[mpick].label = c; renderMusicForm(); musicChanged(); });
$("m-disc").addEventListener("input", e => { music[mpick].disc = e.target.value.toUpperCase(); renderMusicForm(); musicChanged(); });
$("m-label").addEventListener("input", e => { music[mpick].label = e.target.value.toUpperCase(); renderMusicForm(); musicChanged(); });
document.querySelectorAll("#m-style button").forEach(b => b.onclick = () => { music[mpick].style = b.dataset.v; renderMusicForm(); musicChanged(); });
document.querySelectorAll("#m-rpm button").forEach(b => b.onclick = () => { music[mpick].rpm = +b.dataset.v; renderMusicForm(); musicChanged(); });

// 파일 고르기: 음악은 music 폴더, 그림은 img 폴더로 (저장할 때 복사)
document.querySelectorAll(".m-file").forEach(box => {
  const key = box.dataset.key, folder = key === "src" ? "music" : "img";
  box.querySelector("input[type=file]").addEventListener("change", e => {
    const file = e.target.files[0];
    if (!file) return;
    const path = folder + "/" + file.name;
    previews[path] = URL.createObjectURL(file);
    pendingImgs[path] = file;
    music[mpick][key] = path;
    if (key === "src" && !music[mpick].title) music[mpick].title = file.name.replace(/\.[^.]+$/, "");
    e.target.value = "";
    renderMusicForm(); musicChanged();
  });
  box.querySelector(".img-clear").onclick = () => { music[mpick][key] = ""; renderMusicForm(); musicChanged(); };
});

// 곡 목록 다루기
$("m-add").onclick = () => {
  music.push(RecordPlayer.norm({ disc: DISC_SWATCHES[music.length % 4], label: LABEL_SWATCHES[music.length % LABEL_SWATCHES.length] }));
  mpick = music.length - 1; renderMusic(); musicChanged(false);
  $("m-title").focus();
};
$("m-dup").onclick = () => {
  const c = { ...music[mpick] }; c.title = c.title ? c.title + " (복사)" : "";
  music.splice(mpick + 1, 0, c); mpick++; renderMusic(); musicChanged(false);
};
$("m-del").onclick = () => {
  const t = music[mpick];
  if (!confirm(`"${t.title || "제목 없는 곡"}" 을(를) 목록에서 지울까요? (음악 파일은 그대로 남아요)`)) return;
  music.splice(mpick, 1); mpick = Math.max(0, Math.min(mpick, music.length - 1)); renderMusic(); musicChanged(false);
};
function mmove(d) {
  const j = mpick + d;
  if (j < 0 || j >= music.length) return;
  [music[mpick], music[j]] = [music[j], music[mpick]]; mpick = j; renderMusic(); musicChanged(false);
}
$("m-up").onclick = () => mmove(-1);
$("m-down").onclick = () => mmove(1);

/* ========== 항해 기록 (세계관) ==========
   메인 메뉴 → 항해 기록 화면. 미리보기는 사이트(site.js pickLore)와 같은 모양으로 그림 */
let lpick = 0;
const LORE_SUBS = ["배", "해역", "용어", "인물", "역사", "장소"];

let lintro = false;   // true 면 가운데 칸에서 "목록 위 소개 문구"를 고침

function renderLoreList() {
  $("l-intro-pick").setAttribute("aria-current", lintro);
  $("l-intro-sum").textContent = loreIntro.text.trim() || "(소개 없음)";
  $("l-list").replaceChildren(...lore.map((l, i) => {
    const li = document.createElement("li"), b = document.createElement("button");
    b.type = "button"; b.setAttribute("aria-current", !lintro && i === lpick);
    const num = document.createElement("span"); num.className = "l-num"; num.textContent = String(i + 1).padStart(2, "0");
    const who = document.createElement("span"); who.className = "who";
    const s = document.createElement("strong"); s.textContent = l.title || "(제목 없음)";
    const r = document.createElement("small"); r.textContent = l.sub || " ";
    who.append(s, r);
    b.append(num, who);
    b.onclick = () => { lpick = i; lintro = false; renderLore(); };
    li.append(b);
    return li;
  }));
  $("l-count").textContent = `${lore.length}개`;
}

function renderLoreForm() {
  $("l-intro-edit").hidden = !lintro;
  $("l-rec-edit").hidden = lintro;
  if (lintro) {
    if (document.activeElement !== $("l-intro-title")) $("l-intro-title").value = loreIntro.title;
    if (document.activeElement !== $("l-intro-text")) $("l-intro-text").value = loreIntro.text;
    $("l-intro-reset").disabled = loreIntro.title === INTRO_BASE.title && loreIntro.text === INTRO_BASE.text;
    return;
  }
  const l = lore[lpick], has = !!l;
  $("l-rec-edit").querySelectorAll("input, textarea, button").forEach(e => { e.disabled = !has; });
  if (!has) { $("l-editor-title").textContent = "기록을 추가해 주세요"; $("l-title").value = $("l-sub").value = ""; $("l-body").replaceChildren(); return; }
  $("l-editor-title").textContent = l.title || "새 기록";
  if (document.activeElement !== $("l-title")) $("l-title").value = l.title;
  if (document.activeElement !== $("l-sub")) $("l-sub").value = l.sub;
  $("l-up").disabled = lpick === 0;
  $("l-down").disabled = lpick === lore.length - 1;
  // 작은 분류: 이미 쓴 것 + 예시
  const subs = [...new Set([...lore.map(x => x.sub.trim()).filter(Boolean), ...LORE_SUBS])];
  $("l-sub-list").replaceChildren(...subs.map(s => Object.assign(document.createElement("option"), { value: s })));
  $("l-sub-quick").replaceChildren(...subs.filter(s => s !== l.sub.trim()).slice(0, 8).map(s => {
    const b = document.createElement("button"); b.type = "button"; b.textContent = s;
    b.onclick = () => { l.sub = s; $("l-sub").value = s; renderLoreForm(); loreChanged(); };
    return b;
  }));
  renderLoreBody();
}

// 본문: 문단마다 textarea + ↑ ↓ ✕
function renderLoreBody() {
  const l = lore[lpick];
  $("l-body").replaceChildren(...l.body.map((t, i) => {
    const row = document.createElement("div"); row.className = "l-para";
    const n = document.createElement("span"); n.className = "l-para-n"; n.textContent = i + 1;
    const ta = document.createElement("textarea"); ta.rows = 3; ta.value = t;
    ta.placeholder = "문단 내용"; ta.setAttribute("aria-label", `${i + 1}번째 문단`);
    ta.oninput = () => { l.body[i] = ta.value; loreChanged(false); };
    // 문단 끝에서 Ctrl+Enter → 아래에 새 문단
    ta.onkeydown = e => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); addPara(i + 1); } };
    const tools = document.createElement("div"); tools.className = "l-para-tools";
    const mk = (txt, label, fn, dis) => { const b = document.createElement("button"); b.type = "button"; b.textContent = txt; b.title = label; b.setAttribute("aria-label", label); b.disabled = !!dis; b.onclick = fn; return b; };
    tools.append(
      mk("↑", "문단 위로", () => { [l.body[i - 1], l.body[i]] = [l.body[i], l.body[i - 1]]; renderLoreBody(); loreChanged(false); }, i === 0),
      mk("↓", "문단 아래로", () => { [l.body[i + 1], l.body[i]] = [l.body[i], l.body[i + 1]]; renderLoreBody(); loreChanged(false); }, i === l.body.length - 1),
      mk("✕", "문단 지우기", () => {
        if (l.body[i].trim() && !confirm("이 문단을 지울까요?")) return;
        l.body.splice(i, 1); renderLoreBody(); loreChanged(false);
      })
    );
    tools.lastChild.className = "danger";
    row.append(n, ta, tools);
    return row;
  }));
}
function addPara(at) {
  const l = lore[lpick];
  if (at == null) at = l.body.length;
  l.body.splice(at, 0, "");
  renderLoreBody(); loreChanged(false);
  $("l-body").querySelectorAll("textarea")[at].focus();
}
$("l-para-add").onclick = () => addPara();

// 미리보기: 사이트 항해 기록 화면 그대로
function renderLorePreview() {
  const page = $("lore-page"), l = lore[lpick];
  page.replaceChildren();
  if (l) {
    const sub = document.createElement("p"); sub.className = "sub"; sub.textContent = l.sub || "";
    const h = document.createElement("h2"); h.textContent = l.title;
    page.append(sub, h, ...l.body.filter(t => t.trim()).map(t => { const p = document.createElement("p"); p.textContent = t; return p; }));
  }
  $("l-pv-intro-title").textContent = loreIntro.title;
  $("l-pv-intro-text").textContent = loreIntro.text;
  $("l-pv-intro-text").hidden = !loreIntro.text.trim();
  $("l-pv-list").replaceChildren(...lore.map((e, i) => {
    const li = document.createElement("li"), b = document.createElement("button");
    b.type = "button"; b.textContent = e.title || "(제목 없음)";
    b.setAttribute("aria-current", i === lpick);
    b.onclick = () => { lpick = i; lintro = false; renderLore(); };
    li.append(b);
    return li;
  }));
}
// 1280×720 사이트 화면을 칸 폭에 맞게 줄임
new ResizeObserver(([e]) => {
  const k = e.contentRect.width / PAGE_W;
  if (!k) return;
  $("l-site").style.transform = `scale(${k})`;
  $("l-frame").style.height = PAGE_H * k + "px";
}).observe($("l-frame"));

function renderLore() { renderLoreList(); renderLoreForm(); renderLorePreview(); }
function loreChanged(list = true) {
  if (list) renderLoreList();
  renderLorePreview();
  changed();
}

$("l-title").addEventListener("input", e => {
  lore[lpick].title = e.target.value;
  $("l-editor-title").textContent = lore[lpick].title || "새 기록";
  loreChanged();
});
$("l-sub").addEventListener("input", e => { lore[lpick].sub = e.target.value; loreChanged(); });
$("l-sub").addEventListener("change", () => renderLoreForm());

/* 목록 위 소개 문구 */
$("l-intro-pick").onclick = () => { lintro = true; renderLore(); $("l-intro-text").focus(); };
$("l-intro-title").addEventListener("input", e => { loreIntro.title = e.target.value; renderLoreForm(); loreChanged(); });
$("l-intro-text").addEventListener("input", e => { loreIntro.text = e.target.value; renderLoreForm(); loreChanged(); });
$("l-intro-reset").onclick = () => { loreIntro = { ...INTRO_BASE }; renderLore(); changed(); };

$("l-add").onclick = () => {
  lore.push({ title: "", sub: "", body: [""] });
  lpick = lore.length - 1; lintro = false; renderLore(); changed();
  $("l-title").focus();
};
$("l-dup").onclick = () => {
  const c = clone(lore[lpick]); c.title = c.title ? c.title + " (복사)" : "";
  lore.splice(lpick + 1, 0, c); lpick++; renderLore(); changed();
};
$("l-del").onclick = () => {
  const l = lore[lpick];
  if (!confirm(`"${l.title || "제목 없는 기록"}" 을(를) 지울까요?`)) return;
  lore.splice(lpick, 1); lpick = Math.max(0, Math.min(lpick, lore.length - 1)); renderLore(); changed();
};
function lmove(d) {
  const j = lpick + d;
  if (j < 0 || j >= lore.length) return;
  [lore[lpick], lore[j]] = [lore[j], lore[lpick]]; lpick = j; renderLore(); changed();
}
$("l-up").onclick = () => lmove(-1);
$("l-down").onclick = () => lmove(1);

renderMusic();
renderLore();
try {
  const m = localStorage.getItem("newlands-maker-mode");
  if (m === "music" || m === "lore") setMode(m);
} catch (e) {}

if (!crew.length) crew.push(blank());
renderAll(true);
renderFolder();
changed();
})();
