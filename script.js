const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const menuScreen = document.getElementById("menuScreen");
const resultScreen = document.getElementById("resultScreen");
const settingsPanel = document.getElementById("settingsPanel");
const hud = document.getElementById("hud");

const playBtn = document.getElementById("playBtn");
const restartBtn = document.getElementById("restartBtn");
const backToMenuBtn = document.getElementById("backToMenuBtn");
const settingsBtn = document.getElementById("settingsBtn");
const closeSettingsBtn = document.getElementById("closeSettingsBtn");
const musicToggle = document.getElementById("musicToggle");
const sfxToggle = document.getElementById("sfxToggle");

const scoreValue = document.getElementById("scoreValue");
const ballsValue = document.getElementById("ballsValue");
const bonesValue = document.getElementById("bonesValue");
const multiplierValue = document.getElementById("multiplierValue");
const resultTitle = document.getElementById("resultTitle");
const resultText = document.getElementById("resultText");

const game = {
  w: 0,
  h: 0,
  state: "menu",
  gravity: 0.22,
  ballsLeft: 12,
  score: 0,
  bonesTotal: 25,
  bonesHit: 0,
  feverMode: false,
  feverTimer: 0,
  globalMultiplier: 1,
  launchPoint: { x: 0, y: 0 },
  ball: null,
  pegs: [],
  squirrels: [],
  rewards: [],
  dragging: false,
  pointer: { x: 0, y: 0 },
  shotBones: 0,
  settings: {
    musicOn: true,
    sfxOn: true
  },
  miru: { x: 0, y: 0, w: 82, h: 42, targetX: 0, dashTimer: 0 },
  particles: []
};

const audio = {
  ctx: null,
  musicHandle: null
};

function ensureAudio() {
  if (!audio.ctx) audio.ctx = new (window.AudioContext || window.webkitAudioContext)();
}

function blip(freq, duration = 0.08, type = "sine", gain = 0.06) {
  if (!game.settings.sfxOn) return;
  ensureAudio();
  const now = audio.ctx.currentTime;
  const o = audio.ctx.createOscillator();
  const g = audio.ctx.createGain();
  o.type = type;
  o.frequency.value = freq;
  g.gain.setValueAtTime(gain, now);
  g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  o.connect(g).connect(audio.ctx.destination);
  o.start(now);
  o.stop(now + duration);
}

function setMusic(active) {
  if (!game.settings.musicOn || !active) {
    if (audio.musicHandle) clearInterval(audio.musicHandle);
    audio.musicHandle = null;
    return;
  }
  ensureAudio();
  if (audio.musicHandle) return;
  const notes = [440, 523.25, 659.25, 587.33, 523.25, 659.25, 783.99, 659.25];
  let i = 0;
  audio.musicHandle = setInterval(() => {
    const f = notes[i % notes.length];
    i += 1;
    blip(f, 0.18, "triangle", 0.03);
  }, 280);
}

function resize() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  game.w = canvas.width;
  game.h = canvas.height;
  game.launchPoint.x = game.w * 0.5;
  game.launchPoint.y = game.h * 0.11;
  game.miru.y = game.h - 58;
  game.miru.x = game.w * 0.5;
  game.miru.targetX = game.miru.x;
}

function resetMatch() {
  game.state = "playing";
  game.ballsLeft = 12;
  game.score = 0;
  game.bonesHit = 0;
  game.shotBones = 0;
  game.globalMultiplier = 1;
  game.feverMode = false;
  game.feverTimer = 0;
  game.ball = null;
  game.rewards = [];
  game.particles = [];
  spawnLevel();
  updateHud();
}

function spawnLevel() {
  game.pegs = [];
  game.squirrels = [];
  const used = [];
  const totalLeaf = 40;
  const totalBone = game.bonesTotal;
  const minDist = Math.max(34, Math.min(game.w, game.h) * 0.07);

  function freeSpot(x, y) {
    return used.every((p) => (p.x - x) ** 2 + (p.y - y) ** 2 > minDist ** 2);
  }

  for (let i = 0; i < totalLeaf + totalBone; i += 1) {
    let x = 0;
    let y = 0;
    let tries = 0;
    do {
      x = game.w * (0.12 + Math.random() * 0.76);
      y = game.h * (0.20 + Math.random() * 0.60);
      tries += 1;
    } while (!freeSpot(x, y) && tries < 120);
    used.push({ x, y });
    game.pegs.push({
      x,
      y,
      r: i < totalBone ? 15 : 11,
      type: i < totalBone ? "bone" : "leaf",
      hit: false,
      flash: 0
    });
  }

  for (let i = 0; i < 3; i += 1) {
    const y = game.h * (0.30 + i * 0.18);
    game.squirrels.push({
      x: game.w * (0.2 + i * 0.25),
      y,
      r: 18,
      vx: i % 2 === 0 ? 2 : -2.2
    });
  }
}

