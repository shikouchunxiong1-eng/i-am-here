/* Cozy Soft Pixel-Art Winter Study Room (1:1 pixel-art aesthetic inspired by reference):
   True low-res integer pixel-art buffer (~460x270) upscaled with nearest-neighbor (image-rendering: pixelated),
   zero vector strokes, soft warm umber/cocoa palette, sleeping Orange Tabby Cat on plaid cushion,
   3D rectangular glass aquarium with goldfish & feeding, cream ceramic coffee mug -> Espresso Machine modal,
   4-pane frosted winter window with streetlamp, snowy cottages & falling snow, fairy-lit bookshelves
   (each shelf area draws from one stage), arch-top analog clock (20:00 -> 04:00 + rewind),
   shelf record player, and a closed introduction on the desk. */
(() => {
  const canvas = document.getElementById('studyCanvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const gramophoneImage = new Image();
  gramophoneImage.src = 'assets/images/gramophone.png';
  gramophoneImage.addEventListener('load', () => schedule());
  const dataCenterImage = new Image();
  dataCenterImage.src = 'assets/images/data-center.png';
  dataCenterImage.addEventListener('load', () => schedule());
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');

  // Offscreen low-res pixel buffer for authentic crisp pixel art
  const pxCanvas = document.createElement('canvas');
  const pctx = pxCanvas.getContext('2d');

  const BASE_PH = 270;
  let pw = 450;       // logical pixel width (340..480 depending on aspect ratio — never clips bookshelves!)
  let fullPh = 270;   // total pixel height including seamless upper shelves / lower desk for tall side-panes
  let yOff = 0;       // vertical pixel offset of the 270px core stage inside fullPh
  let pixelScale = 3;

  let lang = 'en';
  let bookOpen = false;
  let activeBookKey = null;
  const guideButton = document.getElementById('deskGuideButton');
  let targetTime = 0;    // 0.0 (20:00) -> 1.0 (04:00)
  let displayTime = 0;
  let isRewinding = false;
  let isMechanical = false;
  let roomAwakened = false;
  let transformationStarted = 0;
  let sceneMix = 0;
  let restoring = false;
  const cycle = window.libraryCycle;
  const effects = window.makeCycleRoom?.({
    ctx: pctx, px, line: pxLine, glow: drawPixelGlow,
    bind: drawBinding, state: cycle, reduced
  });
  let lampOn = true;
  let hoveredHit = null;
  let mousePx = { x: -999, y: -999 };
  let prevTs = 0;
  let animFrame = 0;

  // Coffee mug state on desk (starts filled with warm dark coffee & steam like the reference image; clicking brews custom drinks!)
  const coffeeState = {
    filled: true,
    recipeEn: 'House Drip Coffee',
    recipeZh: '招牌滴滤咖啡',
    liquidColor: '#422214',
    milkLayer: false,
    syrupLayer: false
  };

  const catButton = document.getElementById('petCat');
  const catState = {
    touched: -Infinity,
    near: false,
    look: 0,
    petTimer: 0,
    hearts: []
  };

  // Goldfish inside the 3D rectangular aquarium
  const fishes = [
    { rx: 0.30, ry: 0.46, vx: 0.13, color: '#ee7b30', belly: '#ffd28e', tail: '#fff0d4', size: 1, phase: 0.3 },
    { rx: 0.64, ry: 0.56, vx: -0.11, color: '#f28d38', belly: '#ffe0a8', tail: '#fff5e2', size: 1, phase: 2.0 },
    { rx: 0.42, ry: 0.72, vx: 0.10, color: '#e66828', belly: '#ffc67a', tail: '#ffebd0', size: 0, phase: 3.7 },
    { rx: 0.78, ry: 0.40, vx: -0.12, color: '#f59c42', belly: '#ffe8ba', tail: '#ffffff', size: 0, phase: 5.1 }
  ];
  const fishFoods = [];
  let feederDue = false;
  let feederWait = 0;
  let lastHandFeedX = .58;
  let feederX = .58;
  let lastFeed = -Infinity;
  const tankBubbles = Array.from({ length: 10 }, (_, i) => ({
    rx: 0.14 + ((i * 29) % 68) / 100,
    ry: i / 10,
    speed: 0.15 + (i % 4) * 0.04
  }));

  const floatHints = [];

  // Shared cloth bindings, fore-edge and printer's mark for every book in the room.
  const cloth = [
    { color: '#945849', light: '#ae7561', shade: '#643b34' },
    { color: '#646f59', light: '#88927a', shade: '#454e40' },
    { color: '#526775', light: '#738793', shade: '#374954' },
    { color: '#997449', light: '#b79466', shade: '#6b5035' }
  ];
  const bindingInk = '#382c28';
  const pageEdge = '#cebc99';
  const pageCream = '#efe3c9';

  // Five distinct volumes, scattered across the two shelves.
  const FEATURED_SPECS = [
    { id: 1, roman: 'I', shelf: 'L', row: 0, u: 0.24, w: 10, h: 28, titleEn: 'A Small Question', titleZh: '一个小问题' },
    { id: 2, roman: 'II', shelf: 'R', row: 0, u: 0.62, w: 10, h: 28, titleEn: 'Borrowed Words', titleZh: '借来的词句' },
    { id: 3, roman: 'III', shelf: 'L', row: 2, u: 0.18, w: 10, h: 28, titleEn: 'The Space Between Us', titleZh: '我们之间的空隙' },
    { id: 4, roman: 'IV', shelf: 'R', row: 1, u: 0.72, w: 10, h: 28, titleEn: 'What We Leave Unsaid', titleZh: '那些没有说出口的' },
    { id: 5, roman: 'V', shelf: 'R', row: 2, u: 0.28, w: 10, h: 28, titleEn: 'A Voice of My Own', titleZh: '属于我的声音' }
  ];

  let seed = 20261209;
  function rnd() {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  }

  // Falling snowflakes outside the 4-pane window (gentle snow always; denser blizzard when snow audio toggled!)
  const snowflakes = Array.from({ length: 78 }, (_, i) => ({
    u: rnd(),
    v: rnd(),
    size: i % 5 === 0 ? 2 : 1,
    speedY: 0.055 + rnd() * 0.085,
    swayAmp: 0.012 + rnd() * 0.02,
    swayFreq: 1.1 + rnd() * 1.6,
    phase: rnd() * Math.PI * 2,
    extraOnly: i >= 38 // first 38 flakes fall gently all the time; remaining 40 join when Snow Wind button is active!
  }));

  const skyStars = Array.from({ length: 28 }, () => ({
    u: 0.05 + rnd() * 0.90,
    v: 0.04 + rnd() * 0.34,
    phase: rnd() * Math.PI * 2
  }));

  const shelfRowsY = [27, 75, 123, 171];
  let shelfBooks = [];

  function tStr(en, zh) { return lang === 'en' ? en : zh; }
  function lerp(a, b, k) { return a + (b - a) * k; }
  function clamp01(v) { return Math.max(0, Math.min(1, v)); }
  function lerpRGB(c1, c2, k) {
    return [
      Math.round(lerp(c1[0], c2[0], k)),
      Math.round(lerp(c1[1], c2[1], k)),
      Math.round(lerp(c1[2], c2[2], k))
    ];
  }
  function rgb(arr, a = 1) {
    return a < 1 ? `rgba(${arr[0]},${arr[1]},${arr[2]},${a})` : `rgb(${arr[0]},${arr[1]},${arr[2]})`;
  }

  /* ==========================================================================
     INTEGER PIXEL-ART PRIMITIVES (No anti-aliased vector strokes!)
     ========================================================================== */
  function px(x, y, w, h, color) {
    if (color) pctx.fillStyle = color;
    const ix = Math.round(x), iy = Math.round(y);
    const iw = Math.max(1, Math.round(w)), ih = Math.max(1, Math.round(h));
    pctx.fillRect(ix, iy, iw, ih);
  }

  function dot(x, y, color) {
    if (color) pctx.fillStyle = color;
    pctx.fillRect(Math.round(x), Math.round(y), 1, 1);
  }

  // Crisp 1px Bresenham integer pixel line
  function pxLine(x0, y0, x1, y1, color, thickness = 1) {
    if (color) pctx.fillStyle = color;
    let ix0 = Math.round(x0), iy0 = Math.round(y0);
    const ix1 = Math.round(x1), iy1 = Math.round(y1);
    const dx = Math.abs(ix1 - ix0), sx = ix0 < ix1 ? 1 : -1;
    const dy = -Math.abs(iy1 - iy0), sy = iy0 < iy1 ? 1 : -1;
    let err = dx + dy;
    const off = Math.floor(thickness / 2);
    while (true) {
      pctx.fillRect(ix0 - off, iy0 - off, thickness, thickness);
      if (ix0 === ix1 && iy0 === iy1) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; ix0 += sx; }
      if (e2 <= dx) { err += dx; iy0 += sy; }
    }
  }

  // Crisp integer scanline-filled pixel oval (zero blurry edge AA!)
  function pxOval(cx, cy, rx, ry, fillCol, outlineCol = null) {
    const icx = Math.round(cx), icy = Math.round(cy);
    const irx = Math.max(1, Math.round(rx)), iry = Math.max(1, Math.round(ry));
    const spans = [];
    for (let dy = -iry; dy <= iry; dy++) {
      const ny = dy / (iry + 0.35);
      const span = Math.floor(irx * Math.sqrt(Math.max(0, 1 - ny * ny)));
      spans.push({ dy, span });
    }
    if (fillCol) {
      pctx.fillStyle = fillCol;
      for (const { dy, span } of spans) {
        pctx.fillRect(icx - span, icy + dy, span * 2 + 1, 1);
      }
    }
    if (outlineCol) {
      pctx.fillStyle = outlineCol;
      for (let i = 0; i < spans.length; i++) {
        const { dy, span } = spans[i];
        if (i === 0 || i === spans.length - 1) {
          pctx.fillRect(icx - span, icy + dy, span * 2 + 1, 1);
        } else {
          const prevSpan = spans[i - 1].span;
          const nextSpan = spans[i + 1].span;
          const edge = Math.max(1, Math.max(span - prevSpan, span - nextSpan));
          pctx.fillRect(icx - span, icy + dy, edge, 1);
          pctx.fillRect(icx + span - edge + 1, icy + dy, edge, 1);
        }
      }
    }
  }

  // Crisp integer scanline polygon fill
  function pxPoly(pts, fillCol, outlineCol = null) {
    const ipts = pts.map(([x, y]) => [Math.round(x), Math.round(y)]);
    let minY = Infinity, maxY = -Infinity;
    for (const [, y] of ipts) { if (y < minY) minY = y; if (y > maxY) maxY = y; }
    if (fillCol) {
      pctx.fillStyle = fillCol;
      for (let y = minY; y <= maxY; y++) {
        const xs = [];
        for (let i = 0; i < ipts.length; i++) {
          const [x1, y1] = ipts[i];
          const [x2, y2] = ipts[(i + 1) % ipts.length];
          if ((y1 <= y && y2 > y) || (y2 <= y && y1 > y)) {
            xs.push(x1 + ((y - y1) * (x2 - x1)) / (y2 - y1));
          }
        }
        xs.sort((a, b) => a - b);
        for (let k = 0; k + 1 < xs.length; k += 2) {
          const xStart = Math.round(xs[k]);
          const xEnd = Math.round(xs[k + 1]);
          pctx.fillRect(xStart, y, Math.max(1, xEnd - xStart + 1), 1);
        }
      }
    }
    if (outlineCol) {
      for (let i = 0; i < ipts.length; i++) {
        const [x1, y1] = ipts[i];
        const [x2, y2] = ipts[(i + 1) % ipts.length];
        pxLine(x1, y1, x2, y2, outlineCol, 1);
      }
    }
  }

  // Responsive layout matching reference image proportions across 340..480 pixel widths
  function getLayout() {
    const tWide = clamp01((pw - 340) / (480 - 340));
    const caseW = Math.round(lerp(78, 108, tWide));
    const winX = caseW + 10;
    const winW = pw - 2 * (caseW + 10);
    const deskY = yOff + 190;

    // Left 3D rectangular aquarium
    const tankX = Math.round(lerp(24, 42, tWide));
    const tankW = Math.round(lerp(66, 84, tWide));
    const tankH = 56;
    const tankY = deskY - 24;

    // Brass lamp left of the cat
    const lampX = tankX + tankW + Math.round(lerp(14, 22, tWide));
    const lampY = deskY + 8;

    // Reserve the far-right corner for the cup, handle, saucer and steam.
    const mugX = pw - Math.round(lerp(40, 53, tWide));
    const mugY = deskY + 14;

    // Center sleeping orange tabby cat on plaid pillow
    const catX = Math.round(pw * 0.515);
    const catY = deskY + 12;

    // Arch-top wooden analog desk clock to the right of cat
    const clockX = catX + Math.round(lerp(56, 70, tWide));
    const clockY = deskY - 12;

    // The closed guide sits further right on the open desk space between the clock and the coffee mug.
    const noteX = catX + Math.round(lerp(56, 76, tWide));
    const noteY = deskY + 16;

    // A full-sized gramophone occupies the bottom right shelf.
    const radioW = Math.min(76, caseW - 16);
    const radioX = pw - caseW + Math.round((caseW - radioW) / 2);
    const radioY = yOff + 128;

    return {
      tWide, caseW, deskY,
      win: { x: winX, y: yOff + 0, w: winW, h: 166 },
      tank: { x: tankX, y: tankY, w: tankW, h: tankH, depth: 14 },
      lamp: { bx: lampX, by: lampY, shadeX: lampX + 22, shadeY: yOff + 122 },
      mug: { x: mugX, y: mugY, w: 20, h: 20 },
      cat: { cx: catX, cy: catY },
      // Keep the feet on the console in the stretched portrait artwork too.
      consoleCat: { x: Math.round(pw / 2), y: Math.round(fullPh * .625) },
      clock: { x: clockX, y: clockY, w: 22, h: 26 },
      notebook: { x: noteX, y: noteY, w: 38, h: 39 },
      radio: { x: radioX, y: radioY, w: radioW, h: 43 }
    };
  }

  function rebuildShelfBooks() {
    const L = getLayout();
    const { caseW } = L;
    shelfBooks = [];
    let lSeed = 441209;
    const sRnd = () => {
      lSeed = (lSeed * 1664525 + 1013904223) >>> 0;
      return lSeed / 4294967296;
    };

    let extraIdx = 0;
    const shelfCounts = new Map();

    // Place the featured volumes first
    const featured = FEATURED_SPECS.map(spec => {
      const innerStart = spec.shelf === 'L' ? 6 : (pw - caseW + 6);
      const innerSpan = caseW - 14 - spec.w;
      const x = Math.round(innerStart + spec.u * innerSpan);
      const y = yOff + shelfRowsY[spec.row] - spec.h;
      return {
        key: 'vol-' + spec.id,
        featured: true,
        stacked: false,
        id: spec.id,
        roman: spec.roman,
        shelf: spec.shelf,
        row: spec.row,
        x, y, w: spec.w, h: spec.h,
        ...cloth[(spec.id - 1) % cloth.length],
        titleEn: spec.titleEn,
        titleZh: spec.titleZh
      };
    });

    function addExtraBook(props) {
      const folioNum = extraIdx + 9;
      extraIdx++;
      // Upper left, lower left and the three right rows form five regions.
      const row = props.row ?? -1;
      const stageId = props.shelf === 'L'
        ? (row >= 2 ? 3 : 1)
        : (row < 1 ? 2 : row === 1 ? 4 : 5);
      const stage = FEATURED_SPECS[stageId - 1];
      const rowKey = props.shelf + (props.row ?? ('attic-' + (yOff - props.y - props.h)));
      const ordinal = shelfCounts.get(rowKey) || 0;
      shelfCounts.set(rowKey, ordinal + 1);
      shelfBooks.push({
        key: cycle ? rowKey + '-' + ordinal : 'folio-' + folioNum,
        featured: false,
        ...props,
        id: stage.id,
        roman: stage.roman,
        titleEn: stage.titleEn,
        titleZh: stage.titleZh
      });
    }

    // Reserve slots for cozy shelf knick-knacks (plants, mini frames, box, radio) matching the reference image!
    function isReserved(side, rowIdx, x, w) {
      if (side === 'L' && rowIdx === 1 && x < 64) return true; // pothos plant + 2 mini framed pictures
      if (side === 'L' && rowIdx === 3 && x < 24) return true; // kraft box with mini cat figurine
      if (side === 'R' && rowIdx === 1 && x > pw - caseW + 30 && x < pw - caseW + 52) return true; // white succulent pot
      if (side === 'R' && rowIdx === 2 && x > pw - 28) return true; // glass apothecary jar
      if (side === 'R' && rowIdx === 3) return true; // Gramophone fills this shelf.
      return false;
    }

    shelfRowsY.forEach((rowBottomLocal, rowIdx) => {
      const yb = yOff + rowBottomLocal;
      for (const side of ['L', 'R']) {
        const xStart = side === 'L' ? 6 : (pw - caseW + 6);
        const xEnd = side === 'L' ? (caseW - 6) : (pw - 6);
        const rowFeat = featured.filter(f => f.shelf === side && f.row === rowIdx);

        // Add horizontal stacked books on Left Row 2.
        if (side === 'L' && rowIdx === 2) {
          const stackW = Math.min(28, xEnd - 4 - (xStart + 38));
          if (stackW >= 18) {
            const sx = xEnd - stackW - 2;
            const sh = 15;
            if (!rowFeat.some(v => sx + stackW > v.x - 1 && sx < v.x + v.w + 1)) {
              addExtraBook({
                stacked: true, shelf: side, row: rowIdx,
                x: sx, y: yb - sh, w: stackW, h: sh,
                ...cloth[0]
              });
            }
          }
        }

        let x = xStart;
        while (x < xEnd - 5) {
          if (isReserved(side, rowIdx, x, 6)) { x += 4; continue; }
          const hitF = [...rowFeat, ...shelfBooks.filter(b => b.shelf === side && b.row === rowIdx)]
            .find(v => x + 6 > v.x - 1 && x < v.x + v.w + 1);
          if (hitF) { x = hitF.x + hitF.w + 1; continue; }
          const w = 5 + Math.floor(sRnd() * 4);
          if ([...rowFeat, ...shelfBooks.filter(b => b.shelf === side && b.row === rowIdx)]
            .some(v => x + w > v.x && x < v.x + v.w)) {
            x += 2; continue;
          }
          const h = 18 + Math.floor(sRnd() * 7);
          const cover = cloth[Math.floor(sRnd() * cloth.length)];
          addExtraBook({
            stacked: false, shelf: side, row: rowIdx,
            x, y: yb - h, w, h,
            ...cover
          });
          x += w + 1;
        }
      }
    });

    for (let shelfY = yOff - 21; shelfY > 6; shelfY -= 46) {
      for (const side of ['L', 'R']) {
        const offset = side === 'L' ? 0 : pw - caseW;
        let x = offset + 8;
        while (x < offset + caseW - 13) {
          const w = 5 + Math.floor(sRnd() * 4);
          const h = 17 + Math.floor(sRnd() * 8);
          addExtraBook({
            shelf: side, x, y: shelfY - h, w, h,
            ...cloth[Math.floor(sRnd() * cloth.length)]
          });
          x += w + 2;
        }
      }
    }

    shelfBooks.push(...featured);
  }

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const vw = Math.max(320, window.innerWidth);
    const vh = Math.max(320, window.innerHeight);
    canvas.width = Math.max(1, Math.round(vw * dpr));
    canvas.height = Math.max(1, Math.round(vh * dpr));

    // Responsive pixel grid: width adapts 340..476 so left & right bookshelves NEVER clip!
    pw = Math.max(340, Math.min(476, Math.round(BASE_PH * (vw / vh))));
    pixelScale = vw / pw;
    fullPh = Math.max(BASE_PH, Math.ceil(vh / pixelScale));
    if (BASE_PH * pixelScale > vh) {
      pixelScale = vh / BASE_PH;
      pw = Math.max(340, Math.min(480, Math.ceil(vw / pixelScale)));
      fullPh = BASE_PH;
    }
    yOff = Math.floor((fullPh - BASE_PH) * 0.52);

    pxCanvas.width = pw;
    pxCanvas.height = fullPh;
    pctx.imageSmoothingEnabled = false;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = false;
    rebuildShelfBooks();
    const note = getLayout().notebook;
    // A native button occupies the same projected coordinates as the painted notebook.
    const left = (vw - pw * pixelScale) / 2 + (note.x - 3) * pixelScale;
    const top = (vh - fullPh * pixelScale) / 2 + (note.y - 3) * pixelScale;
    guideButton.style.left = left + 'px';
    guideButton.style.top = top + 'px';
    guideButton.style.width = (note.w + 5) * pixelScale + 'px';
    guideButton.style.height = (note.h + 3) * pixelScale + 'px';
    placeCat();
  }

  function placeCat() {
    if (!catButton) return;
    const {cat, consoleCat} = getLayout();
    const area = roomAwakened
      ? [consoleCat.x - 50, consoleCat.y - 52, 100, 60]
      : [cat.cx - 48, cat.cy - 24, 96, 46];
    const [x,y,w,h] = area;
    const style = catButton.style;
    style.left = (window.innerWidth - pw * pixelScale) / 2 + x * pixelScale + 'px';
    style.top = (window.innerHeight - fullPh * pixelScale) / 2 + y * pixelScale + 'px';
    style.width = w * pixelScale + 'px';
    style.height = h * pixelScale + 'px';
    catButton.hidden = bookOpen;
    catButton.setAttribute('aria-label', roomAwakened
      ? tStr('Pet the porcelain cat', '摸摸白瓷猫')
      : cycle.returned ? tStr('Pet the blue-eyed tabby', '摸摸蓝眼睛的橘猫') : tStr('Pet the tabby', '摸摸橘猫'));
  }

  function resetCat() {
    catState.touched = -Infinity;
    catState.petTimer = 0;
    catState.hearts.length = 0;
    catState.near = false;
    catState.look = 0;
    placeCat();
  }

  function clientToPx(clientX, clientY) {
    const drawW = pw * pixelScale;
    const drawH = fullPh * pixelScale;
    const ox = (window.innerWidth - drawW) * 0.5;
    const oy = (window.innerHeight - drawH) * 0.5;
    return {
      x: (clientX - ox) / pixelScale,
      y: (clientY - oy) / pixelScale
    };
  }

  function formatNightClock(progress01) {
    const totalMinutes = Math.round(20 * 60 + progress01 * 8 * 60) % (24 * 60);
    const hh = String(Math.floor(totalMinutes / 60)).padStart(2, '0');
    const mm = String(totalMinutes % 60).padStart(2, '0');
    return `${hh}:${mm}`;
  }

  function getHitZones(racks = roomAwakened) {
    const L = getLayout();
    if (racks) {
      const stages = shelfBooks.filter(b => b.featured).sort((a, b) => a.id - b.id);
      const rackHeight = fullPh * .78;
      const areas = [
        { stage: 1, x: 0, y: 0, w: L.caseW, h: rackHeight * .5 },
        { stage: 3, x: 0, y: rackHeight * .5, w: L.caseW, h: rackHeight * .5 },
        { stage: 2, x: pw - L.caseW, y: 0, w: L.caseW, h: rackHeight / 3 },
        { stage: 4, x: pw - L.caseW, y: rackHeight / 3, w: L.caseW, h: rackHeight / 3 },
        { stage: 5, x: pw - L.caseW, y: rackHeight * 2 / 3, w: L.caseW, h: rackHeight / 3 }
      ];
      return areas.map(area => {
        const vol = stages[area.stage - 1];
        return {
          ...area, type: 'volume', id: vol.key, vol,
          labelEn: `${vol.roman} · ${vol.titleEn}`,
          labelZh: `${vol.roman} · ${vol.titleZh}`
        };
      });
    }
    const zones = [];

    for (let i = shelfBooks.length - 1; i >= 0; i--) {
      const b = shelfBooks[i];
      zones.push({
        type: 'volume',
        id: b.key,
        vol: b,
        x: b.x - 1,
        y: b.y - 2,
        w: b.w + 2,
        h: b.h + (isSuggested(b) ? 12 : 3),
        labelEn: `${b.roman} · ${b.titleEn}` + (isSuggested(b) ? ' · Set aside for you' : ''),
        labelZh: `${b.roman} · ${b.titleZh}` + (isSuggested(b) ? ' · 替你留的书' : '')
      });
    }

    // The aquarium and other foreground objects are painted over the shelves.
    const bookZones = zones.splice(0);
    zones.push(
      {
        type: 'tank',
        id: 'tank',
        x: L.tank.x,
        y: L.tank.y - L.tank.depth,
        w: L.tank.w + L.tank.depth,
        h: L.tank.h + L.tank.depth + 2,
        labelEn: 'Aquarium · Click to Feed Goldfish',
        labelZh: '玻璃鱼缸 · 点击喂小金鱼'
      },
      {
        type: 'coffee',
        id: 'coffee',
        x: L.mug.x - 5,
        y: L.mug.y - 6,
        w: L.mug.w + 8,
        h: L.mug.h + 10,
        labelEn: `${coffeeState.recipeEn} · Click to Brew Coffee`,
        labelZh: `${coffeeState.recipeZh} · 点击去咖啡机冲泡咖啡`
      },
      {
        type: 'lamp',
        id: 'lamp',
        x: L.lamp.bx - 12,
        y: L.lamp.shadeY - 10,
        w: 44,
        h: L.lamp.by - L.lamp.shadeY + 12,
        labelEn: lampOn ? 'Brass Desk Lamp · Click to Turn Off' : 'Brass Desk Lamp · Click to Turn On',
        labelZh: lampOn ? '黄铜台灯 · 点击关灯' : '黄铜台灯 · 点击开灯'
      },
      {
        type: 'cat',
        id: 'cat',
        x: L.cat.cx - 48,
        y: L.cat.cy - 24,
        w: 96,
        h: 46,
        labelEn: catButton ? 'Orange tabby · Click to pet' : 'Sleeping Orange Tabby · Click to Pet',
        labelZh: catButton ? '橘猫 · 点击摸摸它' : '熟睡的橘猫 · 点击撸猫'
      },
      {
        type: 'clock',
        id: 'clock',
        x: L.clock.x - 2,
        y: L.clock.y - 2,
        w: L.clock.w + 4,
        h: L.clock.h + 4,
        labelEn: `Study Clock (${formatNightClock(displayTime)}) · Advances as You Read`,
        labelZh: `书桌木钟（当前 ${formatNightClock(displayTime)}）· 随翻页入夜推进`
      },
      {
        type: 'player',
        id: 'player',
        x: L.radio.x - 2,
        y: L.radio.y - 3,
        w: L.radio.w + 4,
        h: L.radio.h + 5,
        labelEn: cycle?.returned ? 'Stereo · Click to play or pause' : 'Gramophone · Click to play or pause',
        labelZh: cycle?.returned ? '音响 · 点击播放或暂停音乐' : '留声机 · 点击播放或暂停音乐'
      }
    );
    // The blue ribbon hangs just in front of the gramophone on shelf V.
    const reserved = bookZones.findIndex(zone => isSuggested(zone.vol));
    if (reserved !== -1) zones.unshift(...bookZones.splice(reserved, 1));
    return [...zones, ...bookZones];
  }

  function addFloatHint(pxX, pxY, text) {
    floatHints.push({ pxX, pxY, text, life: 1.0 });
  }

  function isSuggested(book) {
    return book.featured && !roomAwakened && cycle?.suggestedStage === book.id;
  }

  function feedFish(point, automatic = false) {
    const { tank } = getLayout();
    if (!automatic) window.studyAudio?.sfxBubble();
    if (automatic) lastFeed = performance.now();
    else lastHandFeedX = Math.max(0.18, Math.min(0.82, (point.x - tank.x - 4) / (tank.w - 8)));
    const foodX = automatic ? feederX : lastHandFeedX;
    if (fishFoods.length > 30) fishFoods.splice(0, fishFoods.length - 30);
    for (let i = 0; i < 7; i++) {
      fishFoods.push({
        rx: Math.max(0.16, Math.min(0.84, foodX + (Math.random() - 0.5) * 0.09)),
        ry: automatic ? -0.16 - Math.random() * .16 : 0.24 + Math.random() * 0.02,
        automatic, eaten: false
      });
    }
    if (!automatic) {
      addFloatHint(tank.x + tank.w * 0.5, tank.y - 16, tStr('Sprinkled fish food!', '撒了鱼食 ♪'));
      schedule();
    }
  }

  function petCat() {
    const { cat } = getLayout();
    if (bookOpen) return;
    if (catButton) {
      const now = performance.now();
      if (now - catState.touched < 200) return;
      catState.touched = now;
    }
    window.studyAudio?.sfxPurr(roomAwakened);
    if (roomAwakened) { schedule(); return; }
    catState.petTimer = 2.8;
    catState.hearts.push({
      x: cat.cx - 14 + (Math.random() - 0.5) * 20,
      y: cat.cy - 20,
      life: 1.0
    });
    if (!catButton) addFloatHint(cat.cx - 6, cat.cy - 28, tStr('Meow… ♥', '喵…… ♥'));
    schedule();
  }

  // Soft pixel-quantized radial warm light glow drawn directly onto low-res pxCanvas
  function drawPixelGlow(cx, cy, radius, rgbaInner) {
    const ix = Math.round(cx), iy = Math.round(cy), ir = Math.max(2, Math.round(radius));
    const g = pctx.createRadialGradient(ix, iy, 1, ix, iy, ir);
    g.addColorStop(0, rgbaInner);
    g.addColorStop(1, 'rgba(255, 200, 110, 0)');
    pctx.fillStyle = g;
    pctx.fillRect(ix - ir, iy - ir, ir * 2, ir * 2);
  }

  /* ==========================================================================
     1. 4-PANE FROSTED WINTER WINDOW + STREETLAMP + SNOWY COTTAGES + SNOWFALL
     ========================================================================== */
  function drawSnowyWindow(L, tNight, time) {
    const { x: wx, y: wy, w: ww, h: wh } = L.win;

    // Winter night sky palette (20:00 soft dusty slate-blue -> 04:00 deep midnight obsidian-navy)
    const skyTop = lerpRGB([39, 53, 74], [12, 17, 28], tNight);
    const skyMid = lerpRGB([56, 74, 98], [19, 27, 43], tNight);
    const skyBot = lerpRGB([77, 97, 122], [29, 39, 58], tNight);

    // Paint sky in crisp horizontal pixel bands (classic pixel-art sky banding!)
    const bands = 14;
    for (let b = 0; b < bands; b++) {
      const k = b / (bands - 1);
      const col = k < 0.55 ? lerpRGB(skyTop, skyMid, k / 0.55) : lerpRGB(skyMid, skyBot, (k - 0.55) / 0.45);
      const by0 = wy + Math.floor((b / bands) * wh);
      const by1 = wy + Math.floor(((b + 1) / bands) * wh);
      px(wx, by0, ww, by1 - by0 + 1, rgb(col));
    }

    pctx.save();
    pctx.beginPath();
    pctx.rect(wx + 4, wy + 2, ww - 8, wh - 10);
    pctx.clip();

    // Twinkling pixel stars emerging deeper into the night
    const starAlpha = clamp01(0.2 + tNight * 0.85);
    for (const s of skyStars) {
      if (Math.sin(time * 1.8 + s.phase) > -0.2) {
        dot(wx + s.u * ww, wy + s.v * wh, `rgba(226, 238, 252, ${starAlpha * 0.75})`);
      }
    }

    // Pixel Crescent Moon arcing across upper panes from 20:00 -> 04:00 (reverses on rewind!)
    const moonX = Math.round(wx + ww * lerp(0.22, 0.80, tNight));
    const moonY = Math.round(wy + 12 + (1 - Math.sin(tNight * Math.PI * 0.85 + 0.15)) * 18);
    drawPixelGlow(moonX, moonY, 15, 'rgba(255, 240, 196, 0.25)');
    pxOval(moonX, moonY, 5, 5, '#faecc4');
    pxOval(moonX + 2, moonY - 1, 4, 4, rgb(lerpRGB(skyTop, skyMid, 0.4)));

    // Distant snowy pine hills
    const snowDark = rgb(lerpRGB([82, 102, 126], [34, 46, 66], tNight));
    const snowMid = rgb(lerpRGB([116, 138, 162], [50, 65, 90], tNight));
    const snowBright = rgb(lerpRGB([154, 176, 198], [68, 86, 114], tNight));
    for (let x = 0; x < ww; x++) {
      const h1 = Math.round(108 + Math.sin(x * 0.045) * 8 + Math.cos(x * 0.02) * 5);
      px(wx + x, wy + h1, 1, wh - h1, snowDark);
    }

    // Cozy Snow-Roofed Cottages on right & center-left (matching reference image!)
    const houseWall = rgb(lerpRGB([48, 56, 72], [22, 27, 38], tNight));
    const c1x = wx + Math.round(ww * 0.54);
    const c1y = wy + 96;
    // Cottage 1 body & snowy gable roof
    px(c1x, c1y + 10, 38, 32, houseWall);
    pxPoly([[c1x - 3, c1y + 11], [c1x + 19, c1y], [c1x + 41, c1y + 11]], snowBright);
    px(c1x + 29, c1y - 2, 5, 8, houseWall); // chimney
    px(c1x + 28, c1y - 3, 7, 2, snowBright);

    // Cottage 2 further back
    const c2x = wx + Math.round(ww * 0.30);
    const c2y = wy + 104;
    px(c2x, c2y + 8, 26, 22, houseWall);
    pxPoly([[c2x - 2, c2y + 9], [c2x + 13, c2y + 1], [c2x + 28, c2y + 9]], snowMid);

    // Warm Cottage Windows (go to sleep one by one as clock approaches 04:00!)
    if (tNight < 0.78) {
      drawPixelGlow(c1x + 18, c1y + 23, 14, 'rgba(255, 196, 102, 0.28)');
      px(c1x + 11, c1y + 18, 5, 7, '#f5be67');
      px(c1x + 18, c1y + 18, 5, 7, '#e8a84d');
    }
    if (tNight < 0.52) {
      px(c1x + 15, c1y + 7, 4, 4, '#f2ba63'); // attic window
      px(c2x + 8, c2y + 13, 4, 5, '#e8a84d');
      px(c2x + 15, c2y + 13, 4, 5, '#dba048');
    }

    // Foreground snowy ground drift & wooden picket fence
    for (let x = 0; x < ww; x++) {
      const sy = Math.round(135 + Math.sin(x * 0.06 + 1) * 4);
      px(wx + x, wy + sy, 1, wh - sy, snowMid);
      px(wx + x, wy + sy, 1, 2, snowBright);
    }
    const fenceCol = rgb(lerpRGB([58, 52, 60], [26, 25, 34], tNight));
    for (let fx = c1x - 8; fx < c1x + 48; fx += 5) {
      px(fx, wy + 131, 2, 10, fenceCol);
      px(fx, wy + 130, 2, 1, snowBright);
    }
    px(c1x - 8, wy + 134, 56, 1, fenceCol);

    // Bare snow-dusted winter trees on left & right outside window (with snow resting on branches!)
    const treeCol = rgb(lerpRGB([44, 46, 58], [20, 22, 30], tNight));
    pxLine(wx + 12, wy + 136, wx + 18, wy + 16, treeCol, 3);
    pxLine(wx + 16, wy + 54, wx + 36, wy + 24, treeCol, 2);
    pxLine(wx + 16, wy + 53, wx + 36, wy + 23, snowMid, 1);
    pxLine(wx + 25, wy + 39, wx + 44, wy + 31, treeCol, 1);
    pxLine(wx + 25, wy + 38, wx + 44, wy + 30, snowBright, 1);
    pxLine(wx + 15, wy + 78, wx + 38, wy + 64, treeCol, 1);
    pxLine(wx + 15, wy + 77, wx + 38, wy + 63, snowMid, 1);
    const rtx = wx + ww - 22;
    pxLine(rtx, wy + 138, rtx - 4, wy + 68, treeCol, 2);
    pxLine(rtx - 3, wy + 96, rtx - 20, wy + 76, treeCol, 1);
    pxLine(rtx - 3, wy + 95, rtx - 20, wy + 75, snowMid, 1);
    pxLine(rtx - 2, wy + 88, rtx + 12, wy + 70, treeCol, 1);
    pxLine(rtx - 2, wy + 87, rtx + 12, wy + 69, snowMid, 1);

    // Glowing Vintage Streetlamp on left snowbank (1:1 from reference image!)
    const lampPostX = wx + Math.round(ww * 0.16);
    const lampTopY = wy + 88;
    px(lampPostX, lampTopY + 9, 2, 46, '#262936');
    px(lampPostX - 3, lampTopY, 8, 2, '#262936');
    px(lampPostX - 1, lampTopY - 2, 4, 2, snowBright);
    px(lampPostX - 2, lampTopY + 2, 6, 6, '#ffe394');
    px(lampPostX - 1, lampTopY + 3, 4, 4, '#fff9d6');
    drawPixelGlow(lampPostX + 1, lampTopY + 5, 24, 'rgba(255, 204, 112, 0.42)');

    // Outdoor warm string lights strung between cottage and right tree
    const outStringAlpha = lerp(0.9, 0.3, tNight);
    for (let i = 0; i <= 6; i++) {
      const u = i / 6;
      const sx = Math.round(lerp(c1x + 6, rtx - 2, u));
      const sy = Math.round(wy + 104 + Math.sin(u * Math.PI) * 7);
      dot(sx, sy, '#2b2833');
      if (i > 0 && i < 6) {
        dot(sx, sy + 1, `rgba(255, 216, 132, ${outStringAlpha})`);
      }
    }

    // Falling Pixel Snowflakes (gentle snowfall always; fuller wind-swept snow when Snow button active!)
    const snowWindOn = window.studyAudio && window.studyAudio.isRaining();
    // A returned room occasionally holds its breath, then the snow resumes.
    if (cycle?.returned && !roomAwakened) {
      time -= Math.floor(time / 7) * 1.15 + Math.max(0, time % 7 - 5.85);
    }
    for (const sf of snowflakes) {
      if (sf.extraOnly && !snowWindOn) continue;
      const spd = snowWindOn ? sf.speedY * 1.85 : sf.speedY;
      const drift = snowWindOn ? time * 0.08 : 0;
      const u = (sf.u + Math.sin(time * sf.swayFreq + sf.phase) * sf.swayAmp - drift + 10) % 1;
      const v = (sf.v + time * spd) % 1;
      const fx = Math.round(wx + 5 + u * (ww - 10));
      const fy = Math.round(wy + 3 + v * (wh - 12));
      px(fx, fy, sf.size, sf.size, sf.size > 1 ? 'rgba(240, 247, 255, 0.92)' : 'rgba(206, 224, 244, 0.78)');
    }

    if (effects && !roomAwakened) effects.dataSnow(L, time);
    pctx.restore();

    // Lacy Pixel Frost / Ice Crystals around corners of each casement pane (matching reference!)
    const midX = wx + Math.floor(ww * 0.5);
    const railY = wy + 46;
    const subCrossY = wy + 104;
    const leftSubX = wx + Math.floor((midX - wx) * 0.5);
    const rightSubX = midX + Math.floor((wx + ww - midX) * 0.5);

    function frostPane(px0, py0, pw0, ph0) {
      // Soft cloudy organic snow-frost around pane edges & corners (matching reference!)
      const mist = 'rgba(154, 180, 206, 0.24)';
      const soft = 'rgba(188, 212, 234, 0.42)';
      const crisp = 'rgba(224, 238, 252, 0.65)';
      // Soft misty border along all 4 edges
      px(px0, py0, pw0, 2, mist);
      px(px0, py0 + ph0 - 4, pw0, 4, mist);
      px(px0, py0, 2, ph0, mist);
      px(px0 + pw0 - 2, py0, 2, ph0, mist);
      // Fluffy snow drift settled at bottom of pane
      px(px0 + 1, py0 + ph0 - 2, pw0 - 2, 2, soft);
      for (let x = px0 + 1; x < px0 + pw0 - 1; x += 2) {
        const bump = ((x * 7 + py0) % 3 === 0) ? 1 : 0;
        px(x, py0 + ph0 - 2 - bump, 2, 1 + bump, crisp);
      }
      // Organic rounded frost clusters in the 4 corners
      const corners = [
        [px0, py0, 1, 1],
        [px0 + pw0 - 1, py0, -1, 1],
        [px0, py0 + ph0 - 1, 1, -1],
        [px0 + pw0 - 1, py0 + ph0 - 1, -1, -1]
      ];
      for (const [cx, cy, dx, dy] of corners) {
        for (let r = 0; r < 7; r++) {
          for (let c = 0; c < 7 - r; c++) {
            if (r + c < 4) dot(cx + dx * c, cy + dy * r, soft);
            else if ((r + c) % 2 === 0) dot(cx + dx * c, cy + dy * r, mist);
          }
        }
        dot(cx + dx, cy + dy, crisp);
        dot(cx + dx * 2, cy + dy, crisp);
        dot(cx + dx, cy + dy * 2, crisp);
      }
    }

    // Apply pixel frost to upper & lower 2x2 panes of both casements
    frostPane(wx + 5, wy + 3, leftSubX - (wx + 5) - 1, railY - (wy + 3));
    frostPane(leftSubX + 2, wy + 3, (midX - 4) - (leftSubX + 2), railY - (wy + 3));
    frostPane(midX + 5, wy + 3, rightSubX - (midX + 5) - 1, railY - (wy + 3));
    frostPane(rightSubX + 2, wy + 3, (wx + ww - 5) - (rightSubX + 2), railY - (wy + 3));

    frostPane(wx + 5, railY + 7, leftSubX - (wx + 5) - 1, subCrossY - (railY + 7));
    frostPane(leftSubX + 2, railY + 7, (midX - 4) - (leftSubX + 2), subCrossY - (railY + 7));
    frostPane(wx + 5, subCrossY + 3, leftSubX - (wx + 5) - 1, (wy + wh - 8) - (subCrossY + 3));
    frostPane(leftSubX + 2, subCrossY + 3, (midX - 4) - (leftSubX + 2), (wy + wh - 8) - (subCrossY + 3));

    frostPane(midX + 5, railY + 7, rightSubX - (midX + 5) - 1, subCrossY - (railY + 7));
    frostPane(rightSubX + 2, railY + 7, (wx + ww - 5) - (rightSubX + 2), subCrossY - (railY + 7));
    frostPane(midX + 5, subCrossY + 3, rightSubX - (midX + 5) - 1, (wy + wh - 8) - (subCrossY + 3));
    frostPane(rightSubX + 2, subCrossY + 3, (wx + ww - 5) - (rightSubX + 2), (wy + wh - 8) - (subCrossY + 3));

    // Warm Wooden Casement Frames, Cross Muntins & Brass Handle (soft cocoa/walnut pixel woodwork!)
    const wDark = '#38231d';
    const wMid = '#5c3b2e';
    const wLight = '#78503e';
    // Outer frame
    px(wx, wy, ww, 4, wMid);
    px(wx, wy + wh - 8, ww, 8, wMid);
    px(wx, wy, 5, wh, wMid);
    px(wx + ww - 5, wy, 5, wh, wMid);
    // Center vertical casement stile
    px(midX - 4, wy, 9, wh - 6, wMid);
    px(midX - 4, wy, 1, wh - 6, wDark);
    px(midX, wy, 1, wh - 6, wDark);
    px(midX + 4, wy, 1, wh - 6, wDark);
    px(midX - 3, wy + 2, 2, wh - 10, wLight);
    // Horizontal transom meeting rail
    px(wx + 4, railY, ww - 8, 7, wMid);
    px(wx + 4, railY, ww - 8, 1, wDark);
    px(wx + 4, railY + 6, ww - 8, 1, wDark);
    px(wx + 5, railY + 1, ww - 10, 1, wLight);
    // Thin inner cross muntins
    px(leftSubX, wy + 3, 2, wh - 11, wMid);
    px(rightSubX, wy + 3, 2, wh - 11, wMid);
    px(wx + 5, subCrossY, midX - wx - 9, 3, wMid);
    px(midX + 5, subCrossY, wx + ww - midX - 10, 3, wMid);

    // Brass casement latch handle on center stile + sash lifts
    px(midX - 1, subCrossY - 7, 3, 11, '#b88652');
    px(midX, subCrossY - 5, 1, 8, '#e3b878');
    px(leftSubX - 3, railY + 2, 7, 2, '#b88652');
    px(rightSubX - 3, railY + 2, 7, 2, '#b88652');

    // Broad Wooden Window Sill + Sill Knick-Knacks (small notebook, pencil cup & sill plant matching reference!)
    const sillY = wy + wh - 3;
    px(wx - 4, sillY, ww + 8, 7, wLight);
    px(wx - 4, sillY, ww + 8, 1, '#94654e');
    px(wx - 4, sillY + 5, ww + 8, 2, wDark);

    // Little closed book & chalk on left sill
    px(wx + 18, sillY - 3, 15, 4, '#6e6459');
    px(wx + 19, sillY - 2, 13, 1, '#dfd3be');
    px(wx + 37, sillY - 1, 5, 2, '#d47c59');

    // Glass pencil cup + 2 wooden pencils & small terracotta leafy plant on right sill
    const cupX = wx + ww - 36;
    px(cupX, sillY - 9, 7, 10, 'rgba(182, 198, 206, 0.55)');
    px(cupX, sillY - 2, 7, 3, '#8a7962');
    pxLine(cupX + 1, sillY - 8, cupX, sillY - 15, '#d99c4e', 1);
    pxLine(cupX + 5, sillY - 8, cupX + 6, sillY - 15, '#c77d3e', 1);

    const spX = wx + ww - 22;
    pxPoly([[spX, sillY - 11], [spX + 13, sillY - 11], [spX + 11, sillY], [spX + 2, sillY]], '#8c4b36', '#4a261b');
    px(spX - 1, sillY - 13, 15, 3, '#9e563e');
    const leafSpots = [[2, -16], [6, -19], [10, -16], [4, -14], [8, -15], [0, -14], [12, -14]];
    for (const [lx, ly] of leafSpots) {
      pxOval(spX + lx, sillY + ly, 3, 2, lx % 4 === 0 ? '#68944c' : '#4a7337');
    }
  }

  /* ==========================================================================
     2. WARM WOODEN BOOKCASES + FAIRY STRING LIGHTS + BOOKS + COZY PROPS
     ========================================================================== */
  function drawBinding(x, y, book, hovered = false, surface = pctx) {
    const fill = (left, top, width, height, ink) => {
      surface.fillStyle = ink;
      surface.fillRect(left, top, width, height);
    };
    const { w, h, color, light, shade } = book;
    if (book.stacked) {
      for (let i = 0; i < 3; i++) {
        const cover = i === 0 ? book : cloth[(book.id + i) % cloth.length];
        const left = x + (i === 0 ? 2 : 0);
        const top = y + i * 5;
        const width = w - (left - x);
        fill(left, top, width, 5, bindingInk);
        fill(left + 1, top, width - 2, 1, hovered ? pageCream : cover.light);
        fill(left + 1, top + 1, 3, 3, cover.color);
        fill(left + 4, top + 1, width - 5, 2, pageEdge);
        fill(left + 4, top + 3, width - 5, 1, '#ab9475');
      }
      return;
    }
    fill(x, y + 1, w, h - 1, bindingInk);
    fill(x + 1, y, w - 2, h - 1, color);
    fill(x + 1, y + 1, 1, h - 3, light);
    fill(x + w - 2, y + 1, 1, h - 2, shade);
    fill(x + 1, y, w - 2, 1, hovered ? pageCream : light);
    const stamp = book.featured ? '#dec79a' : '#c2ae8e';
    fill(x + 2, y + 4, w - 4, 1, stamp);
    fill(x + 2, y + h - 4, w - 4, 1, stamp);
    if (book.featured && book.roman) {
      const marks = { I: [1], II: [1, 1], III: [1, 1, 1], IV: [1, 2], V: [2] };
      const glyphs = marks[book.roman];
      const width = glyphs.reduce((sum, n) => sum + n, 0) + glyphs.length - 1;
      let left = x + Math.floor((w - width) / 2);
      for (const mark of glyphs) {
        if (mark === 1) fill(left, y + 10, 1, 4, '#ffe7ac');
        else {
          fill(left, y + 10, 1, 3, '#ffe7ac');
          fill(left + 2, y + 10, 1, 3, '#ffe7ac');
          fill(left + 1, y + 13, 1, 1, '#ffe7ac');
        }
        left += mark === 1 ? 2 : 4;
      }
    } else if (w >= 7) {
      // The two leaves of a tiny open book form the press mark.
      const mid = x + Math.floor((w - 1) / 2);
      const cy = y + Math.floor(h / 2);
      fill(mid - 1, cy - 1, 1, 2, stamp);
      fill(mid + 1, cy - 1, 1, 2, stamp);
      fill(mid, cy + 1, 1, 1, stamp);
    }
  }

  function printGuideIllustration() {
    const surface = document.getElementById('guideBooks').getContext('2d');
    surface.fillStyle = pageEdge;
    surface.fillRect(2, 38, 99, 2);
    surface.fillStyle = '#ac9273';
    surface.fillRect(5, 40, 94, 1);
    // The frontispiece is a print of the same cloth volumes used on the shelves.
    for (const [x, w, h, ink] of [[12, 9, 27, 0], [22, 8, 30, 0], [31, 12, 34, 2], [44, 9, 26, 1]]) {
      drawBinding(x, 38 - h, { w, h, ...cloth[ink], featured: true }, false, surface);
    }
    drawBinding(56, 23, { w: 36, h: 15, stacked: true, id: 1, ...cloth[1] }, false, surface);
  }

  function drawBookcases(L, time) {
    const { caseW } = L;
    const wBack = '#34211c';
    const wFrame = '#5e3d2e';
    const wTrim = '#78503d';
    const wEdge = '#2b1a16';

    const sides = [
      { x: 0, w: caseW, side: 'L' },
      { x: pw - caseW, w: caseW, side: 'R' }
    ];

    for (const c of sides) {
      // Full-height bookcase body (extends -yOff..fullPh for tall portrait side-panes!)
      px(c.x, 0, c.w, yOff + 194, wFrame);
      px(c.x + 5, 0, c.w - 10, yOff + 188, wBack);
      // Inner vertical side pillars with warm bevel
      px(c.x + c.w - 5, 0, 5, yOff + 194, wFrame);
      px(c.x, 0, 5, yOff + 194, wFrame);
      px(c.side === 'L' ? c.x + c.w - 5 : c.x, 0, 1, yOff + 194, wTrim);
      px(c.side === 'L' ? c.x + c.w - 1 : c.x, 0, 1, yOff + 194, wEdge);

      // Extra attic shelf rows if tall side-pane (yOff > 20)
      for (let ay = yOff - 21; ay > 6; ay -= 46) {
        px(c.x + 4, ay, c.w - 8, 5, wTrim);
        px(c.x + 4, ay + 4, c.w - 8, 1, wEdge);
        if (effects && !roomAwakened) effects.shelf(L, c.x + 4, ay, time);

      }

      // Main 4 shelf planks
      for (const localY of shelfRowsY) {
        const sy = yOff + localY;
        px(c.x + 4, sy, c.w - 8, 5, wTrim);
        px(c.x + 4, sy, c.w - 8, 1, '#91634c');
        px(c.x + 4, sy + 4, c.w - 8, 1, wEdge);
        if (effects && !roomAwakened) effects.shelf(L, c.x + 4, sy, time);
      }

      // Right bookcase lower drawers (matching reference bottom-right!)
      if (c.side === 'R') {
        const dy = yOff + 176;
        const dw = Math.floor((c.w - 12) * 0.5);
        for (let d = 0; d < 2; d++) {
          const dx = c.x + 5 + d * (dw + 2);
          px(dx, dy, dw, 16, '#573729');
          px(dx, dy, dw, 1, '#734b39');
          px(dx, dy + 15, dw, 1, wEdge);
          px(dx + Math.floor(dw * 0.5) - 4, dy + 7, 8, 2, '#b88652');
        }
      }
    }

    // Cozy Shelf Knick-Knacks (1:1 from reference!)
    // Left Row 1: Trailing green pothos plant + 2 tiny framed pixel botanical pictures
    const lr1 = yOff + shelfRowsY[1];
    pxPoly([[9, lr1 - 12], [21, lr1 - 12], [19, lr1], [11, lr1]], '#874c35', '#3d2118');
    const vinePts = [[8, -15], [14, -17], [19, -15], [11, -12], [7, -8], [5, -3], [8, 2], [6, 7], [16, -10], [19, -5]];
    for (const [vx, vy] of vinePts) {
      pxOval(9 + vx, lr1 + vy, 3, 2, (vx + vy) % 2 === 0 ? '#5b8742' : '#41662e');
    }
    // Two tiny wooden picture frames on Left Row 1
    if (caseW >= 78) {
      for (let fi = 0; fi < 2; fi++) {
        const fx = 28 + fi * 16;
        if (fx + 12 < caseW - 8) {
          px(fx, lr1 - 15, 12, 15, '#6b4432');
          px(fx + 2, lr1 - 13, 8, 11, '#d9ccb4');
          dot(fx + 5, lr1 - 9, fi === 0 ? '#65854c' : '#b85248');
          dot(fx + 6, lr1 - 7, '#4d6b3a');
        }
      }
    }
    // Left Row 3: Small storage box with tiny sleeping cat figurine
    const lr3 = yOff + shelfRowsY[3];
    px(7, lr3 - 13, 15, 13, '#735848');
    px(6, lr3 - 15, 17, 3, '#8a6b58');
    pxOval(14, lr3 - 17, 4, 2, '#c9a679', '#4a3326');

    // Right Row 1: Small white ceramic succulent pot
    const rr1 = yOff + shelfRowsY[1];
    const sucX = pw - caseW + 36;
    px(sucX, rr1 - 9, 10, 9, '#dfd5c5');
    px(sucX + 1, rr1 - 2, 8, 2, '#bfb29f');
    pxLine(sucX + 5, rr1 - 9, sucX + 5, rr1 - 16, '#588242', 2);
    pxLine(sucX + 3, rr1 - 9, sucX + 1, rr1 - 14, '#466b33', 2);
    pxLine(sucX + 7, rr1 - 9, sucX + 9, rr1 - 14, '#6b9652', 2);

    // Right Row 2: Corked apothecary glass jar
    const rr2 = yOff + shelfRowsY[2];
    const jarX = pw - 20;
    px(jarX, rr2 - 11, 9, 11, 'rgba(186, 170, 154, 0.48)');
    px(jarX + 1, rr2 - 6, 7, 5, '#7d4d38');
    px(jarX + 2, rr2 - 13, 5, 2, '#9e6b49');

    // Transparent sprite based on the reference gramophone, fitted to the shelf.
    const { radio } = L;
    if (cycle?.returned && !roomAwakened) {
      const levels = window.studyAudio?.spectrum?.(reduced.matches);
      effects.stereo(radio, levels, !bookOpen && hoveredHit?.id === 'player');
    } else if (gramophoneImage.complete && gramophoneImage.naturalWidth) {
      pctx.save();
      pctx.imageSmoothingEnabled = false;
      pctx.drawImage(gramophoneImage, 158, 12, 1250, 1036,
        Math.round(radio.x), Math.round(radio.y), radio.w, radio.h);
      pctx.restore();
    }

    // Draw every selectable book across both bookcases.
    for (const b of shelfBooks) {
      if (bookOpen && activeBookKey === b.key) {
        px(b.x + 1, b.y + 2, Math.max(2, b.w - 2), b.h - 2, '#1f1310');
        continue;
      }
      const isHovered = !bookOpen && hoveredHit && hoveredHit.id === b.key;
      const dy = isHovered ? -3 : 0;

      if (cycle?.books.has(b.key) && !roomAwakened) effects.slot(b, time, isHovered);
      else if (isSuggested(b)) effects.suggestion(b, time, isHovered);
      else drawBinding(b.x, b.y + dy, b, isHovered);
    }

    // Draped Warm Golden Fairy String Lights across top shelves & down inner wooden posts (1:1 from reference!)
    for (const c of sides) {
      const innerPostX = c.side === 'L' ? (c.x + c.w - 3) : (c.x + 2);
      const topWireY = yOff + 32;
      // Draped horizontal swag under Row 0 plank
      const x0 = c.side === 'L' ? 4 : (c.x + 4);
      const x1 = c.side === 'L' ? (c.w - 3) : (pw - 4);
      let prevX = x0, prevY = topWireY;
      for (let i = 1; i <= 12; i++) {
        const u = i / 12;
        const wx = Math.round(lerp(x0, x1, u));
        const wy = Math.round(topWireY + Math.sin(u * Math.PI) * 6);
        pxLine(prevX, prevY, wx, wy, '#2e1c16', 1);
        prevX = wx; prevY = wy;
      }
      for (let b = 1; b <= 4; b++) {
        const u = b / 5;
        const bx = Math.round(lerp(x0, x1, u));
        const by = Math.round(topWireY + Math.sin(u * Math.PI) * 6) + 1;
        const pulse = 0.32 + 0.08 * Math.sin(time * 2.4 + b);
        drawPixelGlow(bx, by, 9, `rgba(255, 206, 118, ${pulse})`);
        px(bx, by, 2, 2, '#fff5c0');
      }

      // Vertical fairy string cascading down inner bookcase pillar
      pxLine(innerPostX, topWireY, innerPostX, yOff + 132, '#2e1c16', 1);
      for (let vy = topWireY + 14; vy <= yOff + 126; vy += 22) {
        const ox = c.side === 'L' ? 1 : -1;
        drawPixelGlow(innerPostX + ox, vy, 8, 'rgba(255, 202, 112, 0.30)');
        px(innerPostX + ox, vy, 2, 2, '#fff5c0');
      }
    }
  }

  /* ==========================================================================
     3. 3D ISOMETRIC RECTANGULAR GLASS AQUARIUM + GOLDFISH + FEEDING
     ========================================================================== */
  function canFeed() {
    return !bookOpen && !restoring && !roomAwakened && !document.querySelector('dialog[open]');
  }

  function drawRectangularAquarium(L, dt, time) {
    const { x, y, w, h, depth: d } = L.tank;
    const isHovered = !bookOpen && hoveredHit && hoveredHit.id === 'tank';

    // The room takes over one familiar gesture, once per return. Wait until
    // it can be witnessed. A hand-fed meal still works at any time.
    if (feederDue && canFeed()) {
      feederWait -= dt;
      if (feederWait <= 0) {
        feederDue = false;
        feedFish(null, true);
      }
    }

    // Update food flakes & goldfish steering
    for (let i = fishFoods.length - 1; i >= 0; i--) {
      const f = fishFoods[i];
      f.ry += dt * (f.automatic && f.ry < .25 ? .56 : .025);
      if (f.ry > 0.84 || f.eaten) fishFoods.splice(i, 1);
    }
    for (const fish of fishes) {
      let targetFood = null, bestD = 99;
      for (const f of fishFoods) {
        if (f.eaten || f.ry < 0) continue;
        const dist = Math.hypot(f.rx - fish.rx, f.ry - fish.ry);
        if (dist < bestD) { bestD = dist; targetFood = f; }
      }
      if (targetFood) {
        const dx = targetFood.rx - fish.rx;
        const dy = targetFood.ry - fish.ry;
        fish.vx = lerp(fish.vx, Math.sign(dx || 1) * 0.42, Math.min(1, dt * 7));
        fish.ry += Math.sign(dy) * Math.min(Math.abs(dy), dt * 0.42);
        if (bestD < 0.055) { targetFood.eaten = true; fish.vx *= 0.3; }
      } else if (!reduced.matches) {
        fish.ry += Math.sin(time * 1.4 + fish.phase) * dt * 0.03;
      }
      if (!reduced.matches || targetFood) fish.rx += fish.vx * dt;
      if (fish.rx < 0.15) { fish.rx = 0.15; fish.vx = Math.abs(fish.vx); }
      if (fish.rx > 0.85) { fish.rx = 0.85; fish.vx = -Math.abs(fish.vx); }
      fish.ry = Math.max(0.24, Math.min(0.76, fish.ry));
    }

    // Desk shadow beneath tank
    pxPoly([[x - 2, y + h + 1], [x + w + 2, y + h + 1], [x + w + d + 3, y + h - d + 2], [x + d, y + h - d + 2]], 'rgba(34, 18, 12, 0.45)');

    // Back-side water & filter pipe
    // 1) Front glass water body
    for (let row = 5; row < h - 4; row++) {
      const k = (row - 5) / (h - 9);
      const wCol = lerpRGB([112, 188, 204], [56, 122, 140], k);
      px(x + 2, y + row, w - 4, 1, rgb(wCol));
    }
    // 2) Right 3D angled side-panel water body
    pxPoly([
      [x + w, y + 5],
      [x + w + d, y + 5 - d],
      [x + w + d, y + h - 4 - d],
      [x + w, y + h - 4]
    ], '#4a98ab');
    // 3) Top water surface shimmer plane
    pxPoly([
      [x + 2, y + 5],
      [x + w, y + 5],
      [x + w + d - 1, y + 5 - d],
      [x + d + 1, y + 5 - d]
    ], '#92d5e3');

    // Internal dark filter tube in back-left corner
    px(x + 12, y + 7, 4, h - 22, '#2d4b54');
    px(x + 11, y + 14, 6, 8, '#233b42');

    // Sandy gravel bed (front + right side) with pixel speckles
    pxPoly([[x + 2, y + h - 13], [x + w - 1, y + h - 13], [x + w + d - 1, y + h - 13 - d], [x + d, y + h - 15]], '#c9a36d');
    px(x + 2, y + h - 12, w - 3, 9, '#b58d58');
    pxPoly([[x + w, y + h - 12], [x + w + d - 1, y + h - 12 - d], [x + w + d - 1, y + h - 4 - d], [x + w, y + h - 4]], '#916e42');
    for (let sx = x + 4; sx < x + w - 4; sx += 4) {
      dot(sx, y + h - 10 + (sx % 3), '#8c683d');
      dot(sx + 2, y + h - 8, '#dfc08e');
    }

    // Rounded grey river stones
    pxOval(x + 20, y + h - 14, 7, 5, '#5d6970', '#3d464b');
    pxOval(x + 19, y + h - 15, 4, 2, '#79868f');
    pxOval(x + 31, y + h - 12, 6, 4, '#4e595f', '#363e42');
    pxOval(x + w - 18, y + h - 13, 5, 3, '#637078');

    // Swaying green pixel aquatic plants (left & right clusters matching reference!)
    const plantBases = [x + 8, x + 12, x + 15, x + w - 12, x + w - 8];
    plantBases.forEach((bx, idx) => {
      const tall = idx < 3 ? 24 - (idx % 2) * 5 : 18 - (idx % 2) * 4;
      for (let py = 0; py < tall; py++) {
        const sway = Math.round(Math.sin(time * 1.7 + idx + py * 0.18) * 1.4);
        const col = py > tall * 0.6 ? '#74ab5e' : (idx % 2 === 0 ? '#4f8042' : '#3d6633');
        px(bx + sway, y + h - 12 - py, 2, 1, col);
      }
    });
    // Small foreground grass tuft
    for (let dx = -3; dx <= 3; dx += 2) {
      pxLine(x + Math.round(w * 0.62), y + h - 10, x + Math.round(w * 0.62) + dx, y + h - 16, '#6ca356', 1);
    }

    // Rising 1px pixel bubbles
    for (const b of tankBubbles) {
      const by = Math.round(y + h - 15 - (((b.ry + time * b.speed) % 1) * (h - 24)));
      dot(x + 4 + b.rx * (w - 8), by, 'rgba(228, 250, 255, 0.85)');
    }

    // Sinking golden fish food pixels
    for (const f of fishFoods) {
      px(x + 4 + f.rx * (w - 8), y + 7 + f.ry * (h - 18), 2, f.automatic ? 2 : 1,
        f.automatic ? '#aeffff' : '#ffe280');
    }

    // Swimming Pixel Goldfish!
    for (const fish of fishes) {
      const fx = Math.round(x + 6 + fish.rx * (w - 12));
      const fy = Math.round(y + 8 + fish.ry * (h - 20));
      const dir = fish.vx >= 0 ? 1 : -1;
      const wag = Math.round(Math.sin(time * 9 + fish.phase));
      // Flowing white-orange pixel tail
      px(fx - dir * 4, fy - 1 + wag, 2, 3, fish.tail);
      dot(fx - dir * 5, fy - 2 + wag, fish.tail);
      dot(fx - dir * 5, fy + 2 + wag, fish.tail);
      // Plump pixel goldfish body
      px(fx - 2, fy - 1, 5, 3, fish.color);
      px(fx - 1, fy - 2, 3, 1, fish.color);
      px(fx - 1, fy + 1, 3, 1, fish.belly);
      // Tiny dark eye
      dot(fx + dir * 2, fy - 1, '#261814');
    }

    // Crisp 3D Isometric Matte-Slate Aquarium Rim & Glass Highlights!
    const rimDark = isHovered ? '#ffe299' : '#23292e';
    const rimMid = isHovered ? '#ffd478' : '#38424a';
    const glassEdge = 'rgba(204, 240, 248, 0.65)';

    // Bottom 3D black base trim
    px(x, y + h - 4, w + 1, 4, rimDark);
    px(x + 1, y + h - 3, w - 1, 1, rimMid);
    pxLine(x + w, y + h - 4, x + w + d, y + h - 4 - d, rimMid, 2);
    pxLine(x + w, y + h - 1, x + w + d, y + h - 1 - d, rimDark, 2);

    // Vertical glass corners
    px(x, y + 2, 2, h - 5, glassEdge);
    px(x + w - 1, y + 2, 2, h - 5, '#b8e8f2');
    px(x + w + d - 1, y + 2 - d, 2, h - 5, glassEdge);

    // Top 3D rectangular black rim
    pxLine(x, y, x + d, y - d, rimMid, 2);
    pxLine(x + d, y - d, x + w + d, y - d, rimDark, 2);
    pxLine(x + w, y, x + w + d, y - d, rimMid, 2);
    px(x, y, w + 1, 3, rimDark);
    px(x + 1, y + 1, w - 1, 1, rimMid);

    if (cycle?.returned) effects.feeder?.(L.tank, feederX, (performance.now() - lastFeed) / 1000, feederDue);

    // Diagonal glass sheen reflection on front pane
    pxLine(x + 6, y + 12, x + 12, y + 6, 'rgba(235, 252, 255, 0.35)', 1);
  }

  /* ==========================================================================
     4. BRASS ARTICULATED DESK LAMP + CREAM CERAMIC MUG ON WOODEN COASTER
     ========================================================================== */
  function drawBrassLampAndMug(L, time, tNight) {
    const { bx, by, shadeX, shadeY } = L.lamp;
    const lampHover = !bookOpen && hoveredHit && hoveredHit.id === 'lamp';

    // Soft feathered warm golden lamp glow bathing the cat, mug steam & desk (no harsh triangle edges!)
    if (lampOn) {
      drawPixelGlow(shadeX + 5, shadeY + 5, 26, 'rgba(255, 234, 168, 0.42)');
      drawPixelGlow(shadeX + 24, shadeY + 34, 58, 'rgba(255, 206, 122, 0.24)');
      drawPixelGlow(shadeX + 46, shadeY + 64, 78, 'rgba(255, 192, 104, 0.16)');
    }

    // Stepped round brass/wood lamp base
    const bOut = lampHover ? '#ffe49c' : '#3b241c';
    pxOval(bx, by, 12, 4, '#7d5038', bOut);
    pxOval(bx, by - 2, 10, 3, '#9c6848');
    px(bx - 2, by - 6, 4, 4, '#b88558');

    // Articulated double-rod brass arm up-left -> hinge -> up-right to dome shade
    const jointX = bx - 9, jointY = shadeY + 20;
    pxLine(bx - 1, by - 5, jointX, jointY, '#3b241c', 3);
    pxLine(bx - 1, by - 5, jointX, jointY, '#b58354', 1);
    pxLine(jointX, jointY, shadeX - 5, shadeY - 6, '#3b241c', 3);
    pxLine(jointX, jointY, shadeX - 5, shadeY - 6, '#cc9966', 1);
    pxOval(jointX, jointY, 2, 2, '#d4a36e', '#3b241c');

    // Dome-bell brass lampshade angled toward the sleeping orange cat!
    pxPoly([
      [shadeX - 8, shadeY - 7],
      [shadeX - 1, shadeY - 10],
      [shadeX + 12, shadeY - 1],
      [shadeX - 3, shadeY + 10],
      [shadeX - 11, shadeY + 1]
    ], '#9e6d47', bOut);
    pxLine(shadeX - 4, shadeY - 7, shadeX + 8, shadeY - 1, '#c99668', 2);
    if (lampOn) {
      pxOval(shadeX + 4, shadeY + 4, 7, 4, '#fae39c', '#7a5234');
      pxOval(shadeX + 4, shadeY + 3, 4, 2, '#fffbe6');
    } else {
      pxOval(shadeX + 4, shadeY + 4, 7, 4, '#594236', '#38241c');
    }

    // Cream Ceramic Coffee Mug with Left C-Handle on Round Wooden Coaster (1:1 from reference!)
    const { x: mx, y: my, w: mw, h: mh } = L.mug;
    const mugHover = !bookOpen && hoveredHit && hoveredHit.id === 'coffee';
    const mOut = mugHover ? '#ffe49c' : '#3d251d';

    // Shadow & wooden coaster
    pxOval(mx + 11, my + mh + 2, 13, 4, 'rgba(36, 18, 12, 0.45)');
    pxOval(mx + 10, my + mh + 1, 12, 4, '#754932', mOut);
    pxOval(mx + 10, my + mh, 10, 3, '#915e42');

    // Left ceramic C-handle
    pxOval(mx, my + 10, 4, 5, '#cbbba2', mOut);
    pxOval(mx + 1, my + 10, 2, 3, '#8c5b3c'); // desk color showing through handle hole

    // Mug body (draw rounded bottom FIRST, then smooth cream body over it so no line cuts across the mug!)
    pxOval(mx + 10, my + mh - 3, 8, 3, '#cbbba2', mOut);
    px(mx + 2, my + 3, mw - 3, mh - 5, '#dfd3be');
    px(mx + 2, my + 3, 1, mh - 5, mOut);
    px(mx + mw - 1, my + 3, 1, mh - 5, mOut);
    // Soft shading on right side & warm highlight on left side of mug
    px(mx + mw - 4, my + 4, 3, mh - 6, '#c7b59b');
    px(mx + 4, my + 5, 2, mh - 7, '#f2e8d5');

    // Mug top rim & coffee liquid inside
    pxOval(mx + 10, my + 3, 8, 3, '#f0e5d1', mOut);
    if (coffeeState.filled) {
      const liq = coffeeState.milkLayer ? '#c99b6e' : coffeeState.liquidColor;
      pxOval(mx + 10, my + 3, 6, 2, liq);
      if (coffeeState.milkLayer) dot(mx + 10, my + 3, '#f5ead6'); // tiny latte art dot!
      if (coffeeState.syrupLayer) px(mx + 8, my + 3, 4, 1, '#cc6e28');
    }

    // Soft Pixel Steam Wisps rising into the warm lamp light!
    if (coffeeState.filled && tNight < 0.9) {
      if (cycle?.returned) time = Math.floor((time % 3) * 5) / 5;
      const steamA = lerp(0.45, 0.16, tNight);
      for (let s = 0; s < 2; s++) {
        for (let py = 0; py < 16; py += 2) {
          const sx = mx + 8 + s * 4 + Math.round(Math.sin(time * 2.1 + py * 0.35 + s * 2) * 1.6);
          const sy = my - 2 - py;
          const fade = steamA * (1 - py / 16);
          px(sx, sy, 2, 2, `rgba(245, 236, 222, ${fade})`);
        }
      }
    }
  }

  /* ==========================================================================
     5. 1:1 SLEEPING ORANGE TABBY CAT ON PLAID CUSHION ("猫变成橘猫可以几乎一比一")
     ========================================================================== */
  function drawOrangeTabbyOnPlaidPillow(L, dt, time, age) {
    if (catState.petTimer > 0) catState.petTimer = Math.max(0, catState.petTimer - dt);
    const happy = catButton ? age < 1.45 : catState.petTimer > 0;
    const uneasy = cycle && !roomAwakened && !happy && cycle.books.size >= 4;
    const catHover = !bookOpen && (catState.near || hoveredHit?.id === 'cat');
    const { cx, cy } = L.cat;
    // Gentle 1-pixel sleeping breathing rhythm
    const breath = Math.sin(time * (happy ? 4.2 : 1.5)) > 0.25 ? -1 : 0;

    // --- A. PLUFFY PLAID CUSHION (格子软垫: soft warm taupe outline, oatmeal cream + sage + terracotta) ---
    const pw2 = 50, ph2 = 15;
    const py = cy + 9;
    pxOval(cx + 1, py + 4, pw2 + 2, ph2 - 1, 'rgba(38, 20, 13, 0.40)');
    pxOval(cx, py, pw2, ph2, '#d8c3a5', catHover ? '#ffe49c' : '#5e4031');
    pctx.save();
    pctx.beginPath();
    pctx.ellipse(cx, py, pw2 - 1, ph2 - 1, 0, 0, Math.PI * 2);
    pctx.clip();

    px(cx - pw2, py + 4, pw2 * 2, ph2, '#c4ad8e');
    px(cx - pw2, py + 9, pw2 * 2, ph2, '#ad9578');

    for (let sx = -42; sx <= 42; sx += 14) {
      pxPoly([
        [cx + sx, py - ph2],
        [cx + sx + 5, py - ph2],
        [cx + sx + 1, py + ph2],
        [cx + sx - 4, py + ph2]
      ], 'rgba(118, 130, 112, 0.44)');
      pxLine(cx + sx - 2, py - ph2, cx + sx - 6, py + ph2, 'rgba(178, 106, 88, 0.46)', 1);
    }
    px(cx - pw2, py - 5, pw2 * 2, 3, 'rgba(118, 130, 112, 0.34)');
    px(cx - pw2, py + 3, pw2 * 2, 3, 'rgba(118, 130, 112, 0.38)');
    px(cx - pw2, py + 1, pw2 * 2, 1, 'rgba(178, 106, 88, 0.44)');
    pctx.restore();

    // Soft pillow dent shadow right beneath the cat
    pxOval(cx + 1, py, 37, 7, 'rgba(84, 52, 36, 0.34)');

    // --- B. SLEEPING ORANGE TABBY CAT (Soft painterly 1:1 ginger tabby!) ---
    const cOut = catHover ? '#ffe49c' : '#693920';
    const cSoftSeam = '#9e5324';
    const cLight = '#f2ac5c';
    const cBase = '#e39042';
    const cMid = '#cc762e';
    const cStripe = '#b55d22';
    const cCream = '#fae8cc';
    const cCreamShd = '#e3c8a1';

    // 1) Main curled back & rounded ginger torso
    pxOval(cx + 8, cy - 5 + breath, 26, 15, cBase, cOut);
    pxOval(cx + 4, cy - 12 + breath, 18, 6, cLight); // soft lamp-lit golden fur highlight
    pxOval(cx + 10, cy + 3, 23, 6, cMid);

    // Rounded hind haunch / thigh with soft warm seam instead of harsh dark cut
    pxOval(cx + 18, cy - 2 + breath, 14, 10, cBase);
    pxLine(cx + 6, cy - 6 + breath, cx + 9, cy + 2, cSoftSeam, 1);
    pxLine(cx + 7, cy - 6 + breath, cx + 10, cy + 2, cMid, 1);

    // Soft blended ginger tabby stripes across back & thigh
    const backStripes = [
      [cx + 1, cy - 17, cx - 1, cy - 9],
      [cx + 7, cy - 18, cx + 5, cy - 8],
      [cx + 13, cy - 18, cx + 12, cy - 7],
      [cx + 19, cy - 16, cx + 20, cy - 6],
      [cx + 25, cy - 13, cx + 27, cy - 4],
      [cx + 16, cy - 2, cx + 26, cy - 1],
      [cx + 17, cy + 2, cx + 27, cy + 2]
    ];
    for (const [x0, y0, x1, y1] of backStripes) {
      pxLine(x0, y0 + breath, x1, y1 + breath, cStripe, 2);
      pxLine(x0 + 1, y0 + breath, x1 + 1, y1 + breath, cMid, 1);
    }

    // 2) Tucked Front Paws resting softly under chin & cheek
    pxOval(cx - 22, cy + 4, 6, 3, cCream, cSoftSeam);
    px(cx - 24, cy + 4, 3, 2, cCreamShd);
    // Right front paw tucked forward under chin
    pxOval(cx - 8, cy + 5, 10, 4, cBase, cSoftSeam);
    pxOval(cx - 14, cy + 6, 6, 3, cCream, cOut);
    dot(cx - 17, cy + 6, cCreamShd);
    dot(cx - 15, cy + 7, cCreamShd);

    // 3) Plush Fluffy Striped Tail curled around right front -> cream-white tip!
    const tailWag = happy ? Math.round(Math.sin(time * 7)) : 0;
    pxOval(cx + 22, cy + 6, 14, 5, cMid, cOut);
    pxOval(cx + 14, cy + 8, 13, 5, cBase);
    px(cx + 4, cy + 12, 22, 1, cOut); // clean lower outer tail silhouette
    px(cx + 9, cy + 5, 19, 3, cLight);
    for (const tx of [cx + 28, cx + 23, cx + 18, cx + 13]) {
      pxLine(tx, cy + 5, tx - 1, cy + 11, cStripe, 2);
    }
    // Fluffy cream-white tail tip (softly blended into tail without dark ring cut!)
    pxOval(cx + 5, cy + 8 + tailWag, 6, 4, cCream);
    px(cx + 1, cy + 11 + tailWag, 8, 1, cOut);
    px(cx - 1, cy + 8 + tailWag, 1, 3, cSoftSeam);
    px(cx + 2, cy + 9 + tailWag, 5, 2, cCreamShd);

    // 4) Plump Round Orange Tabby Head resting on paws!
    const lift = catButton && happy ? Math.round(3 * Math.min(1, age / .16, (1.45 - age) / .4)) : 0;
    const hx = cx - 15, hy = cy - 4 + Math.round(breath * 0.5) - lift;
    const twitch = happy || uneasy ? Math.round(Math.sin(time * 13)) : 0;

    // Ears with warm apricot-pink inner fluff
    pxPoly([[hx - 14, hy - 5], [hx - 18, hy - 14 + twitch], [hx - 6, hy - 11]], cBase, cOut);
    pxPoly([[hx - 13, hy - 6], [hx - 16, hy - 12 + twitch], [hx - 8, hy - 10]], '#e6a593');
    pxPoly([[hx + 3, hy - 12], [hx + 11, hy - 18 - twitch], [hx + 14, hy - 6]], cBase, cOut);
    pxPoly([[hx + 5, hy - 11], [hx + 10, hy - 15 - twitch], [hx + 12, hy - 7]], '#e6a593');

    // Round fluffy head & plump cheeks
    pxOval(hx, hy, 15, 11, cBase, cOut);
    pxOval(hx - 2, hy - 5, 11, 5, cLight);
    pxOval(hx - 11, hy + 2, 5, 4, cLight);
    pxOval(hx + 10, hy + 1, 5, 4, cBase);
    // Erase harsh bottom head line where chin melts softly into paws
    px(hx - 8, hy + 9, 14, 2, cCreamShd);

    // Soft Tabby 'M' forehead markings & cheek stripes
    pxLine(hx - 5, hy - 9, hx - 4, hy - 4, cStripe, 1);
    pxLine(hx - 2, hy - 10, hx - 1, hy - 5, cStripe, 1);
    pxLine(hx + 2, hy - 10, hx + 1, hy - 5, cStripe, 1);
    pxLine(hx + 5, hy - 9, hx + 4, hy - 4, cStripe, 1);
    pxLine(hx - 13, hy + 1, hx - 9, hy + 2, cStripe, 1);
    pxLine(hx + 8, hy, hx + 13, hy + 1, cStripe, 1);
    pxLine(hx + 7, hy + 3, hx + 13, hy + 4, cStripe, 1);

    // Soft Cream Muzzle, Puffy Whisker Pads & Sweet Kitty Smile (no harsh flat bar!)
    pxOval(hx - 2, hy + 5, 8, 4, cCream);
    pxOval(hx - 5, hy + 4, 4, 3, '#fff4e0');
    pxOval(hx + 2, hy + 4, 4, 3, '#fff4e0');

    // Cute pink triangle nose + gentle 'w' kitty mouth
    px(hx - 3, hy + 3, 3, 1, '#d97b6c');
    dot(hx - 2, hy + 4, '#c96859');
    dot(hx - 4, hy + 5, '#965236');
    dot(hx - 3, hy + 6, '#965236');
    dot(hx - 1, hy + 6, '#965236');
    dot(hx, hy + 5, '#965236');

    // The original edition keeps the sleeping pose. A loop keeps Pearl's eyes.
    if (catButton && window.cycleCat) {
      window.cycleCat.tabbyEyes(pctx, hx, hy, time, age, cycle.returned);
      if (age > .08 && age < .56) px(hx - 3, hy + 6, 3, 2, '#be5844');
    } else if (happy) {
      px(hx - 9, hy, 4, 1, '#572b18');
      dot(hx - 10, hy + 1, '#572b18');
      dot(hx - 5, hy + 1, '#572b18');
      px(hx + 2, hy, 4, 1, '#572b18');
      dot(hx + 1, hy + 1, '#572b18');
      dot(hx + 6, hy + 1, '#572b18');
      px(hx - 11, hy + 3, 3, 2, 'rgba(235, 126, 118, 0.62)');
      px(hx + 6, hy + 3, 3, 2, 'rgba(235, 126, 118, 0.62)');
    } else {
      // Soft diagonal sleeping slits with warm cream upper lid
      px(hx - 9, hy, 4, 1, cCream);
      pxLine(hx - 10, hy, hx - 6, hy + 1, '#5c2f1b', 1);
      px(hx + 2, hy, 4, 1, cCream);
      pxLine(hx + 6, hy - 1, hx + 2, hy + 1, '#5c2f1b', 1);
    }

    // Delicate 1px cream pixel whiskers
    pxLine(hx - 9, hy + 4, hx - 18, hy + 3, 'rgba(255, 246, 230, 0.72)', 1);
    pxLine(hx - 9, hy + 6, hx - 17, hy + 7, 'rgba(255, 246, 230, 0.66)', 1);
    pxLine(hx + 5, hy + 4, hx + 15, hy + 3, 'rgba(255, 246, 230, 0.72)', 1);
    pxLine(hx + 5, hy + 6, hx + 14, hy + 7, 'rgba(255, 246, 230, 0.66)', 1);

    // Floating pixel hearts when petted!
    for (let i = catState.hearts.length - 1; i >= 0; i--) {
      const h = catState.hearts[i];
      h.life -= dt * 0.75;
      h.y -= dt * 11;
      if (h.life <= 0) { catState.hearts.splice(i, 1); continue; }
      const ix = Math.round(h.x), iy = Math.round(h.y);
      const hc = cycle?.returned && h.life < .58
        ? `rgba(75, 205, 255, ${h.life})` : `rgba(242, 112, 112, ${h.life})`;
      px(ix - 2, iy, 2, 2, hc);
      px(ix + 1, iy, 2, 2, hc);
      px(ix - 2, iy + 1, 5, 2, hc);
      px(ix - 1, iy + 3, 3, 1, hc);
      dot(ix, iy + 4, hc);
    }
  }

  /* ==========================================================================
     6. ARCH-TOP WOODEN ANALOG DESK CLOCK (20:00 -> 04:00 + Rewind) & OPEN NOTEBOOK
     ========================================================================== */
  function drawArchClockAndNotebook(L, tNight) {
    // --- A. Arch-Top Wooden Analog Tabletop Clock (1:1 right of cat!) ---
    const { x: cx, y: cy, w: cw, h: ch } = L.clock;
    const clockHover = !bookOpen && hoveredHit && hoveredHit.id === 'clock';
    const cOut = clockHover ? '#ffe49c' : '#38221b';

    // Shadow
    pxOval(cx + 11, cy + ch + 1, 12, 3, 'rgba(36, 18, 12, 0.42)');
    // Arch-top wooden body
    pxOval(cx + 11, cy + 10, 10, 10, '#784d37', cOut);
    px(cx + 1, cy + 10, cw - 2, ch - 11, '#784d37');
    px(cx + 1, cy + 10, 1, ch - 11, cOut);
    px(cx + cw - 2, cy + 10, 1, ch - 11, cOut);
    px(cx, cy + ch - 2, cw, 2, '#4f3123');
    px(cx, cy + ch - 1, cw, 1, cOut);
    // Warm bevel highlight on arch
    px(cx + 3, cy + 4, 2, ch - 7, '#946349');

    // Cream circular clock dial face
    const fx = cx + 11, fy = cy + 12;
    pxOval(fx, fy, 7, 7, '#ebe0c9', '#4a2f24');
    // 12, 3, 6, 9 tick pixels
    dot(fx, fy - 5, '#6e523f');
    dot(fx + 5, fy, '#6e523f');
    dot(fx, fy + 5, '#6e523f');
    dot(fx - 5, fy, '#6e523f');

    // Dynamic Hour & Minute Hands driven by tNight (20:00 = 8:00 -> 04:00 = 4:00; spins back on rewind!)
    const totalHours = 20 + tNight * 8;
    const hourAngle = ((totalHours % 12) / 12) * Math.PI * 2 - Math.PI * 0.5;
    const minAngle = ((totalHours % 1) * Math.PI * 2) - Math.PI * 0.5;

    pxLine(fx, fy, fx + Math.cos(hourAngle) * 3.6, fy + Math.sin(hourAngle) * 3.6, '#362119', 1);
    pxLine(fx, fy, fx + Math.cos(minAngle) * 5.2, fy + Math.sin(minAngle) * 5.2, isRewinding ? '#c94f38' : '#4f3226', 1);
    dot(fx, fy, '#2b1913');

    // Closed cloth guide: normal vertical/portrait hardcover book lying on the desk.
    const { x: nx, y: ny, w, h } = L.notebook;
    const rim = guideButton.matches(':hover, :focus-visible') ? '#c8bd9d' : bindingInk;
    const cover = cloth[2];
    const face = (points, fill, outline) =>
      pxPoly(points.map(([x, y]) => [nx + x, ny + y]), fill, outline);

    const topShiftX = 10;  // gentle 3/4 perspective slant from top-left to bottom-left
    const spineW = w - topShiftX; // 28px wide
    const tiltY = 4;       // gentle perspective rise from front-left to back-right
    const coverH = h - tiltY - 4; // 31px tall -> portrait book!

    // Soft cast shadow on desk
    face([[0, tiltY + 4], [spineW, 4], [w + 1, h - 2], [topShiftX + 1, h + 2]], 'rgba(53, 32, 26, .42)');
    // Back board & creamy page block (fore-edge + bottom edge)
    face([[0, tiltY + 3], [spineW, 3], [w, h - 4], [topShiftX, h]], cover.shade, bindingInk);
    face([[topShiftX, h - 4], [w - 1, h - tiltY - 4], [w - 1, h - tiltY - 1], [topShiftX, h - 1]], pageEdge);
    // Front cloth cover
    face([[0, tiltY], [spineW, 0], [w, h - tiltY - 4], [topShiftX, h - 4]], cover.color, rim);
    pxLine(nx + 1, ny + tiltY, nx + spineW - 1, ny, cover.light);
    pxLine(nx + 3, ny + tiltY + 1, nx + topShiftX + 3, ny + h - 5, cover.shade);

    // One sharpened pencil rests beside the book
    pxLine(nx + w + 3, ny + h - 12, nx + w + 15, ny + h - 5, '#d19a55', 2);
    pxLine(nx + w + 1, ny + h - 13, nx + w + 3, ny + h - 12, '#ead0a5');
    dot(nx + w, ny + h - 13, bindingInk);
  }

  // Far-left Potted Ficus Plant beside the Aquarium (matching reference bottom-left!)
  function drawLeftPottedPlant(L) {
    const px0 = Math.max(2, Math.floor(L.tank.x * 0.35));
    const py0 = L.deskY + 26;
    // Terracotta pot
    pxPoly([[px0, py0 - 16], [px0 + 18, py0 - 16], [px0 + 15, py0], [px0 + 3, py0]], '#73412f', '#381e16');
    px(px0 - 1, py0 - 19, 20, 3, '#874e39');
    // Stem & lush pixel leaves
    pxLine(px0 + 9, py0 - 19, px0 + 8, py0 - 44, '#473325', 2);
    const leaves = [
      [px0 + 1, py0 - 26, 6, 3, '#436934'],
      [px0 + 15, py0 - 25, 6, 3, '#558040'],
      [px0 - 1, py0 - 35, 7, 4, '#5a8744'],
      [px0 + 14, py0 - 34, 6, 4, '#436934'],
      [px0 + 5, py0 - 43, 6, 4, '#6b9952'],
      [px0 + 10, py0 - 49, 5, 4, '#588242']
    ];
    for (const [lx, ly, rx, ry, col] of leaves) {
      pxOval(lx, ly, rx, ry, col, '#2b4222');
    }
  }

  /* ==========================================================================
     MAIN PIXEL-ART RENDER LOOP
     ========================================================================== */
  function drawDeskGrain(top) {
    const grain = 'rgba(59, 35, 29, .17)';
    const glint = 'rgba(242, 194, 145, .17)';
    for (const seam of [12, 30, 51]) {
      px(0, top + seam, pw, 1, 'rgba(55, 33, 25, .21)');
      px(0, top + seam + 1, pw, 1, 'rgba(242, 194, 145, .10)');
    }
    // Each motif is a few long, stepped fibres bending around a small lenticular knot.
    for (const [u, row, run] of [[.16, 8, 32], [.85, 21, 46], [.49, 47, 42]]) {
      const x = Math.round(pw * u), y = top + row;
      px(x - run, y + 1, run - 12, 1, grain);
      px(x - 12, y, 7, 1, grain);
      px(x - 5, y - 1, 10, 1, grain);
      px(x + 5, y, 8, 1, grain);
      px(x + 13, y + 1, run - 8, 1, grain);
      px(x - 8, y + 2, 14, 1, glint);
      px(x - 3, y + 1, 6, 1, grain);
    }
    for (const [u, row, run] of [[.05, 41, 48], [.60, 6, 29], [.19, 26, 31], [.81, 39, 46]]) {
      const x = Math.round(pw * u);
      px(x, top + row, run, 1, grain);
      px(x + run, top + row - 1, Math.round(run * .4), 1, grain);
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

    const L = getLayout();

    // 1. Warm Wood-Paneled Back Wall
    px(0, 0, pw, fullPh, '#473026');
    for (let vx = L.caseW; vx < pw - L.caseW; vx += 10) {
      px(vx, 0, 1, L.deskY, '#3b261e');
    }

    // 2. Central 4-Pane Frosted Winter Window + Falling Snow
    drawSnowyWindow(L, tNight, time);
    if (effects && (roomAwakened || restoring)) effects.saveWindow(L);

    // 3. Flanking Fairy-Lit Bookcases + All Clickable Books & Shelf Radio
    drawBookcases(L, time);

    // 4. Warm Honey-Walnut Pixel Study Desk & Under-Desk Cabinet (extends to fullPh for tall panes!)
    const { deskY } = L;
    // Desk top perspective surface with subtle horizontal pixel wood grain
    for (let y = deskY; y < deskY + 56; y++) {
      const k = (y - deskY) / 56;
      const dCol = lampOn
        ? lerpRGB([158, 106, 70], [122, 78, 50], k)
        : lerpRGB([112, 76, 52], [84, 54, 37], k);
      px(0, y, pw, 1, rgb(dCol));
    }
    drawDeskGrain(deskY);
    // Desk front bevel lip & lower dark walnut drawers/cabinet
    px(0, deskY + 56, pw, 6, '#5c3928');
    px(0, deskY + 56, pw, 1, '#8c5b40');
    px(0, deskY + 61, pw, 1, '#2e1b14');
    if (fullPh > deskY + 62) {
      px(0, deskY + 62, pw, fullPh - (deskY + 62), '#362119');
      const cols = 3;
      const span = Math.floor((pw - 24) / cols);
      for (let i = 0; i < cols; i++) {
        const dx = 12 + i * span;
        px(dx + 3, deskY + 68, span - 6, 26, '#452b21');
        px(dx + 3, deskY + 68, span - 6, 1, '#5e3c2e');
        px(dx + Math.floor(span * 0.5) - 6, deskY + 80, 12, 3, '#b58450');
      }
      const floorTop = deskY + 100;
      if (floorTop < fullPh) {
        px(0, floorTop, pw, fullPh - floorTop, '#654333');
        px(0, floorTop, pw, 2, '#281913');
        // Wide wood planks recede towards the bottom edge of the drawers.
        let top = floorTop + 3;
        let row = 0;
        while (top < fullPh) {
          const boardHeight = 13 + Math.floor(row * 2);
          const bottom = Math.min(fullPh, top + boardHeight);
          px(0, top, pw, bottom - top, row % 2 ? '#70503d' : '#795440');
          px(0, top, pw, 1, '#4e3228');
          px(0, top + 1, pw, 1, 'rgba(220, 165, 117, .12)');
          for (let joint = (row % 2 ? 45 : 10); joint < pw; joint += 104) {
            px(joint, top + 2, 1, Math.max(1, bottom - top - 2), '#5c3c2f');
          }
          for (let grain = 0; grain < pw; grain += 77) {
            px(grain + (row * 17) % 23, top + Math.floor(boardHeight * .5), 26, 1, 'rgba(66, 39, 28, .17)');
          }
          top = bottom;
          row++;
        }
      }
    }

    // 5. Foreground Desk Entities: Left Plant, 3D Aquarium, Lamp + Mug, Orange Cat on Plaid Pillow, Clock & Notebook
    drawLeftPottedPlant(L);
    drawBrassLampAndMug(L, time, tNight);
    const petAge = Math.max(0, (ts - catState.touched) / 1000);
    drawOrangeTabbyOnPlaidPillow(L, dt, time, roomAwakened ? Infinity : petAge);
    drawArchClockAndNotebook(L, tNight);
    drawRectangularAquarium(L, dt, time);

    // 6. Gentle Night-Progression Ambient Veil (20:00 cozy warm -> 04:00 deep late night)
    const nightVeil = lerp(0.0, 0.34, tNight) + (lampOn ? 0 : 0.16);
    if (nightVeil > 0.01) {
      px(0, 0, pw, fullPh, `rgba(14, 20, 36, ${nightVeil})`);
      // Keep lamp bulb & fairy bulbs softly glowing through late-night darkness
      if (lampOn) {
        drawPixelGlow(L.lamp.shadeX + 14, L.lamp.shadeY + 26, 56, `rgba(255, 210, 128, ${0.20 * tNight})`);
      }
    }

    if (effects && !roomAwakened) effects.warm(L, time, pw, fullPh);
    if (roomAwakened || restoring) {
      const elapsed = (ts - transformationStarted) / 1000;
      const fraction = reduced.matches ? 1 : clamp01(elapsed / 2.8);
      sceneMix = restoring ? 1 - fraction : fraction;
      if (restoring && fraction >= 1) restoring = false;
      const imageReady = dataCenterImage.complete && dataCenterImage.naturalWidth;
      pctx.save();
      pctx.imageSmoothingEnabled = false;
      // Staggered columns turn the old shelves and window into server racks.
      if (sceneMix >= 1) {
        if (imageReady) pctx.drawImage(dataCenterImage, 0, 0, pw, fullPh);
        else px(0, 0, pw, fullPh, '#071c2a');
      } else {
        const columns = 16;
        for (let column = 0; column < columns; column++) {
          const delay = ((column * 7) % columns) / columns * .34;
          const opacity = Math.max(0, Math.min(1, (sceneMix - delay) / .66));
          if (!opacity) continue;
          const left = Math.floor(column * pw / columns);
          const right = Math.ceil((column + 1) * pw / columns);
          pctx.save();
          pctx.beginPath();
          pctx.rect(left, 0, right - left, fullPh);
          pctx.clip();
          pctx.globalAlpha = opacity;
          if (imageReady) pctx.drawImage(dataCenterImage, 0, 0, pw, fullPh);
          else px(0, 0, pw, fullPh, '#071c2a');
          pctx.restore();
        }
      }

      if (sceneMix > .7) {
        pctx.globalAlpha = Math.min(1, (sceneMix - .7) / .3) * .65;
        // Independent status lights make the server racks feel active.
        for (const side of [0, pw - L.caseW]) {
          for (let row = 0; row < 11; row++) {
            const yy = Math.round(fullPh * (.09 + row * .054));
            const step = Math.floor(time * 1.7 + row * 2 + side) % 5;
            px(side + L.caseW * .2 + step * 3, yy, 2, 1, '#81f0ed');
          }
        }
        // A small terminal replaces the guide book and remains clickable.
        const n = L.notebook;
        px(n.x, n.y + 3, n.w, n.h - 5, '#101f29');
        px(n.x + 1, n.y + 4, n.w - 2, n.h - 7, '#193b4b');
        px(n.x + 3, n.y + 6, n.w - 6, n.h - 11, '#061d28');
        pctx.fillStyle = '#93dae3';
        pctx.font = 'bold 6px monospace';
        pctx.textAlign = 'center';
        pctx.fillText('INDEX', n.x + n.w / 2, n.y + n.h / 2 + 2);
      }
      pctx.restore();
      if (effects && (roomAwakened || restoring)) {
        effects.coldRoom(L, time, ts, getHitZones(true), bookOpen || restoring ? null : hoveredHit, sceneMix, restoring);
        const {x,y} = L.consoleCat;
        window.cycleCat?.draw(pctx, x, y, time, roomAwakened ? petAge : Infinity,
          Number(catState.near), catState.look, clamp01((sceneMix - .32) / .55), reduced.matches);
      }
    }
    effects?.lamps(L, time, roomAwakened, ts);

    // 7. Blit Low-Res Pixel Buffer onto High-DPI Screen Canvas with Nearest-Neighbor Scaling!
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const drawW = Math.round(pw * pixelScale);
    const drawH = Math.round(fullPh * pixelScale);
    const ox = Math.round((vw - drawW) * 0.5);
    const oy = Math.round((vh - drawH) * 0.5);

    ctx.fillStyle = '#2b1a15';
    ctx.fillRect(0, 0, vw, vh);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(pxCanvas, ox, oy, drawW, drawH);

    // 7b. The printed guide title fades with the original desk.
    if (sceneMix < 1) {
      ctx.globalAlpha = 1 - sceneMix;
      const { x: nx, y: ny, w, h } = L.notebook;
      const topShiftX = 10;
      const spineW = w - topShiftX;
      const tiltY = 4;
      const coverH = h - tiltY - 4;
      const fontPx = Math.max(8, Math.round(6.6 * pixelScale));
      const lineStep = Math.round(fontPx * 0.98);
      ctx.save();
      ctx.transform(
        1,
        -tiltY / spineW,
        topShiftX / coverH,
        1,
        ox + nx * pixelScale,
        oy + (ny + tiltY) * pixelScale
      );
      ctx.font = `900 ${fontPx}px Georgia, "Times New Roman", serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const cxCover = (spineW * 0.5 + 1.2) * pixelScale;
      const cyCover = (coverH * 0.48) * pixelScale;
      const y1 = cyCover - lineStep * 0.5;
      const y2 = cyCover + lineStep * 0.5;
      const maxW = (spineW - 9) * pixelScale;
      const textWidth = Math.max(ctx.measureText('Intro').width, ctx.measureText('duction').width);
      const scaleX = Math.min(1, maxW / textWidth);
      ctx.translate(cxCover, 0);
      ctx.scale(scaleX, 1);
      ctx.fillStyle = 'rgba(24, 18, 16, 0.62)';
      ctx.fillText('Intro', 1, y1 + 1);
      ctx.fillText('duction', 1, y2 + 1);
      ctx.fillStyle = '#faecc8';
      ctx.strokeStyle = '#faecc8';
      ctx.lineWidth = Math.max(0.8, pixelScale * 0.20);
      ctx.lineJoin = 'round';
      ctx.strokeText('Intro', 0, y1);
      ctx.strokeText('duction', 0, y2);
      ctx.fillText('Intro', 0, y1);
      ctx.fillText('duction', 0, y2);
      ctx.restore();
      ctx.globalAlpha = 1;
    }

    // 8. Crisp Screen-Space UI Overlays (Subtle Shelf Badges, Floating Reactions & Hover Tooltip)
    // Floating feedback hints
    for (let i = floatHints.length - 1; i >= 0; i--) {
      const fh = floatHints[i];
      fh.life -= dt * 0.85;
      fh.pxY -= dt * 8;
      if (fh.life <= 0) { floatHints.splice(i, 1); continue; }
      ctx.save();
      ctx.font = '600 13.5px "IBM Plex Mono", "PingFang SC", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = `rgba(255, 244, 214, ${fh.life})`;
      ctx.shadowColor = 'rgba(20, 10, 8, 0.9)';
      ctx.shadowBlur = 4;
      ctx.fillText(fh.text, ox + fh.pxX * pixelScale, oy + fh.pxY * pixelScale);
      ctx.restore();
    }

    // Hover Tooltip
    if (!bookOpen && hoveredHit) {
      const label = lang === 'en' ? hoveredHit.labelEn : hoveredHit.labelZh;
      ctx.save();
      ctx.font = '600 13px "IBM Plex Mono", "PingFang SC", sans-serif';
      const tw = Math.round(ctx.measureText(label).width + 22);
      const sx = ox + mousePx.x * pixelScale;
      const sy = oy + mousePx.y * pixelScale;
      const tx = Math.max(12, Math.min(vw - tw - 12, Math.round(sx - tw * 0.5)));
      const ty = Math.max(58, Math.round(sy - 36));
      ctx.fillStyle = 'rgba(34, 21, 17, 0.92)';
      ctx.fillRect(tx, ty, tw, 26);
      ctx.strokeStyle = '#e8be78';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(tx, ty, tw, 26);
      ctx.fillStyle = '#faeed6';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, tx + tw * 0.5, ty + 13.5);
      ctx.restore();
    }

    if (!reduced.matches || restoring || petAge < 1.55 || catState.hearts.length ||
        (feederDue && canFeed()) || ts - lastFeed < 1850 || fishFoods.length > 0 ||
        (roomAwakened && sceneMix < 1) || Math.abs(targetTime - displayTime) > 0.001 || floatHints.length > 0) {
      animFrame = requestAnimationFrame(renderFrame);
    }
  }

  function schedule() {
    if (!animFrame && !document.hidden) animFrame = requestAnimationFrame(renderFrame);
  }

  if (catButton) {
    catButton.addEventListener('click', petCat);
    catButton.addEventListener('pointermove', event => {
      if (event.pointerType === 'touch') return;
      catState.near = true;
      catState.look = Math.sign(event.clientX - window.innerWidth / 2);
      schedule();
    });
    catButton.addEventListener('pointerleave', () => {
      catState.near = false;
      catState.look = 0;
      schedule();
    });
    document.addEventListener('close', schedule, true);
  }

  canvas.addEventListener('pointermove', e => {
    if (bookOpen) {
      hoveredHit = null;
      canvas.style.cursor = 'default';
      return;
    }
    mousePx = clientToPx(e.clientX, e.clientY);
    hoveredHit = getHitZones().find(z =>
      mousePx.x >= z.x && mousePx.x <= z.x + z.w &&
      mousePx.y >= z.y && mousePx.y <= z.y + z.h
    ) || null;
    canvas.style.cursor = hoveredHit ? 'pointer' : 'default';
    if (reduced.matches) schedule();
  });

  canvas.addEventListener('pointerleave', () => { hoveredHit = null; schedule(); });
  for (const event of ['focus', 'blur', 'pointerenter', 'pointerleave']) {
    guideButton.addEventListener(event, schedule);
  }

  canvas.addEventListener('click', e => {
    if (bookOpen) return;
    const pt = clientToPx(e.clientX, e.clientY);
    const hit = getHitZones().find(z =>
      pt.x >= z.x && pt.x <= z.x + z.w &&
      pt.y >= z.y && pt.y <= z.y + z.h
    );
    if (!hit) return;

    if (hit.type === 'volume') {
      if (window.studyAudio) window.studyAudio.sfxClick(540);
      if (window.openStudyBook) window.openStudyBook(hit.vol);
    } else if (hit.type === 'tank') {
      feedFish(pt);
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
    } else if (hit.type === 'clock') {
      addFloatHint(LClockX(), LClockY(), tStr(`Night ${formatNightClock(displayTime)}`, `深夜 ${formatNightClock(displayTime)}`));
      schedule();
    }
  });

  function LClockX() { const { clock } = getLayout(); return clock.x + 11; }
  function LClockY() { const { clock } = getLayout(); return clock.y - 4; }

  document.addEventListener('study-music-change', schedule);
  window.addEventListener('resize', () => { resize(); schedule(); });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { cancelAnimationFrame(animFrame); animFrame = 0; }
    else { prevTs = 0; schedule(); }
  });

  printGuideIllustration();
  resize();
  schedule();

  window.studyRoom = {
    setLanguage(l) { lang = l; placeCat(); schedule(); },
    awakenRoom() {
      if (roomAwakened) return;
      roomAwakened = true;
      restoring = false;
      feederDue = false;
      resetCat();
      transformationStarted = performance.now();
      hoveredHit = null;
      canvas.style.cursor = 'default';
      schedule();
    },
    restoreRoom() {
      if (!cycle || !roomAwakened) return;
      roomAwakened = false;
      restoring = true;
      resetCat();
      feederDue = true;
      feederWait = .65;
      feederX = lastHandFeedX;
      transformationStarted = performance.now();
      hoveredHit = null;
      canvas.style.cursor = 'default';
      schedule();
    },
    isAwakened() { return roomAwakened; },
    setBookOpen(open, bookKey = null) {
      bookOpen = Boolean(open);
      placeCat();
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
      const { mug } = getLayout();
      coffeeState.filled = true;
      coffeeState.recipeEn = recipeEn;
      coffeeState.recipeZh = recipeZh;
      coffeeState.liquidColor = liquidColor;
      coffeeState.milkLayer = milkLayer;
      coffeeState.syrupLayer = syrupLayer;
      addFloatHint(mug.x + 10, mug.y - 10, tStr(`Fresh ${recipeEn}!`, `${recipeZh}已端上书桌 ☕`));
      schedule();
    },
    getVolumes() {
      return shelfBooks.filter(b => b.featured).sort((a, b) => a.id - b.id);
    },
    getFormattedTime() {
      return formatNightClock(targetTime);
    }
  };
})();
