/* ========== 우주 배경 (선내 지도와 같은 성운·별) ==========
   화면 전체 뒤에 깔리는 배경입니다. 지도 화면을 볼 때는 지도 안의 우주가 대신 보이므로 쉬게 합니다.
   Space.warp()  : 별이 바깥으로 쭉 뻗어 나가는 효과 (시작할 때)
   Space.dim(n)  : 배경을 어둡게 (0 ~ 1)
   Space.pause(b): 그리기를 멈춤/다시 시작 */
const Space = (() => {
  const $ = id => document.getElementById(id);
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ----- 성운: 처음 한 번만 그림으로 구워서 천천히 움직임 ----- */
  const NEBULA = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000" preserveAspectRatio="xMidYMid slice" width="SIZE" height="SIZE">
    <defs>
      <filter id="cloudBlue" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
        <feTurbulence type="fractalNoise" baseFrequency="0.0045" numOctaves="5" seed="4"/>
        <feColorMatrix type="matrix" values="0 0 0 0 0   0 0 0 0 0.376   0 0 0 0 1   2.4 0 0 0 -1"/>
      </filter>
      <filter id="cloudDeep" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
        <feTurbulence type="fractalNoise" baseFrequency="0.005" numOctaves="5" seed="9"/>
        <feColorMatrix type="matrix" values="0 0 0 0 0.05   0 0 0 0 0.16   0 0 0 0 1   2.6 0 0 0 -1.05"/>
      </filter>
      <filter id="cloudViolet" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
        <feTurbulence type="fractalNoise" baseFrequency="0.007" numOctaves="4" seed="15"/>
        <feColorMatrix type="matrix" values="0 0 0 0 0.42   0 0 0 0 0.3   0 0 0 0 1   2.6 0 0 0 -1.15"/>
      </filter>
      <filter id="cloudGlow" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
        <feTurbulence type="fractalNoise" baseFrequency="0.0045" numOctaves="5" seed="4"/>
        <feColorMatrix type="matrix" values="0 0 0 0 0.7   0 0 0 0 0.86   0 0 0 0 1   3.6 0 0 0 -2"/>
        <feGaussianBlur stdDeviation="2"/>
      </filter>
      <filter id="dust" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
        <feTurbulence type="fractalNoise" baseFrequency="0.009" numOctaves="4" seed="21"/>
        <feColorMatrix type="matrix" values="0 0 0 0 0.01   0 0 0 0 0.02   0 0 0 0 0.12   3 0 0 0 -1.4"/>
      </filter>
      <radialGradient id="spotA" cx=".3" cy=".38" r=".42"><stop offset="0" stop-color="#fff"/><stop offset=".55" stop-color="#fff" stop-opacity=".7"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
      <radialGradient id="spotB" cx=".72" cy=".66" r=".48"><stop offset="0" stop-color="#fff"/><stop offset=".5" stop-color="#fff" stop-opacity=".7"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
      <radialGradient id="spotC" cx=".8" cy=".24" r=".26"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
      <radialGradient id="spotD" cx=".34" cy=".42" r=".24"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
      <linearGradient id="spotE" x1="0" y1="1" x2="1" y2="0"><stop offset=".3" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff"/><stop offset=".7" stop-color="#fff" stop-opacity="0"/></linearGradient>
      <mask id="maskA"><rect width="1000" height="1000" fill="url(#spotA)"/></mask>
      <mask id="maskB"><rect width="1000" height="1000" fill="url(#spotB)"/></mask>
      <mask id="maskC"><rect width="1000" height="1000" fill="url(#spotC)"/></mask>
      <mask id="maskD"><rect width="1000" height="1000" fill="url(#spotD)"/></mask>
      <mask id="maskE"><rect width="1000" height="1000" fill="url(#spotE)"/></mask>
    </defs>
    <g mask="url(#maskB)" opacity=".85"><rect width="1000" height="1000" filter="url(#cloudDeep)"/></g>
    <g mask="url(#maskA)" opacity=".9"><rect width="1000" height="1000" filter="url(#cloudBlue)"/></g>
    <g mask="url(#maskC)" opacity=".55"><rect width="1000" height="1000" filter="url(#cloudViolet)"/></g>
    <g mask="url(#maskD)" opacity=".75"><rect width="1000" height="1000" filter="url(#cloudGlow)"/></g>
    <g mask="url(#maskE)" opacity=".55"><rect width="1000" height="1000" filter="url(#dust)"/></g>
  </svg>`;

  (() => {
    const S = Math.min(2400, Math.ceil(Math.max(innerWidth, innerHeight, 800) * 1.1 * Math.min(2, devicePixelRatio || 1)));
    const img = new Image();
    img.onload = () => {
      const cv = $("nebula");
      cv.width = cv.height = S;
      cv.getContext("2d").drawImage(img, 0, 0, S, S);
      cv.classList.add("ready");
    };
    img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(NEBULA.replace(/SIZE/g, S));
  })();

  /* ----- 별 ----- */
  const cv = $("stars"), ctx = cv.getContext("2d");
  const STAR_DENSITY = 1 / 2200;   // 클수록 별이 많아짐
  const FPS = 30;
  const TINTS = ["255,255,255", "200,220,255", "160,195,255", "255,240,220"];
  const GLINT_MS = 900, GLINT_GAP = [500, 1800], GLINT_SIZE = [12, 22], GLINT_MAX = 3;
  const WARP_MS = 1100;            // 시작할 때 별이 뻗어 나가는 시간
  let W = 0, H = 0, stars = [], glints = [], nextGlint = 800, last = 0;
  let paused = false, warpAt = -1e9;
  // 마우스를 움직이면 별이 살짝 따라 움직임 (가까운 별일수록 많이)
  const look = { x: 0, y: 0, tx: 0, ty: 0 };
  addEventListener("pointermove", e => { look.tx = e.clientX / innerWidth - .5; look.ty = e.clientY / innerHeight - .5; });

  const SPRITE = 32;
  const sprites = TINTS.map(tint => {
    const c = document.createElement("canvas");
    c.width = c.height = SPRITE;
    const g = c.getContext("2d"), m = SPRITE / 2;
    const grad = g.createRadialGradient(m, m, 0, m, m, m);
    grad.addColorStop(0, `rgba(${tint},1)`);
    grad.addColorStop(.12, `rgba(${tint},1)`);
    grad.addColorStop(.3, `rgba(${tint},.25)`);
    grad.addColorStop(1, `rgba(${tint},0)`);
    g.fillStyle = grad; g.fillRect(0, 0, SPRITE, SPRITE);
    return c;
  });

  function build() {
    const dpr = Math.min(1.5, devicePixelRatio || 1);
    W = cv.clientWidth; H = cv.clientHeight;
    cv.width = W * dpr; cv.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    stars = Array.from({ length: Math.round(W * H * STAR_DENSITY) }, () => {
      const depth = Math.random() ** 2;
      const r = .4 + depth * 1.4 + (Math.random() < .03 ? 1 : 0);
      return { x: Math.random() * W, y: Math.random() * H, depth, size: r * 8,
               a: .35 + Math.random() * .6, speed: .5 + Math.random() * 2.5, phase: Math.random() * Math.PI * 2,
               img: sprites[Math.random() * sprites.length | 0] };
    });
  }

  const backOut = t => { const c = 2.2; return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2; };
  const easeOut = t => 1 - (1 - t) ** 3;
  const easeIn = t => t * t * t;

  function sparkle(x, y, r, rot) {
    if (r <= .5) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const b = (i + 1) * Math.PI / 4, c = i * Math.PI / 4 + Math.PI / 8;
      const ra = i % 2 ? r * .38 : r, rb = i % 2 ? r : r * .38;
      if (i === 0) ctx.moveTo(ra, 0);
      ctx.quadraticCurveTo(Math.cos(c) * r * .05, Math.sin(c) * r * .05, Math.cos(b) * rb, Math.sin(b) * rb);
    }
    ctx.closePath();
    ctx.lineJoin = "round";
    ctx.lineWidth = 3; ctx.strokeStyle = "#8EC8FF"; ctx.stroke();
    ctx.fillStyle = "#FFFFFF"; ctx.fill();
    ctx.restore();
  }

  function draw(now) {
    if (!still) requestAnimationFrame(draw);
    if (paused || (!still && now - last < 1000 / FPS)) return;
    last = now;
    ctx.clearRect(0, 0, W, H);
    look.x += (look.tx - look.x) * .06;
    look.y += (look.ty - look.y) * .06;
    const sec = now / 1000;
    // 워프: 0 → 1 → 0 으로 부풀었다가 돌아옴
    const wp = Math.min(1, (now - warpAt) / WARP_MS);
    const warp = wp < 1 ? Math.sin(Math.PI * wp) : 0;
    const cx = W / 2, cy = H / 2;
    for (const s of stars) {
      const shift = 6 + s.depth * 30;
      let x = (s.x - look.x * shift) % W; if (x < 0) x += W;
      let y = (s.y - look.y * shift) % H; if (y < 0) y += H;
      const alpha = still ? s.a : s.a * (.6 + .4 * Math.sin(sec * s.speed + s.phase));
      if (warp > 0) {
        const k = warp * (.5 + s.depth * 1.6);
        const x0 = cx + (x - cx) * (1 + k * .35), y0 = cy + (y - cy) * (1 + k * .35);
        x = cx + (x - cx) * (1 + k); y = cy + (y - cy) * (1 + k);
        ctx.globalAlpha = Math.min(1, alpha + warp * .5);
        ctx.strokeStyle = "#CFE8FF"; ctx.lineWidth = .6 + s.depth * 1.8;
        ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x, y); ctx.stroke();
      }
      ctx.globalAlpha = alpha;
      ctx.drawImage(s.img, x - s.size / 2, y - s.size / 2, s.size, s.size);
    }
    if (!still) {
      if (glints.length < GLINT_MAX && now > nextGlint) {
        glints.push({ x: Math.random() * W, y: Math.random() * H, t: now,
                      size: GLINT_SIZE[0] + Math.random() * (GLINT_SIZE[1] - GLINT_SIZE[0]),
                      spin: Math.random() < .5 ? 1 : -1 });
        nextGlint = now + GLINT_GAP[0] + Math.random() * (GLINT_GAP[1] - GLINT_GAP[0]);
      }
      glints = glints.filter(g => now - g.t < GLINT_MS);
      ctx.globalAlpha = 1;
      for (const g of glints) {
        const p = (now - g.t) / GLINT_MS;
        const k = p < .3 ? backOut(p / .3) : p < .6 ? 1 : 1 - easeIn((p - .6) / .4);
        sparkle(g.x, g.y, g.size * k, g.spin * (Math.PI / 2) * easeOut(p));
      }
    }
    ctx.globalAlpha = 1;
  }

  new ResizeObserver(() => { build(); if (still) draw(0); }).observe(cv);
  build();
  requestAnimationFrame(draw);

  return {
    warp() { if (!still && !document.documentElement.classList.contains("calm")) warpAt = performance.now(); },
    dim(v) { $("space").style.setProperty("--dim", v); },
    pause(b) { paused = b; $("nebula").style.animationPlayState = b ? "paused" : "running"; if (!b && still) draw(0); }
  };
})();