function launchBall(vx, vy) {
  game.ball = {
    x: game.launchPoint.x,
    y: game.launchPoint.y,
    r: 12,
    vx,
    vy,
    spin: 0
  };
  game.ballsLeft -= 1;
  game.shotBones = 0;
  blip(510, 0.09, "square", 0.07);
}

function endTurnByCatch() {
  game.ballsLeft += 1;
  game.ball = null;
  game.shotBones = 0;
  blip(820, 0.11, "triangle", 0.08);
}

function addScore(base) {
  const value = Math.floor(base * game.globalMultiplier);
  game.score += value;
}

function updateHud() {
  scoreValue.textContent = `${game.score}`;
  ballsValue.textContent = `${game.ballsLeft}`;
  bonesValue.textContent = `${game.bonesHit} / ${game.bonesTotal}`;
  multiplierValue.textContent = `${game.globalMultiplier}`;
}

function confetti(x, y, amount = 14) {
  for (let i = 0; i < amount; i += 1) {
    game.particles.push({
      x, y,
      vx: -2 + Math.random() * 4,
      vy: -3 + Math.random() * 4,
      life: 40 + Math.random() * 25,
      color: ["#ffef6c", "#ffa736", "#80ff97", "#ff708d"][i % 4]
    });
  }
}

function startFever() {
  game.feverMode = true;
  game.feverTimer = 8 * 60;
  game.globalMultiplier = 4;
  blip(988, 0.2, "sawtooth", 0.09);
}

function showResult(win) {
  game.state = "result";
  resultTitle.textContent = win ? "Ganaste!" : "Perdiste";
  resultText.textContent = win
    ? `Miru recolecto todas las galletas. Puntaje final: ${game.score}`
    : `Te quedaste sin pelotas. Puntaje final: ${game.score}`;
  resultScreen.classList.remove("hidden");
  resultScreen.classList.add("visible");
  hud.classList.add("hidden");
}

function handleEndConditions() {
  if (game.bonesHit >= game.bonesTotal && !game.feverMode) startFever();
  if (game.feverMode && game.feverTimer <= 0) showResult(true);
  if (game.ballsLeft <= 0 && !game.ball && game.bonesHit < game.bonesTotal) showResult(false);
}

function update() {
  if (game.state !== "playing") return;

  if (game.miru.dashTimer > 0) {
    game.miru.dashTimer -= 1;
    const t = 0.26;
    game.miru.x += (game.miru.targetX - game.miru.x) * t;
  } else {
    game.miru.x += (game.miru.targetX - game.miru.x) * 0.08;
  }

  for (const peg of game.pegs) peg.flash = Math.max(0, peg.flash - 0.05);

  for (const s of game.squirrels) {
    s.x += s.vx;
    if (s.x < 20 || s.x > game.w - 20) s.vx *= -1;
  }

  for (let i = game.particles.length - 1; i >= 0; i -= 1) {
    const p = game.particles[i];
    p.x += p.vx;
    p.y += p.vy;
    p.vy += 0.05;
    p.life -= 1;
    if (p.life <= 0) game.particles.splice(i, 1);
  }

  if (game.feverMode) {
    game.feverTimer -= 1;
    if (Math.random() < 0.12) {
      game.rewards.push({
        x: 20 + Math.random() * (game.w - 40),
        y: -15,
        vy: 2 + Math.random() * 2,
        value: 80
      });
    }
  }

  for (let i = game.rewards.length - 1; i >= 0; i -= 1) {
    const r = game.rewards[i];
    r.y += r.vy;
    if (Math.abs(r.x - game.miru.x) < game.miru.w * 0.55 && Math.abs(r.y - game.miru.y) < 35) {
      addScore(r.value);
      blip(740, 0.07, "triangle", 0.06);
      game.rewards.splice(i, 1);
    } else if (r.y > game.h + 20) {
      game.rewards.splice(i, 1);
    }
  }

  if (!game.ball) {
    handleEndConditions();
    updateHud();
    return;
  }

  const b = game.ball;
  b.vy += game.gravity;
  b.x += b.vx;
  b.y += b.vy;
  b.spin += b.vx * 0.08;

  if (b.x - b.r < 0 || b.x + b.r > game.w) {
    b.vx *= -0.9;
    b.x = Math.max(b.r, Math.min(game.w - b.r, b.x));
    blip(280, 0.04, "square", 0.04);
  }
  if (b.y - b.r < 0) {
    b.vy *= -0.9;
    b.y = b.r;
  }

  for (const peg of game.pegs) {
    const dx = b.x - peg.x;
    const dy = b.y - peg.y;
    const dist = Math.hypot(dx, dy);
    const min = b.r + peg.r;
    if (dist < min) {
      const nx = dx / (dist || 1);
      const ny = dy / (dist || 1);
      const overlap = min - dist;
      b.x += nx * overlap;
      b.y += ny * overlap;
      const dot = b.vx * nx + b.vy * ny;
      b.vx = (b.vx - 2 * dot * nx) * 0.95;
      b.vy = (b.vy - 2 * dot * ny) * 0.95;
      peg.flash = 1;

      if (!peg.hit) {
        peg.hit = true;
        if (peg.type === "bone") {
          game.bonesHit += 1;
          game.shotBones += 1;
          const localMul = Math.max(1, game.shotBones);
          addScore(100 * localMul);
          confetti(peg.x, peg.y, 18);
          blip(620 + game.shotBones * 40, 0.08, "triangle", 0.08);
        } else {
          addScore(10);
          blip(390, 0.05, "sine", 0.03);
        }
      } else {
        blip(220, 0.03, "sine", 0.02);
      }
    }
  }

  for (const s of game.squirrels) {
    const dx = b.x - s.x;
    const dy = b.y - s.y;
    const dist = Math.hypot(dx, dy);
    const min = b.r + s.r;
    if (dist < min) {
      const nx = dx / (dist || 1);
      const ny = dy / (dist || 1);
      const dot = b.vx * nx + b.vy * ny;
      b.vx = (b.vx - 2 * dot * nx) * 1.05 + s.vx * 0.25;
      b.vy = (b.vy - 2 * dot * ny) * 1.05;
      addScore(25);
      blip(170, 0.08, "sawtooth", 0.05);
    }
  }

  const catchZoneY = game.h - 92;
  const canCatch = b.y > catchZoneY && b.vy > 0;
  const touchingMiru = Math.abs(b.x - game.miru.x) < game.miru.w * 0.45;
  if (canCatch && touchingMiru) {
    endTurnByCatch();
  } else if (b.y > game.h + 30) {
    game.ball = null;
    game.shotBones = 0;
  }

  handleEndConditions();
  updateHud();
}

