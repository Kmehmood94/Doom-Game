/**
 * Doom-style raycasting game
 * Uses classic raycasting for 2.5D first-person view
 */

const TILE = 64;
const FOV = Math.PI / 3;
const NUM_RAYS = 200;
const MAX_DEPTH = 20;
const RAY_STEP = 4;
const MOVE_SPEED = 4;

// Map: 0 = empty, 1-4 = wall types
const MAP = [
  [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1],
  [1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1],
  [1,0,2,2,0,0,3,3,0,0,0,0,3,3,0,0,2,2,0,1],
  [1,0,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,0,1],
  [1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1],
  [1,0,0,0,0,0,0,4,4,4,4,4,4,0,0,0,0,0,0,1],
  [1,0,0,0,0,0,0,4,0,0,0,0,4,0,0,0,0,0,0,1],
  [1,0,3,0,0,0,0,4,0,0,0,0,4,0,0,0,0,3,0,1],
  [1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1],
  [1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1],
  [1,0,0,0,0,0,0,4,0,0,0,0,4,0,0,0,0,0,0,1],
  [1,0,0,0,0,0,0,4,4,0,0,4,4,0,0,0,0,0,0,1],
  [1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1],
  [1,0,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,0,1],
  [1,0,2,2,0,0,3,3,0,0,0,0,3,3,0,0,2,2,0,1],
  [1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1],
  [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1],
];

const WALL_COLORS = {
  1: { main: '#4a4a5a', dark: '#2a2a35' },
  2: { main: '#5a3a2a', dark: '#3a2520' },
  3: { main: '#3a4a3a', dark: '#253025' },
  4: { main: '#4a3a5a', dark: '#2a2535' },
};

let canvas, ctx;
let width, height;
let player = {
  x: TILE * 2,
  y: TILE * 2,
  angle: 0,
  health: 100,
  ammo: 50,
};
let keys = {};
let mouseX = 0;
let lastMouseX = 0;
let enemies = [];
let score = 0;
let running = false;
let lastTime = 0;
let pointerLocked = false;

// Character image for target shooting (loaded from character.png)
const characterSprite = new Image();
characterSprite.src = 'character.png';

function init() {
  canvas = document.getElementById('game-canvas');
  ctx = canvas.getContext('2d', { alpha: false });
  resize();
  window.addEventListener('resize', resize);
  document.getElementById('start-btn').addEventListener('click', () => { canvas.requestPointerLock(); startGame(); });
  document.getElementById('restart-btn').addEventListener('click', () => { canvas.requestPointerLock(); startGame(); });
  document.addEventListener('pointerlockchange', () => {
    pointerLocked = document.pointerLockElement === canvas;
    if (!pointerLocked) lastMouseX = mouseX;
  });
  document.addEventListener('keydown', (e) => { keys[e.code] = true; e.preventDefault(); });
  document.addEventListener('keyup', (e) => { keys[e.code] = false; });
  document.addEventListener('mousemove', (e) => {
    if (pointerLocked) {
      const sens = 0.002;
      player.angle += e.movementX * sens;
    } else {
      mouseX = e.clientX;
    }
  });
  document.addEventListener('mousedown', (e) => { if (e.button === 0 && running) shoot(); });
  document.addEventListener('contextmenu', (e) => e.preventDefault());
  spawnEnemies();
}

function resize() {
  width = canvas.width = window.innerWidth;
  height = canvas.height = window.innerHeight;
  ctx.imageSmoothingEnabled = false;
  if (running) drawFrame();
}

function startGame() {
  document.getElementById('start-screen').style.display = 'none';
  document.getElementById('game-over-screen').classList.remove('visible');
  player.x = TILE * 2;
  player.y = TILE * 2;
  player.angle = 0;
  player.health = 100;
  player.ammo = 50;
  score = 0;
  spawnEnemies();
  updateHUD();
  running = true;
  lastTime = performance.now();
  requestAnimationFrame(gameLoop);
}

