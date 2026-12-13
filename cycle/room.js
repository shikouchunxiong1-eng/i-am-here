// The same five lamps hang in both rooms. The light on a rack is also its
// reading state, so a visitor can find the next archive without a progress bar.
window.makeCycleRoom = function ({ ctx, px, line, glow, bind, state, reduced }) {
  const amber = ['#824522', '#d99246', '#ffe69a', '#fff9d6'];
  const ice = ['#155468', '#2aaaae', '#68f4ff', '#dcffff'];
  const calm = () => reduced.matches;
  const bindings = [
    ['#8a4b38','#cd8661','#4d2e28'], ['#556354','#91a086','#364537'],
    ['#995f37','#dfa866','#673c27'], ['#4b606c','#7393a1','#2a414a']
  ];
  const cache = document.createElement('canvas');
  const soft = cache.getContext('2d');

  function lamps(L, time, cold, t) {
    const {x, y, w} = L.win;
    const count = cold ? state.racks.size : state.books.size;
    const elapsed = (t - state.lastChange) / 1000;
    const wire = cold ? '#1e4c59' : '#2e211f';
    const anchorY = y + 37;
    let lastX = x, lastY = anchorY;
    for (let i = 1; i <= 12; i++) {
      const u = i / 12;
      const bx = x + Math.round(u * w);
      const by = Math.round(anchorY + Math.sin(u * Math.PI) * 17);
      line(lastX, lastY, bx, by, wire);
      lastX = bx;
      lastY = by;
      if (i % 2 || i === 12) continue;
      const pos = i / 2;
      const blue = cold ? pos > count : pos <= count;
      const palette = blue ? ice : amber;
      const bottom = by + (i === 6 ? 11 : 8);
      const pulse = calm() ? 0 : Math.max(0,1 - elapsed / 1.8) * (pos === count ? 1 : 0);
      const light = blue ? '93,239,255' : '255,184,86';
      glow(bx, bottom, 14 + 16 * pulse, `rgba(${light},${.43 + .32 * pulse + .05 * Math.sin(time * 2 + i)})`);
      line(bx, by, bx, bottom - 2, wire);
      px(bx - 2, bottom - 5, 5, 3, wire);
      px(bx - 1, bottom - 4, 3, 1, palette[1]);
      px(bx - 2, bottom - 2, 5, 6, palette[0]);
      px(bx - 3, bottom - 1, 7, 4, palette[1]);
      px(bx - 2, bottom - 2, 5, 5, palette[2]);
      px(bx - 1, bottom - 1, 3, 3, palette[3]);
      px(bx - 1, bottom + 4, 3, 1, wire);
    }
  }

  // One book projects in front of the shelf, tipped with a strip of the
  // same cyan light as the archive it came from.
  function suggestion(b, time, hovered) {
    const {x, y, w, h} = b;
    const bottom = y + h;
    const lift = hovered ? 2 : 0;
    const shift = 5 - lift;
    px(x, y, w, h, '#251919');
    px(x + 1, y + 1, w - 2, shift, '#b7ac90');
    px(x + 1, y + 2, w - 2, 1, '#eadbbb');
    bind(x, y + shift, b, hovered);
    const ribbon = bottom + shift - 2;
    px(x+2,ribbon,6,7,'#09324a');
    px(x+3,ribbon,4,6,'#249ac1');
    px(x+3,ribbon,1,6,ice[2]);
    px(x+2,ribbon+7,2,1,ice[1]);
    px(x+6,ribbon+7,2,1,ice[1]);
    glow(x+5,ribbon,12,`rgba(71,211,255,${.25 + .07*Math.sin(time*2)})`);
    px(x+2,ribbon-1,w-4,1,ice[3]);
  }

  // Stereo pair with brushed metal edges, recessed drivers and a glass receiver.
  function stereo(radio, levels, hover) {
    const {x,y,w,h} = radio;
    const floor = y + h;
    const cabinet = Math.floor(w * .3);
    const r = Math.floor((cabinet - 5) / 2);
    const shell = hover ? '#afd7e0' : '#7a8492';
    function disc(cx,cy,radius,color) {
      for (let j = -radius; j <= radius; j++) {
        const half = Math.round(Math.sqrt(radius*radius - j*j));
        px(cx-half,cy+j,2*half+1,1,color);
      }
    }
    px(x-1,floor-2,w+2,2,'#170f11');
    for (const left of [x, x+w-cabinet]) {
      const cx = left + Math.floor(cabinet/2);
      const top = floor - 39;
      const cy = floor - 13;
      px(left+2,top-1,cabinet-4,38,'#13151d');
      px(left,top+1,cabinet,37,'#11101a');
      px(left+1,top,cabinet-2,36,shell);
      px(left+1,top+1,cabinet-2,35,'#454853');
      px(left+2,top+1,cabinet-4,34,'#232631');
      px(left+2,top+1,1,33,'#363a42');
      px(left+2,top,cabinet-4,1,'#beb5a4');
      px(left+3,top+36,cabinet-6,1,'#12131a');
      for (const off of [3,cabinet-7]) px(left+off,floor-2,4,2,'#101018');
      // A small silk dome over a concentric bass cone.
      disc(cx,top+7,5,'#10131c');
      disc(cx,top+7,4,'#646e7d');
      disc(cx,top+7,3,'#131926');
      disc(cx,top+7,2,'#424f62');
      px(cx-1,top+6,2,1,'#8ba3ad');
      disc(cx,cy,r,'#050b12');
      disc(cx,cy,r-1,levels ? '#3c91b4' : '#525865');
      disc(cx,cy,r-2,'#181e2a');
      disc(cx,cy,r-3,'#313a4b');
      disc(cx,cy,r-4,'#222839');
      disc(cx,cy,3,'#090e19');
      disc(cx-1,cy-1,1,'#3f4d5e');
      if (levels) {
        px(cx-2,cy-r+1,5,1,'#70d6ed');
        glow(cx,cy-r,5,'rgba(85,215,255,.23)');
      }
    }
    const ax=x+cabinet+2, aw=w-2*cabinet-4, ay=floor-23;
    px(ax+2,floor-2,aw-4,2,'#0d0c11');
    px(ax,ay,aw,21,'#12131a');
    px(ax+1,ay,aw-2,1,'#c7c1b1');
    px(ax+1,ay+1,aw-2,18,'#4e5360');
    px(ax+1,ay+2,aw-2,9,'#101e28');
    px(ax+1,ay+11,aw-2,1,'#9a9c9c');
    px(ax+1,ay+12,aw-2,7,'#777b7f');
    for (let j=0;j<5;j++) {
      const bx=ax+Math.floor((aw-14)/2)+j*3;
      const length=levels ? levels[j] : 1;
      px(bx,ay+10-length,2,length,levels ? '#4bc8f0' : '#26414f');
      if (levels) px(bx,ay+10-length,2,1,'#a6efff');
    }
    const dialX=ax+aw-6;
    disc(dialX,ay+15,4,'#343c48');
    disc(dialX,ay+15,3,'#a9adae');
    px(dialX+1,ay+13,1,2,'#29323d');
    px(ax+3,ay+15,3,2,levels ? '#73edff' : '#e1a257');
    if (levels) glow(ax+4,ay+15,5,'rgba(80,219,250,.35)');
  }

  function feeder(tank, position, age, waiting) {
    const x = tank.x + 4 + Math.round((tank.w-8)*position);
    const y = tank.y - 5;
    const feeding = !waiting && age < 1.8;
    px(x-9,y-7,18,9,'#132737');
    px(x-8,y-8,16,2,'#7396a1');
    px(x-8,y-5,16,5,'#254553');
    px(x-5,y+1,10,3,'#132737');
    px(x-6,y-4,9,2,ice[0]);
    px(x-6,y-4,feeding ? 9 : 5,1,ice[2]);
    px(x+5,y-4,2,2,feeding ? ice[3] : ice[1]);
    if (feeding) {
      px(x-3,y+2,6,1,ice[2]);
      glow(x,y+2,15,'rgba(77,232,255,.55)');
    }
  }

  function slot(b, time, hovered) {
    const { x, y, w, h } = b;
    const pulse = .5 + .5 * Math.sin(time * 3.4 + x);
    px(x, y, w, h, '#0b202b');
    px(x + 1, y, w - 2, h - 1, hovered ? '#377991' : '#234557');
    px(x + 1, y, w - 2, 1, '#8abcca');
    px(x + 1, y + 2, w - 2, 4, '#082432');
    px(x + 2, y + 3, w - 4, 2, '#89f6ff');
    for (let dy = 8; dy < h - 4; dy += 3) px(x + 1, y + dy, w - 2, 1, '#0b202b');
    px(x + 1, y + h - 3, w - 2, 1, '#3faebb');
    glow(x + w / 2, y + 4, 12, `rgba(75,235,255,${.28 + .28 * pulse})`);
  }

  function shelf(L, shelfX, rowY, time) {
    const n = state.books.size;
    const span = L.caseW - 8;
    if (n < 2) return;
    px(shelfX, rowY, span, 5, '#102635');
    px(shelfX, rowY, span, 1, '#78a1ac');
    px(shelfX, rowY + 1, span, 2, '#315468');
    px(shelfX + 3, rowY + 1, 4, 2, '#051a27');
    px(shelfX + span - 7, rowY + 1, 4, 2, '#051a27');
    for (let k = 0; k < n + 2; k++) {
      const lit = (Math.floor(time * 1.9) + k + rowY) % 4 !== 0;
      px(shelfX + span - 14 - k * 4, rowY + 2, 2, 1, lit ? '#5af3ff' : '#0e2436');
    }
  }

  function dataSnow(L, time) {
    const n = state.books.size;
    if (n < 3) return;
    const {x, y, w, h} = L.win;
    const rain = n > 3;
    px(x, y, w, h, rain ? 'rgba(1,19,40,.54)' : 'rgba(2,24,46,.26)');
    for (let i = 0; i < w - 14; i += rain ? 7 : 13) {
      const bx = x + 7 + i;
      const by = y + 3 + ((Math.floor(time * (9 + i % 5)) + i * 37) % (h - 24));
      const count = rain ? 7 : 4;
      for (let j = 0; j < count && by - j * 6 > y; j++) {
        const dy = by - j * 6;
        const color = `rgba(121,241,255,${.84 * (1 - j/count)})`;
        if ((i * 19 + j + Math.floor(time * 1.1)) % 3) px(bx + 1, dy, 1, 4, color);
        else {
          px(bx, dy, 3, 1, color);
          px(bx, dy + 3, 3, 1, color);
          px(bx, dy + 1, 1, 2, color);
          px(bx + 2, dy + 1, 1, 2, color);
        }
      }
    }
  }

  function saveWindow(L) {
    const {x,y,w,h} = L.win;
    if (cache.width !== w || cache.height !== h) {
      cache.width = w;
      cache.height = h;
    }
    soft.drawImage(ctx.canvas, x,y,w,h, 0,0,w,h);
  }

  function warm(L, time, width, height) {
    const n = state.books.size;
    if (state.returned) {
      for (const x of [L.caseW - 13, width - L.caseW + 9]) {
        const y = L.win.y + 76;
        px(x, y, 6, 2, '#11212a');
        px(x + 1, y, 3, 1, Math.sin(time * 4) > -.75 ? ice[2] : ice[0]);
        glow(x, y, 8, 'rgba(70,228,255,.27)');
      }
    }
    if (n >= 2) {
      const { shadeX, shadeY } = L.lamp;
      const dim = !calm() && (time % 6.2 < .26);
      px(0, 0, width, height, `rgba(3,24,47,${(n-1) * .085 + (dim ? .11 : 0)})`);
      glow(shadeX + 4, shadeY + 4, dim ? 16 : 40, 'rgba(140,215,249,.36)');
    }
    if (n >= 4) {
      const {x,y,w,h} = L.tank;
      for (let j = 4; j < h - 5; j += 4) {
        px(x + 2, y + j, w - 3, 1, 'rgba(7,30,61,.34)');
      }
      const beamY = y + 6 + Math.floor(time * 17) % (h - 12);
      px(x + 2, beamY, w - 3, 1, '#90f6ff');
      glow(x + w/2, beamY, 38, 'rgba(0,196,255,.3)');
      if (!calm() && time % 3.2 < .28) {
        ctx.drawImage(ctx.canvas, x+3,y+12,w-7,8,x+7,y+12,w-7,8);
        ctx.drawImage(ctx.canvas, x+6,y+27,w-7,5,x,y+27,w-7,5);
      }
    }
  }

  function woodenBay(zone) {
    const w = zone.w - 14;
    const x = zone.x + 7;
    const bottom = Math.round(zone.y + zone.h * .79);
    const h = Math.min(34, Math.round(zone.h * .64));
    px(x - 2, bottom - h - 3, w + 4, h + 10, '#100f13');
    px(x, bottom - h, w, h, '#41261f');
    px(x - 1, bottom - h - 2, w + 2, 2, '#81563b');
    px(x, bottom - h, 2, h, '#613d2c');
    px(x + w - 2, bottom - h, 2, h, '#614132');
    for (let i = 0; i < Math.floor((w - 5) / 8); i++) {
      const [color,light,shade] = bindings[(i + zone.stage) % 4];
      const height = h - 6 - ((i * 11 + zone.stage) % 8);
      bind(x + 4 + 8 * i, bottom - height, { w:7, h:height, color, light, shade });
    }
    px(x - 1, bottom, w + 2, 5, '#68432c');
    px(x - 1, bottom, w + 2, 1, '#c08954');
    px(x, bottom + 4, w, 1, '#351e1c');
    glow(x+w/2,bottom - h + 3,36,'rgba(247,166,65,.31)');
  }

  function coldRoom(L, time, ts, zones, hover, alpha, restoring) {
    const n = restoring ? 4 : state.racks.size;
    const latest = [...state.racks].at(-1);
    const reveal = calm() || restoring ? 1 : Math.min(1, Math.max(0, (ts - state.lastChange) / 760));
    const {x,y,w} = L.win;
    ctx.save();
    ctx.globalAlpha = alpha;
    // One frosted window grows back through the bank of monitors.
    if (n) {
      const paneWidth = Math.floor(w / 4);
      for (let i = 0; i < n; i++) {
        const ax = x + Math.floor(i * w / 4);
        const right = i === 3 ? x + w : ax + paneWidth + 1;
        const bx = i === n-1 ? ax + Math.ceil((right-ax) * reveal) : right;
        if (bx <= ax) continue;
        const top = y + 48;
        ctx.drawImage(cache, ax-x,48,bx-ax,115, ax,top,bx-ax,115);
        px(ax, top, bx-ax, 1, '#6e462f');
        px(ax, top+114, bx-ax, 2, '#a47048');
      }
    }
    for (const rack of zones) {
      const read = restoring || state.racks.has(rack.stage);
      const palette = read ? amber : ice;
      const left = rack.x === 0;
      const bx = left ? rack.w - 11 : rack.x + 10;
      const by = Math.round(rack.y + rack.h * .56);
      if (read) {
        ctx.save();
        if (latest === rack.stage) {
          const span = Math.ceil(rack.w * reveal);
          ctx.beginPath();
          ctx.rect(left ? 0 : rack.x + rack.w - span, rack.y, span, rack.h);
          ctx.clip();
        }
        woodenBay(rack);
        ctx.restore();
      }
      const selected = hover?.id === rack.id;
      const intensity = selected ? .85 : .42 + .09 * Math.sin(time * 2 + rack.stage);
      const hue = read ? '255,164,70' : '64,220,255';
      // Rack plates follow the actual hit areas, including on portrait screens.
      px(bx - 8, by - 8, 17, 17, '#05111a');
      px(bx - 7, by - 7, 15, 15, selected ? palette[2] : palette[0]);
      px(bx - 6, by - 6, 13, 13, read ? '#3e241c' : '#081f2c');
      px(bx - 4, by + 5, 9, 1, palette[2]);
      glow(bx, by + 6, 12, `rgba(${hue},${intensity})`);
      const glyph = ['I', 'II','III','IV','V'][rack.stage - 1];
      let pen = bx - (glyph.includes('V') ? 2 : 0) - (glyph.length-1)*2;
      for (const letter of glyph) {
        if (letter === 'I') px(pen, by-3, 1, 6, palette[3]);
        else {
          line(pen, by-3, pen+2, by+2, palette[3]);
          line(pen+4, by-3, pen+2, by+2, palette[3]);
        }
        pen += 4;
      }
      if (selected) {
        px(rack.x+3, rack.y+2, rack.w-6, 1, palette[1]);
        px(rack.x+3, rack.y+rack.h-2, rack.w-6, 1, palette[1]);
      }
    }
    ctx.restore();
  }
  return {slot, shelf, lamps, dataSnow, saveWindow, warm, coldRoom, suggestion, feeder, stereo};
};
