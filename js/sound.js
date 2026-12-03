/* ========== 소리 ==========
   채널: 배경음악(BGM) · 환경음(우주 소리) · 효과음. 최종 크기 = 마스터 × 채널.
   설정은 이 브라우저에 저장되어 다음에 열어도 그대로입니다.
   환경음과 효과음은 파일 없이 브라우저에서 바로 만들어 냅니다. */
const Sound = (() => {
  const KEY = "newlands-settings";
  /* 처음 기본값 (0 ~ 100) */
  const DEFAULTS = { master: 80, bgm: 70, amb: 60, sfx: 70,
                     masterOn: true, bgmOn: true, ambOn: true, sfxOn: true, calm: false };
  let s = { ...DEFAULTS };
  try { Object.assign(s, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}

  const BGM_FADE_MS = 3500;   // 탭한 뒤 배경음악이 차오르는 시간
  const AMB_DUCK = 0;         // 배경음악이 나올 때 환경음 크기 비율 (0이면 우주 소리가 사라짐, 1이면 그대로)

  const bgm = document.getElementById("bgm");
  let fade = 0, fadeFrame = 0, duck = 1;
  let ctx = null, sfxGain = null, ambGain = null;

  const level = ch => (s.masterOn ? s.master / 100 : 0) * (s[ch + "On"] ? s[ch] / 100 : 0);
  const applyBgm = () => { bgm.volume = Math.min(1, Math.max(0, fade * level("bgm"))); };
  function applyGains(slow) {
    if (!ctx) return;
    const t = ctx.currentTime;
    sfxGain.gain.setTargetAtTime(level("sfx"), t, .02);
    ambGain.gain.setTargetAtTime(level("amb") * duck, t, slow ? 1.2 : .05);
  }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} };
  const listeners = [];
  function changed() { save(); applyBgm(); applyGains(); listeners.forEach(f => f(s)); }

  /* ----- 오디오 준비 -----
     브라우저는 사용자가 화면을 처음 누르기 전까지 소리를 막아 둡니다.
     그래서 환경음은 미리 준비해 두고, 처음 누르는(또는 키를 치는) 순간 흘러나옵니다. */
  function audio() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      sfxGain = ctx.createGain(); sfxGain.gain.value = 0; sfxGain.connect(ctx.destination);
      ambGain = ctx.createGain(); ambGain.gain.value = 0; ambGain.connect(ctx.destination);
      buildAmbient();
      ctx.addEventListener("statechange", () => { if (ctx.state === "running") applyGains(true); });
    }
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
    return ctx;
  }
  addEventListener("pointerdown", audio, { capture: true });
  addEventListener("keydown", audio, { capture: true });

  /* ----- 환경음: 광활한 우주 -----
     ① 아주 낮게 울리는 두 음(살짝 어긋나 천천히 일렁임)
     ② 멀리서 부는 바람 같은 노이즈 (밝기가 천천히 오르내림)
     ③ 가끔 멀리서 반짝이는 고음 + 메아리 */
  function buildAmbient() {
    const out = ctx.createGain(); out.gain.value = .9; out.connect(ambGain);

    // ① 드론
    const droneF = ctx.createBiquadFilter(); droneF.type = "lowpass"; droneF.frequency.value = 520;
    const drone = ctx.createGain(); drone.gain.value = .16;
    droneF.connect(drone); drone.connect(out);
    [[55, "sine", 1], [55.35, "sine", .9], [82.6, "sine", .45], [110.2, "triangle", .18]].forEach(([f, type, v]) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type; o.frequency.value = f; g.gain.value = v;
      o.connect(g); g.connect(droneF); o.start();
    });
    lfo(.07, .06, drone.gain);   // 숨 쉬듯 커졌다 작아짐

    // ② 바람 (갈색 노이즈)
    const len = ctx.sampleRate * 6, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) { last = (last + .02 * (Math.random() * 2 - 1)) / 1.02; d[i] = last * 3.2; }
    const noise = ctx.createBufferSource(); noise.buffer = buf; noise.loop = true;
    const windF = ctx.createBiquadFilter(); windF.type = "lowpass"; windF.frequency.value = 380; windF.Q.value = 1.4;
    const wind = ctx.createGain(); wind.gain.value = .5;
    noise.connect(windF); windF.connect(wind); wind.connect(out); noise.start();
    lfo(.045, 220, windF.frequency);
    lfo(.031, .18, wind.gain);

    // ③ 반짝이는 고음 + 메아리
    const echo = ctx.createDelay(2); echo.delayTime.value = .48;
    const fb = ctx.createGain(); fb.gain.value = .5;
    const echoF = ctx.createBiquadFilter(); echoF.type = "lowpass"; echoF.frequency.value = 2600;
    echo.connect(echoF); echoF.connect(fb); fb.connect(echo); echoF.connect(out);
    const NOTES = [1046.5, 1174.7, 1318.5, 1568, 1760, 2093, 2349.3];   // 맑게 어울리는 음들
    const twinkle = () => {
      if (ctx.state === "running") {
        const t = ctx.currentTime, f = NOTES[Math.random() * NOTES.length | 0];
        const o = ctx.createOscillator(), g = ctx.createGain(), pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
        o.type = "sine"; o.frequency.value = f;
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(.045, t + .9);
        g.gain.exponentialRampToValueAtTime(.0001, t + 4);
        o.connect(g);
        if (pan) { pan.pan.value = Math.random() * 1.6 - .8; g.connect(pan); pan.connect(out); pan.connect(echo); }
        else { g.connect(out); g.connect(echo); }
        o.start(t); o.stop(t + 4.1);
      }
      setTimeout(twinkle, 1800 + Math.random() * 3800);
    };
    setTimeout(twinkle, 1200);
  }
  // 천천히 흔들리는 값 (속도 Hz, 폭, 대상)
  function lfo(rate, depth, param) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.value = rate; g.gain.value = depth;
    o.connect(g); g.connect(param); o.start();
  }

  /* ----- 배경음악: 환경음 위에 서서히 얹힘 ----- */
  function fadeTo(target, ms, then) {
    cancelAnimationFrame(fadeFrame);
    const from = fade, start = performance.now();
    const step = now => {
      const t = Math.min(1, (now - start) / ms);
      const e = t * t * (3 - 2 * t);
      fade = from + (target - from) * e;
      applyBgm();
      if (t < 1) fadeFrame = requestAnimationFrame(step); else if (then) then();
    };
    fadeFrame = requestAnimationFrame(step);
  }
  function playBgm() {
    if (bgm.paused) { fade = 0; applyBgm(); }
    bgm.play().then(() => fadeTo(1, BGM_FADE_MS)).catch(() => {});
    duck = AMB_DUCK; applyGains(true);
  }
  function stopBgm() {
    fadeTo(0, 800, () => bgm.pause());
    duck = 1; applyGains(true);
  }

  /* ----- 효과음 ----- */
  function tone(freq, at, dur, type = "triangle", vol = .2) {
    const t = ctx.currentTime + at;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + .008);
    g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(g); g.connect(sfxGain);
    o.start(t); o.stop(t + dur + .02);
  }
  const SFX = {
    hover()  { tone(1480, 0, .045, "sine", .09); },                                     // 버튼 위에 올렸을 때
    select() { tone(660, 0, .08, "square", .06); tone(990, .06, .14, "square", .06); },   // 고를 때
    back()   { tone(880, 0, .08, "square", .055); tone(587, .06, .14, "square", .055); }, // 뒤로 / 닫기
    open()   { tone(523, 0, .12, "triangle", .2); tone(784, .05, .18, "triangle", .2); }, // 창 열기
    tick()   { tone(1100, 0, .03, "square", .04); },                                     // 슬라이더 움직일 때
    talk(v)  {                                                                             // 대사가 한 글자씩 나올 때 (선원마다 목소리, crew-profile.js)
      if (window.CrewProfile) CrewProfile.blip(ctx, sfxGain, v);
      else tone(1250 + Math.random() * 260, 0, .03, "triangle", .05);
    },
    "talk-load"(v) { if (window.CrewProfile && v && v.src) CrewProfile.loadVoice(ctx, v.src); },   // 목소리 파일 미리 불러 두기
    swap()   { tone(740, 0, .07, "triangle", .12); tone(1110, .05, .12, "triangle", .1); }, // 선원 넘기기
    start()  {                                                                             // TAP TO START
      [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, i * .07, .6, "triangle", .18));
      tone(2093, .36, .8, "sine", .07);
    }
  };
  let lastHover = 0;
  function sfx(name, arg) {
    if (!level("sfx") || !audio()) return;
    if (name === "hover") { const n = performance.now(); if (n - lastHover < 45) return; lastHover = n; }
    SFX[name] && SFX[name](arg);
  }

  audio();   // 미리 준비 (첫 터치 전에는 조용히 대기)

  return {
    get: k => s[k],
    set(k, v) { s[k] = v; changed(); },
    reset() { s = { ...DEFAULTS }; changed(); },
    onChange(f) { listeners.push(f); f(s); },
    playBgm, stopBgm, sfx
  };
})();
