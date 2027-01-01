const motion = document.querySelector('#motion');
motion.onclick = () => {
  const paused = document.body.classList.toggle('paused');
  motion.textContent = paused ? '▷' : 'Ⅱ';
  motion.title = paused ? 'Resume motion' : 'Pause motion';
  motion.setAttribute('aria-label', motion.title);
  syncReel();
  if (!paused) queueMeshDraw();
};

const sections = document.querySelectorAll('.nav-links a');
const sectionObserver = new IntersectionObserver(entries => {
  for (const entry of entries) {
    const link = document.querySelector('.nav-links a[href="#' + entry.target.id + '"]');
    if (entry.isIntersecting) link.setAttribute('aria-current','location');
    else link.removeAttribute('aria-current');
  }
}, {rootMargin:'-20% 0px -65%'});
sections.forEach(link => sectionObserver.observe(document.querySelector(link.hash)));
const cards = [...track.querySelectorAll('figure')];
document.querySelectorAll('[data-scroll]').forEach(button => {
  button.onclick = () => {
    const x = track.scrollLeft;
    const max = track.scrollWidth - track.clientWidth;
    const stops = cards.map(card => card.offsetLeft - cards[0].offsetLeft);
    const left = button.dataset.scroll === '1'
      ? (x >= max - 1 ? 0 : stops.find(n => n > x + 1) ?? max)
      : (x <= 1 ? max : stops.reverse().find(n => n < x - 1) ?? 0);
    track.scrollTo({left, behavior:matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'});
  };
});

const viewer = document.querySelector('#viewer');
const [dismiss, previous, next] = viewer.querySelectorAll('button');
let selected = 0;
function showPhoto(index) {
  selected = (index + cards.length) % cards.length;
  const frame = cards[selected];
  const image = viewer.querySelector('img');
  const original = frame.querySelector('a').href;
  const preview = frame.querySelector('img').srcset.split(' ')[0];
  image.src = preview || original;
  const full = new Image();
  full.src = original;
  full.decode().then(() => {
    if (cards[selected] === frame && viewer.open) image.src = original;
  }).catch(() => {}); // Keep the preview if the original is unavailable.
  image.alt = frame.querySelector('img').alt;
  const caption = [...frame.querySelectorAll('figcaption span')].map(span => span.textContent);
  viewer.querySelector('span').textContent = [selected + 1 + ' / ' + cards.length, ...caption].join(' · ');
  if (!viewer.open) viewer.showModal();
}
cards.forEach((card, i) => {
  card.querySelector('a').onclick = event => {
    event.preventDefault();
    showPhoto(i);
  };
});
dismiss.onclick = () => viewer.close();
previous.onclick = () => showPhoto(selected - 1);
next.onclick = () => showPhoto(selected + 1);
viewer.onkeydown = event => {
  if (event.key === 'ArrowLeft') previous.click();
  if (event.key === 'ArrowRight') next.click();
};
viewer.onclick = event => {
  if (event.target === viewer) viewer.close();
};

let activeInfo;
function displayNote(button) {
  activeInfo?.setAttribute('aria-expanded', 'false');
  activeInfo = button;
  activeInfo?.setAttribute('aria-expanded', 'true');
}
cards.forEach(card => {
  const info = card.querySelector('.photo-info');
  const note = card.querySelector('.photo-note');
  info.onpointerenter = event => {
    if (event.pointerType === 'mouse') displayNote(info);
  };
  info.onfocus = () => {
    if (info.matches(':focus-visible')) displayNote(info);
  };
  info.onclick = event => {
    if (event.pointerType === 'mouse') displayNote(info);
    else displayNote(activeInfo === info ? null : info);
  };
  function leave(event) {
    if (event.pointerType === 'mouse' && activeInfo === info && !info.matches(':focus-visible') &&
        !note.contains(event.relatedTarget) && !info.contains(event.relatedTarget)) displayNote(null);
  }
  note.onpointerleave = info.onpointerleave = leave;
  info.onblur = () => { if (activeInfo === info) displayNote(null); };
});
document.addEventListener('pointerdown', event => {
  if (!event.target.closest('.photo-info,.photo-note')) displayNote(null);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') displayNote(null);
});
track.addEventListener('scroll', () => {
  if (!activeInfo?.matches(':focus-visible')) displayNote(null);
}, {passive:true});

const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const still = () => reduced.matches || document.body.classList.contains('paused');
const reel = document.querySelector('.snapshot-orbit');
const ring = reel.querySelector('.snapshot-ring');
const shots = [...ring.children];
const [prevShot, nextShot] = document.querySelectorAll('.snap-nav button');
const counter = document.querySelector('.snap-nav output');
const count = shots.length;
// Keep a repeated strip on each side so dragging and wrapping share the same geometry.
for (const shot of [...shots,...shots]) {
  const copy = shot.cloneNode(true);
  copy.setAttribute('aria-hidden','true');
  copy.querySelector('img').alt = '';
  ring.append(copy);
}
let position = 0, step = 1, centre = 0, counterIndex = -1;
let reelVisible = false, dragging = false, reelFrame = 0, lastTime = 0;
function paintReel() {
  position = (position % count + count) % count;
  ring.style.transform = 'translate3d(' + (centre - (position + count)*step) + 'px,0,0)';
  const index = Math.round(position) % count;
  if (counterIndex !== index) {
    counterIndex = index;
    counter.textContent = String(index + 1).padStart(2,'0') + ' / ' + String(count).padStart(2,'0');
  }
}
function measureReel() {
  const width = shots[0].getBoundingClientRect().width;
  step = width + parseFloat(getComputedStyle(ring).columnGap);
  centre = (reel.clientWidth - width) / 2;
  paintReel();
}
new ResizeObserver(measureReel).observe(reel);
measureReel();
function glide(time) {
  if (lastTime) position += Math.min(64,time-lastTime) / 1650;
  lastTime = time;
  paintReel();
  reelFrame = requestAnimationFrame(glide);
}
function syncReel() {
  cancelAnimationFrame(reelFrame);
  lastTime = 0;
  if (reelVisible && !dragging && !still() && !document.hidden && !viewer.open) {
    reelFrame = requestAnimationFrame(glide);
  }
}
function stepReel(direction) {
  position = Math.round(position) + direction;
  paintReel();
}
prevShot.onclick = () => stepReel(-1);
nextShot.onclick = () => stepReel(1);
reel.onkeydown = event => {
  if (event.key === 'ArrowRight') nextShot.click();
  if (event.key === 'ArrowLeft') prevShot.click();
};
reel.onpointerdown = event => {
  if (!event.isPrimary || event.button !== 0) return;
  dragging = true;
  syncReel();
  reel.setPointerCapture(event.pointerId);
  const start = position;
  reel.onpointermove = move => {
    position = start + (event.clientX - move.clientX) / step;
    paintReel();
  };
};
reel.onlostpointercapture = () => {
  reel.onpointermove = null;
  dragging = false;
  syncReel();
};
new IntersectionObserver(([entry]) => {
  reelVisible = entry.isIntersecting;
  syncReel();
}).observe(reel);
document.addEventListener('visibilitychange', syncReel);
reduced.addEventListener('change', syncReel);
viewer.addEventListener('close', syncReel);
viewer.addEventListener('beforetoggle', event => {
  if (event.newState === 'open') cancelAnimationFrame(reelFrame);
});

// Each arm adds a pair of vertices. Even orders get two adjacent centres.
const graph = document.querySelector('#graph');
const [minus, plus] = document.querySelectorAll('.vertex-controls button');
const nodes = [];
const edges = [];
let order = 17;
let held = null;
let frameId = 0;
function svgPart(type, parent) {
  const part = document.createElementNS('http://www.w3.org/2000/svg', type);
  graph.querySelector(parent).append(part);
  return part;
}
function vertex(x, y, parent, centre = false) {
  const i = nodes.length;
  const old = lastPositions[i];
  const dot = svgPart('circle', '#vertices');
  dot.setAttribute('r', centre ? 12 : 7);
  if (centre) dot.classList.add('centre');
  const node = {x:old?.x ?? 0, y:old?.y ?? 0, vx:0, vy:0, tx:x, ty:y, dot};
  nodes.push(node);
  if (parent) edges.push({a:parent, b:node, line:svgPart('line','#edges')});
  dot.onpointerdown = event => {
    event.preventDefault();
    graph.setPointerCapture(event.pointerId);
    held = node;
    animateGraph();
  };
  return node;
}
// Cyclic Jacobi rotations diagonalise the real symmetric Randić matrix.
// Only recompute when the topology changes. Coordinates are irrelevant.
function randicEnergy() {
  const size = nodes.length;
  const matrix = nodes.map(() => new Float64Array(size));
  const degrees = new Uint8Array(size);
  const links = edges.map(({a,b}) => [nodes.indexOf(a), nodes.indexOf(b)]);
  for (const [i,j] of links) {
    degrees[i]++;
    degrees[j]++;
  }
  for (const [i,j] of links) {
    matrix[i][j] = matrix[j][i] = 1 / Math.sqrt(degrees[i]*degrees[j]);
  }
  for (let sweep = 0; sweep < 30; sweep++) {
    let done = true;
    for (let i = 0; i < size; i++) {
      for (let j = i+1; j < size; j++) {
        const off = matrix[i][j];
        if (Math.abs(off) < 1e-12) continue;
        done = false;
        const tau = (matrix[j][j] - matrix[i][i]) / (2*off);
        const t = (tau < 0 ? -1 : 1) / (Math.abs(tau) + Math.hypot(1,tau));
        const c = 1 / Math.hypot(1,t), s = t*c;
        matrix[i][i] -= t*off;
        matrix[j][j] += t*off;
        matrix[i][j] = matrix[j][i] = 0;
        for (let k = 0; k < size; k++) {
          if (k === i || k === j) continue;
          const x = matrix[k][i], y = matrix[k][j];
          matrix[k][i] = matrix[i][k] = c*x - s*y;
          matrix[k][j] = matrix[j][k] = s*x + c*y;
        }
      }
    }
    if (done) break;
  }
  return matrix.reduce((sum, row, i) => sum + Math.abs(row[i]), 0);
}

let lastPositions = [];
function drawShape(n) {
  order = n;
  held = null;
  lastPositions = nodes.splice(0);
  edges.length = 0;
  graph.querySelector('#vertices').replaceChildren();
  graph.querySelector('#edges').replaceChildren();
  const even = n % 2 === 0;
  const label = even ? 'Balanced double sun' : 'Sun';
  const left = vertex(even ? -117 : 0, 0, null, true);
  const arms = Math.floor((n - 1) / 2);
  const right = even ? vertex(117, 0, left, true) : null;
  for (let i = 0; i < arms; i++) {
    const side = i % 2;
    const root = even && side ? right : left;
    const count = side ? Math.floor(arms / 2) : Math.ceil(arms / 2);
    const angle = even
      ? (side ? 0 : Math.PI) + (Math.floor(i / 2) - (count - 1) / 2) * Math.PI * 1.24 / (count - 1)
      : -Math.PI / 2 + i * 2 * Math.PI / arms;
    const length = even ? 72 : 87;
    const dx = length * Math.cos(angle), dy = length * Math.sin(angle);
    const middle = vertex(root.tx + dx, root.ty + dy, root);
    vertex(root.tx + 2 * dx, root.ty + 2 * dy, middle);
  }
  document.querySelector('#shape').textContent = label;
  document.querySelector('.vertex-controls output').textContent = n + ' vertices';
  graph.setAttribute('aria-label', label + ' graph with ' + n + ' vertices');
  document.querySelector('#energy').textContent = randicEnergy().toFixed(5);
  minus.disabled = n === 9;
  plus.disabled = n === 33;
  animateGraph();
}
function animateGraph() {
  if (!frameId) frameId = requestAnimationFrame(stepGraph);
}
function stepGraph() {
  frameId = 0;
  const instant = still();
  let moving = false;
  for (const p of nodes) {
    if (p !== held) {
      const force = held ? Math.exp(-Math.hypot(p.tx-held.tx, p.ty-held.ty)/116) : 0;
      const dx = p.tx + (held ? (held.x-held.tx)*force : 0) - p.x;
      const dy = p.ty + (held ? (held.y-held.ty)*force : 0) - p.y;
      p.vx = instant ? dx : (p.vx + dx*.085)*.79;
      p.vy = instant ? dy : (p.vy + dy*.085)*.79;
      p.x += p.vx;
      p.y += p.vy;
      if (!instant && Math.hypot(dx,dy,p.vx,p.vy) > .05) moving = true;
    }
    p.x = Math.max(-283,Math.min(283,p.x));
    p.y = Math.max(-204,Math.min(204,p.y));
    p.dot.setAttribute('cx',p.x);
    p.dot.setAttribute('cy',p.y);
  }
  for (const {a,b,line} of edges) {
    line.setAttribute('x1',a.x);
    line.setAttribute('y1',a.y);
    line.setAttribute('x2',b.x);
    line.setAttribute('y2',b.y);
  }
  if (moving) animateGraph();
}
graph.onpointermove = event => {
  if (!held) return;
  const point = new DOMPoint(event.clientX,event.clientY).matrixTransform(graph.getScreenCTM().inverse());
  held.x = point.x;
  held.y = point.y;
  held.vx = held.vy = 0;
  animateGraph();
};
graph.onlostpointercapture = () => { held = null; animateGraph(); };
minus.onclick = () => drawShape(order - 1);
plus.onclick = () => drawShape(order + 1);
document.querySelector('#scatter').onclick = () => {
  for (const p of nodes) {
    p.vx = Math.random()*120-60;
    p.vy = Math.random()*100-50;
  }
  animateGraph();
};
drawShape(order);
