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
  grass: {
    hasHitbox: false,
    breakable: false,
    name: "grass",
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

const tileTypesArr = Object.values(tileTypes);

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
      return { r: random(0, 20), g: random(0, 20), b: random(0, 20) };
    }
    case "wall": {
      // 61, 32, 4
      return { r: random(0, 20) + 51, g: random(0, 20) + 22, b: random(0, 20) + 0 };
    }
    case "grass": {
      // 64, 148, 47
      return { r: random(0, 20) + 54, g: random(0, 20) + 138, b: random(0, 20) + 37 };
    }
  }
}

class Tile {
  constructor(x, y, type = tileTypesArr[random(0, tileTypesArr.length)]) {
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
  return [(x - cameraX + cameraWidth) * tileSize, (y - cameraY + cameraHeight) * tileSize];
}

const map = [];

for (let i = 0; i < colCount; i++) {
  const arr = [];
  for (let j = 0; j < rowCount; j++) {
    arr.push(new Tile(j, i));
  }
  map.push(arr);
}

const p = new Player(rowCount / 2, colCount / 100, 100, 100, []);

let cameraX = p.x;
let cameraY = p.y;
let realCameraX = p.x;
let realCameraY = p.y;

const cameraWidth = 32;
const cameraHeight = 32;
const tileSize = 40;

function rgb(r, g, b) {
  return `rgb(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)})`;
}

function drawTile(x, y, color) {
  const [sx, sy] = worldToScreen(x, y);
  rect(sx, sy, tileSize, tileSize, rgb(color.r * 0.5, color.g * 0.5, color.b * 0.5));
  rect(sx + 3, sy + 3, tileSize - 6, tileSize - 6, rgb(color.r, color.g, color.b));
}

function draw() {
  for (const row of map) {
    for (const tile of row) {
      drawTile(tile.x, tile.y, tile.color);
    }
  }
}

function loop() {
  cameraX = Math.max(cameraWidth, Math.min(rowCount - cameraWidth, p.x));
  cameraY = Math.max(cameraHeight, Math.min(colCount - cameraHeight, p.y));
  realCameraX = cameraX + (realCameraX - cameraX) * 0.2;
  realCameraY = cameraY + (realCameraY - cameraY) * 0.2;
  draw();
  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);