function spawnEnemies() {
  enemies = [];
  const positions = [
    [10 * TILE + TILE/2, 5 * TILE + TILE/2],
    [14 * TILE + TILE/2, 5 * TILE + TILE/2],
    [10 * TILE + TILE/2, 10 * TILE + TILE/2],
    [14 * TILE + TILE/2, 10 * TILE + TILE/2],
    [5 * TILE + TILE/2, 8 * TILE + TILE/2],
    [15 * TILE + TILE/2, 8 * TILE + TILE/2],
  ];
  for (const [ex, ey] of positions) {
    if (MAP[Math.floor(ey/TILE)]?.[Math.floor(ex/TILE)] === 0) {
      enemies.push({
        x: ex,
        y: ey,
        health: 3,
        radius: 24,
        color: '#8b0000',
        damageTimer: 0,
      });
    }
  }
}

function updateEnemies(dt) {
  const speed = 0.015 * TILE * (dt / 16);
  const hitRadius = TILE * 0.8;
  const damageRate = 0.15;

  for (const e of enemies) {
    if (e.health <= 0) continue;
    const dx = player.x - e.x;
    const dy = player.y - e.y;
    const dist = Math.sqrt(dx * dx + dy * dy);
    if (dist < hitRadius) {
      e.damageTimer = (e.damageTimer || 0) + damageRate * (dt / 16);
      if (e.damageTimer >= 1) {
        e.damageTimer = 0;
        player.health -= 8;
      }
    } else if (dist < TILE * 8) {
      const nx = e.x + (dx / dist) * speed;
      const ny = e.y + (dy / dist) * speed;
      const tx = Math.floor(nx / TILE);
      const ty = Math.floor(ny / TILE);
      if (getMapTile(tx, ty) === 0) {
        e.x = nx;
        e.y = ny;
      }
    }
  }
}

function getMapTile(tx, ty) {
  if (ty < 0 || ty >= MAP.length || tx < 0 || tx >= MAP[0].length) return 1;
  return MAP[ty][tx];
}

function castRay(angle) {
  const sin = Math.sin(angle);
  const cos = Math.cos(angle);
  let dist = 0;
  let wallType = 0;
  let side = 0;

  while (dist < MAX_DEPTH * TILE) {
    dist += RAY_STEP;
    const x = player.x + cos * dist;
    const y = player.y + sin * dist;
    const tx = Math.floor(x / TILE);
    const ty = Math.floor(y / TILE);
    const tile = getMapTile(tx, ty);
    if (tile > 0) {
      wallType = tile;
      const dx = (x / TILE) - tx;
      const dy = (y / TILE) - ty;
      side = (dx < 0.02 || dx > 0.98) ? 1 : 0;
      break;
    }
  }

  // Fish-eye correction
  const angleDiff = angle - player.angle;
  const correctedDist = dist * Math.cos(angleDiff);
  return { dist: correctedDist, wallType, side };
}

function drawWalls() {
  const rayAngleStep = FOV / NUM_RAYS;
  const stripWidth = width / NUM_RAYS;
  const startAngle = player.angle - FOV / 2;

  for (let i = 0; i < NUM_RAYS; i++) {
    const angle = startAngle + i * rayAngleStep;
    const { dist, wallType, side } = castRay(angle);
    const colors = WALL_COLORS[wallType] || WALL_COLORS[1];
    const color = side ? colors.dark : colors.main;

    const wallHeight = Math.min((TILE * height) / Math.max(dist, 1), height * 2);
    const top = (height - wallHeight) / 2;

    ctx.fillStyle = color;
    ctx.fillRect(i * stripWidth, top, stripWidth + 1, wallHeight);
  }
}

function drawFloorAndCeiling() {
  const floorColor = '#1a1a1a';
  const ceilColor = '#0f0f12';
  ctx.fillStyle = ceilColor;
  ctx.fillRect(0, 0, width, height / 2);
  ctx.fillStyle = floorColor;
  ctx.fillRect(0, height / 2, width, height / 2);
}

