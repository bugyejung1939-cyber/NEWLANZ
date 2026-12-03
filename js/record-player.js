/* ========== 레코드판 음악 플레이어 ==========
   사이트(오른쪽 위 작은 레코드판 → 누르면 플레이어가 펼쳐짐)와
   선원 프로필 만들기의 음악 미리보기에서 같이 씁니다.
   곡 목록은 data.js 의 MUSIC: [{ title, artist, src, cover, disc, label, style, rpm }, …] */
const RecordPlayer = (() => {
  const BASE = { title: "", artist: "", src: "", cover: "", disc: "#16182A", label: "#FFD98A", style: "label", rpm: 33 };
  const hex = v => /^#[0-9a-f]{6}$/i.test(v || "");
  const norm = t => ({
    title: String(t.title || ""), artist: String(t.artist || ""), src: String(t.src || ""), cover: String(t.cover || ""),
    disc: hex(t.disc) ? t.disc.toUpperCase() : BASE.disc, label: hex(t.label) ? t.label.toUpperCase() : BASE.label,
    style: t.style === "picture" ? "picture" : "label", rpm: +t.rpm === 45 ? 45 : 33
  });
  const list = v => (Array.isArray(v) ? v : []).map(norm);

  const el = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  };
  const time = s => !isFinite(s) ? "0:00" : `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
  // 바탕색이 밝으면 글자를 어둡게
  const inkOn = c => {
    const n = parseInt((c || "#000000").slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    return (r * 299 + g * 587 + b * 114) / 1000 > 150 ? "#123A5C" : "#FFFFFF";
  };

  /* 레코드판 한 장: 홈(결) + 가운데 라벨(그림 또는 색) + 가운데 구멍
     style "label": 그림이 가운데 동그란 라벨에 / "picture": 그림이 판 전체에 (픽처 디스크) */
  function disc(t, resolve = s => s, cls = "") {
    const d = el("span", "rp-disc " + cls);
    d.style.setProperty("--disc", t.disc);
    d.style.setProperty("--label", t.label);
    d.style.setProperty("--label-ink", inkOn(t.label));
    d.style.setProperty("--spin", (60 / t.rpm).toFixed(2) + "s");
    const cover = t.cover ? resolve(t.cover) : "";
    if (cover && t.style === "picture") {
      const img = el("img", "rp-pic"); img.alt = ""; img.src = cover;
      img.onerror = () => img.remove();
      d.append(img);
    }
    d.append(el("span", "rp-grooves"), el("span", "rp-shine"));
    const label = el("span", "rp-label");
    if (cover && t.style === "label") {
      const img = el("img"); img.alt = ""; img.src = cover;
      img.onerror = () => { img.remove(); label.append(el("span", "rp-label-text", t.title || "♪")); };
      label.append(img);
    } else if (cover && t.style === "picture") label.classList.add("ghost");   // 판 전체 그림: 라벨 없이 가운데 작은 고리만
    else label.append(el("span", "rp-label-text", t.title || "♪"));
    d.append(label, el("span", "rp-hole"));
    return d;
  }

  /* root: 플레이어를 넣을 상자
     opts.audio: 소리를 낼 <audio>
     opts.tracks: 곡 목록, opts.resolve: 그림·음악 경로 바꾸기 (툴에서 고른 파일 미리보기)
     opts.inline: true 면 늘 펼친 채 (툴 미리보기), 아니면 작은 레코드판 → 누르면 펼침
     opts.play / opts.pause: 재생·멈춤을 대신 할 함수 (사이트는 배경음악이 서서히 커지고 작아짐)
     opts.sfx: 효과음 */
  function create(root, opts = {}) {
    const audio = opts.audio;
    const resolve = opts.resolve || (s => s);
    const sfx = opts.sfx || (() => {});
    let tracks = list(opts.tracks), at = 0, stopping = false;

    root.classList.add("rp");
    root.classList.toggle("rp-inline", !!opts.inline);

    const mini = el("button", "rp-mini"); mini.type = "button";
    mini.setAttribute("aria-expanded", "false");
    const miniDisc = el("span", "rp-mini-disc");
    mini.append(miniDisc);

    const panel = el("div", "rp-panel");
    panel.setAttribute("role", "group"); panel.setAttribute("aria-label", "음악 플레이어");
    const close = el("button", "rp-close", "✕"); close.type = "button"; close.setAttribute("aria-label", "플레이어 닫기");
    const deck = el("div", "rp-deck");
    const platter = el("div", "rp-platter");
    const arm = el("span", "rp-arm"); arm.setAttribute("aria-hidden", "true");
    arm.append(el("span", "rp-arm-base"), el("span", "rp-arm-bar"), el("span", "rp-arm-head"));
    deck.append(platter, arm);

    const info = el("div", "rp-info");
    const kicker = el("p", "rp-kicker", "NOW PLAYING");
    const title = el("p", "rp-title"), artist = el("p", "rp-artist");
    info.append(kicker, title, artist);

    const seek = el("div", "rp-seek");
    const cur = el("span", "rp-time", "0:00"), dur = el("span", "rp-time", "0:00");
    const bar = el("input", "rp-bar"); bar.type = "range"; bar.min = 0; bar.max = 1000; bar.value = 0; bar.step = 1;
    bar.setAttribute("aria-label", "재생 위치");
    seek.append(cur, bar, dur);

    const ctrl = el("div", "rp-ctrl");
    const prev = el("button", "rp-btn", "⏮"); prev.type = "button"; prev.setAttribute("aria-label", "이전 곡");
    const play = el("button", "rp-btn rp-play"); play.type = "button";
    const next = el("button", "rp-btn", "⏭"); next.type = "button"; next.setAttribute("aria-label", "다음 곡");
    ctrl.append(prev, play, next);

    const ol = el("ol", "rp-list");
    panel.append(close, deck, info, seek, ctrl, ol);
    root.replaceChildren(mini, panel);

    const playing = () => !!audio && !audio.paused && !stopping;
    function paint() {
      const on = playing();
      root.classList.toggle("playing", on);
      play.textContent = on ? "❚❚" : "▶";
      play.setAttribute("aria-label", on ? "멈춤" : "재생");
      const t = tracks[at];
      mini.setAttribute("aria-label", t ? `음악 플레이어 — ${t.title || "제목 없음"}${on ? " (재생 중)" : ""}` : "음악 플레이어");
      mini.title = t ? (t.title || "제목 없음") + (t.artist ? " · " + t.artist : "") : "";
      ol.querySelectorAll("li").forEach((li, i) => li.classList.toggle("on", i === at));
      ol.querySelectorAll("button").forEach((b, i) => b.setAttribute("aria-current", i === at));
    }
    function renderTrack() {
      const t = tracks[at];
      root.hidden = !tracks.length && !opts.inline;
      if (!t) {
        platter.replaceChildren(disc(norm({}), resolve));
        miniDisc.replaceChildren(disc(norm({}), resolve, "small"));
        title.textContent = "곡이 없어요"; artist.textContent = "";
        return paint();
      }
      platter.replaceChildren(disc(t, resolve));
      miniDisc.replaceChildren(disc(t, resolve, "small"));
      title.textContent = t.title || "제목 없음";
      artist.textContent = t.artist || "";
      artist.hidden = !t.artist;
      const many = tracks.length > 1;
      prev.disabled = next.disabled = !many;
      ol.hidden = !many;
      ol.replaceChildren(...tracks.map((tr, i) => {
        const li = el("li"), b = el("button"); b.type = "button";
        b.append(disc(tr, resolve, "tiny"), el("span", "rp-li-title", tr.title || "제목 없음"));
        if (tr.artist) b.append(el("small", null, tr.artist));
        b.onclick = () => { sfx("select"); select(i, true); };
        li.append(b);
        return li;
      }));
      paint();
    }
    // 곡 바꾸기 (autoplay: 바로 재생)
    function select(i, autoplay) {
      if (!tracks.length) { at = 0; renderTrack(); return; }
      at = (i + tracks.length) % tracks.length;
      const t = tracks[at];
      if (audio) {
        const want = autoplay ?? playing();
        const src = t.src ? resolve(t.src) : "";
        const now = audio.getAttribute("src") || "";
        if (src !== now) {
          if (src) audio.src = src; else audio.removeAttribute("src");
          bar.value = 0; cur.textContent = "0:00"; dur.textContent = "0:00";
        }
        audio.loop = tracks.length <= 1;
        if (want && src && (src !== now || audio.paused || stopping)) doPlay();
      }
      renderTrack();
    }
    function doPlay() {
      stopping = false;
      if (opts.play) opts.play(); else audio.play().catch(() => {});
      paint();
    }
    function doPause() {
      stopping = true;   // 서서히 작아지는 동안에도 바로 멈춘 모양으로
      if (opts.pause) opts.pause(); else audio.pause();
      paint();
    }

    play.onclick = () => { sfx("select"); playing() ? doPause() : doPlay(); };
    prev.onclick = () => { sfx("swap"); select(at - 1, playing() || undefined); };
    next.onclick = () => { sfx("swap"); select(at + 1, playing() || undefined); };
    // 판을 눌러도 재생/멈춤
    platter.onclick = () => play.click();

    if (audio) {
      audio.addEventListener("play", () => { stopping = false; paint(); });
      audio.addEventListener("pause", () => { stopping = false; paint(); });
      audio.addEventListener("loadedmetadata", () => { dur.textContent = time(audio.duration); });
      audio.addEventListener("timeupdate", () => {
        if (seeking) return;
        cur.textContent = time(audio.currentTime);
        bar.value = audio.duration ? Math.round(audio.currentTime / audio.duration * 1000) : 0;
        bar.style.setProperty("--p", bar.value / 10 + "%");
      });
      audio.addEventListener("ended", () => { if (tracks.length > 1) select(at + 1, true); });
      audio.addEventListener("error", () => {
        const t = tracks[at];
        if (t && t.src) { artist.hidden = false; artist.textContent = `"${t.src}" 파일을 찾을 수 없어요`; }
      });
    }
    let seeking = false;
    bar.addEventListener("input", () => {
      seeking = true;
      bar.style.setProperty("--p", bar.value / 10 + "%");
      if (audio && audio.duration) cur.textContent = time(bar.value / 1000 * audio.duration);
    });
    bar.addEventListener("change", () => {
      if (audio && audio.duration) audio.currentTime = bar.value / 1000 * audio.duration;
      seeking = false;
    });

    /* 펼치기·접기 (사이트) */
    const isOpen = () => root.classList.contains("open");
    function open() {
      if (opts.inline || isOpen()) return;
      root.classList.add("open"); mini.setAttribute("aria-expanded", "true");
      sfx("open");
      play.focus({ preventScroll: true });
    }
    function shut(focusBack) {
      if (opts.inline || !isOpen()) return;
      root.classList.remove("open"); mini.setAttribute("aria-expanded", "false");
      sfx("back");
      if (focusBack) mini.focus();
    }
    mini.onclick = () => isOpen() ? shut() : open();
    close.onclick = () => shut(true);
    if (!opts.inline) {
      document.addEventListener("pointerdown", e => { if (isOpen() && !root.contains(e.target)) shut(); }, true);
      root.addEventListener("keydown", e => { if (e.key === "Escape" && isOpen()) { e.stopPropagation(); shut(true); } });
    }

    select(0, false);

    return {
      // 곡 목록 바꾸기 (같은 곡이 있으면 그 곡을 계속)
      setTracks(next, keepAt = at) {
        const was = tracks[at] && tracks[at].src;
        tracks = list(next);
        let i = tracks.findIndex(t => t.src && t.src === was);
        if (i < 0) i = Math.min(keepAt, Math.max(0, tracks.length - 1));
        select(i, undefined);
      },
      select, open, close: shut, play: doPlay, pause: doPause,
      get index() { return at; }
    };
  }

  return { create, disc, norm, list, BASE };
})();
