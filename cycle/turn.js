// A folded sheet has two printed faces. Keep the live spread underneath it
// so links, text selection and keyboard focus work as soon as it lands.
(() => {
  const book = document.getElementById('book');
  const left = document.getElementById('leftPage');
  const right = document.getElementById('sheet');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const single = matchMedia('(max-width: 640px)');

  function snapshot(page) {
    const el = page.cloneNode(true);
    el.removeAttribute('id');
    el.querySelectorAll('[id]').forEach(child => child.removeAttribute('id'));
    const scroll = (page.querySelector('.page-body') || page).scrollTop;
    return { el, scroll, dark: document.body.classList.contains('possessed') };
  }

  function mount(layer, face, role) {
    const { el, scroll, dark } = face;
    el.classList.add('leaf-print', role);
    el.classList.toggle('leaf-dark', dark);
    layer.append(el);
    if (scroll) (el.querySelector('.page-body') || el).scrollTop = scroll;
    return el;
  }

  // Local coordinates start at the spine. The fold is x + s*y = c.
  // Reflect the turned portion across that line, foreshortening only its
  // normal component. At both endpoints it is flush with the resting paper.
  function fold(p, w, h) {
    const bend = Math.sin(Math.PI * p);
    const slope = Math.min(.27, .36*w/h, .22*h/w) * (1-p)**1.55;
    const bottom = (1-p)*w;
    const top = bottom + slope*h;
    const projection = 1 - .32*bend*bend;
    const k = (1+projection)/(1+slope*slope);
    const x = w - k*(w-top);
    const y = -slope*k*(w-top);
    const a = k-1, b = slope*k, d = 1-slope*b;
    const crease = Math.atan(slope);
    const u = (1-p)*100, v = 100*top/w;
    return {
      front: { clipPath: `polygon(0 0, ${v}% 0, ${u}% 100%, 0 100%)` },
      back: {
        clipPath: `polygon(0 0, ${100-v}% 0, ${100-u}% 100%, 0 100%)`,
        transform: `matrix(${a}, ${b}, ${-b}, ${d}, ${x}, ${y})`
      },
      light: {
        transform: `translateX(${top}px) skewX(${-crease}rad) scaleX(${.17+.83*bend})`,
        opacity: Math.min(1, 5*bend)
      },
      edge: { opacity: .76*bend }
    };
  }

  window.turnFolio = function turnFolio(direction, change, duration, done) {
    if (reduced.matches || !book.animate) {
      const afterTurn = change();
      done();
      afterTurn?.();
      return;
    }
    const mobile = single.matches;
    const forward = direction > 0;
    const oldRight = snapshot(right);
    const oldLeft = mobile ? null : snapshot(left);
    const layer = document.createElement('div');
    layer.className = 'folio-turn';
    layer.inert = true;
    layer.setAttribute('aria-hidden','true');
    book.classList.add('turning-leaf');
    const afterTurn = change();
    book.append(layer);
    if (!mobile && forward) mount(layer, oldLeft, 'leaf-under-left');
    if (!forward) mount(layer, oldRight, 'leaf-under-right');
    const front = mount(layer, forward ? oldRight : snapshot(right), 'leaf-front');
    const back = mobile ? document.createElement('div') :
      mount(layer, forward ? snapshot(left) : oldLeft, 'leaf-back');
    if (mobile) {
      back.className = 'leaf-back leaf-blank';
      layer.append(back);
    }
    const edge = document.createElement('div');
    edge.className = 'leaf-edge';
    const light = document.createElement('div');
    light.className = 'leaf-light';
    layer.append(edge, light);

    // Generate a single, synchronised animation on the browser timeline.
    // No measuring, content cloning or DOM updates during the turn itself.
    const size = getComputedStyle(layer);
    const w = parseFloat(size.width), h = parseFloat(size.height);
    const count = duration < 300 ? 18 : 48;
    const frames = Array.from({length: count+1}, (_, i) => {
      const t = i/count;
      // The corner is easy to lift. The last few millimetres settle slowly.
      const eased = t*t*(3-2*t) + .8*t*t*(1-t)*(1-t);
      return fold(forward ? eased : 1-eased, w, h);
    });
    const time = {duration: mobile && duration > 300 ? duration*.84 : duration, fill: 'both'};
    const animations = [
      front.animate(frames.map(f=>f.front), time),
      back.animate(frames.map(f=>f.back), time),
      light.animate(frames.map(f=>f.light), time),
      edge.animate(frames.map(f=>({transform:f.back.transform, ...f.edge})), time)
    ];
    function settle() {
      if (!layer.isConnected) return;
      window.removeEventListener('resize', settle);
      reduced.removeEventListener('change', settle);
      layer.remove();
      book.classList.remove('turning-leaf');
      done();
      afterTurn?.();
    }
    window.addEventListener('resize', settle);
    reduced.addEventListener('change', settle);
    animations[0].onfinish = animations[0].oncancel = settle;
  };
})();
