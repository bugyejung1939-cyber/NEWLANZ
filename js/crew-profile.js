/* ========== 선원 프로필 화면 (게임 캐릭터 소개 화면처럼) ==========
   왼쪽: 카드 일러스트(확대 버튼 → 스탠딩 일러스트) + 뒤에서 도는 별자리 + 대사창,
   오른쪽: 이름·소개·정보·대사 목록.
   사이트(site.js)와 선원 프로필 만들기(crew-maker.js)가 같이 씁니다. */
const CrewProfile = (() => {
  const pad = n => String(n).padStart(2, "0");
  const initial = name => (name || "").replace(/[「」『』]/g, "").trim().charAt(0) || "?";
  const el = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  };
  const calm = () => document.documentElement.classList.contains("calm") ||
                     matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* 대사: "대사" 또는 ["상황", "대사"] 둘 다 받음 */
  const linesOf = p => (p.lines || [])
    .map(l => Array.isArray(l) ? { title: l[0] || "", text: l[1] || "" } : { title: "", text: String(l || "") })
    .filter(l => l.text.trim());

  /* 흰 배경이 칠해진 그림이면 'flat' → 배경에 곱하기로 섞어서 흰 네모가 안 보이게.
     (투명 배경 PNG는 그대로. 파일을 바로 열어(file://) 검사가 막히면 그냥 둠) */
  function checkFlat(img) {
    try {
      const c = document.createElement("canvas"); c.width = c.height = 24;
      const g = c.getContext("2d", { willReadFrequently: true });
      g.drawImage(img, 0, 0, 24, 24);
      const px = [[0, 0], [23, 0], [0, 23], [23, 23]].map(([x, y]) => g.getImageData(x, y, 1, 1).data);
      const flat = px.every(d => d[3] > 250 && d[0] > 235 && d[1] > 235 && d[2] > 235);
      img.classList.toggle("flat", flat);
    } catch (e) { /* 검사 못 함 */ }
  }

  /* ========== 별의 종류 ==========
     data.js 의 STAR_TYPES: [{ name: 이름, color: 색, desc: 설명 }, …]
     선원의 star 에 별 종류 이름을 적으면 이름 옆·카드에 표가 붙음. 선원 프로필 만들기에서 바꾸면 setStarTypes 로 갱신 */
  let typeList = typeof STAR_TYPES !== "undefined" && Array.isArray(STAR_TYPES) ? STAR_TYPES : [];
  const setStarTypes = list => { typeList = list || []; };
  // 키워드: ["키워드", …] (예전 [키워드, 설명] 꼴도 받아 줌)
  const tagsOf = p => (p && Array.isArray(p.tags) ? p.tags : [])
    .map(t => String(Array.isArray(t) ? t[0] ?? "" : t ?? "").trim()).filter(Boolean);
  const starTypeOf = p => (p && p.star) ? (typeList.find(r => r.name === p.star) || { name: p.star, color: "#123A5C", desc: "" }) : null;
  // 배경색에 맞는 글자색 (밝은 색이면 남색, 어두운 색이면 흰색)
  function inkOn(hex) {
    const m = /^#?([0-9a-f]{6})$/i.exec(hex || "");
    if (!m) return "#FFFFFF";
    const n = parseInt(m[1], 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    return (r * 299 + g * 587 + b * 114) / 1000 > 150 ? "#123A5C" : "#FFFFFF";
  }
  function typeBadge(t, cls) {
    const b = el("span", cls, t.name);
    b.style.setProperty("--rc", t.color || "#123A5C");
    b.style.setProperty("--rt", inkOn(t.color || "#123A5C"));
    return b;
  }

  /* ========== 설명 말풍선 ==========
     data-tip(설명)·data-tip-title(제목)이 붙은 것 위에 마우스를 올리거나 키보드로 고르면 위에 설명이 뜸 */
  const Tip = (() => {
    let box = null, cur = null;
    function ensure() {
      if (box) return box;
      box = el("div", "tip");
      box.setAttribute("role", "tooltip");
      box.id = "crew-tip";
      document.body.append(box);
      return box;
    }
    function show(t) {
      if (!t.dataset.tip) return;
      const b = ensure();
      cur = t;
      b.replaceChildren();
      if (t.dataset.tipTitle) b.append(el("b", null, t.dataset.tipTitle));
      b.append(document.createTextNode(t.dataset.tip));
      t.setAttribute("aria-describedby", "crew-tip");
      b.classList.add("on");
      const r = t.getBoundingClientRect(), w = b.offsetWidth, h = b.offsetHeight;
      const below = r.top - h - 12 < 8;
      const x = Math.min(innerWidth - w - 8, Math.max(8, r.left + r.width / 2 - w / 2));
      b.style.left = x + "px";
      b.style.top = (below ? r.bottom + 10 : r.top - h - 10) + "px";
      b.style.setProperty("--ax", (r.left + r.width / 2 - x) + "px");
      b.classList.toggle("below", below);
    }
    function hide(t) {
      if (t && t !== cur) return;
      if (cur) cur.removeAttribute("aria-describedby");
      cur = null;
      if (box) box.classList.remove("on");
    }
    // 한 화면 안의 모든 [data-tip] 에 대해
    function watch(root) {
      root.addEventListener("pointerover", e => { const t = e.target.closest("[data-tip]"); if (t && t !== cur) show(t); });
      root.addEventListener("pointerout", e => { const t = e.target.closest("[data-tip]"); if (t && !t.contains(e.relatedTarget)) hide(t); });
      root.addEventListener("focusin", e => { const t = e.target.closest("[data-tip]"); if (t) show(t); });
      root.addEventListener("focusout", e => { const t = e.target.closest("[data-tip]"); if (t) hide(t); });
      // 터치: 눌러서 보기 / 다시 누르면 닫기
      root.addEventListener("click", e => {
        const t = e.target.closest("[data-tip]");
        if (!t) return;
        e.stopPropagation();
        if (cur === t && box.classList.contains("on")) hide(); else show(t);
      });
      root.addEventListener("keydown", e => { if (e.key === "Escape" && cur) { hide(); } });
      root.addEventListener("scroll", () => hide(), true);
    }
    return { watch, hide };
  })();

  /* 카드·목록용 얼굴 (사진이 없으면 스탠딩 일러스트 윗부분, 그것도 없으면 이름 첫 글자) */
  function face(p, i, resolve = s => s) {
    const box = el("span", "face");
    box.style.setProperty("--fill", p.color || "var(--mist)");
    if (i != null) {
      const st = starTypeOf(p);
      if (st) { const b = typeBadge(st, "star-type"); b.prepend(el("i", null, "✦")); box.append(b); }
    }
    const ini = el("span", "initial", initial(p.name));
    const src = p.img || p.stand;
    if (src) {
      const img = el("img");
      img.alt = "";
      if (!p.img) img.classList.add("from-stand");
      img.onerror = () => img.replaceWith(ini);
      img.src = resolve(src);
      box.append(img);
    } else box.append(ini);
    return box;
  }

  /* ========== 별자리 ==========
     sky: { stars: [[x, y, 크기 1~3], …]  (x·y 는 -100~100, 가운데가 캐릭터),
            links: [[별 번호, 별 번호], …]  (선으로 이을 별),
            spin: 한 바퀴 도는 데 걸리는 초 (0 이면 멈춤), dir: 1 시계 / -1 반시계,
            color: 별 색, lines: 선 보이기, moons: 궤도를 도는 작은 별 개수 }
     sky 가 없으면 이름으로 그 선원만의 별자리를 자동으로 만듦 (이름이 같으면 늘 같은 모양) */
  const SKY_BASE = { spin: 120, dir: 1, color: "#4FAEF5", lines: true, moons: 2 };
  function seeded(str) {
    let h = 2166136261;
    for (const ch of String(str)) h = Math.imul(h ^ ch.codePointAt(0), 16777619);
    return () => {
      h = Math.imul(h ^ (h >>> 15), 2246822507);
      h = Math.imul(h ^ (h >>> 13), 3266489909);
      h ^= h >>> 16;
      return (h >>> 0) / 4294967296;
    };
  }
  function autoSky(name) {
    const r = seeded(name || "?");
    const n = 5 + Math.floor(r() * 3);   // 별 5~7개
    const stars = [];
    let a = r() * Math.PI * 2;
    for (let i = 0; i < n; i++) {
      a += (Math.PI * 2 / n) * (.55 + r() * .7);
      const d = 52 + r() * 44;
      stars.push([Math.round(Math.cos(a) * d), Math.round(Math.sin(a) * d), 1 + Math.floor(r() * 3)]);
    }
    const links = [];
    for (let i = 0; i < n - 1; i++) links.push([i, i + 1]);
    if (n > 5) links.push([n - 1, 1 + Math.floor(r() * (n - 3))]);   // 곁가지 하나
    return { ...SKY_BASE, stars, links };
  }
  const skyOf = p => p.sky ? { ...SKY_BASE, ...p.sky, stars: p.sky.stars || [], links: p.sky.links || [] } : autoSky(p.name);

  /* ========== 대사 목소리 (글자가 나올 때마다 나는 소리) ==========
     선원의 voice: null 이면 기본 목소리
     { pitch: 높이 Hz, range: 흔들림 Hz(글자마다 무작위로 더해짐), wave: "sine"|"triangle"|"square"|"sawtooth",
       len: 한 소리 길이 ms, vol: 크기 0~100, every: 몇 글자마다 소리(1~4, 0이면 소리 없음), speed: 한 글자 ms,
       src: 소리 파일 (예: "sound/목소리.wav") — 넣으면 높이·모양·길이 대신 이 파일을 재생, 흔들림은 재생 빠르기를 살짝 바꿈 } */
  const VOICE_BASE = { pitch: 1250, range: 260, wave: "triangle", len: 30, vol: 50, every: 2, speed: 34, src: "" };
  const WAVES = ["sine", "triangle", "square", "sawtooth"];
  const clampN = (v, lo, hi, d) => { v = Math.round(+v); return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d; };
  const voiceOf = p => {
    const v = (p && p.voice) || {}, B = VOICE_BASE;
    return {
      pitch: clampN(v.pitch, 80, 3000, B.pitch), range: clampN(v.range, 0, 1500, B.range),
      wave: WAVES.includes(v.wave) ? v.wave : B.wave, len: clampN(v.len, 10, 200, B.len),
      vol: clampN(v.vol, 0, 100, B.vol), every: clampN(v.every, 0, 4, B.every), speed: clampN(v.speed, 10, 150, B.speed),
      src: String(v.src || "").trim()
    };
  };

  /* 소리 파일: 한 번 불러와 두고 계속 씀 (주소 → { buf } / { fail } / 불러오는 중 Promise) */
  const voiceBufs = new Map();
  function loadVoice(ctx, url) {
    if (!url || voiceBufs.has(url)) return voiceBufs.get(url);
    const p = fetch(url).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
      .then(a => new Promise((ok, no) => ctx.decodeAudioData(a, ok, no)))
      .then(buf => { voiceBufs.set(url, { buf }); }, () => { voiceBufs.set(url, { fail: true }); });
    voiceBufs.set(url, p);
    return p;
  }
  // 파일을 바로 연(file://) 경우처럼 불러오기가 막히면 <audio> 로 재생
  function playEl(url, v) {
    const a = new Audio(url);
    a.volume = Math.min(1, v.vol / 100 * .6);
    a.playbackRate = 1 + (Math.random() - .5) * v.range / 1000;
    a.play().catch(() => {});
  }

  // 소리 한 번: ctx(AudioContext) 의 out 으로. 사이트(sound.js)와 만들기 도구가 같이 씀
  // url: 소리 파일 주소 (안 주면 voice.src 그대로)
  function blip(ctx, out, voice, url) {
    const v = voiceOf({ voice }), t = ctx.currentTime, dur = v.len / 1000;
    if (v.src) {
      const u = url || v.src, got = voiceBufs.get(u);
      if (!got || got instanceof Promise) { loadVoice(ctx, u); return; }   // 불러오는 동안은 조용히
      if (got.fail) { playEl(u, v); return; }
      const s = ctx.createBufferSource(), g = ctx.createGain();
      s.buffer = got.buf;
      s.playbackRate.value = 1 + (Math.random() - .5) * v.range / 1000;   // 흔들림: 0~1000 → 빠르기 ±50%
      g.gain.value = v.vol / 50;   // 50 = 파일 원래 크기
      s.connect(g); g.connect(out); s.start(t);
      return;
    }
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = v.wave; o.frequency.value = v.pitch + Math.random() * v.range;
    // 네모·톱니파는 같은 크기라도 훨씬 크게 들려서 줄여 줌
    const peak = v.vol / 1000 * (v.wave === "square" || v.wave === "sawtooth" ? .45 : 1);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(Math.max(.0002, peak), t + Math.min(.008, dur / 3));
    g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(g); g.connect(out);
    o.start(t); o.stop(t + dur + .02);
  }

  const NS = "http://www.w3.org/2000/svg";
  const svgEl = (tag, attrs = {}) => {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    return e;
  };
  /* 네 꼭짓점 별 (시작 화면의 별과 같은 모양) */
  function starPath(x, y, s) {
    const R = 2.4 + (s || 2) * 1.7, r = R * .26;
    return `M${x} ${y - R}L${x + r} ${y - r}L${x + R} ${y}L${x + r} ${y + r}L${x} ${y + R}L${x - r} ${y + r}L${x - R} ${y}L${x - r} ${y - r}Z`;
  }
  /* g 안에 별자리(선 + 별)를 그림. 편집기에서도 씀 */
  function drawSky(g, sky, { twinkle = true } = {}) {
    g.replaceChildren();
    if (sky.lines !== false) sky.links.forEach(([a, b]) => {
      const A = sky.stars[a], B = sky.stars[b];
      if (A && B) g.append(svgEl("line", { class: "ln", x1: A[0], y1: A[1], x2: B[0], y2: B[1] }));
    });
    sky.stars.forEach(([x, y, s], i) => {
      const st = svgEl("path", { class: "st", d: starPath(x, y, s) });
      st.dataset.i = i;
      if (twinkle) st.style.animationDelay = (-((i * 1.37) % 3.2)).toFixed(2) + "s";
      else st.style.animation = "none";
      g.append(st);
    });
  }

  /* 일러스트가 아직 없을 때 나오는 실루엣 */
  function silhouette(p) {
    const wrap = el("div", "pf-ghost");
    wrap.innerHTML = `<svg viewBox="0 0 400 520" aria-hidden="true">
      <circle cx="200" cy="170" r="92"/>
      <path d="M28 520 C34 372 108 296 200 296 C292 296 366 372 372 520 Z"/></svg>`;
    wrap.append(el("span", "pf-ghost-ini", initial(p.name)), el("small", null, "스탠딩 일러스트 준비 중"));
    return wrap;
  }

  /* root 안에 프로필 화면을 만들고, show() 로 선원을 바꿔 보여 줌.
     opts: sfx(이름), onBack(), onNav(-1|1), onMap(구역), resolve(경로→주소), preview(true면 꾸미기용: 자동 재생만) */
  function create(root, opts = {}) {
    const sfx = opts.sfx || (() => {});
    const resolve = opts.resolve || (s => s);
    root.classList.add("pf");
    root.replaceChildren();

    const bg = el("div", "pf-bg");
    const halo = el("div", "pf-halo");
    const big = el("p", "pf-bigname");
    // 별자리: 별·선은 한 방향으로, 궤도 위 작은 별들은 반대 방향으로 공전
    const sky = el("div", "pf-sky");
    const skyStars = svgEl("svg", { class: "pf-sky-stars", viewBox: "-110 -110 220 220", "aria-hidden": "true" });
    const skyG = svgEl("g");
    skyStars.append(skyG);
    const skyMoons = svgEl("svg", { class: "pf-sky-moons", viewBox: "-110 -110 220 220", "aria-hidden": "true" });
    sky.append(skyMoons, skyStars);
    bg.append(halo, sky, big);
    const art = el("div", "pf-art");

    // 확대 버튼: 카드 일러스트 ↔ 스탠딩 일러스트
    const ICON_OPEN = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>`;
    const ICON_CLOSE = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/></svg>`;
    const zoom = el("button", "pf-zoom");
    zoom.type = "button";

    // 위쪽 막대: 목록으로 · 이전/다음
    const top = el("div", "pf-top");
    const back = el("button", "pf-back", "◀ 선원 목록");
    back.type = "button";
    const nav = el("div", "pf-nav");
    const prev = el("button", "pf-prev"), next = el("button", "pf-next");
    prev.type = next.type = "button";
    const count = el("span", "pf-count");
    nav.append(prev, count, next);
    top.append(back, nav);

    // 오른쪽 정보판
    const side = el("section", "pf-side");
    const info = el("div", "pf-info");
    const head = el("div", "pf-head");
    const noRow = el("p", "pf-no");
    const name = el("h2", "pf-name");
    const en = el("p", "pf-en");
    const kws = el("ul", "pf-kws");   // 키워드: 위에 마우스를 올리면 설명
    kws.setAttribute("aria-label", "키워드");
    head.append(noRow, name, en, kws, el("div", "pf-rule"));
    const tabs = el("div", "pf-tabs");
    tabs.setAttribute("role", "tablist");
    const tabProf = el("button", null, "프로필"), tabLines = el("button");
    [tabProf, tabLines].forEach(t => { t.type = "button"; t.setAttribute("role", "tab"); tabs.append(t); });
    const body = el("div", "pf-body");
    info.append(head, tabs, body);
    side.append(el("div", "pf-side-bg"), el("div", "pf-side-edge"), info);

    // 대사창
    const talk = el("div", "pf-talk");
    talk.tabIndex = 0;
    talk.setAttribute("role", "button");
    talk.setAttribute("aria-label", "다음 대사");
    const talkName = el("span", "pf-talk-name");
    const talkText = el("p", "pf-talk-text");
    talkText.setAttribute("aria-live", "polite");
    const talkNext = el("span", "pf-talk-next", "▼");
    talk.append(talkName, talkText, talkNext);

    root.append(bg, art, zoom, side, talk, top);
    Tip.watch(root);

    let person = null, idx = 0, lines = [], at = -1, timer = null, full = "", shown = 0, tab = "profile", startTimer = null;
    let view = "card";   // "card" 카드 일러스트 / "stand" 스탠딩 일러스트

    /* ----- 별자리 그리기 ----- */
    function renderSky(p) {
      const s = skyOf(p);
      sky.style.setProperty("--sky-c", s.color || SKY_BASE.color);
      sky.style.setProperty("--spin", Math.max(1, +s.spin || 0) + "s");
      sky.style.setProperty("--dir", s.dir < 0 ? "reverse" : "normal");
      sky.style.setProperty("--dir-back", s.dir < 0 ? "normal" : "reverse");
      sky.classList.toggle("still", !(+s.spin > 0));
      drawSky(skyG, s);
      skyMoons.replaceChildren(svgEl("circle", { class: "orbit", r: 104 }));
      const m = Math.max(0, Math.min(8, Math.round(+s.moons || 0)));
      for (let k = 0; k < m; k++) {
        const a = (k / m) * Math.PI * 2 - Math.PI / 2;
        skyMoons.append(svgEl("circle", { class: "moon", cx: (Math.cos(a) * 104).toFixed(1), cy: (Math.sin(a) * 104).toFixed(1), r: 2.6 }));
      }
    }

    /* ----- 일러스트: 카드 액자 / 스탠딩 ----- */
    const hasStand = p => !!(p.stand && p.stand !== p.img);
    function renderArt(p, i, force) {
      const mode = hasStand(p) ? view : "card";
      const key = [mode, p.img ? resolve(p.img) : "", p.stand ? resolve(p.stand) : "", p.name || "", i].join("|");
      zoom.hidden = !hasStand(p);
      const toStand = mode === "card";
      zoom.innerHTML = toStand ? ICON_OPEN : ICON_CLOSE;
      zoom.title = toStand ? "스탠딩 일러스트 보기" : "카드 일러스트로 돌아가기";
      zoom.setAttribute("aria-label", zoom.title);
      zoom.setAttribute("aria-pressed", !toStand);
      if (art.dataset.key === key && !force) return;
      art.dataset.key = key;
      art.replaceChildren();
      // 처음엔 카드에 쓰는 그림(img)을 그대로 크게, 확대하면 스탠딩 일러스트(stand)
      const src = mode === "stand" ? p.stand : (p.img || p.stand);
      if (!src) { art.append(silhouette(p)); return; }
      const img = el("img");
      img.alt = `${p.name || "선원"} ${mode === "stand" ? "스탠딩" : "카드"} 일러스트`;
      img.onload = () => checkFlat(img);
      img.onerror = () => img.replaceWith(silhouette(p));
      img.src = resolve(src);
      art.append(img);
    }
    function setView(v, byUser) {
      if (!person || v === view) return;
      view = v;
      root.style.setProperty("--from", 0);   // 확대/되돌리기는 제자리에서 바뀜
      if (byUser) sfx(v === "stand" ? "open" : "back");
      renderArt(person, idx, true);
    }
    zoom.addEventListener("click", e => { e.stopPropagation(); setView(view === "card" ? "stand" : "card", true); });

    /* ----- 대사 한 글자씩 ----- */
    function stopTyping() { clearInterval(timer); timer = null; talk.classList.remove("typing"); }
    function play(i) {
      if (!lines.length) return;
      at = (i + lines.length) % lines.length;
      const l = lines[at];
      talkName.replaceChildren(document.createTextNode(person.name || ""));
      if (l.title) talkName.append(el("small", null, l.title));
      full = l.text; shown = 0;
      stopTyping();
      talk.hidden = false;
      markLine();
      if (calm()) { talkText.textContent = full; return; }
      talk.classList.add("typing");
      talkText.textContent = "";
      const voice = voiceOf(person);
      let said = 0;   // 소리 낸 자리 세기 (빈칸은 안 셈)
      timer = setInterval(() => {
        shown++;
        talkText.textContent = full.slice(0, shown);
        const ch = full[shown - 1];
        if (ch && ch.trim()) { if (voice.every && said % voice.every === 0) sfx("talk", voice); said++; }
        if (shown >= full.length) stopTyping();
      }, voice.speed);
    }
    function advance() {
      if (!lines.length) return;
      if (timer) { stopTyping(); talkText.textContent = full; return; }   // 치는 중이면 바로 끝까지
      sfx("select");
      play(at + 1);
    }
    talk.addEventListener("click", e => { e.stopPropagation(); advance(); });
    talk.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopPropagation(); advance(); } });

    /* ----- 오른쪽 탭 ----- */
    function markLine() {
      body.querySelectorAll(".pf-lines button").forEach((b, i) => b.setAttribute("aria-current", i === at));
    }
    function renderBody(anim = true) {
      tabProf.setAttribute("aria-selected", tab === "profile");
      tabLines.setAttribute("aria-selected", tab === "lines");
      const scroll = body.scrollTop;
      body.replaceChildren();
      if (anim) { body.classList.remove("in"); void body.offsetWidth; body.classList.add("in"); }
      if (tab === "profile") {
        const d = el("p", "pf-desc");
        if (person.desc && person.desc.trim()) d.textContent = person.desc;
        else { d.textContent = "소개가 아직 비어 있어요."; d.classList.add("empty"); }
        body.append(d);
        const facts = (person.facts || []).filter(([k, v]) => String(k).trim() || String(v).trim());
        if (facts.length) {
          const dl = el("dl", "pf-facts");
          facts.forEach(([k, v]) => {
            const box = el("div", "pf-fact");
            box.append(el("dt", null, k), el("dd", null, String(v).trim() || "—"));
            dl.append(box);
          });
          body.append(dl);
        }
        if (person.area) {
          const go = el("button", "pf-map");
          go.type = "button";
          go.append(el("small", null, "주로 머무는 구역"), el("span", null, person.area), el("b", null, "지도에서 보기 ▶"));
          go.onclick = e => { e.stopPropagation(); if (opts.onMap) opts.onMap(person.area); };
          body.append(go);
        }
      } else {
        if (!lines.length) { body.append(el("p", "pf-desc empty", "아직 대사가 없어요.")); return; }
        const ul = el("ul", "pf-lines");
        lines.forEach((l, i) => {
          const li = el("li"), b = el("button");
          b.type = "button";
          b.append(el("small", null, l.title || `대사 ${i + 1}`), el("span", null, l.text));
          b.onclick = e => { e.stopPropagation(); sfx("select"); play(i); };
          li.append(b); ul.append(li);
        });
        body.append(ul);
        markLine();
      }
      if (!anim) body.scrollTop = scroll;
    }
    [tabProf, tabLines].forEach(t => t.addEventListener("click", e => {
      e.stopPropagation();
      const want = t === tabProf ? "profile" : "lines";
      if (want === tab) return;
      sfx("select"); tab = want; renderBody();
    }));

    back.onclick = e => { e.stopPropagation(); if (opts.onBack) opts.onBack(); };
    prev.onclick = e => { e.stopPropagation(); if (opts.onNav) opts.onNav(-1); };
    next.onclick = e => { e.stopPropagation(); if (opts.onNav) opts.onNav(1); };

    /* ----- 선원 바꾸기 -----
       p: 선원, i: 번호(0부터), ctx: { total, prevName, nextName, dir(-1|1, 넘긴 방향), keepTab } */
    function show(p, i, ctx = {}) {
      person = p;
      lines = linesOf(p);
      const vo = voiceOf(p);
      if (vo.src) sfx("talk-load", vo);   // 목소리 파일 미리 불러 두기 (첫 글자부터 들리게)
      at = -1;
      clearTimeout(startTimer);
      stopTyping();
      if (!ctx.keepTab || (tab === "lines" && !lines.length)) tab = "profile";
      root.style.setProperty("--c", p.color || "var(--sky)");
      root.style.setProperty("--from", ctx.dir || 1);
      tabLines.textContent = lines.length ? `대사 ${lines.length}` : "대사";

      big.textContent = (p.en || p.name || "").toUpperCase();
      Tip.hide();
      noRow.replaceChildren();
      const st = starTypeOf(p);
      if (st) {
        const sb = typeBadge(st, "pf-startype");
        sb.prepend(el("i", null, "✦"));
        if (st.desc) { sb.tabIndex = 0; sb.dataset.tip = st.desc; sb.dataset.tipTitle = "별의 종류 · " + st.name; }
        noRow.append(sb);
      }
      if (p.role) noRow.append(el("span", "pf-role", p.role));
      name.textContent = p.name || "(이름)";
      en.textContent = p.en || "";
      en.hidden = !p.en;
      // 키워드: ["키워드", …]
      const tags = tagsOf(p);
      kws.replaceChildren(...tags.map(k => { const li = el("li"); li.append(el("span", "pf-kw", k)); return li; }));
      kws.hidden = !tags.length;

      const total = ctx.total || 1;
      count.textContent = `${pad(i + 1)} / ${pad(total)}`;
      prev.textContent = "◀ " + (ctx.prevName || "");
      next.textContent = (ctx.nextName || "") + " ▶";
      nav.hidden = total < 2;

      // 일러스트 (처음 열 땐 카드 일러스트. 바뀐 경우에만 새로 그려서 깜빡임 없게)
      idx = i;
      if (ctx.fresh) view = "card";
      renderArt(p, i, !!(ctx.dir || ctx.fresh));
      renderSky(p);

      talk.hidden = !lines.length;
      talkText.textContent = "";
      talkName.textContent = p.name || "";
      renderBody(!!(ctx.dir || ctx.fresh));

      if (ctx.dir || ctx.fresh) {
        root.classList.remove("in"); void root.offsetWidth; root.classList.add("in");
      }
      // 첫 대사는 일러스트가 들어온 뒤 자동으로
      if (lines.length) {
        if (ctx.fresh || ctx.dir) startTimer = setTimeout(() => play(0), calm() ? 0 : 420);
        else { at = 0; talkName.replaceChildren(document.createTextNode(p.name || "")); if (lines[0].title) talkName.append(el("small", null, lines[0].title)); talkText.textContent = lines[0].text; markLine(); }
      }
    }

    function stop() { clearTimeout(startTimer); stopTyping(); Tip.hide(); }
    return {
      show, advance, stop,
      focus: () => back.focus(),
      play: i => { clearTimeout(startTimer); play(i); },            // i번째 대사 바로 재생
      setTab: t => { if (t !== tab) { tab = t; renderBody(); } },   // "profile" | "lines"
      setView: v => setView(v),                                      // "card" | "stand"
      get lines() { return lines; }
    };
  }

  return { create, face, initial, pad, linesOf, autoSky, skyOf, drawSky, starPath, SKY_BASE, setStarTypes, starTypeOf, tagsOf, inkOn,
           VOICE_BASE, voiceOf, blip, loadVoice };
})();
