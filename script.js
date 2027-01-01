let fakeTime = 0;
performance.now = () => {
  return fakeTime;
};

const isTrainingAi = confirm("Would you like to watch the AI play? If canceled, you will play the game. If confirmed, the AI will play.");
const isShowcasing = true;

let roundDataDiv;
if (isTrainingAi) {
  roundDataDiv = document.createElement("div");
  roundDataDiv.style.color = "white";
  roundDataDiv.id = "roundDataDiv";
  document.body.appendChild(roundDataDiv);
}
let isWatchingAiLive = true;
let frameCount = isTrainingAi && !isWatchingAiLive ? 30 : 1;

function rgb(r, g, b, rawVals = false) {
  r = cap(r, { min: 0, max: 255 });
  g = cap(g, { min: 0, max: 255 });
  b = cap(b, { min: 0, max: 255 });
  if (rawVals) return { r, g, b };
  return `rgb(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)})`;
}

function rgba(r, g, b, a, rawVals) {
  r = cap(r, { min: 0, max: 255 });
  g = cap(g, { min: 0, max: 255 });
  b = cap(b, { min: 0, max: 255 });
  a = cap(a, { min: 0, max: 1 });
  if (rawVals) return { r, g, b, a };
  return `rgba(${r}, ${g}, ${b}, ${a})`;
}

function rect(sx, sy, w, h, col = "rgba(0, 0, 0, 0)", swidth = 0, scol = "black", c = ctx) {
  // wrote it partially on my own!
  c.beginPath();
  c.rect(sx, sy, w, h);
  c.fillStyle = col;
  c.fill();
  if (swidth <= 0) return;
  c.lineWidth = swidth;
  c.strokeStyle = scol;
  c.stroke();
}

function line(x1, y1, x2, y2, color = "#000", width = 1, blur = 0, additive = false, c = ctx) {
  c.save();
  if (additive) c.globalCompositeOperation = "lighter";
  c.beginPath();
  c.moveTo(x1, y1);
  c.lineTo(x2, y2);
  c.shadowColor = color;
  c.shadowBlur = blur;
  c.strokeStyle = color;
  c.lineWidth = width;
  c.stroke();
  c.restore();
}

function circle(x, y, radius, color = "rgb(255, 255, 255)", swidth = 0, scol = "black", c = ctx) {
  c.beginPath();
  c.arc(x, y, radius, 0, Math.PI * 2);

  if (color) {
    c.fillStyle = color;
    c.fill();
  }

  if (swidth <= 0) return;
  c.lineWidth = swidth;
  c.strokeStyle = scol;
  c.stroke();
}

function arc(x, y, radius, startAngle, endAngle, color = "rgb(255, 255, 255)", swidth = 0, scol = "black") {
  ctx.beginPath();
  ctx.arc(x, y, radius, startAngle, endAngle);

  if (color) {
    ctx.fillStyle = color;
    ctx.fill();
  }

  if (swidth <= 0) return;
  ctx.lineWidth = swidth;
  ctx.strokeStyle = scol;
  ctx.stroke();
}

