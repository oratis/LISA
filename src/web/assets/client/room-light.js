/* Static lighting passes are rasterized on scene/time changes only. The window
   aperture also clips precipitation, so the woodwork and plants stay dry. */
(function () {
  'use strict';
  const windows = {
    room:  [40.5, 13, 19.6, 36.3],
    room2: [29.7, 11, 41, 59],
  };
  const bulbs = {
    room: [[84.2,23.5],[84,29.6],[83.6,33.2],[86,28.8],[87.9,32.6],[90.4,33.4],[92.5,31.3],[92.4,39.9],[92.8,45.4],[93.3,50]],
    room2: [[16,10],[19.3,9],[26.2,11.1],[31.9,11.6],[36.5,11],[42.2,8.9],[45.7,10.5],[50.2,10.9],[54.8,10.5],[58,8.9],[64.1,11],[68.7,11.5],[74.1,11.1],[81.1,9],[84.3,10]],
  };

  function canvas(w, h) {
    const layer = document.createElement('canvas');
    layer.width = w;
    layer.height = h;
    return layer;
  }
  function glow(ctx, x, y, w, h, rgb, strength) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(w, h);
    const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    gradient.addColorStop(0, 'rgba(' + rgb + ',' + strength + ')');
    gradient.addColorStop(.42, 'rgba(' + rgb + ',' + strength * .39 + ')');
    gradient.addColorStop(1, 'rgba(' + rgb + ',0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
  }

  // Both paintings have cool blue glass and ivory clouds, surrounded by
  // warm wood. Extract the panes within the window crop at native resolution.
  function aperture(image, bounds) {
    const [x, y, w, h] = bounds.map(n => n * image.naturalWidth / 100);
    const mask = canvas(w, h);
    const ctx = mask.getContext('2d');
    ctx.drawImage(image, x, y, w, h, 0, 0, mask.width, mask.height);
    const pixels = ctx.getImageData(0, 0, mask.width, mask.height);
    const data = pixels.data;
    for (let i = 0; i < data.length; i += 4) {
      const r = data[i], g = data[i+1], b = data[i+2];
      const sky = Math.min(b - r, b - 135, g - 114);
      const cloud = Math.min(g - 215, b - 201);
      data[i] = data[i+1] = data[i+2] = 255;
      data[i+3] = (Math.max(sky, cloud) + 6) * 14;
    }
    ctx.putImageData(pixels, 0, 0);
    return mask;
  }

  function skyLayer(theme, time, mask) {
    const sky = canvas(mask.width, mask.height);
    const ctx = sky.getContext('2d');
    const night = time === 'night';
    const dusk = time === 'dusk';
    const colors = night ? ['#0c1d4e','#354d8a','#897ca9'] :
      dusk ? ['#6a77b1','#ffac93','#ffdf9d'] : ['#5bc3fb','#fffbdf','#fff1c5'];
    const gradient = ctx.createLinearGradient(0, 0, 0, sky.height);
    colors.forEach((color, i) => gradient.addColorStop(i / 2, color));
    ctx.globalAlpha = night ? .965 : dusk ? .78 : .12;
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, sky.width, sky.height);
    ctx.globalAlpha = 1;
    if (night) {
      // Fixed coordinates keep stars in place across wakeups and PNG exports.
      const unit = sky.width / windows[theme][2];
      for (let i = 1; i < sky.width / 3; i++) {
        const x = (i * .754877666 % 1) * sky.width;
        const y = (i * .569840296 % 1) * sky.height * .8;
        ctx.fillStyle = 'rgba(230,244,255,' + (.42 + (i % 5) * .14) + ')';
        ctx.beginPath();
        ctx.arc(x, y, unit * (i % 7 === 0 ? .16 : .08), 0, 2*Math.PI);
        ctx.fill();
      }
      if (theme === 'room2') {
        // Keep a city silhouette on the balcony horizon after dark.
        for (let i = 0; i < 15; i++) {
          const left = 2.9 * i;
          const top = 34 + 5 * Math.sin(i * 4.68) + 2 * Math.sin(i * 2.2);
          ctx.fillStyle = i % 3 ? '#374875' : '#303e69';
          ctx.fillRect(left * unit, top * unit, 3 * unit, sky.height);
          for (let j = 0; j < 26; j++) {
            if ((i*17 + j*7) % 19 > 8) continue;
            ctx.fillStyle = (i+j) % 3 ? '#819ac1' : '#ffcf89';
            ctx.fillRect((left + .54 + j%2) * unit, (top + 1 + 1.5 * Math.floor(j/2)) * unit, .45*unit, .64*unit);
          }
        }
      }
      const x = (theme === 'room' ? 14.5 : 27.6) * unit;
      const y = (theme === 'room' ? 14.8 : 24.7) * unit;
      glow(ctx, x, y, unit*6, unit*6, '192,228,255', .56);
      ctx.fillStyle = '#fff4cd';
      ctx.beginPath();
      ctx.arc(x, y, unit * 1.84, -.15, 1.49 * Math.PI);
      ctx.bezierCurveTo(x - unit*1.3, y - unit*.28, x + unit*.28, y + unit*1.15, x + unit*1.82, y - unit*.27);
      ctx.fill();
    }
    ctx.globalCompositeOperation = 'destination-in';
    ctx.drawImage(mask, 0, 0);
    return sky;
  }

  // Luminous surfaces are composited after the common scene grade. Their
  // cores stay bright at night while the surrounding light falls off softly.
  function illumination(theme, time) {
    const layer = canvas(768, 768);
    const ctx = layer.getContext('2d');
    ctx.scale(layer.width / 100, layer.height / 100);
    const night = time === 'night', dusk = time === 'dusk', studio = theme === 'room';
    const warmth = night ? 1 : dusk ? .7 : .26;
    if (night) {
      ctx.fillStyle = 'rgba(18,32,84,.23)';
      ctx.fillRect(0, 0, 100, 100);
    }
    glow(ctx, 50, 42, studio ? 22 : 32, 39, night ? '98,152,251' : dusk ? '255,166,95' : '255,249,211', night ? .13 : .1);
    glow(ctx, 50, 78, 34, 16, night ? '165,189,251' : '255,229,152', night ? .09 : .14);
    const [x,y] = studio ? [78,34.2] : [91.5,64];
    glow(ctx, x,y, 22,26, '255,150,62', warmth * .39);
    glow(ctx, x,y, studio ? 4 : 7, studio ? 6 : 9, '255,211,120', warmth * .83);
    glow(ctx, x,y, studio ? 1.8 : 4, studio ? 2.8 : 5, '255,245,198', warmth);
    glow(ctx, studio ? 15 : 13, studio ? 59 : 68, 14,14, '255,174,83', warmth * .28);
    glow(ctx, studio ? 20.5 : 11.5, studio ? 52 : 65, 6,7, '134,255,249', warmth * .48);
    for (const [bx,by] of bulbs[theme]) {
      glow(ctx,bx,by, 4.3,4.3, '255,176,75', warmth * .53);
      glow(ctx,bx,by, 1.22,1.22, '255,238,174', warmth);
      glow(ctx,bx,by, .74,.74, '255,253,226', warmth);
    }
    return layer;
  }

  let current;
  function get(theme, time, image) {
    if (current && current.theme === theme && current.time === time) return current;
    const bounds = windows[theme];
    const mask = aperture(image, bounds);
    const sky = skyLayer(theme, time, mask);
    const glow = illumination(theme, time);
    current = { theme, time, bounds, sky, glow, mask: 'url("' + mask.toDataURL() + '")' };
    return current;
  }

  function replace(target, canvas, transition) {
    const previous = target.firstChild;
    if (transition && previous && previous !== canvas) {
      previous.className = 'retiring';
      previous.onanimationend = () => { if (previous.className === 'retiring') previous.remove(); };
      target.replaceChildren(canvas, previous);
    } else {
      target.replaceChildren(canvas);
    }
  }

  function install(light, transition) {
    const [x,y,w,h] = light.bounds;
    const weather = document.getElementById('weather');
    const sky = document.getElementById('sky');
    for (const el of [weather,sky]) {
      Object.assign(el.style, { left:x+'%', top:y+'%', width:w+'%', height:h+'%' });
    }
    weather.style.maskImage = light.mask;
    replace(sky, light.sky, transition);
    replace(document.getElementById('lighting'), light.glow, transition);
  }
  window.LisaRoomLight = Object.freeze({ get, install });
})();
