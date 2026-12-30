/* The alternate poses include different arms and silhouettes. Keep the standing
   artwork in place and borrow only the eyes or smile from the decoded frame. */
(function () {
  'use strict';

  // Native stand.webp pixels: width, height, eye center x/y, eye patch w/h,
  // horizontal offset in lookup.webp (a raised hand shifts its trimmed bounds).
  const faces = {
    'winter-knit':       [154, 405, 76, 68, 68, 30,  2],
    'sunlit-academy':    [161, 390, 79, 54, 62, 28, -1],
    'moonlit-stargazer': [138, 348, 69, 44, 50, 24,  1],
    'scholar-cloak':     [149, 388, 74, 51, 56, 26,  0],
    'celadon-atelier':   [156, 388, 78, 50, 56, 26,  5],
    'cyber-street':      [124, 341, 60, 47, 56, 26,  7],
  };
  let current = null;
  let fade = null;

  function reset() {
    if (fade) fade.cancel();
    if (current) current.remove();
    fade = current = null;
  }

  function clear() {
    if (!current) return;
    const patch = current;
    const duration = patch.dataset.expression === 'blink' ? 42 : 110;
    fade = patch.animate([{ opacity: 1 }, { opacity: 0 }], { duration, fill: 'forwards' });
    fade.onfinish = () => { if (current === patch) reset(); };
  }

  function show(lisa, skinId, expression, image) {
    reset();
    const smile = expression === 'lookup';
    const face = faces[skinId];
    if (!lisa || !Array.isArray(face) || !image || (!smile && expression !== 'blink')) return false;
    const [width, height, cx, cy, w, eyeHeight, offset] = face;
    const h = smile ? Math.round(eyeHeight * 1.55) : eyeHeight;
    const x = cx - w / 2;
    const y = cy - (smile ? Math.round(eyeHeight * 0.66) : eyeHeight / 2);
    const patch = document.createElement('canvas');
    patch.width = w;
    patch.height = h;
    const ctx = patch.getContext('2d');
    if (!ctx) return false;
    ctx.drawImage(image, x + (smile ? offset : 0), y, w, h, 0, 0, w, h);

    // An opaque center removes the original pupils. Feather into the cheeks
    // and fringe to absorb slight line and shading changes between drawings.
    ctx.globalCompositeOperation = 'destination-in';
    ctx.scale(w / 2, h / 2);
    const mask = ctx.createRadialGradient(1, 1, 0, 1, 1, 1);
    mask.addColorStop(0.8, '#000');
    mask.addColorStop(1, 'transparent');
    ctx.fillStyle = mask;
    ctx.fillRect(0, 0, 2, 2);

    patch.className = 'room-expression';
    patch.dataset.expression = expression;
    patch.setAttribute('aria-hidden', 'true');
    Object.assign(patch.style, {
      position: 'absolute', pointerEvents: 'none',
      left: (x / width * 100) + '%', top: (y / height * 100) + '%',
      width: (w / width * 100) + '%', height: (h / height * 100) + '%',
    });
    lisa.appendChild(patch);
    current = patch;
    fade = patch.animate([{ opacity: 0 }, { opacity: 1 }], smile ? 100 : 30);
    return true;
  }

  window.LisaRoomExpressions = Object.freeze({ show, clear, reset });
})();
