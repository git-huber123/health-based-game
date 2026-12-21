function rect(sx, sy, w, h, col = "rgba(0, 0, 0, 0)", swidth = 0, scol = "black") {
  // wrote it partially on my own!
  ctx.beginPath();
  ctx.rect(sx, sy, w, h);
  ctx.fillStyle = col;
  ctx.fill();
  if (swidth < 1) return;
  ctx.lineWidth = swidth;
  ctx.strokeStyle = scol;
  ctx.stroke();
}

function circle(x, y, radius, color = "rgb(255, 255, 255)", swidth = 0, scol = "black") {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);

  if (color) {
    ctx.fillStyle = color;
    ctx.fill();
  }

  if (swidth < 1) return;
  ctx.lineWidth = swidth;
  ctx.strokeStyle = scol;
  ctx.stroke();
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

const canvas = get("canvas");
const ctx = canvas.getContext("2d");

const rowCount = 100;
const colCount = 100;

canvas.width = 1280;
canvas.height = 720;

const width = canvas.width;
const height = canvas.height;

const tileTypes = {
  background: {
    hasHitbox: false,
    breakable: false,
    name: "background",
  },
  border: {
    hasHitbox: true,
    breakable: false,
    name: "border",
  },
  wall: {
    hasHitbox: true,
    breakable: true,
    name: "wall",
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
      const minDim = 0.2;
      const maxDim = 0.5;
      const d = r(minDim, maxDim);
      return {
        r: 219 * d,
        g: 76 * d,
        b: 224 * d,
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

function setTile(x, y, tile) {
  if (inBounds(x, y)) map[y][x] = tile;
}

function worldToScreen(x, y) {
  return [(x - realCameraX + cameraWidth / 2) * tileSize, (y - realCameraY + cameraHeight / 2) * tileSize];
}

const map = [];

for (let i = 0; i < colCount; i++) {
  const arr = [];
  for (let j = 0; j < rowCount; j++) {
    arr.push(new Tile(j, i, tileTypes.background));
  }
  map.push(arr);
}

function createMapRect(sx, sy, ex, ey, tileType) {
  for (let x = sx; x <= ex; x++) {
    for (let y = sy; y <= ey; y++) {
      setTile(x, y, new Tile(x, y, tileTypes[tileType]));
    }
  }
}

createMapRect(0, 0, rowCount, colCount, "border");
createMapRect(1, 1, rowCount - 2, colCount - 2, "background");

const p = new Player(rowCount / 2, colCount / 2, 100, 100, []);
const speed = 0.15;

let cameraX = p.x;
let cameraY = p.y;
let realCameraX = p.x;
let realCameraY = p.y;

const tileSize = 40;
const cameraWidth = canvas.width / tileSize;
const cameraHeight = canvas.height / tileSize;

function cap(val, { min = -Infinity, max = Infinity }) {
  [min, max] = [Math.min(min, max), Math.max(min, max)];
  return Math.min(max, Math.max(min, val));
}

function rgb(r, g, b) {
  r = cap(r, { min: 0, max: 255 });
  g = cap(g, { min: 0, max: 255 });
  b = cap(b, { min: 0, max: 255 });
  return `rgb(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)})`;
}

function rgba(r, g, b, a) {
  return `rgba(${r}, ${g}, ${b}, ${a})`;
}

const keys = {};

document.addEventListener("keydown", (e) => {
  keys[e.code.toLowerCase().replace("key", "")] = true;
  activeMovement = "keyboard";
});

document.addEventListener("keyup", (e) => {
  keys[e.code.toLowerCase().replace("key", "")] = false;
});

function checkCollisions(x, y, radius) {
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
      if (dx * dx + dy * dy < radius * radius) return true;
    }
  }
  return false;
}

const motionBlurFrames = [];
const motionBlurCount = 35; // how many frames

let mouse = 0; // 0 degrees
let mouseX = 0;
let mouseY = 0;

function degToRad(deg) {
  return deg * (Math.PI / 180);
}

function radToDeg(rad) {
  return (rad * 180) / Math.PI;
}

let activeMovement = "keyboard";

document.addEventListener("mousemove", (e) => {
  activeMovement = "mouse";
  // actually wrote this myself, used AI to fact check it & for the scaling math
  const rect = canvas.getBoundingClientRect();
  mouseX = (e.clientX - rect.left) * (canvas.width / rect.width);
  mouseY = (e.clientY - rect.top) * (canvas.height / rect.height);
});

function move() {
  const oldx = p.x;
  const oldy = p.y;
  if (activeMovement === "keyboard" && false) {
    // deactivated because mouse is just better in this case
    const moves = [
      { key: () => keys.w, move: { x: 0, y: -1 } },
      { key: () => keys.s, move: { x: 0, y: 1 } },
      { key: () => keys.a, move: { x: -1, y: 0 } },
      { key: () => keys.d, move: { x: 1, y: 0 } },
    ];
    for (const set of moves) {
      if (set.key()) {
        const stepSize = 0.02;
        for (let m = 0; m < speed; m += stepSize) {
          if (!checkCollisions(p.x + stepSize * set.move.x, p.y + stepSize * set.move.y, 0.5)) {
            p.x += stepSize * set.move.x;
            p.y += stepSize * set.move.y;
          }
        }
      }
    }
  } else if (activeMovement === "mouse") {
    const [px, py] = worldToScreen(p.x, p.y);
    const dx = mouseX - px;
    const dy = mouseY - py;

    // ai for this syntax
    mouse = radToDeg(Math.atan2(dy, dx));

    // used ai to check cos vs sin
    const mx = Math.cos(degToRad(mouse));
    const my = Math.sin(degToRad(mouse));

    const stepSize = 0.02;
    for (let m = 0; m < speed; m += stepSize) {
      if (!checkCollisions(p.x + stepSize * mx, p.y, 0.5)) {
        p.x += stepSize * mx;
      }
      if (!checkCollisions(p.x, p.y + stepSize * my, 0.5)) {
        p.y += stepSize * my;
      }
    }
  }

  motionBlurFrames.unshift({ x: oldx, y: oldy });
  if (motionBlurFrames.length > motionBlurCount) {
    motionBlurFrames.pop();
  }
}

function drawTile(x, y, color) {
  const [sx, sy] = worldToScreen(x, y);
  rect(sx, sy, tileSize, tileSize, rgb(color.r * 0.5, color.g * 0.5, color.b * 0.5));
  rect(sx + 3, sy + 3, tileSize - 6, tileSize - 6, rgb(color.r, color.g, color.b));
  rect(sx, sy, tileSize - 6, tileSize - 6, rgb(color.r * 1.2, color.g * 1.2, color.b * 1.2));
}

function draw() {
  for (const row of map) {
    for (const tile of row) {
      drawTile(tile.x, tile.y, tile.color);
    }
  }
  const [px, py] = worldToScreen(p.x, p.y);

  for (let i = motionBlurFrames.length - 1; i >= 0; i--) {
    const frame = motionBlurFrames[i];
    console.log(motionBlurFrames, motionBlurFrames[i], i);
    const effect = (motionBlurFrames.length - i + motionBlurCount) / (motionBlurFrames.length + motionBlurCount);
    const [fx, fy] = worldToScreen(frame.x, frame.y);
    circle(fx, fy, (tileSize / 2) * effect, rgba(194 * effect, 16 * effect, 16 * effect, 1 * effect));
  }
  circle(px, py, tileSize / 2, rgba(194, 16, 16, 1), 3, rgba(0, 0, 0, 0.5));
}

function loop() {
  cameraX = Math.max(cameraWidth / 2, Math.min(rowCount - cameraWidth / 2, p.x));
  cameraY = Math.max(cameraHeight / 2, Math.min(colCount - cameraHeight / 2, p.y));
  realCameraX = cameraX + (realCameraX - cameraX) * 0.2;
  realCameraY = cameraY + (realCameraY - cameraY) * 0.2;

  move();
  draw();

  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);