function drawBloomHalo(x, y, radius, color) {
  // ai function
  ctx.save();
  ctx.globalCompositeOperation = "lighter";

  const bloomRadius = radius * 4;
  const grad = ctx.createRadialGradient(x, y, radius * 0.2, x, y, bloomRadius);
  grad.addColorStop(0, "white"); // intense center
  grad.addColorStop(0.25, color); // vivid mid-glow
  grad.addColorStop(1, "transparent"); // smooth fade to nothing

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(x, y, bloomRadius, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function text(text, x, y, lineHeight, { color = "white", fontFamily = "monospace", invert = false, center = false, maxWidth = null, c = ctx } = {}) {
  c.save();

  const lines = String(text).split("\n");
  let fontSize = lineHeight;

  if (maxWidth !== null) {
    const baseSize = 100;
    c.font = `${baseSize}px ${fontFamily}`;
    const widestLine = Math.max(...lines.map((line) => c.measureText(line).width));
    if (widestLine > 0) {
      fontSize = Math.floor((maxWidth / widestLine) * baseSize);
    }
  }

  c.font = `${fontSize}px ${fontFamily}`;
  c.textAlign = center ? "center" : "left";
  c.textBaseline = "top";

  if (invert) {
    c.globalCompositeOperation = "difference";
    c.fillStyle = "white";
  } else {
    c.fillStyle = color;
  }

  const totalHeight = lines.length * fontSize;
  const startY = center ? y - totalHeight / 2 : y;

  for (let i = 0; i < lines.length; i++) {
    c.fillText(lines[i], x, startY + i * fontSize);
  }

  c.restore();
}

function get(el) {
  return document.getElementById(el);
}

function random(min, max, inclusive = false) {
  [min, max] = [Math.min(min, max), Math.max(min, max)];
  return Math.floor(Math.random() * (max - min + (inclusive ? 1 : 0))) + min;
}

function r(min, max) {
  [min, max] = [Math.min(min, max), Math.max(min, max)];
  return Math.random() * (max - min) + min;
}

// necessary vars

const canvas = get("canvas");
canvas.style.cursor = "none";
const ctx = canvas.getContext("2d");

const rowCount = 100;
const colCount = 100;

const res = 5; // default resolution is 1, performance-friendly is 0.75, potato mode is 0.5, 2 and 3 are like ultra-clean.
canvas.width = 1280 * res;
canvas.height = 720 * res;
const tileSize = 40 * res;
const motionBlurCount = 15; // how many frames

const minimapSize = tileSize / 20;
const minimapPadding = tileSize / 3;
const minimapSX = canvas.width - minimapPadding - minimapSize * rowCount;
const minimapSY = minimapPadding;

const minimapEl = get("minimap");
const minimapCtx = minimapEl.getContext("2d");
minimapEl.width = minimapSize * rowCount;
minimapEl.height = minimapSize * colCount;

const baseSpeed = 0.1;

const width = canvas.width;
const height = canvas.height;

function isOnScreen(sx, sy) {
  // padding so thigns don't flash
  return sx >= -tileSize && sx <= canvas.width + tileSize && sy >= -tileSize && sy <= canvas.height + tileSize;
}

const tileTypes = {
  background: {
    hasHitbox: false,
    breakable: false,
    name: "background",
    hp: 0,
  },
  border: {
    hasHitbox: true,
    breakable: false,
    name: "border",
    hp: 0,
  },
  wall: {
    hasHitbox: true,
    breakable: true,
    name: "wall",
    hp: 10,
  },
};

const naturalTileTypes = [tileTypes.wall, tileTypes.background];

class Player {
  constructor(x, y, health, maxHealth, inventory) {
    this.x = Math.round(x);
    this.y = Math.round(y);
    this.health = health;
    this.maxHealth = maxHealth;
    this.inventory = inventory;
  }
}

const enemyTypes = {
  normal: {
    health: 20,
    damage: 5,
    color: rgb(50, 200, 210, true),
    speed: baseSpeed - 0.05,
    xp: 5,
  },
  buff: {
    health: 30,
    damage: 8,
    color: rgb(50, 62, 192, true),
    speed: baseSpeed - 0.03,
    xp: 9,
  },
  translucent: {
    health: 14,
    damage: 12,
    color: rgba(255, 255, 255, 0.1, true),
    speed: baseSpeed - 0.015,
    xp: 14,
  },
  bomber: {
    health: 20,
    damage: 0,
    color: rgb(250, 156, 28, true),
    speed: baseSpeed - 0.04,
    xp: 50,
  },
  shooter: {
    health: 22,
    damage: 5,
    color: rgb(234, 0, 255, true),
    speed: baseSpeed - 0.04,
    xp: 12,
  },
  boss: {
    health: 150,
    damage: 15,
    color: rgb(3, 235, 50, true),
    speed: baseSpeed - 0.06,
    xp: 100,
  },
  tank: {
    health: 75,
    damage: 10,
    color: rgb(25, 25, 25, true),
    speed: baseSpeed - 0.08,
    xp: 15,
  },
};

for (const [k, v] of Object.entries(enemyTypes)) {
  enemyTypes[k].maxHealth = v.health;
  const color = v.color;
  color.a = color.a ?? 1;
  enemyTypes[k].color = rgba(color.r, color.g, color.b, color.a ?? 1);
  enemyTypes[k].colorVals = color;
}

let level = 1;
const maxLevel = 15;

function getEnemyType() {
  let type = "normal";
  const randomNumber = r(0, 100);

  if (randomNumber < 40) {
    type = "normal";
  } else if (randomNumber < 60) {
    type = "buff";
  } else if (randomNumber < 75) {
    type = "translucent";
  } else if (randomNumber < 83) {
    type = "bomber";
  } else if (randomNumber < 91) {
    type = "shooter";
  } else if (randomNumber < 97) {
    type = "tank";
  } else if (randomNumber < 101) {
    type = "boss";
    //console.log("boss!");
  }
  return type;
}

class Enemy {
  constructor(x, y, type = null, enemyFunction = null, data = {}, deathFunction = null) {
    if (!type) {
      type = getEnemyType();
    }

    this.type = type;

    if (this.type === "shooter") {
      this.cooldown = random(60, 120);
      this.currentCooldown = 0;
    }

    this.enemyFunction = enemyFunction;
    this.data = data;
    if (this.type === "boss") {
      this.lastEnemySpawn = performance.now();
      this.enemyFunction = function () {
        if (performance.now() - this.lastEnemySpawn > 5000) {
          const maxOffset = 3;
          let xo = random(0, maxOffset * 2) - maxOffset;
          let yo = random(0, maxOffset * 2) - maxOffset;
          const dirs = [
            [-1, -1],
            [-1, 0],
            [-1, 1],
            [0, -1],
            [0, 0],
            [0, 1],
            [1, -1],
            [1, 0],
            [1, 1],
          ];
          for (let i = 0; i < 100; i++) {
            let valid = true;
            for (const [x, y] of dirs) {
              if (getTile(Math.floor(this.x + xo + x), Math.floor(this.y + yo + y))?.hasHitbox) valid = false;
            }
            if (valid) break;
            xo = random(0, maxOffset * 2) - maxOffset;
            yo = random(0, maxOffset * 2) - maxOffset;
          }
          enemies.push(new Enemy(this.x + xo, this.y + yo, "normal"));
          this.lastEnemySpawn = performance.now();
          //console.log("spawned");
        }
      };
    }

    this.deathFunction = deathFunction;

    const values = enemyTypes[type];
    this.originalValues = {};
    for (const [k, v] of Object.entries(values)) {
      this.originalValues[k] = v;
      this[k] = v;
    }
    this.x = x;
    this.y = y;

    this.maxHealth = this.health;
    this.originalValues.maxHealth = this.maxHealth;
    this.deathInfo = { giveXP: true };
    this.updateValues();
  }

  updateValues() {
    const scale = 1 + level / maxLevel;
    const healthFraction = this.health / this.maxHealth;
    this.maxHealth = this.originalValues.maxHealth * scale;
    this.health = this.maxHealth * healthFraction;
    this.speed = this.originalValues.speed * scale;
    this.damage = this.originalValues.damage * scale;
  }
}

function getTileColor(type) {
  switch (type) {
    case "border": {
      const minDim = 0.5;
      const maxDim = 1;
      const d = r(minDim, maxDim);
      return {
        r: 20 * d,
        g: 20 * d,
        b: 20 * d,
      };
    }
    case "wall": {
      // 61, 32, 4
      const minDim = 0.5;
      const maxDim = 1;
      const d = r(minDim, maxDim);
      return {
        r: 61 * d,
        g: 32 * d,
        b: 4 * d,
      };
    }
    case "background": {
      // 219, 76, 224
      const minDim = 0.6;
      const maxDim = 1;
      const d = r(minDim, maxDim);
      return {
        r: 17 * d,
        g: 19 * d,
        b: 79 * d,
      };
    }
  }
}

class Tile {
  constructor(x, y, type = naturalTileTypes[random(0, naturalTileTypes.length)]) {
    this.x = x;
    this.y = y;
    for (const [k, v] of Object.entries(type)) {
      this[k] = v;
    }
    this.color = getTileColor(type.name);
  }
}

function inBounds(x, y) {
  return x < rowCount && x >= 0 && y < colCount && y >= 0;
}

function getTile(x, y) {
  if (inBounds(x, y)) return map[y][x];
}

let cachedBfsX, cachedBfsY; // see below

function setTile(x, y, tile) {
  if (inBounds(x, y)) {
    map[y][x] = tile;

    cachedBfsX = -1;
    if (!isTrainingAi || isShowcasing) drawMinimapTile(x, y);
  } // to force map recalculation
}

function updateTile(x, y, k, v) {
  if (inBounds(x, y)) map[y][x][k] = v;
}

function worldToScreen(x, y) {
  return [(x - realCameraX + cameraWidth / 2) * tileSize, (y - realCameraY + cameraHeight / 2) * tileSize];
}

function screenToWorld(x, y) {
  return [x / tileSize - cameraWidth / 2 + realCameraX, y / tileSize - cameraHeight / 2 + realCameraY];
}

// other vars

const map = [];

for (let i = 0; i < colCount; i++) {
  const arr = [];
  for (let j = 0; j < rowCount; j++) {
    arr.push(new Tile(j, i, tileTypes.background));
  }
  map.push(arr);
}

function createMapRect(sx, sy, ex, ey, tileType, padding = 0) {
  [sx, ex] = [Math.min(sx, ex) - padding, Math.max(sx, ex) + padding];
  [sy, ey] = [Math.min(sy, ey) - padding, Math.max(sy, ey) + padding];
  for (let x = sx; x <= ex; x++) {
    for (let y = sy; y <= ey; y++) {
      setTile(x, y, new Tile(x, y, tileTypes[tileType]));
    }
  }
}

createMapRect(0, 0, rowCount - 1, colCount - 1, "border");
createMapRect(1, 1, rowCount - 2, colCount - 2, "wall");

const rooms = [];

function createRooms(count) {
  const claimedMap = {};
  rooms.length = 0;
  for (let i = 0; i < count; i++) {
    let x, y, w, h;
    for (let j = 0; j < 100; j++) {
      w = random(8, 16, true);
      h = random(8, 16, true);
      x = random(2, rowCount - w - 3, true);
      y = random(2, colCount - h - 3, true);
      let claimed = false;
      for (let cx = x - 2; cx <= x + w + 2; cx++) {
        for (let cy = y - 2; cy <= y + h + 2; cy++) {
          if (claimedMap[cx + "," + cy]) claimed = true;
        }
      }

      if (!claimed) {
        for (let cx = x; cx <= x + w; cx++) {
          for (let cy = y; cy <= y + h; cy++) {
            claimedMap[cx + "," + cy] = "yea";
          }
        }
        break;
      }
    }
    rooms.push({ sx: x, sy: y, ex: x + w, ey: y + h, mx: Math.round(x + w / 2), my: Math.round(y + h / 2), hasSpawner: false, hasBoss: false, cleared: false });
  }

  shuffle(rooms);

  for (const r of rooms) {
    createMapRect(r.sx, r.sy, r.ex, r.ey, "background");
  }

  for (let i = 0; i < rooms.length - 1; i++) {
    const r1 = rooms[i];
    const r2 = rooms[i + 1];
    createMapRect(r1.mx, r1.my, r2.mx, r1.my, "background", 1);
    createMapRect(r2.mx, r1.my, r2.mx, r2.my, "background", 1);
  }

  for (const r of rooms) {
    createMapRect(r.sx - 1, r.sy - 1, r.ex + 1, r.ey + 1, "wall");
    createMapRect(r.sx, r.sy, r.ex, r.ey, "background");
  }
}

createRooms(random(10, 14));

const enemyCount = random(50, 75);
const enemies = [];

const p = new Player(rooms[0].mx, rooms[0].my, 100, 100, []);

function checkCollisions(x, y, radius, returnTile = false) {
  if (!returnTile) radius -= 0.12; // so ppl can fit through small gaps
  const dirs = [
    [-1, -1],
    [0, -1],
    [1, -1],
    [-1, 0],
    [0, 0],
    [1, 0],
    [-1, 1],
    [0, 1],
    [1, 1],
  ];
  const sqx = Math.floor(x);
  const sqy = Math.floor(y);

  for (const [dirX, dirY] of dirs) {
    if (inBounds(sqx + dirX, sqy + dirY) && getTile(sqx + dirX, sqy + dirY).hasHitbox) {
      const rx = sqx + dirX;
      const ry = sqy + dirY;
      const closestXToCenter = Math.max(rx, Math.min(rx + 1, x));
      const closestYToCenter = Math.max(ry, Math.min(ry + 1, y));

      // now that we have the closest point on the rectangle to the center point of the circle, check if the radius is less than the distance from the center point to the closest point
      // dist(p1, p2) < radius
      // dist is just sqrt of distance x squared + distance y squared
      // so sqrt(distanceX squared + distance y squared) <= radius
      // square both sides
      // distanceX sq + distY sq <= rad sq is yes or no for collisions
      // this was just my thought process so I don't mess this up
      const dx = x - closestXToCenter;
      const dy = y - closestYToCenter;
      if (dx * dx + dy * dy < radius * radius) {
        if (returnTile) return getTile(sqx + dirX, sqy + dirY);
        return true;
      }
    }
  }
  return false;
}

function randomDecimal(min, max) {
  return r(min, max); // wrapper for spawnEnemy() where r() is a variable
}

function spawnEnemy(minDist = 0, { type = null, r = null, eFunc = null, deathFunc = null, data = {}, rawEnemy = false } = {}, forbiddenRooms = []) {
  let room = r;
  const enemyType = type ?? getEnemyType();
  if (!room) {
    for (let i = 0; i < 100; i++) {
      room = rooms[random(0, rooms.length, false)];
      if (room.cleared || forbiddenRooms.includes(room)) continue;
      if (enemyType === "boss") {
        if (!room.hasBoss) {
          room.hasBoss = true;
          break;
        }
      } else break;
    }
  }

  let x = randomDecimal(room.sx, room.ex);
  let y = randomDecimal(room.sy, room.ey);
  for (let i = 0; i < 100; i++) {
    const dx = x - p.x;
    const dy = y - p.y;
    if (!getTile(Math.floor(x), Math.floor(y)).hasHitbox && dx * dx + dy * dy >= minDist * minDist && !checkCollisions(x, y, 0.5)) break;
    x = randomDecimal(room.sx, room.ex);
    y = randomDecimal(room.sy, room.ey);
  }
  const enemy = new Enemy(x, y, enemyType, eFunc, data, deathFunc);
  if (!rawEnemy) enemies.push(enemy);
  if (rawEnemy) return enemy;
}

for (let i = 0; i < enemyCount; i++) {
  spawnEnemy(5, {}, isTrainingAi ? [] : [rooms[0]]);
}

let displayHealth = p.health;

let cameraX = p.x;
let cameraY = p.y;
let realCameraX = p.x;
let realCameraY = p.y;

const cameraWidth = canvas.width / tileSize;
const cameraHeight = canvas.height / tileSize;

let attackCooldown = 0;
const projectiles = [];
const keys = {};

let xp = 0;
let xpReq = 25;

let currentScreen = "game";

let dashCooldown = 0; // 5 seconds per dash default, starts at 0 obv
let lastFrame = performance.now();

const motionBlurFrames = [];

class PopupText {
  constructor(x, y, text, color, ttl, uuid) {
    this.x = x;
    this.y = y;
    [this.sx, this.sy] = worldToScreen(x, y);
    this.text = text;
    this.colorVals = color; // should be in rgba(r, g, b, a, true) form
    this.color = rgba(color.r, color.g, color.b, color.a);
    if (this.ttl) this.ttl = ttl;
    if (this.ttl) this.originalttl = ttl;
    this.lastUpdate = performance.now();
  }

  draw() {
    [this.sx, this.sy] = worldToScreen(this.x, this.y);
    if (isOnScreen(this.sx, this.sy)) text(this.text, this.sx, this.sy, tileSize / 2, { color: this.color, center: true });
  }

  update() {
    if (this.ttl) {
      const dt = performance.now() - this.lastUpdate;
      this.lastUpdate = performance.now();
      this.ttl -= dt;
      this.color = rgba(this.colorVals.r, this.colorVals.g, this.colorVals.b, this.colorVals.a * (this.ttl / this.originalttl));
      if (this.ttl <= 0) return true;
      return false;
    } else {
      return false;
    }
  }
}

const spawners = [];

class Spawner {
  constructor(room) {
    this.x = room.mx;
    this.y = room.my;
    this.lastSpawn = performance.now();
    this.hp = 250;
    this.room = room;
    const minD = Math.min(room.mx - room.sx, room.my - room.sy);
    this.radius = minD * 0.75;
    this.active = false;
    this.stage = 1;
    this.spawns = 0;
    this.finished = false;
    this.attackable = false;
    this.radius = 1;
    this.uuid = crypto.randomUUID();
    [this.sx, this.sy] = worldToScreen(this.x, this.y);
    this.color = rgb(random(50, 200), random(50, 200), random(50, 200));
    this.spawnsKilled = 0;
  }

  check() {
    const dx = this.x - p.x;
    const dy = this.y - p.y;
    if (dx * dx + dy * dy <= this.radius * this.radius) {
      this.active = true;
      createMapRect(this.room.sx - 1, this.room.sy - 1, this.room.ex + 1, this.room.ey + 1, "border");
      createMapRect(this.room.sx, this.room.sy, this.room.ex, this.room.ey, "background");
    }
  }

  update() {
    if (!this.active) {
      this.check();
    }
    if (this.active && !this.finished) {
      switch (this.stage) {
        case 1: {
          if (this.spawns < 10 && performance.now() - this.lastSpawn > 1500) {
            this.lastSpawn = performance.now();
            spawnEnemy(2, {
              type: "normal",
              r: this.room,
              data: {
                spawnerUUID: this.uuid,
              },
              deathFunc() {
                for (const s of spawners) {
                  if (s.uuid === this.data.spawnerUUID) s.spawnsKilled += 1;
                }
              },
            });
            this.spawns += 1;
          } else if (this.spawnsKilled >= 10) {
            this.stage = 2;
            this.spawns = 0;
            this.spawnsKilled = 0;
          }

          break;
        }

        case 2: {
          if (this.spawns < 6 && performance.now() - this.lastSpawn > 3500) {
            this.lastSpawn = performance.now();
            spawnEnemy(2, {
              type: r(0, 1) > 0.5 ? "buff" : "translucent",
              r: this.room,
              data: {
                spawnerUUID: this.uuid,
              },
              deathFunc() {
                for (const s of spawners) {
                  if (s.uuid === this.data.spawnerUUID) s.spawnsKilled += 1;
                }
              },
            });
            this.spawns += 1;
          } else if (this.spawnsKilled >= 6) {
            this.stage = 3;
            this.spawns = 0;
            this.spawnsKilled = 0;
          }

          break;
        }

        case 3: {
          if (this.spawns < 5 && performance.now() - this.lastSpawn > 3000) {
            this.lastSpawn = performance.now();
            spawnEnemy(2, {
              type: "bomber",
              r: this.room,
              data: {
                spawnerUUID: this.uuid,
              },
              deathFunc() {
                for (const s of spawners) {
                  if (s.uuid === this.data.spawnerUUID) s.spawnsKilled += 1;
                }
              },
            });
            this.spawns += 1;
          } else if (this.spawnsKilled >= 5) {
            this.stage = 4;
            this.spawns = 0;
            this.spawnsKilled = 0;
          }

          break;
        }

        case 4: {
          if (this.spawns < 4 && performance.now() - this.lastSpawn > 7500) {
            this.lastSpawn = performance.now();
            spawnEnemy(2, {
              type: r(0, 1) > 0.5 ? "boss" : "shooter",
              r: this.room,
              deathFunc() {
                for (const s of spawners) {
                  if (s.uuid === this.data.spawnerUUID) s.spawnsKilled += 1;
                }
              },
              data: {
                spawnerUUID: this.uuid,
              },
            });
            this.spawns += 1;
          } else if (this.spawnsKilled >= 2) {
            this.attackable = true;
            this.finished = true;
          }

          break;
        }
      }
    }

    if (this.finished && this.attackable) {
      //console.log("finished");
      for (const p of projectiles) {
        if (p.hits > 0 && p.owner === "player" && checkCircleCollision({ x1: p.x, y1: p.y, r1: p.radius / tileSize, x2: this.x, y2: this.y, r2: this.radius })) {
          p.hits -= 1;
          this.hp -= p.damage;
        }
      }
      if (this.hp <= 0) {
        const count = random(8, 15);
        for (let i = 0; i < count; i++) {
          const x = this.x + random(0, 2) - 1;
          const y = this.y + random(0, 2) - 1;
          const colorVals = rgb(random(100, 255), random(100, 255), random(100, 255), true);
          const color = rgb(colorVals.r, colorVals.g, colorVals.b);
          drops.push(new Drop({ x, y, health: random(3, 6), color, text: new PopupText(x, y - 0.5, "SPAWNER DROP", colorVals, false) }));
          xp += 100;
        }
        createMapRect(this.room.sx - 1, this.room.sy - 1, this.room.ex + 1, this.room.ey + 1, "wall");
        createMapRect(this.room.sx, this.room.sy, this.room.ex, this.room.ey, "background");
        return true; // will be checked in loop\(\) and then deleted from spawners[]
      }
    }
    return false;
  }

  draw() {
    [this.sx, this.sy] = worldToScreen(this.x, this.y);
    arc(this.sx, this.sy, this.radius * 1.05 * tileSize, 0, Math.PI * 2 * (this.hp / 250), "white");
    circle(this.sx, this.sy, this.radius * tileSize, this.color);
    if (!this.attackable) circle(this.sx, this.sy, this.radius * 1.25 * tileSize, rgba(255, 255, 255, 0.25));
  }
}

const lastRoomIdx = rooms.length - 1;
for (let i = 0; i < 3; i++) {
  spawners.push(new Spawner(rooms[lastRoomIdx - i]));
}

let mouse = 0; // 0 degrees
let mouseX = 0;
let mouseY = 0;
let mouseDown = false;

let immunityFrames = 0;
let immunityFramesDefault = 120;

let levelupChoices = [];
let gameTransitionStartTime = 0;

let overdrived = false;

let shockwaves = [];

class Shockwave {
  constructor({ x, y, ttl, spawned, color, radius = 0, targetRadius }) {
    this.x = x;
    this.y = y;
    this.ttl = ttl;
    this.originalttl = ttl;
    this.spawned = spawned;
    this.color = color;
    this.active = true;
    this.radius = radius;
    this.targetRadius = targetRadius;
  }
  // these are remnants from when shockwave was a singular variable
  // set({ x, y, ttl, spawned, color, radius = 0, targetRadius }) {
  //   this.x = x;
  //   this.y = y;
  //   this.ttl = ttl;
  //   this.originalttl = ttl;
  //   this.spawned = spawned;
  //   this.color = color;
  //   this.active = true;
  //   this.radius = radius;
  //   this.targetRadius = targetRadius;
  // }
  // reset() {
  //   this.x = 0;
  //   this.y = 0;
  //   this.ttl = 0;
  //   this.originalttl = 0;
  //   this.spawned = 0;
  //   this.color = null;
  //   this.active = false;
  //   this.radius = 0;
  //   this.targetRadius = 0;
  // }
  update(dt) {
    this.radius += (this.targetRadius * dt) / this.originalttl;
  }
}

const root2 = Math.SQRT2;

let timeTillNextSpawn = random(3000, 10000, true); // anywhere between 3 and 10 seconds

let lastDamage = 0;
const timeForRegenIncrease = 5000;

const levelUpOptions = [
  {
    req: 1, // level you need to be to access it
    name: "Regeneration",
    effect: [0, 0.25, 0.5, 0.8, 1.5], // how much health regenerated every second
    cost: [0, 5, 10, 20, 45], // cost in max hp
    level: 0,
    id: "regen",
  },
  {
    req: 1,
    name: "Damage Boost",
    effect: [0, 2, 5, 8, 11, 15],
    cost: [0, 5, 10, 15, 25, 40],
    level: 0,
    id: "damage",
  },
  {
    req: 1,
    name: "Speed",
    effect: [0, 0.02, 0.05, 0.12, 0.2],
    cost: [0, 5, 12, 25, 50],
    level: 0,
    id: "speed",
  },
  {
    req: 2,
    name: "Projectile Speed",
    effect: [0, 0.02, 0.07, 0.15, 0.23],
    cost: [0, 7, 16, 24, 38],
    level: 0,
    id: "projSpeed",
  },
  {
    req: 1,
    name: "Aura",
    effect: [0, 0.02, 0.09, 0.15, 0.2, 0.3, 0.45],
    cost: [0, 5, 12, 20, 33, 50, 80],
    level: 0,
    id: "aura",
  },
  {
    req: 3,
    name: "Multi Shot",
    effect: [1, 2, 3],
    cost: [0, 20, 50],
    level: 0,
    id: "multishot",
  },
  {
    req: 2,
    name: "Knockback Blast",
    effect: [
      [0, 0],
      [3, 12500],
      [6, 7500],
      [10, 5000],
    ],
    cost: [0, 12, 25, 50],
    level: 0,
    buyFunction() {
      p.maxHealth -= this.getCost();
      this.level += 1;
      p.health = Math.min(p.maxHealth, p.health);
      upgradeMods.knockbackBlast = this.getCurrentEffect()[0];
      upgradeMods.knockbackBlastCooldown = this.getCurrentEffect()[1];
    },
  },
];

const cachedEffectSearches = {};

function convertEffectToLvl(id, effect) {
  let cached = cachedEffectSearches[id];
  if (!cached) {
    for (const upgrade of levelUpOptions) {
      if (upgrade.id === id) {
        cachedEffectSearches[id] = upgrade;
        cached = upgrade;
      }
    }
  }

  const lvl = cached.effect.indexOf(effect);
  return lvl;
}

let lastRegen = 0;

const transparent = rgba(0, 0, 0, 0);

for (const option of levelUpOptions) {
  option.canBuy = function () {
    if (this.level < this.effect.length - 1) return p.maxHealth > this.cost[this.level + 1];
    return false;
  };
  option.canAfford = function () {
    return p.maxHealth > this.cost[this.level + 1];
  };
  option.isMaxLevel = function () {
    return this.level >= this.effect.length - 1;
  };
  option.getCost = function () {
    return this.isMaxLevel() ? "Max Level" : this.cost[this.level + 1];
  };
  option.getCurrentEffect = function () {
    return this.effect[this.level];
  };
  option.getNextEffect = function () {
    return this.isMaxLevel() ? "Max Level" : this.effect[this.level + 1];
  };
  option.getLevel = function () {
    return this.isMaxLevel() ? "Max Level" : this.level;
  };
  option.buy = function () {
    if (this.canBuy()) {
      if (this.buyFunction) {
        this.buyFunction();
        return;
      }
      p.maxHealth -= this.getCost();
      this.level += 1;
      upgradeMods[this.id] = this.getCurrentEffect();
      p.health = Math.min(p.maxHealth, p.health);
    }
  };
}

let screenShake = 0;

const dashStats = { dashing: false, frames: 0 };

const baseDamage = 2;
let upgradeMods = {
  damage: 0,
  speed: 0,
  regen: 0,
  projSpeed: 0,
  attackCooldown: 25,
  magnetDist: 5,
  multishot: 1,
  knockbackBlast: 0,
  knockbackBlastCooldown: 0,
};

const originalUpgradeMods = structuredClone(upgradeMods);

let clickableBtns = [];

let knockbackBlastCooldown = 0;

let lastClick = 0;
let thisClick = performance.now();

let laserActive = false;
const laserLine = { x: 0, y: 0 };

const drops = [];

function getBfsMap() {
  const px = Math.floor(p.x);
  const py = Math.floor(p.y);
  const tiles = { [`${px},${py}`]: { x: px, y: py, dist: 0 } };
  const edgeTiles = [{ x: px, y: py, dist: 0 }];
  const dirs = [
    { x: 0, y: -1, d: 1 },
    { x: 0, y: 1, d: 1 },
    { x: -1, y: 0, d: 1 },
    { x: 1, y: 0, d: 1 },
    { x: 1, y: 1, d: root2 },
    { x: 1, y: -1, d: root2 },
    { x: -1, y: 1, d: root2 },
    { x: -1, y: -1, d: root2 },
  ];
  let pointer = 0; // a trick that's faster than .shift(), from gemini
  while (pointer < edgeTiles.length) {
    const tile = edgeTiles[pointer++];

    for (const { x, y, d } of dirs) {
      const tx = tile.x + x;
      const ty = tile.y + y;
      if (inBounds(tx, ty) && !getTile(tx, ty)?.hasHitbox && !tiles[`${tx},${ty}`]) {
        if (x !== 0 && y !== 0) {
          if (getTile(tx, tile.y)?.hasHitbox || getTile(tile.x, ty)?.hasHitbox) continue;
        }
        edgeTiles.push({ x: tx, y: ty, dist: tile.dist + d });
        tiles[`${tx},${ty}`] = { x: tx, y: ty, dist: tile.dist + d };
      }
    }
  }
  return tiles;
}

let cachedBfsMap = getBfsMap();
cachedBfsX = Math.floor(p.x);
cachedBfsY = Math.floor(p.y);

class Drop {
  constructor({ x, y, health, radius = random(tileSize / 8, tileSize / 4), color, text, pickupFunction = null, data = {} }) {
    this.x = x;
    this.y = y;
    this.health = health;
    this.radius = radius;
    this.color = color;
    this.maxRadius = radius + tileSize / 16;
    this.minRadius = radius - tileSize / 16;
    this.speed = 0.05;
    this.dir = this.speed;
    this.popupText = text;
    this.pickupFunction = pickupFunction;
    this.data = data;
  }

  pulse() {
    if (this.radius >= this.maxRadius) {
      this.dir = -1 * this.speed;
    }

    if (this.radius <= this.minRadius) {
      this.dir = 1 * this.speed;
    }

    this.radius += this.dir;
  }
}

class Projectile {
  constructor({ x, y, dy, dx, color, damage, owner, radius = tileSize / 8, speed, hits = 1, ttl }) {
    this.x = x;
    this.y = y;
    this.dx = dx;
    this.dy = dy;
    this.color = color;
    this.damage = damage;
    this.owner = owner;
    this.radius = radius;
    this.speed = speed;
    this.hits = hits;
    if (ttl) {
      this.ttl = ttl;
    }
    this.spawned = performance.now();
  }
}

function cap(val, { min = -Infinity, max = Infinity }) {
  [min, max] = [Math.min(min, max), Math.max(min, max)];
  return Math.min(max, Math.max(min, val));
}

function normalizeKeyEvent(e) {
  return e.code.toLowerCase().replace("key", "").replace("right", "").replace("left", "");
}

document.addEventListener("keydown", (e) => {
  if (!isTrainingAi) keys[normalizeKeyEvent(e)] = true;
  if (isTrainingAi && normalizeKeyEvent(e) === "t") isWatchingAiLive = !isWatchingAiLive;
});

document.addEventListener("keyup", (e) => {
  if (!isTrainingAi) keys[normalizeKeyEvent(e)] = false;
});

document.addEventListener("mousemove", (e) => {
  // actually wrote this myself, used AI to fact check it & for the scaling math
  const rect = canvas.getBoundingClientRect();
  mouseX = (e.clientX - rect.left) * (canvas.width / rect.width);
  mouseY = (e.clientY - rect.top) * (canvas.height / rect.height);
});

document.addEventListener("pointerdown", (e) => {
  mouseDown = true;
  thisClick = performance.now();

  for (const btn of clickableBtns) {
    if (mouseX >= btn.left && mouseX <= btn.right && mouseY >= btn.top && mouseY <= btn.bottom) {
      btn.clickFunction();
    }
  }
});

document.addEventListener("pointerup", () => {
  lastClick = thisClick;
  mouseDown = false;
  laserActive = false;
});

function checkCircleCollision({ x1, y1, r1, x2, y2, r2 }) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const d = dx * dx + dy * dy;
  return d <= (r1 + r2) * (r1 + r2);
}

function degToRad(deg) {
  return deg * (Math.PI / 180);
}

function radToDeg(rad) {
  return (rad * 180) / Math.PI;
}

function switchScreen(screen, normalBehaviour = true) {
  if (normalBehaviour) {
    if (screen === "game") {
      currentScreen = "gameTransition";
      gameTransitionStartTime = performance.now();
      return;
    }
  }

  currentScreen = screen;
  // use this in case I want to put more stuff in between switching screens later
}

function handleInput() {
  const oldx = p.x;
  const oldy = p.y;

  // keepign this code here in case i ever go back to mouse movement
  /*
  // default movement now
  const [px, py] = worldToScreen(p.x, p.y);
  const dx = mouseX - px;
  const dy = mouseY - py;

  // ai for this syntax
  mouse = radToDeg(Math.atan2(dy, dx));

  // used ai to check cos vs sin
  const mx = Math.cos(degToRad(mouse));
  const my = Math.sin(degToRad(mouse));

  const stepSize = 0.02;
  for (let m = 0; m < baseSpeed + upgradeMods.speed; m += stepSize) {
    if (!checkCollisions(p.x + stepSize * mx, p.y, 0.5)) {
      p.x += stepSize * mx;
    }
    if (!checkCollisions(p.x, p.y + stepSize * my, 0.5)) {
      p.y += stepSize * my;
    }
  }
  */

  if (attackCooldown <= 0) {
    // I want to keep this code here incase i ever switch back to mouse shooting
    /*const attackDirs = [
        { key: () => keys.w, d: { x: 0, y: -1 } },
        { key: () => keys.s, d: { x: 0, y: 1 } },
        { key: () => keys.a, d: { x: -1, y: 0 } },
        { key: () => keys.d, d: { x: 1, y: 0 } },
      ];

      for (const i of attackDirs) {
        if (i.key()) {
          const x = i.d.x;
          const y = i.d.y;
          attackCooldown = upgradeMods.attackCooldown;

          projectiles.push(
            new Projectile({
              x: p.x,
              y: p.y,
              dx: x,
              dy: y,
              color: rgb(random(0, 255), random(0, 255), random(0, 255)),
              damage: baseDamage + upgradeMods.damage,
              owner: "player",
              speed: (baseSpeed + upgradeMods.projSpeed) * 2,
            }),
          );
        }
      }*/

    if (mouseDown) {
      if (thisClick - lastClick < 300 && performance.now() - thisClick > 150 && !isTrainingAi) {
        laserActive = true;
      } else {
        laserActive = false;
        const [px, py] = worldToScreen(p.x, p.y);
        const offsets = [[0], [0, 20], [-20, 0, 20]]; // angle offsets for each level
        const originaldx = mouseX - px;
        const originaldy = mouseY - py;
        //const originaldist = Math.sqrt(originaldx * originaldx + originaldy * originaldy);
        for (let i = 0; i < upgradeMods.multishot; i++) {
          const angle = degToRad(mouse + offsets[upgradeMods.multishot - 1][i]);
          const ux = Math.cos(angle);
          const uy = Math.sin(angle);
          // const dx = mouseX - px;
          // const dy = mouseY - py;

          // const d = Math.sqrt(dx * dx + dy * dy);
          // const ud = 1 / d;
          // const ux = dx * ud;
          // const uy = dy * ud;

          attackCooldown = upgradeMods.attackCooldown;

          screenShake = 6;

          projectiles.push(
            new Projectile({
              x: p.x,
              y: p.y,
              dx: ux,
              dy: uy,
              color: `hsl(${random(0, 360)}, 100%, 50%)`,
              damage: (baseDamage + upgradeMods.damage) * (overdrived ? 1.5 : 1),
              owner: "player",
              speed: (baseSpeed + upgradeMods.projSpeed) * 2,
              hits: overdrived ? 3 : 1,
              radius: overdrived ? tileSize / 4 : tileSize / 8,
            }),
          );

          if (overdrived) p.health -= 0.5;
        }
      }
    }
  }

  const dirsArr = [
    { key: keys.w, dir: { x: 0, y: -1 }, k: "w" },
    { key: keys.s, dir: { x: 0, y: 1 }, k: "s" },
    { key: keys.a, dir: { x: -1, y: 0 }, k: "a" },
    { key: keys.d, dir: { x: 1, y: 0 }, k: "d" },
  ].filter((v) => v.key);

  const dirsObj = Object.fromEntries(dirsArr.map((item) => [item.k, item]));

  // point of this deletion is so that you have at most 2 keys, and then I can have a case for 1 key where it just moves in that direction, and a case for the other direction where it moves root2 units in their average direction
  if (dirsObj.a && dirsObj.d) {
    delete dirsObj.a;
    delete dirsObj.d;
  }

  if (dirsObj.w && dirsObj.s) {
    delete dirsObj.w;
    delete dirsObj.s;
  }

  const dirs = Object.values(dirsObj);

  let mx = dirs[0]?.dir.x ?? 0;
  let my = dirs[0]?.dir.y ?? 0;

  if (dirs.length === 2) {
    const avgX = (dirs[0].dir.x + dirs[1].dir.x) / 2; // now this is going to be either positive or negative 1/2
    const avgY = (dirs[0].dir.y + dirs[1].dir.y) / 2; // same thing - positive or negative 1/2
    mx = (avgX * 2) / root2;
    my = (avgY * 2) / root2;
  }

  if (keys.space && dashCooldown <= 0 && !(mx === 0 && my === 0)) {
    // commented out because I realized you can just press spacebar and increase the speed
    // const [px, py] = worldToScreen(p.x, p.y);
    // const dx = (px - mouseX) / tileSize;
    // const dy = (py - mouseY) / tileSize;
    // const d = Math.sqrt(dx * dx + dy * dy);
    // const ud = 1 / d;
    // const ux = dx * ud;
    // const uy = dy * ud;
    // mx = ux * 50;
    // my = uy * 50;
    // console.log(ux, uy, dx, dy);
    dashCooldown = 5000;
    dashStats.dashing = true;
    dashStats.frames = 25;
    immunityFrames += 35;
  }

  if (dashStats.dashing) {
    mx *= 3;
    my *= 3;
  }

  const stepSize = 0.02;
  for (let m = 0; m < baseSpeed + upgradeMods.speed; m += stepSize) {
    if (!checkCollisions(p.x + stepSize * mx, p.y, 0.5)) {
      p.x += stepSize * mx;
    }
    if (!checkCollisions(p.x, p.y + stepSize * my, 0.5)) {
      p.y += stepSize * my;
    }
  }

  motionBlurFrames.unshift({ x: oldx, y: oldy });
  if (motionBlurFrames.length > motionBlurCount) {
    motionBlurFrames.pop();
  }

  if (keys.shift && currentScreen === "game" && p.health > 1) {
    overdrived = true;
  } else {
    overdrived = false;
  }

  if (keys.e && upgradeMods.knockbackBlast > 0 && knockbackBlastCooldown <= 0) {
    //console.log("knockback");
    explosion(p.x, p.y, upgradeMods.knockbackBlast, { damaging: false });
    shockwaves.push(new Shockwave({ x: p.x, y: p.y, ttl: 50, spawned: performance.now(), color: "white", radius: 0, targetRadius: upgradeMods.knockbackBlast }));
    knockbackBlastCooldown = upgradeMods.knockbackBlastCooldown;
  }

  if (keys.escape && currentScreen === "game") {
    switchScreen("pause");
    clickableBtns = [
      {
        top: canvas.height * 0.4,
        bottom: canvas.height * 0.6,
        left: canvas.width * 0.4,
        right: canvas.width * 0.6,
        outlineWidth: 5,
        outlineColor: "white",
        color: "black",
        clickFunction() {
          switchScreen("game");
          clickableBtns = [];
        },
        text() {
          text("Back to Game", canvas.width * 0.5, canvas.height * 0.5, canvas.height * 0.18, { color: "white", center: true, maxWidth: canvas.width * 0.18 });
        },
      },
    ];
  }
  if (keys.escape && currentScreen === "levelup") {
    switchScreen("game");
  }
}

function drawTile(x, y, color) {
  const [sx, sy] = worldToScreen(x, y);
  rect(sx, sy, tileSize, tileSize, rgb(color.r * 0.5, color.g * 0.5, color.b * 0.5));
  rect(sx + 3 * res, sy + 3 * res, tileSize - 6 * res, tileSize - 6 * res, rgb(color.r, color.g, color.b));
  rect(sx, sy, tileSize - 6, tileSize - 6, rgb(color.r * 1.2, color.g * 1.2, color.b * 1.2));
}

function drawMinimapTile(x, y) {
  const tile = getTile(x, y);
  rect(x * minimapSize, y * minimapSize, minimapSize, minimapSize, rgb(35, 35, 35), 0, "black", minimapCtx);
  rect(x * minimapSize, y * minimapSize, minimapSize, minimapSize, rgba(tile.color.r * 1.5, tile.color.g * 1.5, tile.color.b * 1.5, 0.5), 0, "black", minimapCtx);
}

function drawPlayerOnMinimap() {
  circle(minimapSX + p.x * minimapSize, minimapSY + p.y * minimapSize, minimapSize, rgba(194, 16, 16, 1));
}

function drawEnemyOnMinimap(e) {
  circle(minimapSX + e.x * minimapSize, minimapSY + e.y * minimapSize, minimapSize / 2, rgba(e.colorVals.r, e.colorVals.g, e.colorVals.b, e.colorVals.a));
}

function drawSpawnerOnMinimap(s) {
  circle(minimapSX + s.x * minimapSize, minimapSY + s.y * minimapSize, minimapSize, s.color);
}

function drawMinimap() {
  for (let x = 0; x < rowCount; x++) {
    for (let y = 0; y < colCount; y++) {
      drawMinimapTile(x, y);
    }
  }
}

function transferMinimap() {
  // ai function
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(minimapEl, minimapSX, minimapSY, minimapSize * rowCount, minimapSize * colCount);
}

drawMinimap();

function draw() {
  for (let x = Math.floor(realCameraX - cameraWidth / 2 - 2); x <= Math.ceil(realCameraX + cameraWidth / 2 + 2); x++) {
    for (let y = Math.floor(realCameraY - cameraHeight / 2 - 2); y <= Math.ceil(realCameraY + cameraHeight / 2 + 2); y++) {
      if (inBounds(x, y)) drawTile(x, y, getTile(x, y).color);
    }
  }

  const shadowOffset = tileSize * 0.15;

  for (const e of enemies) {
    const [x, y] = worldToScreen(e.x, e.y);
    if (!isOnScreen(x, y)) continue;

    circle(x + shadowOffset, y + shadowOffset, tileSize * 0.45, rgba(0, 0, 0, 0.35));

    const flashTime = 200; // every 50 ms
    if ((performance.now() % flashTime) * 2 > flashTime && e.flashing) {
      circle(x, y, tileSize / 2, rgb(255, 255, 255));
    } else {
      circle(x, y, tileSize / 2, e.color);
    }

    if (e.maxHealth !== e.health) arc(x, y, (tileSize / 2) * 1.05, 0, Math.PI * 2 * (e.health / e.maxHealth), null, 3, "white");
  }

  for (const p of projectiles) {
    const [x, y] = worldToScreen(p.x, p.y);
    if (!isOnScreen(x, y)) continue;
    circle(x, y, p.radius, p.color);
    circle(x, y, p.radius * 0.35, "white");
    drawBloomHalo(x, y, p.radius * 2, p.color);
  }

  for (const d of drops) {
    const [x, y] = worldToScreen(d.x, d.y);
    if (!isOnScreen(x, y)) continue;
    circle(x, y, d.radius, d.color);
    drawBloomHalo(x, y, d.radius * 1.75, d.color);
    d.popupText.draw();
  }

  for (const s of spawners) {
    s.draw();
  }

  const [px, py] = worldToScreen(p.x, p.y);

  circle(px + shadowOffset, py + shadowOffset, tileSize * 0.45, rgba(0, 0, 0, 0.35));

  for (let i = 0; i < motionBlurFrames.length; i++) {
    const frame = motionBlurFrames[i];
    const effect = (motionBlurFrames.length - i + motionBlurCount) / (motionBlurFrames.length + motionBlurCount);
    const [fx, fy] = worldToScreen(frame.x, frame.y);

    const color = rgba(194 * effect, 16 * effect, 16 * effect, 0.7 * effect);
    circle(fx, fy, (tileSize / 2) * effect, color);
  }

  if (laserActive) {
    const [x, y] = worldToScreen(laserLine.x, laserLine.y);
    line(px, py, x, y, rgb(255, 0, 0), tileSize, 12, false);
    line(px, py, x, y, rgb(255, 0, 0), tileSize, 35, true);
    line(px, py, x, y, rgb(255, 255, 255), tileSize / 3, 6, false);
  }

  circle(px, py, tileSize / 2, rgba(194, 16, 16, 1), 3, rgba(0, 0, 0, 0.5));

  const auraLvl = convertEffectToLvl("aura", upgradeMods.aura);

  if (auraLvl > 0) {
    // ai written
    const rOuter = tileSize * 1.7 * (1 + Math.sin(performance.now() * 0.006) * 0.04);
    const rInner = rOuter * Math.max(0.25, 0.88 - auraLvl * 0.1);

    ctx.save();
    ctx.globalCompositeOperation = "lighter";

    const grad = ctx.createRadialGradient(px, py, rInner, px, py, rOuter);
    grad.addColorStop(0, "transparent");
    grad.addColorStop(0.5, rgba(160, 40, 230, 0.35 + auraLvl * 0.07));
    grad.addColorStop(0.8, rgba(220, 120, 255, 0.85));
    grad.addColorStop(1, "transparent");

    circle(px, py, rOuter, grad);
    ctx.restore();
  }

  for (const shockwave of shockwaves) {
    if (shockwave.active) {
      const [sx, sy] = worldToScreen(shockwave.x, shockwave.y);
      drawBloomHalo(sx, sy, shockwave.radius * tileSize, shockwave.color);
    }
  }

  if (immunityFrames >= 0) {
    circle(px, py, tileSize / 2 + tileSize / 4, rgba(173, 216, 230, (immunityFrames + 60) / (immunityFramesDefault + 60)));
  }

  // draw hud

  const border = canvas.height / 200; // 10% of the vertical space of the whole bar, 0.5% of the whole canvas height
  const padding = 15;
  const total = canvas.width - padding * 2 - border * 2; // 15 px of padding + border on both sides
  const height = canvas.height / 40; // 2.5% of the vertical space

  rect(padding, canvas.height - height - border - padding, total + border * 2, height + border * 2, "black");
  rect(padding + border, canvas.height - height - padding, Math.floor(total * (displayHealth / p.maxHealth)), height, rgb(255, 255, 0));
  rect(padding + border, canvas.height - height - padding, Math.floor(total * (p.health / p.maxHealth)), height, "red");
  text("Health: " + p.health + " / " + p.maxHealth, padding + border, canvas.height - height * (7 / 8) - padding, height, { color: "white", invert: true });

  rect(padding, canvas.height - height * 2 - border - padding, total + border * 2, height + border * 2, "black");
  rect(padding + border, canvas.height - height * 2 - padding, Math.floor(total * (xp / xpReq)), height, "lightblue");
  text("Level: " + level, padding + border, canvas.height - height * 2 - padding, height, { color: "white", invert: true });

  transferMinimap();
  drawPlayerOnMinimap();
  for (const e of enemies) {
    drawEnemyOnMinimap(e);
  }

  for (const s of spawners) {
    drawSpawnerOnMinimap(s);
  }

  // other screeens (overlayed on top)

  if (currentScreen === "levelup") {
    const padding = canvas.width * 0.05;
    const widthPer = (canvas.width - padding * 4) / 3;

    for (let i = 0; i < 3; i++) {
      const choice = levelupChoices[i];
      const x = padding + (widthPer + padding) * i;
      const rad = widthPer / 2;
      circle(x + rad, padding + rad, rad, "black");
      rect(x, padding + rad, widthPer, canvas.height - padding * 2 - rad * 2, "black");
      circle(x + rad, canvas.height - padding - rad, rad, "black");
      const cx = x + widthPer / 2;
      const sy = padding + rad;
      text(choice.name, cx, sy, 10, { color: "white", maxWidth: widthPer - 30, center: true });
      //text("Buy for " + choice.cost[choice.level + 1], cx, sy + rad + padding / 2);
    }
  }
  for (let i = 0; i < clickableBtns.length; i++) {
    const btn = clickableBtns[i];
    rect(btn.left, btn.top, btn.right - btn.left, btn.bottom - btn.top, btn.color, btn.outlineWidth, btn.outlineColor);
    btn.text();
    // text("Buy for " + btn.choice.getCost() + " max health points", cx, sy + rad + padding / 2, (btn.bottom - btn.top) * (5 / 6), {
    //   color: "black",
    //   center: true,
    //   maxWidth: (btn.right - btn.left) * (5 / 6),
    // });
  }

  if (currentScreen === "gameTransition") {
    text(Math.ceil(3 - (performance.now() - gameTransitionStartTime) / 1000), canvas.width / 2, canvas.height / 2, canvas.height / 8, { color: "white", invert: true, center: true });
  }

  // the mouse
  // used ai only for the rotation part, since idk how to do that
  const spinSpeed = 0.004;

  ctx.save();
  ctx.translate(mouseX, mouseY);
  ctx.rotate(performance.now() * spinSpeed);

  const thickness = canvas.width * 0.0006;
  const recoil = Math.max(0, screenShake) * 1.5;
  const spacing = canvas.width * 0.01 + recoil;
  const size = canvas.width * 0.015;
  const aimColor = "white"; // rgba(0, 255, 68, 0.6);

  ctx.globalCompositeOperation = "difference";
  rect(-thickness, -spacing / 2 - size, thickness * 2, size, aimColor);
  rect(-thickness, +spacing / 2, thickness * 2, size, aimColor);

  rect(-spacing / 2 - size, -thickness, size, thickness * 2, aimColor);
  rect(+spacing / 2, -thickness, size, thickness * 2, aimColor);

  const aimRadius = (spacing - thickness) / 2;
  const arcWidth = 40;

  ctx.restore();
  ctx.save();
  ctx.globalCompositeOperation = "difference";

  ctx.translate(mouseX, mouseY);
  ctx.rotate(performance.now() * spinSpeed);

  for (let i = 0; i < 4; i++) {
    const angle = degToRad(i * 90) - degToRad(arcWidth) / 2;
    arc(0, 0, aimRadius + size + thickness, angle, angle + degToRad(arcWidth), null, thickness * 2, aimColor);
  }

  circle(0, 0, aimRadius, null, thickness * 2, aimColor);
  circle(0, 0, 2, "white");
  ctx.restore();
}

function killEnemy(i, giveXP = true, doVFX = true, canDropHealth = true) {
  const e = enemies[i];
  if (e.deathFunction) e.deathFunction();
  enemies.splice(i, 1);
  if (giveXP) xp += e.xp;
  if (doVFX) {
    screenShake = 12;
    spawnParticles(e.x, e.y, e.color, 8, 15);
  }
  if (canDropHealth && r(0, 1) < 0.25) {
    const health = random(2, 5);
    drops.push(new Drop({ x: e.x, y: e.y, health, color: e.color, text: new PopupText(e.x, e.y + 0.5, "+" + health + " MAX HP", e.colorVals, false) }));
  }
}

function spawnParticles(wx, wy, color, min, max) {
  if (isTrainingAi && !isShowcasing) return;
  const count = random(min, max, true);
  for (let i = 0; i < count; i++) {
    const dir = random(0, 360);
    const dx = Math.cos(dir);
    const dy = Math.sin(dir);
    projectiles.push(
      new Projectile({
        x: wx,
        y: wy,
        dx,
        dy,
        color,
        damage: 0,
        owner: "particle",
        radius: random(tileSize / 16, tileSize / 4),
        speed: r(0.1, 0.2),
        hits: 1,
        ttl: random(75, 250),
      }),
    );
  }
}

function explosion(ox, oy, radius, { shake = true, damaging = true }) {
  const tiles = [];
  for (let x = ox - radius; x <= ox + radius; x++) {
    for (let y = oy - radius; y <= oy + radius; y++) {
      if (!getTile(Math.round(x), Math.round(y))?.hasHitbox) continue;
      const dx = x - ox;
      const dy = y - oy;
      const sqrDist = dx * dx + dy * dy;
      if (sqrDist <= radius * radius)
        tiles.push({
          dx,
          dy,
          x,
          y,
          sqrDist,
        });
    }
  }

  for (const tile of tiles) {
    // write logic here once there are tiles besides borders that have hitboxes
    const mapTile = getTile(Math.round(tile.x), Math.round(tile.y));
    if (!mapTile.breakable) continue;
    const dist = Math.sqrt(tile.sqrDist);
    const push = radius - dist;
    const newHP = mapTile.hp - push * 3;
    if (newHP > 0) {
      mapTile.hp = newHP;
    } else {
      setTile(mapTile.x, mapTile.y, new Tile(mapTile.x, mapTile.y, tileTypes.background));
    }
  }

  for (const e of [...enemies, p]) {
    const dx = e.x - ox;
    const dy = e.y - oy;
    const sqrDist = dx * dx + dy * dy;
    if (sqrDist === 0) continue;
    if (sqrDist <= radius * radius) {
      const dist = Math.sqrt(sqrDist);
      const push = radius - dist;
      const ud = 1 / dist;
      const ux = dx * ud;
      const uy = dy * ud;
      const mx = ux * push;
      const my = uy * push;
      const stepSize = 0.1;
      for (let m = 0; m < push; m += stepSize) {
        if (!checkCollisions(e.x + stepSize * ux, e.y, 0.5)) {
          e.x += stepSize * ux;
        }
        if (!checkCollisions(e.x, e.y + stepSize * uy, 0.5)) {
          e.y += stepSize * uy;
        }
      }

      if (damaging) e.health -= push * 3;
      if (e.health <= 0 && !(e instanceof Player)) e.deathInfo.giveXP = false;
    }
  }

  if (shake) screenShake = radius * radius;
}

function updateEnemies() {
  function readBFS(x, y) {
    return cachedBfsMap[`${x},${y}`];
  }
  // used ai for this
  enemies.sort((a, b) => {
    const distA = readBFS(Math.floor(a.x), Math.floor(a.y))?.dist ?? Infinity;
    const distB = readBFS(Math.floor(b.x), Math.floor(b.y))?.dist ?? Infinity;
    return distA - distB;
  });
  for (let i = enemies.length - 1; i >= 0; i--) {
    const e = enemies[i];

    if (e.health <= 0) {
      killEnemy(i, e?.deathInfo?.giveXP ?? true);
      continue;
    }

    if (laserActive) {
      const dx = laserLine.x - p.x;
      const dy = laserLine.y - p.y;
      const dist = dx * dx + dy * dy;

      // got this formula from ai to find the percentage of the line covered that's closest to the point given (t)
      let t = 0;
      if (dist > 0) {
        t = ((e.x - p.x) * dx + (e.y - p.y) * dy) / dist;
        if (t < 0) t = 0;
        else if (t > 1) t = 1;
      }

      // this is my code now
      const lx = dx * t + p.x;
      const ly = dy * t + p.y;

      const rdx = e.x - lx;
      const rdy = e.y - ly;
      const rd = rdx * rdx + rdy * rdy;
      //console.log(rd);
      if (rd < 1.25) e.health -= 0.2;
    }

    const tile = readBFS(Math.floor(e.x), Math.floor(e.y));
    if (!tile) continue;

    const pdx = p.x - e.x;
    const pdy = p.y - e.y;
    const playerDist = Math.sqrt(pdx * pdx + pdy * pdy);

    if (e.enemyFunction) e.enemyFunction();

    //if (tile.dist >= 25) continue;
    // const dx = p.x - e.x;
    // const dy = p.y - e.y;
    // const dist = Math.sqrt(dx * dx + dy * dy);
    // const udist = Math.abs(e.speed / dist);
    // const ux = dx * udist;
    // const uy = dy * udist;

    const dirs = [
      [-1, -1],
      [-1, 0],
      [-1, 1],
      [0, -1],
      [0, 0],
      [0, 1],
      [1, -1],
      [1, 0],
      [1, 1],
    ];

    let bestTile = { dist: Infinity, x: p.x - 0.5, y: p.y - 0.5 };
    for (const [x, y] of dirs) {
      if (x !== 0 && y !== 0) {
        const ex = Math.floor(e.x);
        const ey = Math.floor(e.y);
        if (getTile(ex + x, ey)?.hasHitbox || getTile(ex, ey + y)?.hasHitbox) continue;
      }
      const tile = readBFS(Math.floor(e.x) + x, Math.floor(e.y) + y);
      if (!tile) continue;
      if (tile.dist < bestTile.dist) {
        bestTile = tile;
      }
    }

    const dx = bestTile.x + 0.5 - e.x;
    const dy = bestTile.y + 0.5 - e.y;
    const dist = Math.sqrt(dx * dx + dy * dy);
    const udist = Math.abs(e.speed / dist);
    const ux = dx * udist;
    const uy = dy * udist;

    let xValid = true;
    let yValid = true;
    for (let j = 0; j < enemies.length; j++) {
      if (j === i) continue;
      const ej = enemies[j];
      if (
        checkCircleCollision({
          x1: e.x + ux,
          y1: e.y,
          r1: 0.5,
          x2: ej.x,
          y2: ej.y,
          r2: 0.5,
        })
      ) {
        xValid = false;
      }
      if (
        checkCircleCollision({
          x1: e.x,
          y1: e.y + uy,
          r1: 0.5,
          x2: ej.x,
          y2: ej.y,
          r2: 0.5,
        })
      ) {
        yValid = false;
      }

      // used ai for this pushing logic, after I failed to write it myself
      const dx = e.x - ej.x;
      const dy = e.y - ej.y;
      const dist = Math.sqrt(dx * dx + dy * dy);

      if (dist > 0 && dist < 1) {
        const dirX = dx / dist; // unit direction pointing away (-1 to 1)
        const dirY = dy / dist;
        const pushAmount = (1 - dist) * 0.5; // half the overlap distance

        if (!checkCollisions(e.x + dirX * pushAmount, e.y, 0.5)) e.x += dirX * pushAmount;
        if (!checkCollisions(e.x, e.y + dirY * pushAmount, 0.5)) e.y += dirY * pushAmount;
      }
    }

    if (upgradeMods.aura > 0 && dx * dx + dy * dy <= 2 * 2) {
      // ring size is 1.5, player size is 0.5, so 2
      e.health -= upgradeMods.aura;
    }

    if (checkCollisions(e.x + ux, e.y, 0.5)) xValid = false;
    if (checkCollisions(e.x, e.y + uy, 0.5)) yValid = false;

    if (xValid) e.x += ux;
    if (yValid) e.y += uy;

    if (
      checkCircleCollision({
        x1: e.x,
        y1: e.y,
        r1: 0.5,
        x2: p.x,
        y2: p.y,
        r2: 0.5,
      }) &&
      immunityFrames <= 0
    ) {
      immunityFrames = immunityFramesDefault;
      p.health -= e.damage;
      lastDamage = performance.now();
    }

    if (e.type === "bomber" && playerDist <= 6) {
      e.flashing = true;
    } else {
      e.flashing = false;
    }
    if (e.type === "bomber" && playerDist < 4) {
      killEnemy(i, false, false);
      explosion(e.x, e.y, 6, { damage: true });
      shockwaves.push(new Shockwave({ x: e.x, y: e.y, spawned: performance.now(), ttl: 100, color: e.color, targetRadius: 6 }));
      spawnParticles(e.x, e.y, e.color, 12, 20);
      continue;
    }
    if (e.type === "shooter") {
      e.currentCooldown -= 1;
      if (e.currentCooldown <= 0) {
        if (playerDist < 7) {
          // undo movement, basically stopping it in place
          if (xValid) e.x -= ux;
          if (yValid) e.y -= uy;
        }
        if (playerDist < 14) {
          projectiles.push(
            new Projectile({
              x: e.x,
              y: e.y,
              dx: (pdx * 1) / playerDist,
              dy: (pdy * 1) / playerDist,
              color: e.color,
              damage: random(3, 5),
              owner: "enemy",
              hits: 1,
              speed: baseSpeed - 0.01,
            }),
          );
          e.currentCooldown = e.cooldown;
        }
      }
    }
  }
}

function updateProjectiles(cosmeticOnly = false) {
  for (let i = projectiles.length - 1; i >= 0; i--) {
    const proj = projectiles[i];
    if (cosmeticOnly) if (!(proj.owner === "particle" || proj.owner === "cosmetic")) continue;
    proj.x += proj.dx * proj.speed;
    proj.y += proj.dy * proj.speed;

    // now, check for collisions
    if (proj.owner === "enemy") {
      if (
        checkCircleCollision({
          x1: proj.x,
          y1: proj.y,
          r1: proj.radius / tileSize,
          x2: p.x,
          y2: p.y,
          r2: 0.5,
        })
      ) {
        p.health -= proj.damage;
        immunityFrames = immunityFramesDefault;
        lastDamage = performance.now();
        proj.hits -= 1;
      }
    } else if (proj.owner === "player") {
      for (const e of enemies) {
        if (proj.hits <= 0) break;
        if (
          checkCircleCollision({
            x1: proj.x,
            y1: proj.y,
            r1: proj.radius / tileSize,
            x2: e.x,
            y2: e.y,
            r2: 0.5,
          })
        ) {
          proj.hits -= 1;
          e.health -= proj.damage;
          if (isTrainingAi) {
            currentAiData.damage += proj.damage;
            currentAiData.stuckStart = currentAiData.framesAlive;
          }
        }
      }
    }

    const collisionTile = checkCollisions(proj.x, proj.y, proj.radius / tileSize, true);
    if (collisionTile) {
      projectiles.splice(i, 1);
      if (collisionTile.breakable) {
        collisionTile.hp -= proj.damage;
        if (isTrainingAi) currentAiData.stuckStart = currentAiData.framesAlive;
        if (collisionTile.hp <= 0) setTile(collisionTile.x, collisionTile.y, new Tile(collisionTile.x, collisionTile.y, tileTypes.background));
      }

      continue;
    }

    if (proj.ttl) {
      if (proj.spawned + proj.ttl < performance.now()) proj.hits = -1; // now it'll get spliced later
      // what this code is doing is checking if the projectile's spawn time + its time to live is less than the current time, meaning it's "expired"
      // wrapped in an if(proj.ttl) block because it should be backwards compatible
    }

    if (proj.hits <= 0 || !inBounds(proj.x, proj.y)) projectiles.splice(i, 1);
  }
}

function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const idx = random(0, i, true); // inclusive so it can stay in its spot

    [arr[idx], arr[i]] = [arr[i], arr[idx]];
  }
  return arr;
}