function drawSprites() {
  const toDraw = enemies
    .filter(e => e.health > 0)
    .map(e => {
      const dx = e.x - player.x;
      const dy = e.y - player.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const angle = Math.atan2(dy, dx);
      let relAngle = angle - player.angle;
      while (relAngle > Math.PI) relAngle -= 2 * Math.PI;
      while (relAngle < -Math.PI) relAngle += 2 * Math.PI;
      return { ...e, dist, relAngle, screenX: (relAngle / (FOV / 2)) * (width / 2) + width / 2 };
    })
    .filter(s => s.dist > 10 && Math.abs(s.relAngle) < FOV / 2)
    .sort((a, b) => b.dist - a.dist);

  for (const s of toDraw) {
    const size = Math.min((TILE * 1.2 * height) / Math.max(s.dist, 1), height);
    const left = s.screenX - size / 2;
    const top = (height - size) / 2;

    if (characterSprite.complete && characterSprite.naturalWidth > 0) {
      ctx.drawImage(characterSprite, left, top, size, size);
    } else {
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.ellipse(s.screenX, height / 2, size / 2, size, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#400';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
}

function drawFrame() {
  drawFloorAndCeiling();
  drawWalls();
  drawSprites();
}

function movePlayer(dt) {
  const sin = Math.sin(player.angle);
  const cos = Math.cos(player.angle);
  let dx = 0, dy = 0;

  if (keys['KeyW']) { dx += cos; dy += sin; }
  if (keys['KeyS']) { dx -= cos; dy -= sin; }
  if (keys['KeyA']) { dx += sin; dy -= cos; }
  if (keys['KeyD']) { dx -= sin; dy += cos; }

  const len = Math.sqrt(dx * dx + dy * dy);
  if (len > 0) {
    dx = (dx / len) * MOVE_SPEED * dt * 0.06;
    dy = (dy / len) * MOVE_SPEED * dt * 0.06;
    const nx = player.x + dx * TILE;
    const ny = player.y + dy * TILE;
    if (getMapTile(Math.floor(nx / TILE), Math.floor(player.y / TILE)) === 0) player.x = nx;
    if (getMapTile(Math.floor(player.x / TILE), Math.floor(ny / TILE)) === 0) player.y = ny;
  }

  if (!pointerLocked) {
    const mouseDelta = mouseX - lastMouseX;
    lastMouseX = mouseX;
    player.angle += mouseDelta * 0.002;
  }
}

function shoot() {
  if (player.ammo <= 0) return;
  player.ammo--;
  updateHUD();

  const sin = Math.sin(player.angle);
  const cos = Math.cos(player.angle);
  let dist = 0;
  const step = 8;

  while (dist < 12 * TILE) {
    dist += step;
    const x = player.x + cos * dist;
    const y = player.y + sin * dist;
    const tx = Math.floor(x / TILE);
    const ty = Math.floor(y / TILE);
    if (getMapTile(tx, ty) > 0) break;

    for (const e of enemies) {
      if (e.health <= 0) continue;
      const edx = e.x - x;
      const edy = e.y - y;
      if (Math.sqrt(edx * edx + edy * edy) < e.radius) {
        e.health--;
        if (e.health <= 0) {
          score += 100;
          player.ammo = Math.min(50, player.ammo + 10);
          showMessage('+100');
        }
        return;
      }
    }
  }
}

function showMessage(text) {
  const el = document.getElementById('message');
  el.textContent = text;
  el.classList.add('show');
  clearTimeout(el._tm);
  el._tm = setTimeout(() => el.classList.remove('show'), 400);
}

function updateHUD() {
  const healthFill = document.getElementById('health-fill');
  const healthText = document.getElementById('health-text');
  healthFill.style.width = Math.max(0, player.health) + '%';
  healthText.textContent = Math.max(0, Math.round(player.health));
  document.getElementById('ammo-text').textContent = player.ammo;
  document.getElementById('score-text').textContent = score;
}

function gameLoop(now) {
  if (!running) return;
  const dt = Math.min(now - lastTime, 50);
  lastTime = now;

  movePlayer(dt);
  updateEnemies(dt);
  drawFrame();
  updateHUD();

  if (player.health <= 0) {
    running = false;
    document.exitPointerLock();
    document.getElementById('game-over-screen').classList.add('visible');
    document.getElementById('final-score').textContent = `Score: ${score}`;
    return;
  }

  requestAnimationFrame(gameLoop);
}

init();
