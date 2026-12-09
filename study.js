/* Cozy Lofi Panoramic Study Room (inspired by Chill Pulse / 心流小筑):
   Responsive zero-clip panoramic layout (fits narrow IDE side-panes like 779x924 AND 16:10/16:9 desktops!),
   Interactive Bookshelves (every book on both shelves is pullable for a fresh random escalating 22-page draw),
   Pet Cat, Ecological Fish Jar Feeding, Coffee Cup -> Espresso Machine Nook,
   Digital Desk Clock (20:00 -> 04:00 + rewind), Architect Desk Lamp, Lofi Turntable, and Night Window. */
(() => {
  const canvas = document.getElementById('studyCanvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');

  const STAGE_H = 800;
  let stageW = 1280;
  let viewScale = 1, offsetX = 0, offsetY = 0;

  let lang = 'en';
  let bookOpen = false;
  let activeBookKey = null;
  let hasOpenedAnyBook = false;
  let targetTime = 0;    // 0.0 (20:00) -> 1.0 (04:00)
  let displayTime = 0;
  let isRewinding = false;
  let isMechanical = false;
  let lampOn = true;
  let hoveredHit = null;
  let mouseStage = { x: -999, y: -999 };
  let prevTs = 0;
  let animFrame = 0;

  // Coffee state on desk (updated by the Espresso Maker modal)
  const coffeeState = {
    filled: false,
    recipeEn: 'Empty Glass',
    recipeZh: '空玻璃杯（点击去冲咖啡）',
    liquidColor: '#4a2818',
    milkLayer: false,
    syrupLayer: false,
    freshness: 0
  };

  // Pet Cat state
  const catState = {
    petTimer: 0,
    hearts: []
  };

  // Fish Tank state (4 swimming fish + sinking food pellets + bubbles)
  const fishes = [
    { rx: 0.35, ry: 0.42, vx: 0.16, vy: 0.03, color: '#f27d42', fin: '#ffd28a', size: 10.5, phase: 0.2 },
    { rx: 0.68, ry: 0.58, vx: -0.14, vy: -0.02, color: '#f4b942', fin: '#fff0b8', size: 9, phase: 1.9 },
    { rx: 0.48, ry: 0.72, vx: 0.12, vy: -0.02, color: '#e85a4f', fin: '#ffb4a2', size: 8.2, phase: 3.4 },
    { rx: 0.25, ry: 0.60, vx: 0.15, vy: 0.02, color: '#7ad0e6', fin: '#d8f7ff', size: 7.8, phase: 4.8 }
  ];
  const fishFoods = [];
  const tankBubbles = Array.from({ length: 12 }, (_, i) => ({
    rx: 0.18 + ((i * 37) % 64) / 100,
    ry: (i / 12),
    r: 1.5 + (i % 3) * 0.85,
    speed: 0.14 + (i % 4) * 0.05
  }));

  const floatHints = [];

  // 8 Featured Named Volumes (positioned via normalized shelf ratio `u` inside Left/Right bookcases so they scale with stageW!)
  const FEATURED_SPECS = [
    { id: 1, roman: 'I',    shelf: 'L', row: 1, u: 0.38, w: 30, h: 112, color: '#8f3931', band: '#e8c77e', titleEn: 'Volume I · Domestic Traces',    titleZh: '第一册 · 日常微痕' },
    { id: 2, roman: 'II',   shelf: 'L', row: 1, u: 0.68, w: 28, h: 106, color: '#355c4d', band: '#dfC280', titleEn: 'Volume II · Borrowed Tastes',   titleZh: '第二册 · 借来的品味' },
    { id: 3, roman: 'III',  shelf: 'L', row: 2, u: 0.28, w: 32, h: 114, color: '#344966', band: '#e6c88a', titleEn: 'Volume III · Quiet Replies',     titleZh: '第三册 · 代回的话' },
    { id: 4, roman: 'IV',   shelf: 'L', row: 2, u: 0.64, w: 29, h: 106, color: '#8c6232', band: '#f0d696', titleEn: 'Volume IV · Unsent Drafts',      titleZh: '第四册 · 未寄出的草稿' },
    { id: 5, roman: 'V',    shelf: 'R', row: 0, u: 0.20, w: 30, h: 112, color: '#5e3c58', band: '#e8ca8c', titleEn: 'Volume V · Night Confessions',   titleZh: '第五册 · 深夜告解' },
    { id: 6, roman: 'VI',   shelf: 'R', row: 1, u: 0.28, w: 32, h: 110, color: '#9c4a32', band: '#f2d696', titleEn: 'Volume VI · Shared Secrets',     titleZh: '第六册 · 隐秘判词' },
    { id: 7, roman: 'VII',  shelf: 'R', row: 1, u: 0.64, w: 29, h: 114, color: '#2d5863', band: '#e2c480', titleEn: 'Volume VII · Proxy Signatures',  titleZh: '第七册 · 代签之名' },
    { id: 8, roman: 'VIII', shelf: 'R', row: 2, u: 0.36, w: 33, h: 112, color: '#56392b', band: '#edd28e', titleEn: 'Volume VIII · Familiar Voices', titleZh: '第八册 · 熟悉的声音' }
  ];

  const EXTRA_TITLES = [
    ['Archive Folio · Stray Questions', '馆藏散叶 · 零落日常'],
    ['Archive Folio · Late Night Queries', '馆藏散叶 · 夜半叩问'],
    ['Archive Folio · Borrowed Sentences', '馆藏散叶 · 借来的句子'],
    ['Archive Folio · Silent Delegations', '馆藏散叶 · 无声让渡'],
    ['Archive Folio · Ghostwritten Notes', '馆藏散叶 · 代笔手札'],
    ['Archive Folio · Proxy Memories', '馆藏散叶 · 代理记忆']
  ];

  // Deterministic PRNG for hillside town lights, stars, motes & shelf books
  let seed = 20261208;
  function rnd() {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  }

  const townLights = Array.from({ length: 92 }, () => ({
    u: 0.04 + rnd() * 0.92,
    v: 0.42 + Math.pow(rnd(), 0.9) * 0.52,
    w: 4 + rnd() * 7,
    h: 4 + rnd() * 6,
    sleepAt: 0.05 + Math.pow(rnd(), 0.85) * 1.0,
    warm: rnd() > 0.22
  }));

  const skyStars = Array.from({ length: 48 }, () => ({
    u: 0.04 + rnd() * 0.92,
    v: 0.04 + rnd() * 0.48,
    r: 1 + rnd() * 1.4,
    phase: rnd() * Math.PI * 2
  }));

  const nightMotes = Array.from({ length: 32 }, () => ({
    u: rnd(),
    v: rnd(),
    r: 1.2 + rnd() * 1.8,
    speedX: -0.012 + rnd() * 0.024,
    speedY: 0.025 + rnd() * 0.04,
    phase: rnd() * Math.PI * 2
  }));

  const shelfBottoms = [194, 328, 462];
  let shelfBooks = []; // Recomputed cleanly on resize() so BOTH bookcases are always 100% full & clickable!

  function tStr(en, zh) { return lang === 'en' ? en : zh; }
  function lerp(a, b, k) { return a + (b - a) * k; }
  function clamp01(v) { return Math.max(0, Math.min(1, v)); }
  function lerpHexColors(c1, c2, k) {
    return [
      Math.round(lerp(c1[0], c2[0], k)),
      Math.round(lerp(c1[1], c2[1], k)),
      Math.round(lerp(c1[2], c2[2], k))
    ];
  }
  function rgbStr(arr, alpha = 1) {
    return alpha < 1 ? `rgba(${arr[0]},${arr[1]},${arr[2]},${alpha})` : `rgb(${arr[0]},${arr[1]},${arr[2]})`;
  }

  // Responsive geometry helper: adapts seamlessly between 920px (narrow side-panes) and 1280px (widescreens)
  function getLayout() {
    const tWide = clamp01((stageW - 920) / (1280 - 920));
    const caseW = Math.round(lerp(228, 282, tWide));
    const winX = caseW + 18;
    const winW = stageW - 2 * (caseW + 18);
    const tankW = 116, tankH = 146;
    const tankX = Math.round(lerp(94, 140, tWide));
    const tankY = 492;
    const lampBaseX = Math.round(lerp(256, 320, tWide));
    const lampBaseY = 636;
    const catX = Math.round(stageW * 0.455);
    const catY = 602;
    const coffeeX = Math.round(stageW * 0.588);
    const coffeeY = 574;
    const clockX = Math.round(stageW * 0.652);
    const clockY = 582;
    const clockW = 128;
    const playerW = Math.round(lerp(154, 168, tWide));
    const playerX = Math.round(stageW - playerW - lerp(16, 46, tWide));
    const playerY = 576;

    return {
      tWide, caseW,
      win: { x: winX, y: 18, w: winW, h: 516 },
      tank: { x: tankX, y: tankY, w: tankW, h: tankH },
      lamp: { bx: lampBaseX, by: lampBaseY, shadeX: lampBaseX + 70, shadeY: 412 },
      cat: { cx: catX, cy: catY },
      coffee: { x: coffeeX, y: coffeeY, w: 50, h: 66 },
      clock: { x: clockX, y: clockY, w: clockW, h: 64 },
      player: { x: playerX, y: playerY, w: playerW, h: 66 }
    };
  }

  function rebuildShelfBooks() {
    const { caseW } = getLayout();
    shelfBooks = [];
    let localSeed = 902612;
    const sRnd = () => {
      localSeed = (localSeed * 1664525 + 1013904223) >>> 0;
      return localSeed / 4294967296;
    };

    const featuredPlaced = FEATURED_SPECS.map(spec => {
      const innerStart = spec.shelf === 'L' ? 18 : (stageW - caseW + 18);
      const innerSpan = caseW - 36 - spec.w;
      const x = Math.round(innerStart + spec.u * innerSpan);
      const y = shelfBottoms[spec.row] - spec.h;
      return {
        key: 'vol-' + spec.id,
        featured: true,
        id: spec.id,
        roman: spec.roman,
        shelf: spec.shelf,
        row: spec.row,
        x, y, w: spec.w, h: spec.h,
        color: spec.color,
        band: spec.band,
        titleEn: spec.titleEn,
        titleZh: spec.titleZh
      };
    });

    const cols = ['#734c3d', '#495a69', '#826042', '#5f4642', '#3f564b', '#7f493c', '#63565e', '#866946'];
    let extraIdx = 0;

    function fillRow(shelfSide, rowIdx, xStart, xEnd) {
      const rowFeatured = featuredPlaced.filter(b => b.shelf === shelfSide && b.row === rowIdx);
      const yBottom = shelfBottoms[rowIdx];
      let x = xStart;
      while (x < xEnd - 17) {
        const hit = rowFeatured.find(v => x + 20 > v.x - 3 && x < v.x + v.w + 3);
        if (hit) {
          x = hit.x + hit.w + 3;
          continue;
        }
        const w = 17 + Math.floor(sRnd() * 11);
        if (rowFeatured.some(v => x + w > v.x - 2 && x < v.x + v.w + 2)) {
          x += 5;
          continue;
        }
        const h = 82 + Math.floor(sRnd() * 26);
        const color = cols[Math.floor(sRnd() * cols.length)];
        const pair = EXTRA_TITLES[extraIdx % EXTRA_TITLES.length];
        const folioNum = extraIdx + 9;
        extraIdx++;
        shelfBooks.push({
          key: 'folio-' + folioNum,
          featured: false,
          id: folioNum,
          roman: '·',
          shelf: shelfSide,
          row: rowIdx,
          x,
          y: yBottom - h,
          w,
          h,
          color,
          band: '#dec48a',
          stripe: sRnd() > 0.35,
          titleEn: `${pair[0]} (#${folioNum})`,
          titleZh: `${pair[1]}（第 ${folioNum} 卷）`
        });
        x += w + 2;
      }
    }

    shelfBottoms.forEach((_, rowIdx) => {
      fillRow('L', rowIdx, 18, caseW - 18);
      fillRow('R', rowIdx, stageW - caseW + 18, stageW - 18);
    });

    // Featured volumes appended last so they render crisply & take hit priority
    shelfBooks.push(...featuredPlaced);
  }

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const vw = Math.max(320, window.innerWidth);
    const vh = Math.max(320, window.innerHeight);
    canvas.width = Math.max(1, Math.round(vw * dpr));
    canvas.height = Math.max(1, Math.round(vh * dpr));

    // Adapt stageW to viewport aspect ratio (920..1320) AND use Math.min so left/right bookshelves NEVER clip!
    stageW = Math.max(920, Math.min(1320, Math.round(STAGE_H * (vw / vh))));
    viewScale = Math.min(vw / stageW, vh / STAGE_H);
    offsetX = (vw - stageW * viewScale) * 0.5;
    offsetY = (vh - STAGE_H * viewScale) * 0.5;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    rebuildShelfBooks();
  }

  function clientToStage(clientX, clientY) {
    return {
      x: (clientX - offsetX) / viewScale,
      y: (clientY - offsetY) / viewScale
    };
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
  }

  function formatNightClock(progress01) {
    const totalMinutes = Math.round((20 * 60 + progress01 * 8 * 60)) % (24 * 60);
    const hh = String(Math.floor(totalMinutes / 60)).padStart(2, '0');
    const mm = String(totalMinutes % 60).padStart(2, '0');
    return `${hh}:${mm}`;
  }

  // Interactive Hit Zones across the stage (every book on both shelves + tank + lamp + cat + coffee + player)
  function getHitZones() {
    const L = getLayout();
    const zones = [];

    // Check featured books first, then every other shelf book so clicking ANY book on either shelf opens a book!
    for (let i = shelfBooks.length - 1; i >= 0; i--) {
      const b = shelfBooks[i];
      zones.push({
        type: 'volume',
        id: b.key,
        vol: b,
        x: b.x - 2,
        y: b.y - 6,
        w: b.w + 4,
        h: b.h + 8,
        labelEn: `${b.titleEn} · Click to Pull & Read`,
        labelZh: `${b.titleZh} · 点击抽书阅读（随机抽取递进提示词）`
      });
    }

    zones.push(
      {
        type: 'tank',
        id: 'tank',
        x: L.tank.x,
        y: L.tank.y - 10,
        w: L.tank.w,
        h: L.tank.h + 14,
        labelEn: 'Ecological Fish Jar · Click to Feed Fish',
        labelZh: '生态水草鱼缸 · 点击喂鱼'
      },
      {
        type: 'lamp',
        id: 'lamp',
        x: L.lamp.bx - 38,
        y: 368,
        w: 152,
        h: 274,
        labelEn: lampOn ? 'Desk Lamp · Click to Turn Off' : 'Desk Lamp · Click to Turn On',
        labelZh: lampOn ? '黄铜台灯 · 点击关灯' : '黄铜台灯 · 点击开灯'
      },
      {
        type: 'cat',
        id: 'cat',
        x: L.cat.cx - 88,
        y: L.cat.cy - 68,
        w: 176,
        h: 114,
        labelEn: 'Sleeping Cat · Click to Pet',
        labelZh: '打盹的小猫 · 点击撸猫'
      },
      {
        type: 'coffee',
        id: 'coffee',
        x: L.coffee.x - 14,
        y: L.coffee.y - 16,
        w: L.coffee.w + 28,
        h: L.coffee.h + 26,
        labelEn: coffeeState.filled ? `${coffeeState.recipeEn} · Click to Brew Another` : 'Coffee Glass · Click to Make Coffee',
        labelZh: coffeeState.filled ? `${coffeeState.recipeZh} · 点击重新冲泡` : '桌面玻璃杯 · 点击去咖啡机做咖啡'
      },
      {
        type: 'player',
        id: 'player',
        x: L.player.x - 6,
        y: L.player.y - 16,
        w: L.player.w + 12,
        h: L.player.h + 24,
        labelEn: 'Lofi Vinyl Turntable · Click to Play / Pause',
        labelZh: 'Lofi 黑胶唱片机 · 点击播放 / 暂停'
      }
    );
    return zones;
  }

  function addFloatHint(x, y, text) {
    floatHints.push({ x, y, text, life: 1.0 });
  }

  function feedFish() {
    const { tank } = getLayout();
    if (window.studyAudio) window.studyAudio.sfxBubble();
    for (let i = 0; i < 6; i++) {
      fishFoods.push({
        rx: 0.22 + Math.random() * 0.56,
        ry: 0.14 + Math.random() * 0.06,
        eaten: false
      });
    }
    addFloatHint(tank.x + tank.w * 0.5, tank.y - 14, tStr('Sprinkled fish food!', '撒了鱼食 ♪'));
    schedule();
  }

  function petCat() {
    const { cat } = getLayout();
    if (window.studyAudio) window.studyAudio.sfxPurr();
    catState.petTimer = 2.6;
    catState.hearts.push({
      x: cat.cx + (Math.random() - 0.5) * 34,
      y: cat.cy - 66,
      life: 1.0
    });
    addFloatHint(cat.cx, cat.cy - 92, tStr('Purrrr… ♥', '呼噜呼噜… ♥'));
    schedule();
  }

  // Draw the central double-hung window & time-evolving night townscape (20:00 -> 04:00)
  function drawCentralWindow(L, tNight, time) {
    const { x: wx, y: wy, w: ww, h: wh } = L.win;

    let topRGB, midRGB, botRGB;
    if (tNight < 0.36) {
      const k = tNight / 0.36;
      topRGB = lerpHexColors([38, 56, 108], [18, 28, 62], k);
      midRGB = lerpHexColors([84, 72, 122], [30, 46, 86], k);
      botRGB = lerpHexColors([186, 114, 92], [48, 64, 104], k);
    } else {
      const k = (tNight - 0.36) / 0.64;
      topRGB = lerpHexColors([18, 28, 62], [7, 10, 20], k);
      midRGB = lerpHexColors([30, 46, 86], [12, 18, 34], k);
      botRGB = lerpHexColors([48, 64, 104], [20, 26, 44], k);
    }

    ctx.save();
    ctx.beginPath();
    ctx.rect(wx, wy, ww, wh);
    ctx.clip();

    const skyGrad = ctx.createLinearGradient(0, wy, 0, wy + wh);
    skyGrad.addColorStop(0, rgbStr(topRGB));
    skyGrad.addColorStop(0.55, rgbStr(midRGB));
    skyGrad.addColorStop(1, rgbStr(botRGB));
    ctx.fillStyle = skyGrad;
    ctx.fillRect(wx, wy, ww, wh);

    const starAlpha = Math.max(0.12, Math.min(1, tNight * 1.8));
    for (const s of skyStars) {
      const tw = 0.5 + 0.5 * Math.sin(time * 1.9 + s.phase);
      ctx.fillStyle = `rgba(238, 244, 255, ${starAlpha * tw * 0.85})`;
      ctx.beginPath();
      ctx.arc(wx + s.u * ww, wy + s.v * wh, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Crescent Moon arcing smoothly from 20:00 (left) -> 04:00 (right), reversing smoothly on rewind!
    const moonX = wx + ww * lerp(0.18, 0.82, tNight);
    const moonY = wy + wh * (0.42 - Math.sin(tNight * Math.PI * 0.86 + 0.14) * 0.25);
    ctx.save();
    const moonGlow = ctx.createRadialGradient(moonX, moonY, 4, moonX, moonY, 44);
    moonGlow.addColorStop(0, 'rgba(255, 244, 204, 0.36)');
    moonGlow.addColorStop(1, 'rgba(255, 244, 204, 0)');
    ctx.fillStyle = moonGlow;
    ctx.beginPath();
    ctx.arc(moonX, moonY, 44, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#fdf2cc';
    ctx.beginPath();
    ctx.arc(moonX, moonY, 16.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = rgbStr(lerpHexColors(topRGB, midRGB, 0.45));
    ctx.beginPath();
    ctx.arc(moonX + 6.2, moonY - 3.4, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Distant hillside & village rooftops
    const hillCol1 = rgbStr(lerpHexColors([42, 48, 78], [14, 18, 32], tNight));
    const hillCol2 = rgbStr(lerpHexColors([30, 34, 58], [10, 13, 24], tNight));
    ctx.fillStyle = hillCol1;
    ctx.beginPath();
    ctx.moveTo(wx, wy + wh);
    ctx.lineTo(wx, wy + wh * 0.52);
    ctx.quadraticCurveTo(wx + ww * 0.28, wy + wh * 0.38, wx + ww * 0.56, wy + wh * 0.48);
    ctx.quadraticCurveTo(wx + ww * 0.82, wy + wh * 0.56, wx + ww, wy + wh * 0.41);
    ctx.lineTo(wx + ww, wy + wh);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = hillCol2;
    ctx.beginPath();
    ctx.moveTo(wx, wy + wh);
    ctx.lineTo(wx, wy + wh * 0.64);
    for (let rx = 0; rx <= ww; rx += 36) {
      const roofH = ((rx * 17) % 32) + 10;
      ctx.lineTo(wx + rx, wy + wh * 0.68 - roofH);
      ctx.lineTo(wx + rx + 24, wy + wh * 0.68 - roofH);
    }
    ctx.lineTo(wx + ww, wy + wh);
    ctx.closePath();
    ctx.fill();

    for (const tl of townLights) {
      if (tNight >= tl.sleepAt) continue;
      ctx.fillStyle = tl.warm ? 'rgba(255, 206, 122, 0.88)' : 'rgba(150, 208, 245, 0.78)';
      ctx.fillRect(wx + tl.u * ww, wy + tl.v * wh, tl.w, tl.h);
    }

    const stringAlpha = lerp(0.85, 0.22, tNight);
    ctx.strokeStyle = 'rgba(30, 24, 28, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(wx, wy + 245);
    ctx.quadraticCurveTo(wx + ww * 0.5, wy + 288, wx + ww, wy + 252);
    ctx.stroke();
    for (let i = 1; i <= 9; i++) {
      const u = i / 10;
      const bx = wx + ww * u;
      const by = (1 - u) * (1 - u) * (wy + 245) + 2 * (1 - u) * u * (wy + 288) + u * u * (wy + 252);
      ctx.fillStyle = `rgba(255, 214, 136, ${stringAlpha})`;
      ctx.beginPath();
      ctx.arc(bx, by + 3, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    const raining = window.studyAudio && window.studyAudio.isRaining();
    for (const m of nightMotes) {
      const mx = wx + ((m.u + time * m.speedX + 2) % 1) * ww;
      const my = wy + ((m.v + time * (raining ? m.speedY * 5.5 : m.speedY)) % 1) * wh;
      if (raining) {
        ctx.strokeStyle = 'rgba(190, 216, 245, 0.36)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(mx, my);
        ctx.lineTo(mx - 4, my + 14);
        ctx.stroke();
      } else {
        const pulse = 0.4 + 0.6 * Math.sin(time * 1.5 + m.phase);
        ctx.fillStyle = `rgba(235, 242, 255, ${0.45 * pulse})`;
        ctx.beginPath();
        ctx.arc(mx, my, m.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();

    // Window frame, transom rail & broad sill
    ctx.strokeStyle = '#221818';
    ctx.lineWidth = 13;
    ctx.strokeRect(wx, wy, ww, wh);
    ctx.fillStyle = '#332524';
    ctx.fillRect(wx - 6, wy + 150, ww + 12, 20);
    ctx.strokeStyle = '#1d1414';
    ctx.lineWidth = 2.4;
    ctx.strokeRect(wx - 6, wy + 150, ww + 12, 20);
    ctx.fillRect(wx + ww * 0.5 - 7, wy, 14, 152);
    ctx.fillStyle = '#b98352';
    roundRect(wx + ww * 0.25 - 11, wy + 156, 22, 6, 3);
    ctx.fill();
    roundRect(wx + ww * 0.75 - 11, wy + 156, 22, 6, 3);
    ctx.fill();
    ctx.fillStyle = '#3d2c2a';
    ctx.fillRect(wx - 16, wy + wh - 4, ww + 32, 22);
    ctx.strokeStyle = '#1c1313';
    ctx.strokeRect(wx - 16, wy + wh - 4, ww + 32, 22);
  }

  // Draw Left & Right Tall Walnut Bookcases (extending upward for tall/portrait viewports!)
  function drawBookcases(L, time) {
    const { caseW } = L;
    const cases = [
      { x: 0, w: caseW, side: 'L' },
      { x: stageW - caseW, w: caseW, side: 'R' }
    ];

    for (const c of cases) {
      // Extend bookcase carpentry up to y = -280 so tall narrow panes have seamless floor-to-ceiling bookshelves!
      ctx.fillStyle = '#2e201e';
      ctx.fillRect(c.x, -280, c.w, 900);
      ctx.fillStyle = '#211615';
      ctx.fillRect(c.x + 12, -268, c.w - 24, 875);

      // Extra upper attic shelf plank for tall viewports (y = 54)
      for (const yb of [-82, 54, ...shelfBottoms]) {
        ctx.fillStyle = '#4c332c';
        ctx.fillRect(c.x + 10, yb, c.w - 20, 14);
        ctx.strokeStyle = '#1b1110';
        ctx.lineWidth = 2;
        ctx.strokeRect(c.x + 10, yb, c.w - 20, 14);
      }

      // Decorative high attic books on y = 54 (above top HUD) so tall viewports look lush
      let ax = c.x + 18;
      while (ax < c.x + c.w - 36) {
        const aw = 20;
        const ah = 84 + ((ax * 13) % 22);
        ctx.fillStyle = ((ax / 20) | 0) % 2 === 0 ? '#5c4138' : '#3d4d59';
        roundRect(ax, 54 - ah, aw, ah, 2);
        ctx.fill();
        ctx.strokeStyle = '#1a1110';
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ax += 23;
      }

      // Warm Brass Archive Plaque on each bookcase so bookshelves stand out as the core interactive entry!
      const plaqueW = Math.min(c.w - 36, 176);
      const plaqueX = c.x + (c.w - plaqueW) * 0.5;
      const plaqueY = 63;
      const pulse = !hasOpenedAnyBook ? (0.75 + 0.25 * Math.sin(time * 3.2)) : 0.65;
      ctx.fillStyle = 'rgba(46, 31, 24, 0.94)';
      ctx.strokeStyle = `rgba(238, 198, 122, ${pulse})`;
      ctx.lineWidth = 1.6;
      roundRect(plaqueX, plaqueY, plaqueW, 20, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#f5dfb0';
      ctx.font = '600 10.5px "IBM Plex Mono", "PingFang SC", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const plaqueTxt = c.side === 'L'
        ? tStr('📚 ARCHIVE I–IV · PICK BOOK', '📚 左侧书架 · 点击抽书')
        : tStr('📚 ARCHIVE V–VIII · PICK BOOK', '📚 右侧书架 · 点击抽书');
      ctx.fillText(plaqueTxt, plaqueX + plaqueW * 0.5, plaqueY + 10.5);
      ctx.textBaseline = 'alphabetic';
    }

    // Draw EVERY book on both bookcases (all clickable!)
    for (const b of shelfBooks) {
      if (bookOpen && activeBookKey === b.key) {
        ctx.fillStyle = 'rgba(10, 7, 7, 0.68)';
        ctx.fillRect(b.x + 2, b.y + 6, b.w - 4, b.h - 6);
        continue;
      }
      const isHovered = !bookOpen && hoveredHit && hoveredHit.id === b.key;
      const lift = isHovered ? -11 : 0;
      ctx.save();
      ctx.translate(0, lift);

      ctx.fillStyle = b.color;
      roundRect(b.x, b.y, b.w, b.h, b.featured ? 3 : 2);
      ctx.fill();

      // Spine highlight & crisp outline
      ctx.fillStyle = 'rgba(255, 255, 255, 0.11)';
      ctx.fillRect(b.x + 2.5, b.y + 2, 4, b.h - 4);
      ctx.strokeStyle = isHovered ? '#ffe59e' : '#1b1110';
      ctx.lineWidth = isHovered ? 2.8 : 1.9;
      roundRect(b.x, b.y, b.w, b.h, b.featured ? 3 : 2);
      ctx.stroke();

      if (b.featured) {
        // Gold foil bands, Roman numeral & glowing brass stud on the 8 featured volumes
        ctx.fillStyle = b.band;
        ctx.fillRect(b.x + 3, b.y + 14, b.w - 6, 3.5);
        ctx.fillRect(b.x + 3, b.y + b.h - 18, b.w - 6, 3.5);
        ctx.font = '700 11px Georgia, serif';
        ctx.textAlign = 'center';
        ctx.fillText(b.roman, b.x + b.w * 0.5, b.y + b.h * 0.53);

        ctx.fillStyle = isHovered ? '#fff6d6' : 'rgba(248, 218, 146, 0.82)';
        ctx.beginPath();
        ctx.arc(b.x + b.w * 0.5, b.y + 27, 2.3, 0, Math.PI * 2);
        ctx.fill();
      } else if (b.stripe) {
        ctx.fillStyle = isHovered ? 'rgba(255, 230, 168, 0.7)' : 'rgba(232, 206, 152, 0.36)';
        ctx.fillRect(b.x + 2, b.y + 12, b.w - 4, 3.5);
        ctx.fillRect(b.x + 2, b.y + b.h - 14, b.w - 4, 2.5);
      }

      ctx.restore();
    }

    // Cascading tropical leaves tucked neatly on far-left bookcase trim (kept left of featured Volume I!)
    const leafLeaves = [
      [8, 92, 74, 122], [10, 122, 82, 160], [8, 156, 76, 204], [8, 194, 64, 242]
    ];
    for (const [x0, y0, x1, y1] of leafLeaves) {
      ctx.fillStyle = '#4e7346';
      ctx.strokeStyle = '#1e281b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.quadraticCurveTo((x0 + x1) * 0.58, y0 - 12, x1, y1);
      ctx.quadraticCurveTo((x0 + x1) * 0.42, y1 + 9, x0, y0);
      ctx.fill();
      ctx.stroke();
    }
  }

  function drawFishTank(L, dt, time) {
    const { x, y, w, h } = L.tank;
    const isHovered = !bookOpen && hoveredHit && hoveredHit.id === 'tank';

    for (let i = fishFoods.length - 1; i >= 0; i--) {
      const f = fishFoods[i];
      f.ry += dt * 0.11;
      if (f.ry > 0.86 || f.eaten) fishFoods.splice(i, 1);
    }

    for (const fish of fishes) {
      let targetFood = null;
      let bestDist = 99;
      for (const f of fishFoods) {
        const d = Math.hypot(f.rx - fish.rx, f.ry - fish.ry);
        if (d < bestDist) { bestDist = d; targetFood = f; }
      }
      if (targetFood && !reduced.matches) {
        const dx = targetFood.rx - fish.rx;
        const dy = targetFood.ry - fish.ry;
        fish.vx = lerp(fish.vx, Math.sign(dx || 1) * 0.34, dt * 4);
        fish.ry += Math.sign(dy) * Math.min(Math.abs(dy), dt * 0.32);
        if (bestDist < 0.065) targetFood.eaten = true;
      } else if (!reduced.matches) {
        fish.ry += Math.sin(time * 1.4 + fish.phase) * dt * 0.035;
      }
      if (!reduced.matches) fish.rx += fish.vx * dt;
      if (fish.rx < 0.16) { fish.rx = 0.16; fish.vx = Math.abs(fish.vx); }
      if (fish.rx > 0.84) { fish.rx = 0.84; fish.vx = -Math.abs(fish.vx); }
      fish.ry = Math.max(0.22, Math.min(0.80, fish.ry));
    }

    ctx.fillStyle = 'rgba(34, 20, 14, 0.38)';
    ctx.beginPath();
    ctx.ellipse(x + w * 0.5, y + h + 2, w * 0.48, 9, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    roundRect(x, y + 16, w, h - 16, 24);
    ctx.clip();

    const waterGrad = ctx.createLinearGradient(x, y + 16, x, y + h);
    waterGrad.addColorStop(0, 'rgba(130, 210, 226, 0.42)');
    waterGrad.addColorStop(1, 'rgba(38, 108, 134, 0.68)');
    ctx.fillStyle = waterGrad;
    ctx.fillRect(x, y + 24, w, h - 24);

    const pebbles = [[22, 10], [42, 11], [62, 10], [82, 12], [98, 9]];
    for (const [px, pr] of pebbles) {
      ctx.fillStyle = '#3b5163';
      ctx.beginPath();
      ctx.ellipse(x + px, y + h - 8, pr, 6, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    const stems = [24, 42, 58, 76, 92];
    stems.forEach((sx, idx) => {
      const sway = Math.sin(time * 1.5 + idx) * 2.8;
      const topY = y + 58 + (idx % 2) * 16;
      ctx.strokeStyle = idx % 2 === 0 ? '#a83338' : '#3d8a68';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(x + sx, y + h - 10);
      ctx.quadraticCurveTo(x + sx + sway, (y + h + topY) * 0.5, x + sx + sway * 1.3, topY);
      ctx.stroke();

      for (let ly = y + h - 22; ly >= topY; ly -= 13) {
        ctx.fillStyle = idx % 3 === 1 ? '#52ad82' : '#d6494e';
        ctx.beginPath();
        ctx.ellipse(x + sx + sway - 4.5, ly, 5.5, 3, -0.4, 0, Math.PI * 2);
        ctx.ellipse(x + sx + sway + 4.5, ly - 3, 5.5, 3, 0.4, 0, Math.PI * 2);
        ctx.fill();
      }
    });

    for (const b of tankBubbles) {
      const by = y + h - 16 - (((b.ry + time * b.speed) % 1) * (h - 46));
      ctx.fillStyle = 'rgba(230, 250, 255, 0.65)';
      ctx.beginPath();
      ctx.arc(x + b.rx * w, by, b.r, 0, Math.PI * 2);
      ctx.fill();
    }

    for (const f of fishFoods) {
      ctx.fillStyle = '#ffe082';
      ctx.beginPath();
      ctx.arc(x + f.rx * w, y + 18 + f.ry * (h - 24), 2.5, 0, Math.PI * 2);
      ctx.fill();
    }

    for (const fish of fishes) {
      const fx = x + fish.rx * w;
      const fy = y + 18 + fish.ry * (h - 24);
      const dir = fish.vx >= 0 ? 1 : -1;
      const wag = Math.sin(time * 10 + fish.phase) * 2.5;
      ctx.save();
      ctx.translate(fx, fy);
      ctx.scale(dir, 1);

      ctx.fillStyle = fish.fin;
      ctx.beginPath();
      ctx.moveTo(-fish.size * 0.7, 0);
      ctx.lineTo(-fish.size * 1.35, -fish.size * 0.48 + wag);
      ctx.lineTo(-fish.size * 1.35, fish.size * 0.48 + wag);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = fish.color;
      ctx.beginPath();
      ctx.ellipse(0, 0, fish.size * 0.85, fish.size * 0.48, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#1a1618';
      ctx.beginPath();
      ctx.arc(fish.size * 0.45, -1.2, 1.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();

    ctx.strokeStyle = isHovered ? '#ffe59e' : 'rgba(225, 244, 250, 0.75)';
    ctx.lineWidth = isHovered ? 3 : 2.2;
    roundRect(x, y + 16, w, h - 16, 24);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.arc(x + 26, y + 42, 15, Math.PI, Math.PI * 1.45);
    ctx.stroke();
    ctx.fillStyle = '#e7d8b9';
    ctx.strokeStyle = '#261a16';
    ctx.lineWidth = 2.2;
    roundRect(x + 22, y, w - 44, 18, 5);
    ctx.fill();
    ctx.stroke();
  }

  function drawDeskLamp(L) {
    const { bx, by, shadeX, shadeY } = L.lamp;
    const isHovered = !bookOpen && hoveredHit && hoveredHit.id === 'lamp';

    if (lampOn) {
      const cone = ctx.createRadialGradient(shadeX + 30, shadeY + 52, 12, shadeX + 60, 560, 260);
      cone.addColorStop(0, 'rgba(255, 236, 178, 0.55)');
      cone.addColorStop(0.45, 'rgba(255, 198, 112, 0.22)');
      cone.addColorStop(1, 'rgba(255, 180, 90, 0)');
      ctx.fillStyle = cone;
      ctx.beginPath();
      ctx.arc(shadeX + 60, 540, 260, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.strokeStyle = isHovered ? '#ffe59e' : '#241815';
    ctx.lineWidth = 2.5;

    ctx.save();
    ctx.strokeStyle = '#9c5a3c';
    ctx.lineWidth = 9.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(bx, by - 12);
    ctx.lineTo(bx - 4, by - 150);
    ctx.lineTo(bx + 54, by - 234);
    ctx.stroke();
    ctx.strokeStyle = '#241815';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = '#8b4e34';
    roundRect(bx - 34, by - 14, 68, 16, 6);
    ctx.fill();
    ctx.stroke();

    ctx.save();
    ctx.translate(shadeX, shadeY);
    ctx.rotate(-0.55);
    if (lampOn) {
      ctx.fillStyle = '#fff5cf';
      ctx.beginPath();
      ctx.ellipse(0, 34, 34, 13, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#b97856';
    ctx.beginPath();
    ctx.moveTo(-17, -12);
    ctx.lineTo(17, -12);
    ctx.lineTo(40, 32);
    ctx.lineTo(-40, 32);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function drawPetCat(L, dt, time) {
    if (catState.petTimer > 0) catState.petTimer = Math.max(0, catState.petTimer - dt);
    const happy = catState.petTimer > 0;
    const isHovered = !bookOpen && hoveredHit && hoveredHit.id === 'cat';
    const { cx, cy } = L.cat;
    const breath = Math.sin(time * (happy ? 4.2 : 1.7)) * 2.2;

    ctx.fillStyle = '#704e46';
    ctx.strokeStyle = isHovered ? '#ffe59e' : '#241815';
    ctx.lineWidth = isHovered ? 3 : 2.2;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 20, 84, 21, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    const tailWag = Math.sin(time * (happy ? 6.5 : 1.6)) * (happy ? 13 : 5.5);
    ctx.strokeStyle = '#3b3336';
    ctx.lineWidth = 12;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx + 48, cy + 10);
    ctx.quadraticCurveTo(cx + 88, cy + 6 + tailWag, cx + 80, cy - 18 + tailWag * 0.6);
    ctx.stroke();
    ctx.strokeStyle = '#f5ede0';
    ctx.lineWidth = 8.5;
    ctx.beginPath();
    ctx.moveTo(cx + 82, cy - 10 + tailWag * 0.7);
    ctx.lineTo(cx + 80, cy - 18 + tailWag * 0.6);
    ctx.stroke();

    ctx.fillStyle = '#3b3336';
    ctx.strokeStyle = '#1c1414';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(cx + 6, cy - 4 - breath * 0.5, 58, 35 + breath * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#f5ede0';
    ctx.beginPath();
    ctx.ellipse(cx - 16, cy + 12, 26, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(cx - 38, cy + 15, 10.5, 6.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    const hx = cx - 36, hy = cy - 10 - breath * 0.3;
    const earTwitch = happy ? Math.sin(time * 14) * 2 : 0;
    ctx.fillStyle = '#3b3336';
    ctx.beginPath();
    ctx.moveTo(hx - 23, hy - 10);
    ctx.lineTo(hx - 27, hy - 33 + earTwitch);
    ctx.lineTo(hx - 6, hy - 21);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(hx + 6, hy - 21);
    ctx.lineTo(hx + 23, hy - 33 - earTwitch);
    ctx.lineTo(hx + 23, hy - 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#dca09c';
    ctx.beginPath();
    ctx.moveTo(hx - 21, hy - 14);
    ctx.lineTo(hx - 23, hy - 26 + earTwitch);
    ctx.lineTo(hx - 10, hy - 19);
    ctx.fill();

    ctx.fillStyle = '#3b3336';
    ctx.beginPath();
    ctx.ellipse(hx, hy, 26.5, 22, -0.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#f5ede0';
    ctx.beginPath();
    ctx.ellipse(hx - 2, hy + 8, 16, 10.5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#221818';
    ctx.lineWidth = 2.2;
    if (happy) {
      ctx.beginPath();
      ctx.arc(hx - 9.5, hy + 2, 4.8, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(hx + 7.5, hy + 2, 4.8, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
      ctx.fillStyle = 'rgba(235, 130, 130, 0.55)';
      ctx.beginPath();
      ctx.arc(hx - 15, hy + 7, 3.8, 0, Math.PI * 2);
      ctx.arc(hx + 13, hy + 7, 3.8, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.arc(hx - 9.5, hy - 1, 4.8, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(hx + 7.5, hy - 1, 4.8, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
      const zFloat = (time * 0.6) % 1;
      ctx.fillStyle = `rgba(240, 232, 216, ${0.7 * (1 - zFloat)})`;
      ctx.font = '600 13px "IBM Plex Mono", monospace';
      ctx.fillText('z', hx + 26 + zFloat * 10, hy - 23 - zFloat * 17);
    }

    ctx.fillStyle = '#d98884';
    ctx.beginPath();
    ctx.arc(hx - 1, hy + 6, 2.4, 0, Math.PI * 2);
    ctx.fill();

    for (let i = catState.hearts.length - 1; i >= 0; i--) {
      const h = catState.hearts[i];
      h.life -= dt * 0.75;
      h.y -= dt * 26;
      if (h.life <= 0) { catState.hearts.splice(i, 1); continue; }
      ctx.fillStyle = `rgba(244, 118, 122, ${h.life})`;
      ctx.font = '700 18px sans-serif';
      ctx.fillText('♥', h.x, h.y);
    }
  }

  function drawDeskCoffee(L, time, tNight) {
    const { x: gx, y: gy, w: gw, h: gh } = L.coffee;
    const isHovered = !bookOpen && hoveredHit && hoveredHit.id === 'coffee';

    ctx.fillStyle = '#6e4736';
    ctx.strokeStyle = '#241815';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(gx + gw * 0.5, gy + gh + 2, 32, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.save();
    roundRect(gx + 3, gy + 4, gw - 6, gh - 6, 6);
    ctx.clip();
    if (coffeeState.filled) {
      ctx.fillStyle = coffeeState.liquidColor;
      ctx.fillRect(gx, gy + 16, gw, gh - 16);
      if (coffeeState.milkLayer) {
        ctx.fillStyle = '#ecdcc2';
        ctx.fillRect(gx, gy + 14, gw, 16);
      } else {
        ctx.fillStyle = '#b97b45';
        ctx.fillRect(gx, gy + 15, gw, 6);
      }
      if (coffeeState.syrupLayer) {
        ctx.fillStyle = '#c86d28';
        ctx.fillRect(gx + 6, gy + 15, gw - 12, 3);
      }
    } else {
      ctx.fillStyle = 'rgba(236, 240, 232, 0.24)';
      ctx.fillRect(gx, gy + 20, gw, gh - 20);
    }
    ctx.restore();

    ctx.strokeStyle = isHovered ? '#ffe59e' : '#261a16';
    ctx.lineWidth = isHovered ? 3 : 2.2;
    roundRect(gx, gy, gw, gh, 7);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.fillRect(gx + 7, gy + 8, 5, gh - 16);

    if (coffeeState.filled && tNight < 0.85) {
      const steamAlpha = Math.max(0.18, 0.65 * (1 - tNight));
      ctx.strokeStyle = `rgba(255, 250, 240, ${steamAlpha})`;
      ctx.lineWidth = 2.2;
      ctx.lineCap = 'round';
      for (let s = 0; s < 2; s++) {
        const sx = gx + 17 + s * 15;
        const wave = Math.sin(time * 2.2 + s * 2) * 5;
        ctx.beginPath();
        ctx.moveTo(sx, gy - 4);
        ctx.quadraticCurveTo(sx + wave, gy - 18, sx - wave * 0.7, gy - 32);
        ctx.stroke();
      }
    }
  }

  function drawDigitalDeskClock(L, tNight, time) {
    const { x: cx, y: cy, w: cw, h: ch } = L.clock;
    ctx.fillStyle = 'rgba(30, 18, 12, 0.38)';
    roundRect(cx + 4, cy + 6, cw, ch, 8);
    ctx.fill();

    ctx.fillStyle = '#e7dec4';
    ctx.strokeStyle = '#241815';
    ctx.lineWidth = 2.4;
    roundRect(cx, cy, cw, ch, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#252321';
    roundRect(cx + 10, cy + 10, cw - 20, ch - 20, 5);
    ctx.fill();

    const clockText = formatNightClock(tNight);
    const [hh, mm] = clockText.split(':');
    const showColon = isRewinding || Math.sin(time * 3.2) > -0.35;

    ctx.fillStyle = isRewinding ? '#ffb482' : '#f2ead4';
    ctx.font = '600 24px "IBM Plex Mono", ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(hh, cx + cw * 0.32, cy + ch * 0.52);
    if (showColon) ctx.fillText(':', cx + cw * 0.50, cy + ch * 0.50);
    ctx.fillText(mm, cx + cw * 0.68, cy + ch * 0.52);
    ctx.textBaseline = 'alphabetic';
  }

  function drawVinylTurntable(L, time) {
    const { x: px, y: py, w: pwBox, h: phBox } = L.player;
    const playing = window.studyAudio && window.studyAudio.isPlaying();
    const isHovered = !bookOpen && hoveredHit && hoveredHit.id === 'player';

    ctx.fillStyle = '#6f4230';
    ctx.strokeStyle = isHovered ? '#ffe59e' : '#241815';
    ctx.lineWidth = isHovered ? 3 : 2.3;
    roundRect(px, py + 12, pwBox, phBox - 12, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#3b3332';
    roundRect(px + 8, py + 4, pwBox - 16, 26, 5);
    ctx.fill();
    ctx.stroke();

    const vx = px + pwBox * 0.45, vy = py + 15;
    ctx.save();
    ctx.translate(vx, vy);
    ctx.fillStyle = '#181618';
    ctx.beginPath();
    ctx.ellipse(0, 0, 48, 12.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(0, 0, 33, 8.5, 0, 0, Math.PI * 2);
    ctx.stroke();

    const ang = playing && !reduced.matches ? time * 2.2 : 0.4;
    ctx.fillStyle = '#d96846';
    ctx.beginPath();
    ctx.ellipse(0, 0, 15, 4.3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffe5b4';
    ctx.beginPath();
    ctx.arc(Math.cos(ang) * 6.5, Math.sin(ang) * 2, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.strokeStyle = '#d8b47c';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(px + pwBox - 20, py + 8);
    ctx.lineTo(playing ? vx + 24 : px + pwBox - 24, playing ? vy + 3 : py + 22);
    ctx.stroke();

    ctx.fillStyle = playing ? '#7be096' : '#8a5a52';
    ctx.beginPath();
    ctx.arc(px + 20, py + 44, 3.5, 0, Math.PI * 2);
    ctx.fill();

    if (playing) {
      const nShift = (time * 0.7) % 1;
      ctx.fillStyle = `rgba(255, 226, 158, ${1 - nShift})`;
      ctx.font = '600 16px sans-serif';
      ctx.fillText('♪', vx + Math.sin(time * 3) * 14, py - 8 - nShift * 26);
    }
  }

  function renderFrame(ts) {
    animFrame = 0;
    const dt = prevTs ? Math.min(0.08, (ts - prevTs) / 1000) : 0.016;
    prevTs = ts;
    const time = reduced.matches ? 10 : ts / 1000;

    const speed = reduced.matches ? 100 : (isRewinding ? 16 : 5.2);
    displayTime += (targetTime - displayTime) * Math.min(1, 1 - Math.exp(-dt * speed));
    if (Math.abs(targetTime - displayTime) < 0.0008) displayTime = targetTime;
    const tNight = clamp01(displayTime);

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const L = getLayout();

    ctx.clearRect(0, 0, vw, vh);
    ctx.fillStyle = '#221716';
    ctx.fillRect(0, 0, vw, vh);

    ctx.save();
    ctx.translate(offsetX, offsetY);
    ctx.scale(viewScale, viewScale);

    // 1. Back Wall (extended vertically -280..1120 so portrait/tall viewports never show empty black bars!)
    ctx.fillStyle = '#2d2224';
    ctx.fillRect(-120, -280, stageW + 240, 1400);
    ctx.fillStyle = '#36292b';
    ctx.fillRect(L.caseW, 536, stageW - 2 * L.caseW, 95);
    ctx.strokeStyle = '#1d1414';
    ctx.lineWidth = 2;
    const credStart = L.caseW + 28;
    const credEnd = stageW - L.caseW - 140;
    for (let dx = credStart; dx < credEnd; dx += 155) {
      ctx.strokeRect(dx, 550, 132, 70);
      ctx.fillStyle = '#241a1b';
      ctx.fillRect(dx + 50, 566, 30, 8);
    }

    // 2. Big Central Window & Time-Driven Night View
    drawCentralWindow(L, tNight, time);

    // 3. Left & Right Tall Bookcases + All Clickable Books & Brass Plaques
    drawBookcases(L, time);

    // 4. Warm Caramel-Walnut Foreground Study Desk & Under-Desk Drawers (extending to y=1120 for tall panes!)
    const deskGrad = ctx.createLinearGradient(0, 616, 0, 760);
    deskGrad.addColorStop(0, lampOn ? '#d98e54' : '#86583b');
    deskGrad.addColorStop(0.68, lampOn ? '#c47943' : '#6d452e');
    deskGrad.addColorStop(0.72, '#6f362b');
    deskGrad.addColorStop(1, '#3a1f1b');
    ctx.fillStyle = deskGrad;
    ctx.fillRect(-120, 616, stageW + 240, 144);

    // Under-desk walnut drawer fascia for tall/portrait viewports (y = 760 .. 1120)
    ctx.fillStyle = '#2a1816';
    ctx.fillRect(-120, 760, stageW + 240, 360);
    ctx.strokeStyle = '#190e0d';
    ctx.lineWidth = 2.4;
    const drawerCols = 3;
    const drawerSpan = (stageW - 80) / drawerCols;
    for (let di = 0; di < drawerCols; di++) {
      const dx = 40 + di * drawerSpan;
      ctx.fillStyle = '#36201d';
      roundRect(dx + 8, 782, drawerSpan - 16, 86, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#b68954';
      roundRect(dx + drawerSpan * 0.5 - 22, 820, 44, 8, 3);
      ctx.fill();
    }

    ctx.strokeStyle = '#221512';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-120, 616);
    ctx.lineTo(stageW + 120, 616);
    ctx.moveTo(-120, 720);
    ctx.lineTo(stageW + 120, 720);
    ctx.stroke();

    // Small terracotta potted plant on far-left desk corner
    ctx.fillStyle = '#6f3b2c';
    ctx.strokeStyle = '#221512';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(14, 564);
    ctx.lineTo(84, 564);
    ctx.lineTo(75, 636);
    ctx.lineTo(23, 636);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    const puffs = [[32, 534, 17], [50, 518, 21], [68, 535, 16], [50, 543, 17]];
    for (const [px, py, pr] of puffs) {
      ctx.fillStyle = '#b99f62';
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // 5. Interactive Desk Objects: Fish Tank, Lamp, Pet Cat, Coffee Cup, Digital Clock, Turntable
    drawFishTank(L, dt, time);
    drawDeskLamp(L);
    drawPetCat(L, dt, time);
    drawDeskCoffee(L, time, tNight);
    drawDigitalDeskClock(L, tNight, time);
    drawVinylTurntable(L, time);

    // Night-time ambient darkening veil as reading progresses from 20:00 (0) to 04:00 (1)
    const nightShade = lerp(0.02, 0.38, tNight) + (lampOn ? 0 : 0.16);
    if (nightShade > 0.01) {
      ctx.fillStyle = `rgba(10, 14, 28, ${nightShade})`;
      ctx.fillRect(-120, -280, stageW + 240, 1400);
      drawDigitalDeskClock(L, tNight, time);
    }

    // Floating feedback hints
    for (let i = floatHints.length - 1; i >= 0; i--) {
      const fh = floatHints[i];
      fh.life -= dt * 0.85;
      fh.y -= dt * 22;
      if (fh.life <= 0) { floatHints.splice(i, 1); continue; }
      ctx.save();
      ctx.font = '600 14px "Inter", "PingFang SC", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = `rgba(255, 244, 214, ${fh.life})`;
      ctx.shadowColor = 'rgba(0,0,0,0.8)';
      ctx.shadowBlur = 6;
      ctx.fillText(fh.text, fh.x, fh.y);
      ctx.restore();
    }

    // Hover Tooltip in Panoramic Mode
    if (!bookOpen && hoveredHit) {
      const label = lang === 'en' ? hoveredHit.labelEn : hoveredHit.labelZh;
      ctx.save();
      ctx.font = '600 13.5px "Inter", "PingFang SC", sans-serif';
      const tw = ctx.measureText(label).width + 24;
      const tx = Math.max(12, Math.min(stageW - tw - 12, mouseStage.x - tw * 0.5));
      const ty = Math.max(24, mouseStage.y - 38);
      ctx.fillStyle = 'rgba(24, 18, 16, 0.9)';
      ctx.strokeStyle = 'rgba(242, 210, 142, 0.78)';
      ctx.lineWidth = 1.4;
      roundRect(tx, ty, tw, 28, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#f8f0dc';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, tx + tw * 0.5, ty + 14.5);
      ctx.restore();
    }

    ctx.restore();

    if (!reduced.matches || Math.abs(targetTime - displayTime) > 0.001 || floatHints.length > 0) {
      animFrame = requestAnimationFrame(renderFrame);
    }
  }

  function schedule() {
    if (!animFrame && !document.hidden) animFrame = requestAnimationFrame(renderFrame);
  }

  canvas.addEventListener('pointermove', e => {
    if (bookOpen) {
      hoveredHit = null;
      canvas.style.cursor = 'default';
      return;
    }
    mouseStage = clientToStage(e.clientX, e.clientY);
    const zones = getHitZones();
    hoveredHit = zones.find(z =>
      mouseStage.x >= z.x && mouseStage.x <= z.x + z.w &&
      mouseStage.y >= z.y && mouseStage.y <= z.y + z.h
    ) || null;
    canvas.style.cursor = hoveredHit ? 'pointer' : 'default';
    if (reduced.matches) schedule();
  });

  canvas.addEventListener('click', e => {
    if (bookOpen) return;
    const pt = clientToStage(e.clientX, e.clientY);
    const hit = getHitZones().find(z =>
      pt.x >= z.x && pt.x <= z.x + z.w &&
      pt.y >= z.y && pt.y <= z.y + z.h
    );
    if (!hit) return;

    if (hit.type === 'volume') {
      if (window.studyAudio) window.studyAudio.sfxClick(540);
      if (window.openStudyBook) window.openStudyBook(hit.vol);
    } else if (hit.type === 'tank') {
      feedFish();
    } else if (hit.type === 'cat') {
      petCat();
    } else if (hit.type === 'lamp') {
      lampOn = !lampOn;
      if (window.studyAudio) window.studyAudio.sfxClick(420);
      schedule();
    } else if (hit.type === 'coffee') {
      if (window.openCoffeeStation) window.openCoffeeStation();
    } else if (hit.type === 'player') {
      if (window.toggleMusicBar) window.toggleMusicBar();
    }
  });

  window.addEventListener('resize', () => { resize(); schedule(); });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { cancelAnimationFrame(animFrame); animFrame = 0; }
    else { prevTs = 0; schedule(); }
  });

  resize();
  schedule();

  window.studyRoom = {
    setLanguage(l) { lang = l; schedule(); },
    setBookOpen(open, bookKey = null) {
      bookOpen = Boolean(open);
      if (open) hasOpenedAnyBook = true;
      activeBookKey = open ? bookKey : null;
      hoveredHit = null;
      canvas.style.cursor = 'default';
      schedule();
    },
    setTimeState({ progress = 0, rewinding = false, mechanical = false }) {
      targetTime = clamp01(progress);
      isRewinding = Boolean(rewinding);
      isMechanical = Boolean(mechanical);
      schedule();
    },
    setCoffeeDrink({ recipeEn, recipeZh, liquidColor, milkLayer, syrupLayer }) {
      const { coffee } = getLayout();
      coffeeState.filled = true;
      coffeeState.recipeEn = recipeEn;
      coffeeState.recipeZh = recipeZh;
      coffeeState.liquidColor = liquidColor;
      coffeeState.milkLayer = milkLayer;
      coffeeState.syrupLayer = syrupLayer;
      coffeeState.freshness = 1;
      addFloatHint(coffee.x + coffee.w * 0.5, coffee.y - 20, tStr(`Fresh ${recipeEn}!`, `${recipeZh}已端上书桌 ☕`));
      schedule();
    },
    pickRandomVolume() {
      const featured = shelfBooks.filter(b => b.featured);
      const pool = featured.length ? featured : shelfBooks;
      return pool[Math.floor(Math.random() * pool.length)];
    },
    getFormattedTime() {
      return formatNightClock(targetTime);
    }
  };
})();