function getLevelUpChoices(level) {
  const choices = [];
  for (const c of levelUpOptions) {
    if (c.req <= level) choices.push(c);
  }
  const shuffled = shuffle(choices);
  const filtered = shuffled.filter((v) => !v.isMaxLevel());
  return [filtered[0] || shuffled[0], filtered[1] || shuffled[1], filtered[2] || shuffled[2]];
  // used ai for this shuffling algorithm
}

function loop() {
  fakeTime += 16.67; // simulating performance.now()
  const dt = performance.now() - lastFrame;
  lastFrame = performance.now();

  knockbackBlastCooldown -= dt;

  cameraX = Math.max(cameraWidth / 2, Math.min(rowCount - cameraWidth / 2, p.x));
  cameraY = Math.max(cameraHeight / 2, Math.min(colCount - cameraHeight / 2, p.y));
  realCameraX = cameraX + (realCameraX - cameraX) * 0.2 + (screenShake / tileSize) * (r(0, 2) - 1);
  realCameraY = cameraY + (realCameraY - cameraY) * 0.2 + (screenShake / tileSize) * (r(0, 2) - 1);
  screenShake *= 0.9;

  dashCooldown -= dt;

  if (dashStats.frames < 0) dashStats.dashing = false;
  dashStats.frames -= 1;

  //displayHealth = p.health + (p.health - displayHealth) * 0.99;

  for (let i = drops.length - 1; i >= 0; i--) {
    const d = drops[i];
    d.pulse();
    // reversed from dx and dy to xd and yd to not conflict with other vars here just in case
    const xd = d.x - p.x;
    const yd = d.y - p.y;
    const dist = xd * xd + yd * yd;
    if (dist <= (0.5 + d.maxRadius / tileSize) * (0.5 + d.maxRadius / tileSize)) {
      // 0.25 because p radius is 0.5 and 0.5 * 0.5 = 0.25
      p.maxHealth += d.health;
      if (d.pickupFunction) d.pickupFunction();
      drops.splice(i, 1);

      continue;
    }

    if (dist > 0 && dist <= upgradeMods.magnetDist * upgradeMods.magnetDist && currentScreen === "game") {
      const sqrdist = Math.sqrt(dist);
      const pull = -Math.log(Math.max(0.05, sqrdist / upgradeMods.magnetDist)) * 0.04; // used ai for this math
      const dx = (p.x - d.x) / sqrdist;
      const dy = (p.y - d.y) / sqrdist;
      d.x += dx * pull;
      d.y += dy * pull;
      d.popupText.x = d.x;
      d.popupText.y = d.y - 0.75;
    }
  }

  if (currentScreen === "game") {
    if (performance.now() - lastRegen > 1000) {
      lastRegen = performance.now();
      p.health += upgradeMods.regen * (performance.now() - lastDamage > timeForRegenIncrease ? 3 : 1);
    }

    if (cachedBfsX !== Math.floor(p.x) || cachedBfsY !== Math.floor(p.y)) {
      cachedBfsX = Math.floor(p.x);
      cachedBfsY = Math.floor(p.y);
      cachedBfsMap = getBfsMap();
    }

    for (const r of rooms) {
      if (p.x >= r.sx && p.x <= r.ex && p.y >= r.sy && p.y <= r.ey) {
        //if (!r.cleared) console.log("cleared");
        r.cleared = true;
      }
    }

    for (let k = spawners.length - 1; k >= 0; k--) {
      const s = spawners[k];
      if (s.update()) spawners.splice(k, 1);
    }

    attackCooldown -= 1;
    immunityFrames -= 1;

    if ((p.health < 1 || xp < 1) && laserActive) laserActive = false;
    if (laserActive) {
      const [px, py] = worldToScreen(p.x, p.y);
      const dx = mouseX - px;
      const dy = mouseY - py;
      const mx = canvas.width;
      const my = canvas.height;
      const scale = Math.min(Math.abs(mx / dx), Math.abs(my / dy));
      const x = px + dx * scale;
      const y = py + dy * scale;
      [laserLine.x, laserLine.y] = screenToWorld(x, y);
      p.health -= 0.03;
      //xp -= 0.01;
    }

    handleInput();
    if ((p.health < 1 || xp < 1) && laserActive) laserActive = false;
    updateEnemies();

    updateProjectiles();
    timeTillNextSpawn -= dt;
    if (timeTillNextSpawn <= 0) {
      // max level is 15, -5, anywhere between 0.25 seconds and 1.25 seconds per spawn at that point
      const center = 5.5 - level / 3;
      if (enemies.length > 25) {
        timeTillNextSpawn = r(center - 0.25, center + 0.75) * 1000 * Math.min(Math.max(0.5, enemies.length / enemyCount), 1);
      } else {
        timeTillNextSpawn = 1;
      }
      spawnEnemy(cameraWidth);
    }
  } else {
    updateProjectiles(true);
  }

  for (let i = shockwaves.length - 1; i >= 0; i--) {
    const shockwave = shockwaves[i];
    shockwave.ttl -= dt;
    shockwave.update(dt);
    if (shockwave.ttl <= 0) shockwaves.splice(i, 1);
  }

  if (currentScreen === "gameTransition" && performance.now() - gameTransitionStartTime > 3000) {
    switchScreen("game", false);
  }

  if (p.health <= 0 && currentScreen !== "gameOver" /* to prevent reassigning of the clickableBtns variable every single time */) {
    currentScreen = "gameOver";
    clickableBtns = [
      {
        top: canvas.height * 0.4,
        bottom: canvas.height * 0.6,
        left: canvas.width * 0.4,
        right: canvas.width * 0.6,
        outlineWidth: 5,
        outlineColor: "white",
        color: "black",
        clickFunction() {
          for (let i = drops.length - 1; i >= 0; i--) {
            if (drops[i].data?.isPlayerSoul) drops.splice(i, 1);
          }
          const lostXp = { xp: Math.floor(Math.max(0, xp * 0.8)), level: Math.floor(Math.max(1, level * 0.8)) };
          switchScreen("game");
          drops.push(
            new Drop({
              x: p.x,
              y: p.y,
              health: p.maxHealth * 0.33,
              radius: tileSize / 2,
              color: rgb(255, 0, 0),
              text: new PopupText(p.x, p.y - 1.5, "YOUR LOOT", rgba(255, 0, 0, 1, true), false),
              pickupFunction() {
                xp = lostXp.xp;
                level = lostXp.level;
              },
              data: { isPlayerSoul: true },
            }),
          );
          p.health = p.maxHealth / 2;
          p.x = rooms[0].mx;
          p.y = rooms[0].my;
          for (let i = spawners.length - 1; i >= 0; i--) {
            const s = spawners[i].room;
            if (!spawners[i].active) continue;
            createMapRect(s.sx - 1, s.sy - 1, s.ex + 1, s.ey + 1, "wall");
            createMapRect(s.sx, s.sy, s.ex, s.ey, "background");
            for (let j = enemies.length - 1; j >= 0; j--) {
              const e = enemies[j];
              if (e.data.spawnerUUID === spawners[i].uuid) enemies.splice(j, 1);
            }
            spawners[i] = new Spawner(spawners[i].room);
          }
          p.maxHealth = Math.floor(p.maxHealth / 2);
          xp = 0;
          level = 1;
          xpReq = 25;
          clickableBtns = [];
        },
        text() {
          text("You died! Click to respawn", canvas.width * 0.5, canvas.height * 0.5, canvas.height * 0.18, { color: "white", center: true, maxWidth: canvas.width * 0.18 });
        },
      },
    ];
  }

  displayHealth = Math.max(displayHealth - 0.3, p.health);
  p.health = Math.round(Math.min(p.maxHealth, p.health) * 100) / 100;
  p.maxHealth = Math.round(p.maxHealth * 100) / 100;
  if ((p.health < 1 || xp < 1) && laserActive) laserActive = false;

  if (!isTrainingAi || isWatchingAiLive) draw();

  const [px, py] = worldToScreen(p.x, p.y);
  const dx = mouseX - px;
  const dy = mouseY - py;

  // ai for this syntax
  mouse = radToDeg(Math.atan2(dy, dx));

  if (xp >= xpReq) {
    level += Math.floor(xp / xpReq);
    xp = xp % xpReq;
    xpReq = Math.floor(xpReq * 1.4); // exponential scaling
    currentScreen = "levelup";
    levelupChoices = getLevelUpChoices(level);

    for (const e of enemies) {
      e.updateValues();
    }

    const padding = canvas.width * 0.05;
    const widthPer = (canvas.width - padding * 4) / 3;

    clickableBtns = [];

    for (let i = 0; i < 3; i++) {
      const choice = levelupChoices[i];
      const x = padding + (widthPer + padding) * i;
      const rad = widthPer / 2;
      const cx = x + widthPer / 2;
      const sy = padding + rad;
      const btn = {
        left: cx - widthPer / 4,
        top: sy + rad,
        color: "white",
        outlineWidth: 5,
        outlineColor: "black",
        clickFunction() {
          if (choice.isMaxLevel()) {
            alert("This upgrade is already max level!");
            return;
          }
          if (!choice.canAfford()) {
            alert("You cannot afford this upgrade!");
            return;
          }
          // const buy = confirm(`Are you sure you want to buy ${choice.name} for ${choice.getCost()} health points?`);
          // if (!buy) return;
          choice.buy();
          switchScreen("game");
          mouseDown = false;
          clickableBtns = [];
        },
        text() {
          const cost = this.choice.getCost();
          const content = typeof cost === "string" ? "This upgrade is max level already!" : "Buy for " + this.choice.getCost() + " max health points";
          text(content, cx, sy + rad + padding / 2, (this.bottom - this.top) * (5 / 6), {
            color: "black",
            center: true,
            maxWidth: (this.right - this.left) * (5 / 6),
          });
        },
        choice,
      };
      btn.right = btn.left + widthPer / 2;
      btn.bottom = btn.top + padding;
      clickableBtns.push(btn);
    }

    clickableBtns.push({
      left: canvas.width * 0.4,
      right: canvas.width * 0.6,
      top: canvas.height * 0.02,
      bottom: canvas.height * 0.12,
      color: "black",
      outlineWidth: 5,
      outlineColor: "black",
      clickFunction() {
        switchScreen("game");
        clickableBtns = [];
      },
      text() {
        text("Back to Game", canvas.width / 2, canvas.height * 0.085, canvas.height * 0.04, { color: "white", center: true, maxWidth: canvas.width * 0.16 });
      },
    });
  }
}

