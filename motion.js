// Shared drawing routines for the animated sections. Each surface uses CSS pixels.
const portfolioMotion = (() => {
  // Scrolling takes priority over the splash screen. Finishing the timelines
  // also fires their normal completion callbacks, including the wave reveal.
  const intros = new Set();
  function intro(timeline) {
    intros.add(timeline);
    timeline.eventCallback('onComplete', () => intros.delete(timeline));
    return timeline;
  }
  function skipIntro(e) {
    if (!intros.size || e.ctrlKey) return;
    if (e.type === 'keydown' && !['ArrowDown','PageDown','End',' '].includes(e.key)) return;
    if (e.type === 'wheel' && e.deltaY <= 0) return;
    for (const tl of intros) tl.progress(1);
    window.lenis?.resize();
  }
  for (const type of ['wheel','touchmove','keydown']) {
    window.addEventListener(type,skipIntro,{passive:true,capture:true});
  }
  function sizeCanvas(canvas, w, h, ratio) {
    canvas.width = Math.ceil(w * ratio);
    canvas.height = Math.ceil(h * ratio);
    const ctx = canvas.getContext('2d');
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    return ctx;
  }

  // Draw all the waves as one path. Only the reveal length changes during the intro.
  function prepareWaves(wave) {
    if (!wave.surface) {
      wave.surface = document.createElement('canvas');
      wave.surface.setAttribute('aria-hidden', 'true');
      wave.append(wave.surface);
      wave.revealTime = 0;
    }
    const {width, height} = wave.bounding;
    const ctx = sizeCanvas(wave.surface, width, height,
      Math.min(devicePixelRatio, 2, Math.sqrt(2200000 / Math.max(1, width * height))));
    ctx.strokeStyle = getComputedStyle(wave).getPropertyValue('--color-secondary').trim();
    const count = Math.ceil((width + 200) / 10);
    const rows = Math.ceil((height + 30) / 32);
    wave.lines = Array.from({length: count + 1}, (_, col) => {
      const line = Array.from({length: rows + 1}, (_, row) => ({
        x: (width - 10 * count) / 2 + col * 10,
        y: (height - 32 * rows) / 2 + row * 32,
        dx: 0, dy: 0, vx: 0, vy: 0
      }));
      const f = 1 - Math.abs(2 * col / count - 1);
      line.delay = .5 * (f < .5 ? 8 * f ** 4 : 1 - 8 * (1-f) ** 4);
      return line;
    });
    wave.ctx = ctx;
  }

  function drawWaves(wave, time) {
    const {ctx, bounding, lines, noise, mouse, revealTime} = wave;
    if (!ctx || revealTime <= 0) return;
    const willBend = wave.isInteractive && mouse.set;
    const forceX = Math.cos(mouse.a) * mouse.vs * .00065;
    const forceY = Math.sin(mouse.a) * mouse.vs * .00065;
    const phaseX = time * .0125, phaseY = time * .005;
    ctx.clearRect(0, 0, bounding.width, bounding.height);
    ctx.beginPath();
    for (const line of lines) {
      const t = (revealTime - line.delay) / 3;
      if (t <= 0) continue;
      const first = t < 1 ? (line.length - 1) * (2 ** (-10 * t) - .001 * t) : 0;
      const start = Math.max(0, Math.floor(first));
      let prevX = 0, prevY = 0;
      for (let i = start; i < line.length; i++) {
        const point = line[i];
        const angle = noise.perlin2((point.x + phaseX) * .002, (point.y + phaseY) * .0015) * 12;
        if (willBend && i && i < line.length - 1) {
          const x = point.x - mouse.sx, y = point.y - mouse.sy;
          const d2 = x*x + y*y;
          if (d2 < 175 * 175 && mouse.vs > .001) {
            const d = Math.sqrt(d2);
            const strength = Math.cos(.001 * d) * (175 - d);
            point.vx += forceX * strength;
            point.vy += forceY * strength;
          }
          point.vx = (point.vx - point.dx * .005) * .925;
          point.vy = (point.vy - point.dy * .005) * .925;
          point.dx = Math.max(-100, Math.min(100, point.dx + 2 * point.vx));
          point.dy = Math.max(-100, Math.min(100, point.dy + 2 * point.vy));
        }
        const x = point.x + Math.cos(angle) * 32 + point.dx;
        const y = point.y + Math.sin(angle) * 16 + point.dy;
        if (i === start) {
          prevX = x;
          prevY = y;
          continue;
        }
        if (i === start + 1) {
          const u = Math.max(0, first - start);
          ctx.moveTo(prevX + u * (x - prevX), prevY + u * (y - prevY));
        }
        ctx.lineTo(x,y);
      }
    }
    ctx.stroke();
  }

  // Letter faces are rasterized once per font size and palette. Keep the two
  // depth planes so occasional letters can still pass in front of a photograph.
  // The transition and photos share a single sticky viewport. Avoid a giant
  // composited SVG (up to 12x screen size) crossing a fixed element's clip.
  function drawAperture(g, state) {
    const {width:w,height:h} = g.bounding;
    const ctx = g.aperture;
    const scale = 1 + (g.mask.maxScale - 1) * state;
    const width = g.rulerWidth * scale;
    const height = h * .8 * scale;
    ctx.clearRect(0,0,w,h);
    if (width >= Math.hypot(w,h) && height >= width) return;
    const radius = Math.min(width,height) / 2;
    const path = new Path2D();
    path.roundRect((w-width)/2,(h-height)/2,width,height,radius);
    ctx.save();
    const outside = new Path2D(path);
    outside.rect(-1,-1,w+2,h+2);
    ctx.clip(outside,'evenodd');
    ctx.fillStyle = g.paper;
    ctx.fillRect(0,0,w,h);
    ctx.strokeStyle = '#160000';
    ctx.lineWidth = scale;
    ctx.beginPath();
    const columns = w>767 ? 12 : 8;
    for(let i=1;i<columns;i++){
      const x=w/2+(i/columns-.5)*w*scale;
      ctx.moveTo(x,0);ctx.lineTo(x,h);
    }
    for(let i=1;i<10;i++){
      const y=h/2+(i/10-.5)*h*scale;
      ctx.moveTo(0,y);ctx.lineTo(w,y);
    }
    ctx.stroke();
    ctx.lineWidth=2*scale;
    ctx.stroke(path);
    ctx.restore();
  }

  function prepareGallery(g) {
    if (!g.planes) {
      g.planes = [1, 3].map(z => {
        const el = document.createElement('canvas');
        el.className = 'photo-letters';
        el.style.zIndex = z;
        el.setAttribute('aria-hidden','true');
        g.scene.append(el);
        return el;
      });
    }
    const {width:w, height:h} = g.bounding;
    if (!g.overlay) {
      g.overlay = document.createElement('canvas');
      g.overlay.className = 'gallery-aperture';
      g.overlay.setAttribute('aria-hidden','true');
      g.container.append(g.overlay);
    }
    g.aperture = sizeCanvas(g.overlay,w,h,Math.min(devicePixelRatio,1.5));
    g.rulerWidth = g.ruler.getBoundingClientRect().width;
    g.paper = getComputedStyle(g.el).getPropertyValue('--color-primary').trim();
    g.lastAperture = null;
    const ratio = Math.min(devicePixelRatio, 2, Math.sqrt(1900000/Math.max(1,w*h)));
    g.ratio = ratio;
    g.layers = g.planes.map(c => sizeCanvas(c,w,h,ratio));
    const style = getComputedStyle(g.scene);
    g.depth = parseFloat(style.perspective) || 640;
    const title = g.title.getBoundingClientRect();
    const centerY = title.top + title.height/2 - g.container.getBoundingClientRect().top - h/2;
    const shadow = style.getPropertyValue('--color-shadow').trim();
    const font = style.fontWeight + ' ' + style.fontSize + ' ' + style.fontFamily;
    const textures = new Map();
    g.letters.forEach((letter, row) => {
      const rect = letter.el.getBoundingClientRect();
      const char = letter.el.textContent;
      // Use the title's local line boxes, independent of the scroll transform.
      const boxHeight = parseFloat(getComputedStyle(letter.el).lineHeight);
      letter.height = boxHeight;
      letter.width = rect.width;
      letter.y = (row + .5 - g.letters.length / 2) * boxHeight + centerY;
      letter.iy = ((row + 1)/(g.letters.length + 1) - .5) * boxHeight;
      letter.freq ||= 1 + Math.random();
      letter.total = Math.round(w / rect.width * (w > 767 ? .75 : .5)) + 2;
      if (textures.has(char)) {
        letter.sprites = textures.get(char);
        return;
      }
      letter.sprites = [style.color,shadow].map(color => {
        const tile = document.createElement('canvas');
        const tw = Math.ceil(rect.width + 18), th = Math.ceil(boxHeight + 12);
        const ctx = sizeCanvas(tile,tw,th,2);
        ctx.font = font;
        ctx.fillStyle = color;
        ctx.textAlign = 'center';
        const m = ctx.measureText(char);
        ctx.fillText(char,tw/2,(th + m.actualBoundingBoxAscent - m.actualBoundingBoxDescent)/2);
        return tile;
      });
      // The long middle of the timeline always has a full shadow. Baking it
      // into a few angle variants halves the blends during that part of the scroll.
      const [face, shade] = letter.sprites;
      const tw = face.width/2, th = face.height/2;
      for (let step=-2; step<=2; step++) {
        const tile = document.createElement('canvas');
        const ctx = sizeCanvas(tile,tw,th,Math.max(1, ratio));
        ctx.drawImage(shade, -tw*.025 + step*.5*(1.68+.025*rect.width),
          -th*.01 + .02*boxHeight, tw*1.05, th*1.02);
        ctx.drawImage(face,0,0,tw,th);
        letter.sprites.push(tile);
      }
      textures.set(char,letter.sprites);
    });
    g.prevFrame = null;
    g.dotPhase = null;
    g.prevScroll = null;

  }

  function paintLetters(g, phase, state) {
    const {width:w,height:h} = g.bounding;
    const {layers,ratio,depth} = g;
    for (const ctx of layers) {
      ctx.setTransform(ratio,0,0,ratio,0,0);
      ctx.clearRect(0,0,w,h);
    }
    for (let row=0; row<g.letters.length; row++) {
      const letter = g.letters[row];
      const n = letter.total;
      const [face, shadow] = letter.sprites;
      const tw = face.width/2, th = face.height/2;
      const cycle = phase / (g.speed * letter.freq);
      const count = state*w < .8 ? 1 : n;
      for (let col=0; col<count; col++) {
        const head = 1.3 - 2 * ((cycle + col/n) % 1) / .7;
        const x = head * w/2 * state;
        const y = letter.y + letter.iy * head * head * state;
        // Project the original rotateY + translate3d onto the two flat planes.
        const angle = -head * state * Math.PI/18;
        const sin = Math.sin(angle), cos = Math.cos(angle);
        const z = depth / (depth + sin*x);
        const cx = w/2 + x*cos*z, cy = h/2 + y*z;
        if (cx < -tw || cx > w+tw) continue;
        const front = (row===0 || row===g.letters.length-1) && (row+g.letters.length+col)%5===0;
        const ctx = layers[front ? 1 : 0];
        ctx.setTransform(ratio*cos*z*z,-ratio*y*sin*z*z/depth,0,ratio*z,ratio*cx,ratio*cy);
        if (state >= .99999) {
          const index = Math.max(2,Math.min(6,4 + Math.round(head*2)));
          ctx.drawImage(letter.sprites[index],-tw/2,-th/2,tw,th);
          continue;
        }
        if (state>0) {
          ctx.globalAlpha = Math.min(1,state*2);
          ctx.drawImage(shadow,-tw*.525 + head*(1.68*state*state + .025*letter.width),
            -th*.51 + .02*letter.height,tw*1.05,th*1.02);
          ctx.globalAlpha = 1;
        }
        ctx.drawImage(face,-tw/2,-th/2,tw,th);
      }
    }
  }

  function updateGallery(g) {
    if (!g.layers) return;
    const phase = g.animationProgress || 0, state = g.state || 0;
    const dots = g.pointsProgress || 0;
    if (g.prevScroll !== window.scrollY) {
      g.prevScroll = window.scrollY;
      const rect = g.el.getBoundingClientRect(), h = window.innerHeight;
      const progress = Math.min(1, Math.max(0, 1 - rect.bottom/h)) -
                       Math.min(1, Math.max(0, rect.top/h));
      if (progress !== g.scrollProgress) {
        g.scrollProgress = progress;
        g.el.style.setProperty('--scroll-progress',String(progress));
      }
    }
    if (phase === g.prevFrame && state === g.prevState && dots === g.prevDots) return;
    g.prevFrame = phase;
    g.prevState = state;
    g.prevDots = dots;
    if (state !== g.lastAperture) {
      drawAperture(g,state);
      g.lastAperture = state;
    }
    paintLetters(g,phase,state);
    // A full grid is periodic. Shift its cached pixels rather than stroking
    // 3000 identical tiny squares every frame.
    const flow = (-phase*.05)%24;
    if (dots===1 && g.dotPhase===1) {
      g.canvas.style.translate = flow+'px 0';
      return;
    }
    const {canvas,ctx} = g;
    g.dotPhase = dots;
    canvas.style.translate = dots === 1 ? flow+'px 0' : '';
    ctx.clearRect(0,0,canvas.width,canvas.height);
    if (dots <= 0) return;
    ctx.beginPath();
    const factor = (1-dots)*.2;
    const offset = dots===1 ? 0 : flow;
    for(const p of g.points) ctx.rect(p.x+p.dx*factor+offset,p.y+p.dy*factor,.5,.5);
    ctx.stroke();
  }
  return {intro,prepareWaves,drawWaves,prepareGallery,updateGallery};
})();

const galleryPreviews = new Map();
for (const img of document.querySelectorAll('#work a-work img')) {
  if (galleryPreviews.has(img.src)) continue;
  galleryPreviews.set(img.src,img);
  img.decode().catch(() => {});
}