function drawBackground() {
  const grad = ctx.createLinearGradient(0, 0, 0, game.h);
  grad.addColorStop(0, "#b7ef8b");
  grad.addColorStop(0.5, "#81ca62");
  grad.addColorStop(1, "#57a446");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, game.w, game.h);

  ctx.strokeStyle = "#5d3a1a";
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(game.w * 0.1, game.h * 0.14);
  ctx.lineTo(game.w * 0.9, game.h * 0.24);
  ctx.moveTo(game.w * 0.12, game.h * 0.34);
  ctx.lineTo(game.w * 0.85, game.h * 0.44);
  ctx.stroke();
}

function drawPeg(peg) {
  const alpha = peg.hit ? 0.2 : 1;
  ctx.globalAlpha = alpha;
  if (peg.type === "bone") {
    ctx.fillStyle = peg.flash > 0 ? "#fff2a6" : "#ff9d2e";
    ctx.beginPath();
    ctx.roundRect(peg.x - 13, peg.y - 7, 26, 14, 7);
    ctx.fill();
    ctx.beginPath(); ctx.arc(peg.x - 14, peg.y - 7, 5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(peg.x - 14, peg.y + 7, 5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(peg.x + 14, peg.y - 7, 5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(peg.x + 14, peg.y + 7, 5, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.fillStyle = peg.flash > 0 ? "#b5ff7f" : "#2fa541";
    ctx.beginPath();
    ctx.arc(peg.x, peg.y, peg.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawMiru() {
  const m = game.miru;
  const wag = Math.sin(performance.now() * 0.012) * 5;
  ctx.fillStyle = "#8f5a33";
  ctx.beginPath();
  ctx.ellipse(m.x, m.y, m.w * 0.45, m.h * 0.55, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(m.x + m.w * 0.34, m.y - 10, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#2f1c0f";
  ctx.beginPath();
  ctx.arc(m.x + m.w * 0.4, m.y - 10, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#8f5a33";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(m.x - m.w * 0.46, m.y - 4);
  ctx.quadraticCurveTo(m.x - m.w * 0.62, m.y - 14 + wag, m.x - m.w * 0.76, m.y - 10);
  ctx.stroke();
}

function drawBall(ball, preview = false) {
  ctx.save();
  ctx.translate(ball.x, ball.y);
  ctx.rotate(ball.spin || 0);
  ctx.fillStyle = "#ccf95c";
  ctx.beginPath();
  ctx.arc(0, 0, ball.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#fff";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, ball.r - 2, 0.2, Math.PI - 0.2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, ball.r - 2, Math.PI + 0.2, Math.PI * 2 - 0.2);
  ctx.stroke();
  ctx.restore();
  if (preview) {
    ctx.strokeStyle = "rgba(255,255,255,0.75)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(game.launchPoint.x, game.launchPoint.y);
    ctx.lineTo(game.pointer.x, game.pointer.y);
    ctx.stroke();
  }
}

function drawSquirrel(s) {
  ctx.fillStyle = "#7a4a28";
  ctx.beginPath();
  ctx.ellipse(s.x, s.y, s.r, s.r * 0.68, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(s.x + 12, s.y - 7, 8, 0, Math.PI * 2);
  ctx.fill();
}

function render() {
  drawBackground();
  for (const peg of game.pegs) drawPeg(peg);
  for (const s of game.squirrels) drawSquirrel(s);

  for (const p of game.particles) {
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x, p.y, 4, 4);
  }

  for (const r of game.rewards) {
    ctx.fillStyle = "#ffd760";
    ctx.beginPath();
    ctx.roundRect(r.x - 10, r.y - 5, 20, 10, 5);
    ctx.fill();
  }

  if (game.ball) drawBall(game.ball);
  if (!game.ball && game.state === "playing") {
    const ball = { x: game.launchPoint.x, y: game.launchPoint.y, r: 12, spin: performance.now() * 0.003 };
    drawBall(ball, game.dragging);
  }

  drawMiru();

  if (game.feverMode && game.state === "playing") {
    ctx.fillStyle = "rgba(255, 90, 130, 0.8)";
    ctx.font = "bold 24px Trebuchet MS";
    ctx.fillText("Fiebre Perruna!", 16, game.h * 0.16);
  }
}

function gameLoop() {
  update();
  render();
  requestAnimationFrame(gameLoop);
}

function startGame() {
  menuScreen.classList.add("hidden");
  resultScreen.classList.add("hidden");
  settingsPanel.classList.add("hidden");
  hud.classList.remove("hidden");
  game.state = "playing";
  resetMatch();
  setMusic(true);
}

function showMenu() {
  game.state = "menu";
  menuScreen.classList.remove("hidden");
  menuScreen.classList.add("visible");
  resultScreen.classList.add("hidden");
  settingsPanel.classList.add("hidden");
  hud.classList.add("hidden");
  setMusic(false);
}

function screenToCanvas(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  const x = (clientX - rect.left) * (canvas.width / rect.width);
  const y = (clientY - rect.top) * (canvas.height / rect.height);
  return { x, y };
}

canvas.addEventListener("pointerdown", (e) => {
  if (game.state !== "playing") return;
  const p = screenToCanvas(e.clientX, e.clientY);
  ensureAudio();

  if (p.y > game.h * 0.58) {
    game.miru.targetX = p.x;
    game.miru.dashTimer = 16;
    blip(880, 0.05, "square", 0.05);
    return;
  }

  if (game.ball || game.ballsLeft <= 0) return;
  const dx = p.x - game.launchPoint.x;
  const dy = p.y - game.launchPoint.y;
  if (Math.hypot(dx, dy) < 54) {
    game.dragging = true;
    game.pointer.x = p.x;
    game.pointer.y = p.y;
  }
});

canvas.addEventListener("pointermove", (e) => {
  if (!game.dragging) return;
  const p = screenToCanvas(e.clientX, e.clientY);
  game.pointer.x = p.x;
  game.pointer.y = p.y;
});

canvas.addEventListener("pointerup", () => {
  if (!game.dragging) return;
  game.dragging = false;
  const dx = game.launchPoint.x - game.pointer.x;
  const dy = game.launchPoint.y - game.pointer.y;
  const power = Math.min(30, Math.hypot(dx, dy) * 0.08);
  const angle = Math.atan2(dy, dx);
  const vx = Math.cos(angle) * power;
  const vy = Math.sin(angle) * power;
  launchBall(vx, vy);
});

playBtn.addEventListener("click", startGame);
restartBtn.addEventListener("click", startGame);
backToMenuBtn.addEventListener("click", showMenu);
settingsBtn.addEventListener("click", () => settingsPanel.classList.toggle("hidden"));
closeSettingsBtn.addEventListener("click", () => settingsPanel.classList.add("hidden"));

musicToggle.addEventListener("click", () => {
  game.settings.musicOn = !game.settings.musicOn;
  musicToggle.textContent = `Musica: ${game.settings.musicOn ? "ON" : "OFF"}`;
  setMusic(true);
});

sfxToggle.addEventListener("click", () => {
  game.settings.sfxOn = !game.settings.sfxOn;
  sfxToggle.textContent = `SFX: ${game.settings.sfxOn ? "ON" : "OFF"}`;
});

window.addEventListener("resize", resize);

resize();
showMenu();
gameLoop();