import { inputToOutput, createWeights, mutateWeights, generateInputs, handleOutputs, isUsingManualAim } from "./ai.js";

const savedData = JSON.parse(localStorage.getItem("aiData"));
const savedBestAi = [
  [
    [
      0.3400517521881971, 0.06969713480219565, 0.9213536603534088, 0.7926024995844251, -0.6071354127653483, 0.6322498115605537, -0.2591579302439343, -0.4184987284987767, 0.17411454533803952,
      -0.061415834668295734, -0.09950128758968818, -0.1297283191529625, 0.987403933839766, -0.5004331556753495, 0.7519121634081258, 0.8609398484651906, 0.20826734778619227, -0.6772345232612051,
      0.027905454792981316, 0.7508818731113988, -0.9437478602970609,
    ],
    [
      -0.13753511319342093, -0.35679791297268715, -0.02413141475868263, -0.42176671941443955, 0.13199236242536355, 0.3164505758607346, -0.04064316290426056, 0.3371016608468112, 0.37302475406242697,
      -0.43820955065127504, 0.052830909744500276, -0.3420948945998584, -0.9398433766718903, -0.26328941509436, -0.06759381330378422, 0.0713630361635083, -0.052859804776327825, -0.2901633243540648,
      0.1576332769734006, 1.2278982539321701, -0.7500909735921948,
    ],
    [
      0.3263356051864655, 0.6695832525974723, -0.37715074477993027, 0.43116085407366816, 0.3108138329099183, -0.22438139649379332, -0.7065268992962856, -0.1302350960007251, 0.047941047097582457,
      0.6108287380297531, -0.7962842580478552, -0.13029101515706712, -1.098359571585681, -0.16354966977600863, -0.032085344570282594, 0.9474210655762016, 0.5190623432638986, 0.19410710218208524,
      0.017819160171509207, -0.041352501911457576, -0.5739994255764415,
    ],
    [
      0.34026695368463367, 0.0025517313267414154, 0.6754856788470504, -0.28802553254956303, -0.5907539087877056, -0.34636116473970646, 0.9372792518767882, -0.45423388924673286, 0.9651274769905528,
      0.679461690168554, -0.013087302054151272, -0.1351061462239499, 0.2878196959978607, -0.418870851598905, -0.5241285433065691, -0.9812752151005565, 0.20567680935615867, -0.28390453498938645,
      0.2916195350817816, 0.0837506528781737, 0.21596816839281832,
    ],
    [
      0.5197846657861318, -0.991133970939801, -0.3439037979559214, 0.5419691383617791, 0.7063234139560296, -0.028931415628835402, -0.45701514677039623, 0.4292946213018372, -0.8506169829588629,
      0.4093938284754401, -0.5295671225718414, 0.19697218916238166, 0.3213930769502662, -1.2630944489361546, -0.04297228299502809, -1.3243805832178515, 0.8905778340861976, 0.33173274183373225,
      -0.09389037852160115, 0.15813418526065345, -0.5595590087156131,
    ],
    [
      0.19785326090551095, -0.18015640546350686, -0.10480488381196156, 0.5362998239054013, -0.3180246075476525, -0.2392037574964824, 0.1832863921945958, -0.07773720849676752, -0.4883716238590422,
      0.9167648636462906, -0.7997408940693378, -0.26724426164404397, 0.4770689149491612, 0.6081284471068928, -0.4678911227596593, 0.6426841476117924, -0.30207788282142617, 1.5018989674777827,
      0.24620499590278516, 0.5890450592319033, 0.8398211102937019,
    ],
    [
      0.011874564938566687, -0.3756619374500964, 0.4361187142461986, -0.3993998862206584, -0.9303147421517581, -0.2218066367111296, 0.6816622553409539, 0.18957085336556365, 0.944254194429905,
      -0.19263624811624055, 0.3446231936357718, 0.41137926230508465, 0.15426946392443272, -0.1164016738588256, 0.5235647505511979, -0.11810140027561876, -0.09889858420041663, 0.7206180667107066,
      0.016626296353528185, 0.19862087248830163, 0.13637682892217967,
    ],
    [
      -0.02985670516967279, -0.41148474102462945, -0.3404665475935314, 0.5065609985591903, 1.2862455223260159, -0.11181350033592627, 0.7075912669961929, -0.2533053950985513, -0.539273636185665,
      -0.2860634384962775, -1.2600147187418669, -0.10314995268783336, -0.9427933520187484, -0.07085826563650595, -0.14324456071484304, -0.19214390777332263, 0.005058386695200308, 0.2545679943270784,
      -0.1103064468377048, 0.3681470786953208, 1.5674251704780253,
    ],
    [
      -0.09996522100818789, -0.0032090201517775236, 0.09962992556282073, -0.3911901449747295, 0.5663239772367966, 0.744807915320197, 0.2635446302219192, -0.1886542319703538, 0.5173909162167644,
      0.23746719051295156, -0.3175286840346259, -0.2645465905282008, -0.6232196283539356, 0.595783198331455, 1.1857546711524543, 0.08797405672360774, 0.017096528283210986, 0.45998660251117346,
      0.5684582812486373, -0.46479655976104906, 0.1049210425459886,
    ],
    [
      -0.1171382872379383, -0.1399568398953226, -0.1303501748630521, -0.4389945927413206, -0.04363536516242317, 0.25791248480931744, -0.09768773441408271, -0.47637466965067826, 0.05858601959543931,
      0.5239047018238265, 0.15074259896225967, 1.1642478254658422, 1.5621629771987025, -0.3227987890918364, 0.21104204095412726, -0.25353267853037814, 0.6832817948685717, 0.05831298950943529,
      0.08723382873891038, 0.7591598756829008, 0.2434175709564216,
    ],
    [
      0.6355888349717795, -0.19395239936590997, -0.6081675882012265, -0.23060803697617224, -0.5344936232358625, 0.3080890189755165, 0.9714366677495001, 0.20920022794252024, 0.8107938168158567,
      -0.693639350740506, -0.2942988498305, -0.2139081453166268, 0.0954658267516608, -0.08736610244618263, 0.06645717464930902, -0.17796516284588362, 0.6156620319643034, -0.38642474457895787,
      0.11027343417933277, -0.7077765757653851, -0.3004036622259561,
    ],
    [
      0.4027372304110731, 0.08831311674907497, -1.44902453857866, 0.9349644812405266, -0.022306214076798763, -0.05359596928359667, 0.13973832860832294, -0.19645607281928756, 0.3849825993792238,
      -0.7041988188036594, -0.4122044023495095, -0.27780650391970674, -0.7155375412989905, 0.1790007958566574, 0.20206491753346567, 0.3637699855647948, 0.39709544145852627, -0.6872499155810754,
      -0.1320438584761408, -0.34568226875769575, -1.1501113725889482,
    ],
    [
      -0.507728635658384, 0.8178935396832241, 0.835121631823156, 0.3101392392791478, 0.9652087355250707, -0.15956882556197863, -0.521816004520056, 0.9506739462972005, 1.157771605970008,
      0.2705795677879755, 0.2020345094761402, -0.8146575309159384, 0.2918495458901175, 0.04046494295233604, 0.3020420139518891, -0.5172158456596178, -0.46230818511644517, 0.221320594785036,
      -0.09665327759350738, -0.793469540272744, 0.6818769620093642,
    ],
    [
      0.7164811918794485, 0.6225179123229372, -1.1461548570480546, -0.34031540296359486, -0.46835111426122633, -0.3100720259039723, -0.1698517428774264, -0.30664265638782445, 0.5035244180149672,
      0.7102525217966525, 0.22693161975567966, -0.5982275791666389, 0.1650136724588937, 0.6093390283469545, 0.9622871865518117, 0.13561670206471552, 0.47769399010173075, 0.3326005894851088,
      -0.0056941499400636215, -0.6545370845929966, -0.2804253362592881,
    ],
  ],
  [
    [
      0.5470775138152754, 0.2761220361900112, 0.10993624165379386, -1.0127838718954612, 0.09006187255182688, -0.1547957398005566, 0.14703756505377485, 0.8780055775577806, 0.4942543466610259,
      -0.6526894123152508, 0.3063698656675375, -0.2720423379750855, -0.5180769442306425, 0.12383777464748069,
    ],
    [
      0.35099546949247723, -1.098732384377962, -0.005453101083222139, -0.27382615791531023, -0.3184670652534232, 0.7921478412417975, -0.4401579909636817, 0.003674384171819173, -1.3195686545948229,
      -0.34338072268690695, 0.28687374852180236, -0.19763878247958702, 0.20546142042020926, -0.2690330335686119,
    ],
    [
      -0.9886768262241197, 0.9488313417140948, 0.18456130236642182, 0.6241781054879274, -0.7088966159248744, 1.359497399983915, 0.05183683619802399, 0.7649623749163985, -0.41834046127542573,
      0.16479320405537778, -0.7840877335849169, 0.4094962600349105, 0.27969718790501147, 0.07626503701434302,
    ],
    [
      0.45449931708849406, 0.19143431862457394, 0.5867078534557875, -0.491551777497641, 0.33390149891110377, 0.10037775796650757, 0.07104215739225092, -0.3119740049733034, 0.13083031972138723,
      -0.47146040195917943, 0.3985429052943055, -1.183393945980463, 0.034736805921386324, 0.8171536243236528,
    ],
    [
      0.6652577239150506, 0.026651133345806082, -0.05743810436905678, -0.1324706104725878, -0.5270602700378076, -0.42004644961109316, 0.2083610743781621, 0.41142435990676995, -0.26013227532298644,
      0.07900554755476563, -0.09100366086144866, -0.4747819605043162, 0.7923809235139601, 0.36884451500142157,
    ],
  ],
]; // these weights got a score of 19k through 3 maps (average of ~4.6k per map, which is pretty good)
let allWeights = isShowcasing ? [savedData ? { weights: savedData?.bestEver?.data?.weights, score: 0 } : savedBestAi] : (savedData?.weights ?? []);
const generationSize = isShowcasing ? 1 : 30;

