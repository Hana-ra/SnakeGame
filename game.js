'use strict';

const CONFIG = {
  box: 20,
  canvasSize: 360,
  baseSpeed: 200,
  minSpeed: 80,
};

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const scoreEl = document.getElementById('score');
const bestEl = document.getElementById('bestScore');
const lengthEl = document.getElementById('length');
const startScreen = document.getElementById('startScreen');
const gameScreen = document.getElementById('gameScreen');
const gameOverScreen = document.getElementById('gameOverScreen');
const pauseOverlay = document.getElementById('pauseOverlay');

const BEST_KEY = 'snake_best_v1';

const Game = (() => {
  let snake, dir, nextDir, food, obstacles, score, speed, mode;
  let timer = null;
  let running = false;
  let paused = false;

  const maxTiles = CONFIG.canvasSize / CONFIG.box;

  function getBest() { return parseInt(localStorage.getItem(BEST_KEY) || '0', 10); }
  function setBest(v) { localStorage.setItem(BEST_KEY, String(v)); }

  function showScreen(el) {
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    el.classList.add('active');
  }

  function start(selectedMode) {
    mode = selectedMode;
    snake = [{x:8,y:8},{x:7,y:8},{x:6,y:8}];
    dir = 'RIGHT'; nextDir = 'RIGHT';
    score = 0; speed = CONFIG.baseSpeed;
    obstacles = [];
    if (mode === 'obstacle') generateObstacles();
    generateFood();
    updateHUD();
    showScreen(gameScreen);
    paused = false;
    pauseOverlay.classList.add('hidden');
    running = true;
    restartLoop();
    draw();
  }

  function restartLoop() {
    clearInterval(timer);
    timer = setInterval(tick, speed);
  }

  function generateObstacles() {
    const count = 5 + Math.floor(Math.random() * 4);
    for (let i = 0; i < count; i++) {
      const ox = Math.floor(Math.random() * maxTiles);
      const oy = Math.floor(Math.random() * maxTiles);
      if ((ox < 10 && oy < 12) || (Math.abs(ox - 8) < 2 && Math.abs(oy - 8) < 2)) continue;
      obstacles.push({x: ox, y: oy});
    }
  }

  function generateFood() {
    for (let tries = 0; tries < 500; tries++) {
      const f = {
        x: Math.floor(Math.random() * maxTiles),
        y: Math.floor(Math.random() * maxTiles),
        type: Math.random() < 0.15 ? 'gold' : 'normal',
      };
      if (snake.some(s => s.x === f.x && s.y === f.y)) continue;
      if (obstacles.some(o => o.x === f.x && o.y === f.y)) continue;
      food = f;
      return;
    }
    food = {x: 0, y: 0, type: 'normal'};
  }

  function tick() {
    if (!running || paused) return;
    dir = nextDir;
    const head = {x: snake[0].x, y: snake[0].y};
    if (dir === 'UP') head.y--;
    if (dir === 'DOWN') head.y++;
    if (dir === 'LEFT') head.x--;
    if (dir === 'RIGHT') head.x++;

    // برخورد دیوار
    if (mode === 'wrap') {
      head.x = (head.x + maxTiles) % maxTiles;
      head.y = (head.y + maxTiles) % maxTiles;
    } else {
      if (head.x < 0 || head.x >= maxTiles || head.y < 0 || head.y >= maxTiles) return end('wall');
    }

    // برخورد با خود
    if (snake.some(s => s.x === head.x && s.y === head.y)) return end('self');
    // برخورد با موانع
    if (obstacles.some(o => o.x === head.x && o.y === head.y)) return end('obstacle');

    snake.unshift(head);

    if (head.x === food.x && head.y === food.y) {
      score += food.type === 'gold' ? 50 : 10;
      updateHUD();
      generateFood();
      if (mode === 'speed' && speed > CONFIG.minSpeed) {
        speed = Math.max(CONFIG.minSpeed, speed - 8);
        restartLoop();
      }
    } else {
      snake.pop();
    }
    draw();
  }

  function draw() {
    // پس‌زمینه شطرنجی
    for (let y = 0; y < maxTiles; y++) {
      for (let x = 0; x < maxTiles; x++) {
        ctx.fillStyle = (x + y) % 2 === 0 ? '#1e293b' : '#172033';
        ctx.fillRect(x * CONFIG.box, y * CONFIG.box, CONFIG.box, CONFIG.box);
      }
    }

    // موانع
    obstacles.forEach(o => {
      ctx.fillStyle = '#64748b';
      ctx.fillRect(o.x * CONFIG.box + 1, o.y * CONFIG.box + 1, CONFIG.box - 2, CONFIG.box - 2);
      ctx.fillStyle = '#475569';
      ctx.fillRect(o.x * CONFIG.box + 4, o.y * CONFIG.box + 4, CONFIG.box - 8, CONFIG.box - 8);
    });

    // مار
    snake.forEach((s, i) => {
      const pad = i === 0 ? 0 : 1;
      ctx.fillStyle = i === 0 ? '#22c55e' : `hsl(142, 60%, ${55 - Math.min(i, 20) * 1.2}%)`;
      roundRect(s.x * CONFIG.box + pad, s.y * CONFIG.box + pad,
                CONFIG.box - pad * 2, CONFIG.box - pad * 2, i === 0 ? 6 : 4);
      ctx.fill();

      if (i === 0) {
        ctx.fillStyle = '#0f172a';
        const ex = s.x * CONFIG.box, ey = s.y * CONFIG.box;
        const b = CONFIG.box;
        if (dir === 'RIGHT') { ctx.fillRect(ex + b*0.6, ey + b*0.2, 3, 3); ctx.fillRect(ex + b*0.6, ey + b*0.6, 3, 3); }
        if (dir === 'LEFT')  { ctx.fillRect(ex + b*0.2, ey + b*0.2, 3, 3); ctx.fillRect(ex + b*0.2, ey + b*0.6, 3, 3); }
        if (dir === 'UP')    { ctx.fillRect(ex + b*0.2, ey + b*0.2, 3, 3); ctx.fillRect(ex + b*0.6, ey + b*0.2, 3, 3); }
        if (dir === 'DOWN')  { ctx.fillRect(ex + b*0.2, ey + b*0.6, 3, 3); ctx.fillRect(ex + b*0.6, ey + b*0.6, 3, 3); }
      }
    });

    // غذا
    const fx = food.x * CONFIG.box + CONFIG.box/2;
    const fy = food.y * CONFIG.box + CONFIG.box/2;
    ctx.beginPath();
    ctx.arc(fx, fy, CONFIG.box/2 - 3, 0, Math.PI * 2);
    ctx.fillStyle = food.type === 'gold' ? '#fbbf24' : '#ef4444';
    ctx.fill();
    if (food.type === 'gold') {
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function updateHUD() {
    scoreEl.textContent = score;
    lengthEl.textContent = snake.length;
    bestEl.textContent = getBest();
  }

  function end(reason) {
    running = false;
    clearInterval(timer);
    const best = getBest();
    const isNew = score > best;
    if (isNew) setBest(score);

    document.getElementById('finalScore').textContent = score;
    document.getElementById('finalBest').textContent = isNew ? score : best;
    document.getElementById('newRecordMsg').classList.toggle('hidden', !isNew);

    const titles = { wall: 'به دیوار خوردی!', self: 'خودت را گاز گرفتی!', obstacle: 'به مانع برخورد کردی!' };
    document.getElementById('goTitle').textContent = titles[reason] || 'بازی تمام شد!';
    document.getElementById('goIcon').textContent = isNew ? '🏆' : '💀';

    setTimeout(() => showScreen(gameOverScreen), 300);
  }

  function changeDir(d) {
    if (d === 'UP' && dir !== 'DOWN') nextDir = 'UP';
    if (d === 'DOWN' && dir !== 'UP') nextDir = 'DOWN';
    if (d === 'LEFT' && dir !== 'RIGHT') nextDir = 'LEFT';
    if (d === 'RIGHT' && dir !== 'LEFT') nextDir = 'RIGHT';
  }

  return {
    start,
    restart: () => start(mode),
    quit: () => {
      running = false; clearInterval(timer);
      document.getElementById('bestScoreStart').textContent = getBest();
      showScreen(startScreen);
    },
    pause: () => { if (!running) return; paused = true; pauseOverlay.classList.remove('hidden'); },
    resume: () => { paused = false; pauseOverlay.classList.add('hidden'); },
    changeDir,
  };
})();

// انتخاب حالت
document.querySelectorAll('.mode-btn').forEach(btn => {
  btn.addEventListener('click', () => Game.start(btn.dataset.mode));
});

// دکمه‌های جهت
document.querySelectorAll('.btn[data-dir]').forEach(btn => {
  btn.addEventListener('click', () => Game.changeDir(btn.dataset.dir));
});

// کیبورد
document.addEventListener('keydown', e => {
  if (e.key === 'ArrowUp' || e.key === 'w') Game.changeDir('UP');
  if (e.key === 'ArrowDown' || e.key === 's') Game.changeDir('DOWN');
  if (e.key === 'ArrowLeft' || e.key === 'a') Game.changeDir('LEFT');
  if (e.key === 'ArrowRight' || e.key === 'd') Game.changeDir('RIGHT');
  if (e.key === ' ') Game.pause();
});

// Swipe
let touchStart = null;
canvas.addEventListener('touchstart', e => {
  const t = e.touches[0];
  touchStart = {x: t.clientX, y: t.clientY};
}, {passive: true});
canvas.addEventListener('touchmove', e => {
  if (!touchStart) return;
  const t = e.touches[0];
  const dx = t.clientX - touchStart.x;
  const dy = t.clientY - touchStart.y;
  if (Math.abs(dx) < 20 && Math.abs(dy) < 20) return;
  if (Math.abs(dx) > Math.abs(dy)) Game.changeDir(dx > 0 ? 'RIGHT' : 'LEFT');
  else Game.changeDir(dy > 0 ? 'DOWN' : 'UP');
  touchStart = null;
}, {passive: true});

// رکورد اولیه در صفحه شروع
document.getElementById('bestScoreStart').textContent = localStorage.getItem(BEST_KEY) || '0';

// Service Worker
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
