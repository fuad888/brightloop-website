// The loading screen's own tiny scene: Earth and Saturn at opposite edges, a ship crossing the gap,
// a real-scale distance readout counting down, and a scattering of stars and meteors. Plain canvas
// 2D, independent of the heavy three.js scene behind it, so it can start drawing on first paint.
export function startLoaderScene({ canvas, distEl, onDone }) {
  const ctx = canvas.getContext('2d');
  let w, h, dpr;
  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = canvas.width = innerWidth * dpr;
    h = canvas.height = innerHeight * dpr;
    canvas.style.width = innerWidth + 'px';
    canvas.style.height = innerHeight + 'px';
  }
  resize();
  addEventListener('resize', resize);

  const stars = Array.from({ length: 130 }, () => ({ x: Math.random(), y: Math.random(), r: Math.random() * 1.3 + 0.3, tw: Math.random() * Math.PI * 2 }));
  let meteors = [];
  function spawnMeteor() {
    const fromLeft = Math.random() < 0.5;
    meteors.push({ x: fromLeft ? -0.05 : 1.05, y: Math.random() * 0.45, vx: (fromLeft ? 1 : -1) * (0.22 + Math.random() * 0.18), vy: 0.07 + Math.random() * 0.07, life: 0, max: 1.3 + Math.random() * 0.5 });
  }

  // Earth–Saturn distance varies roughly 1.2–1.7 billion km as both orbit the sun; this is a
  // representative mid value, not the figure for any specific date.
  const DIST_KM = 1400000000;
  const DURATION = 3200;
  const start = performance.now();

  function draw(now) {
    const elapsed = now - start;
    const t = Math.min(elapsed / DURATION, 1);
    const eased = 1 - Math.pow(1 - t, 2);

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#070B14';
    ctx.fillRect(0, 0, w, h);

    stars.forEach((s) => {
      const tw = 0.5 + 0.5 * Math.sin(now * 0.002 + s.tw);
      ctx.globalAlpha = 0.25 + tw * 0.5;
      ctx.fillStyle = '#aab6d8';
      ctx.beginPath();
      ctx.arc(s.x * w, s.y * h * 0.75, s.r * dpr, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.globalAlpha = 1;

    if (Math.random() < 0.025) spawnMeteor();
    meteors.forEach((m) => { m.x += m.vx * 0.016; m.y += m.vy * 0.016; m.life += 0.016; });
    meteors = meteors.filter((m) => m.life < m.max && m.x > -0.1 && m.x < 1.1);
    meteors.forEach((m) => {
      const tailX = (m.x - m.vx * 0.05) * w, tailY = (m.y - m.vy * 0.05) * h;
      const grad = ctx.createLinearGradient(m.x * w, m.y * h, tailX, tailY);
      grad.addColorStop(0, 'rgba(255,255,255,0.85)');
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.strokeStyle = grad;
      ctx.lineWidth = 1.3 * dpr;
      ctx.beginPath();
      ctx.moveTo(m.x * w, m.y * h);
      ctx.lineTo(tailX, tailY);
      ctx.stroke();
    });

    const midY = h * 0.52;
    const earthX = w * 0.15, saturnX = w * 0.85;

    ctx.setLineDash([3 * dpr, 6 * dpr]);
    ctx.strokeStyle = 'rgba(154,166,195,.25)';
    ctx.lineWidth = 1 * dpr;
    ctx.beginPath(); ctx.moveTo(earthX, midY); ctx.lineTo(saturnX, midY); ctx.stroke();
    ctx.setLineDash([]);

    ctx.beginPath(); ctx.fillStyle = '#5EB1FF'; ctx.arc(earthX, midY, 8 * dpr, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.strokeStyle = 'rgba(94,177,255,.35)'; ctx.lineWidth = 1 * dpr; ctx.arc(earthX, midY, 13 * dpr, 0, Math.PI * 2); ctx.stroke();

    ctx.beginPath(); ctx.fillStyle = '#FFB86B'; ctx.arc(saturnX, midY, 12 * dpr, 0, Math.PI * 2); ctx.fill();
    ctx.save();
    ctx.translate(saturnX, midY); ctx.rotate(-0.35); ctx.scale(1, 0.34);
    ctx.beginPath(); ctx.strokeStyle = 'rgba(255,184,107,.6)'; ctx.lineWidth = 2 * dpr; ctx.arc(0, 0, 21 * dpr, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();

    const shipX = earthX + (saturnX - earthX) * eased;
    const tailLen = 22 * dpr;
    const shipGrad = ctx.createLinearGradient(shipX - tailLen, midY, shipX, midY);
    shipGrad.addColorStop(0, 'rgba(255,255,255,0)');
    shipGrad.addColorStop(1, 'rgba(255,255,255,0.95)');
    ctx.strokeStyle = shipGrad;
    ctx.lineWidth = 2 * dpr;
    ctx.beginPath(); ctx.moveTo(shipX - tailLen, midY); ctx.lineTo(shipX, midY); ctx.stroke();
    ctx.beginPath(); ctx.fillStyle = '#fff'; ctx.arc(shipX, midY, 2.4 * dpr, 0, Math.PI * 2); ctx.fill();

    const remaining = Math.round(DIST_KM * (1 - eased));
    distEl.textContent = remaining.toLocaleString('en-US') + ' km';

    if (elapsed < DURATION || !window.__ready) {
      requestAnimationFrame(draw);
    } else {
      onDone();
    }
  }
  requestAnimationFrame(draw);
}