let bestEver = savedData?.bestEver ?? { data: { weights: null, score: 0 } };
if (bestEver.weights) bestEver = { data: structuredClone(bestEver) };

if (!savedData) {
  for (let i = 0; i < generationSize; i++) {
    allWeights.push({ weights: createWeights(), score: 0 });
  }
}

let currentAiData = {
  framesAlive: 0,
  alive: true,
  weights: allWeights[0].weights,
  startX: p.x,
  startY: p.y,
  lastX: p.x,
  lastY: p.y,
  stuckStart: 0,
  damage: 0,
  damageTaken: 0,
  combatFrames: 0,
  diedFromStandingStill: false,
  visitedTiles: new Set(),
  died: false,
  tooCloseFrames: 0,
};

let currentAiNum = 0;
let currentAiNumForRounds = 0;
let roundCounter = 0;
let currentGeneration = savedData?.generation ?? 0;

let currentGenMap = structuredClone(map);
let currentGenEnemiesVals = [];

for (const e of enemies) {
  currentGenEnemiesVals.push({ x: e.x, y: e.y, type: e.type });
}

let currentGenRooms = structuredClone(rooms);

function regenerateMap() {
  createMapRect(0, 0, rowCount - 1, colCount - 1, "border");
  createMapRect(1, 1, rowCount - 2, colCount - 2, "wall");
  rooms.length = 0;
  createRooms(random(10, 14));
  currentGenMap = structuredClone(map);
  currentGenRooms = structuredClone(rooms);
  [p.x, p.y] = [rooms[0].mx, rooms[0].my];

  const eCount = random(50, 75);
  enemies.length = 0;
  for (let i = 0; i < eCount; i++) {
    spawnEnemy(6, {});
  }
  currentGenEnemiesVals = [];

  for (const e of enemies) {
    currentGenEnemiesVals.push({ x: e.x, y: e.y, type: e.type });
  }
}

let currentRounds = [];

for (let i = 0; i < 3; i++) {
  regenerateMap();
  currentRounds.push({ map: currentGenMap, enemyVals: currentGenEnemiesVals, rooms: currentGenRooms });
}

function aiFrame() {
  if (isTrainingAi) frameCount = !isWatchingAiLive ? 30 : 1;
  const startRealTime = Date.now();
  while (currentAiData.alive && (isWatchingAiLive || Date.now() - startRealTime < 40)) {
    let startingHealth = p.health;
    let startingMaxHealth = p.maxHealth;
    const inputData = generateInputs({ map, enemies, player: p, projectiles, dashCooldown, upgradeMods, knockbackBlastCooldown });
    const outputData = inputToOutput(inputData, currentAiData.weights);
    const [px, py] = worldToScreen(p.x, p.y);
    const moves = handleOutputs({ outputArr: outputData, px, py, screenWidth: canvas.width, screenHeight: canvas.height });
    for (const [k, v] of Object.entries(moves.keys)) {
      keys[k] = v;
    }

    const sensitivity = 0.05;
    keys.a = keys.a ? moves.moveX < 0 : moves.moveX < -sensitivity;
    keys.d = keys.d ? moves.moveX > 0 : moves.moveX > sensitivity;
    // ai was trained on inverted w and s keys so have to keep them
    keys.w = keys.w ? moves.moveY > 0 : moves.moveY > sensitivity;
    keys.s = keys.s ? moves.moveY < 0 : moves.moveY < -sensitivity;

    let nearestEnemy = { dist: Infinity, dx: Infinity, dy: Infinity };
    for (const e of enemies) {
      const dx = e.x - p.x;
      const dy = e.y - p.y;
      const d = dx * dx + dy * dy;
      if (d < nearestEnemy.dist) nearestEnemy = { dist: d, dx, dy };
    }

    if (!isUsingManualAim()) {
      // overriding ai mouse aiming
      [mouseX, mouseY] = worldToScreen(nearestEnemy.dx + p.x, nearestEnemy.dy + p.y);
    } else {
      [mouseX, mouseY] = worldToScreen(p.x + moves.mouseXOffset, p.y + moves.mouseYOffset);
    }

    if (nearestEnemy.dist < 25) {
      // 5 tiles
      currentAiData.tooCloseFrames += 1;
    }

    if (moves.mouseDown && !mouseDown) {
      lastClick = thisClick;
      thisClick = performance.now();
    }
    laserActive = false;
    mouseDown = moves.mouseDown;

    loop();

    currentAiData.damageTaken += Math.max(0, startingHealth - p.health - (startingMaxHealth - p.maxHealth));
    if ((keys.w || keys.s || keys.a || keys.d) && mouseDown) currentAiData.combatFrames += 1;

    if (currentScreen === "gameTransition") switchScreen("game", false);
    if (currentScreen === "game") currentAiData.framesAlive += 1;
    if (currentScreen === "gameOver") {
      currentAiData.alive = false;
      currentAiData.died = true;
      break;
    }
    if (currentScreen === "levelup") {
      let found = false;
      for (let i = 0; i < levelupChoices.length; i++) {
        const choice = levelupChoices[i];
        if (choice.canBuy() && p.maxHealth - choice.getCost() >= 30) {
          clickableBtns[i].clickFunction();
          found = true;
          break;
        }
      }
      if (!found) clickableBtns[3].clickFunction(); // the back to game button
    }
    if (currentAiData.framesAlive > 3600 * 2 && !isShowcasing) {
      // 2 simulated minutes
      currentAiData.alive = false;
      break;
    }
    if ((currentAiData.lastX - p.x) ** 2 + (currentAiData.lastY - p.y) ** 2 > 2) {
      currentAiData.stuckStart = currentAiData.framesAlive;
      currentAiData.lastX = p.x;
      currentAiData.lastY = p.y;
    }
    if (currentAiData.framesAlive - currentAiData.stuckStart > 450) {
      currentAiData.alive = false;
      currentAiData.diedFromStandingStill = true;
      break;
    }
    currentAiData.visitedTiles.add(Math.floor(p.y) * rowCount + Math.floor(p.x));
    if (isWatchingAiLive || frameCount === 1) break;
  }

  roundDataDiv.textContent = "Gen: " + currentGeneration + " | Num: " + currentAiNum + " | Round: " + roundCounter;

  if (currentAiData.alive) {
  } else {
    allWeights[currentAiNum].score += Math.max(
      0,
      currentAiData.damage * 4 -
        currentAiData.tooCloseFrames * 0.3 -
        currentAiData.damageTaken * 6.5 +
        currentAiData.combatFrames * 0.4 +
        currentAiData.framesAlive * 0.035 +
        p.health * 2 +
        rooms.filter((r) => r.cleared).length * 150 -
        (currentAiData.diedFromStandingStill ? 500 : 0) +
        -(currentAiData.died ? 300 : 0) +
        xp * 15 +
        (level - 1) * 200 +
        Math.sqrt((p.x - currentAiData.startX) ** 2 + (p.y - currentAiData.startY) ** 2) * 0.05 +
        currentAiData.visitedTiles.size * 4,
    );
    //console.log(allWeights[currentAiNum].score);
    if (bestEver.data.score <= allWeights[currentAiNum].score) bestEver = { data: structuredClone(allWeights[currentAiNum]) };

    currentAiNumForRounds += 0.334;
    roundCounter = (roundCounter + 1) % 3;
    currentAiNum = Math.floor(currentAiNumForRounds);
    if (currentAiNum >= generationSize) {
      currentAiNum = 0;
      currentAiNumForRounds = 0;
      currentGeneration += 1;
      roundCounter = 0;

      // for (const vals of currentGenEnemiesVals) {
      //   currentGenEnemies.push(new Enemy(vals.x, vals.y, vals.type));
      // }

      currentRounds = [{ map: currentGenMap, enemyVals: currentGenEnemiesVals, rooms: currentGenRooms }];

      for (let i = 0; i < 2; i++) {
        regenerateMap();
        currentRounds.push({ map: currentGenMap, enemyVals: currentGenEnemiesVals, rooms: currentGenRooms });
      }

      console.log("Gen", currentGeneration, "Best:", Math.round(Math.max(...allWeights.map((a) => a.score))));
      if (!isShowcasing) {
        localStorage.setItem(
          "stats",
          JSON.stringify([...JSON.parse(localStorage.getItem("stats") ?? "[]"), { generation: currentGeneration, score: Math.round(Math.max(...allWeights.map((a) => a.score))) }]),
        );
        const top = allWeights.sort((a, b) => b.score - a.score).slice(0, 6);
        allWeights = [structuredClone(top[0]), structuredClone(top[1])];
        while (allWeights.length < generationSize - 4) {
          allWeights.push({ weights: mutateWeights(top[random(0, 5, true)].weights) });
        }
        for (let i = 0; i < 4; i++) {
          allWeights.push({ weights: createWeights() });
        }
        for (let i = 0; i < allWeights.length; i++) {
          allWeights[i].score = 0;
        }
        localStorage.setItem("aiData", JSON.stringify({ generation: currentGeneration, weights: allWeights, bestEver }));
      }
    }

    p.health = 100;
    p.maxHealth = 100;
    xp = 0;
    level = 1;
    xpReq = 25;
    const currentRound = currentRounds[roundCounter];
    currentGenMap = structuredClone(currentRound.map);
    currentGenEnemiesVals = structuredClone(currentRound.enemyVals);
    currentGenRooms = structuredClone(currentRound.rooms);
    for (let i = 0; i < levelUpOptions.length; i++) {
      levelUpOptions[i].level = 0;
    }
    upgradeMods = structuredClone(originalUpgradeMods);
    rooms.length = 0;
    for (const r of structuredClone(currentGenRooms)) {
      rooms.push(r);
    }
    map.length = 0;
    for (const oldrow of structuredClone(currentGenMap)) {
      const row = [];
      for (const tile of oldrow) {
        row.push(tile);
      }
      map.push(row);
    }
    cachedBfsX = -1;
    enemies.length = 0;

    drawMinimap();

    for (const e of currentGenEnemiesVals) {
      enemies.push(new Enemy(e.x, e.y, e.type));
    }
    const lastRoomIdx = rooms.length - 1;
    spawners.length = 0;
    for (let i = 0; i < 3; i++) {
      spawners.push(new Spawner(rooms[lastRoomIdx - i]));
    }
    projectiles.length = 0;
    drops.length = 0;
    clickableBtns = [];

    [p.x, p.y] = [rooms[0].mx, rooms[0].my];

    currentAiData = {
      framesAlive: 0,
      alive: true,
      weights: allWeights[currentAiNum].weights,
      startX: p.x,
      startY: p.y,
      lastX: p.x,
      lastY: p.y,
      stuckStart: 0,
      damage: 0,
      damageTaken: 0,
      combatFrames: 0,
      diedFromStandingStill: false,
      visitedTiles: new Set(),
      died: false,
      tooCloseFrames: 0,
    };
    switchScreen("game", false);
  }
  if (isWatchingAiLive) {
    requestAnimationFrame(aiFrame);
  } else {
    setTimeout(aiFrame, 0);
  }
}

function gameWrapper() {
  loop();
  requestAnimationFrame(gameWrapper);
}

switchScreen("game");
if (isTrainingAi) {
  if (isWatchingAiLive) {
    requestAnimationFrame(aiFrame);
  } else {
    setTimeout(aiFrame, 0);
  }
} else {
  requestAnimationFrame(gameWrapper);
}
window.debug = {
  p,
  enemies,
  getTile,
  setTile,
  drops,
  projectiles,
  Enemy,
  Spawner,
  spawners,
  rooms,
};
