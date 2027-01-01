const manualAim = false;
const defaultNeuronMap = [21, 14, manualAim ? 7 : 5];

export function inputToOutput(inputs = [], weights = [], neuronMap = defaultNeuronMap) {
  // inputs are the input numbers, weights are the things that I'll tweak, and neuronMap just holds how many inputs, middle nodes, and outputs there are
  if (inputs.length !== neuronMap[0]) return;
  const nums = [inputs];

  for (let i = 0; i < neuronMap.length - 1; i++) {
    let numsArr = [];
    for (let n = 0; n < neuronMap[i + 1]; n++) {
      let sum = 0;
      for (let p = 0; p < neuronMap[i]; p++) {
        // now we have the neuron that we're getting the info from (p), and the neuron the info is going to (n)
        let infoNum = nums[i][p]; // nums[i] is the list of numbers calculated for that input, and then [p] is the input from this specific neuron
        infoNum *= weights[i][n][p]; // weights is structured as weights arr > layers (input > 1st hidden), (1st hidden > output), etc > output neuron (e.g. neuron 3 in the middle layer) > input neuron
        sum += infoNum;
      }
      sum = Math.tanh(sum); // compress it into a number between -1 and 1
      numsArr.push(sum);
    }
    nums.push(numsArr);
  }

  return nums[nums.length - 1]; // last set is the output
}

export function createWeights(nmap = defaultNeuronMap) {
  // [20, 14, 7]
  const weights = [];
  // structure is [layer][output neuron][input neuron]
  for (let l = 0; l < nmap.length - 1; l++) {
    // this is a layer
    const layer = [];
    for (let o = 0; o < nmap[l + 1]; o++) {
      const outputNeuron = [];
      for (let i = 0; i < nmap[l]; i++) {
        outputNeuron.push(Math.random() * 2 - 1); // between -1 and 1
      }
      layer.push(outputNeuron);
    }
    weights.push(layer);
  }
  return weights;
}

export function mutateWeights(weights, rate = 0.15, maxAmount = 0.35) {
  let mutated = [];
  for (const layer of weights) {
    let newLayer = [];
    for (const outputNeuron of layer) {
      let newNeuron = [];
      for (let inputNeuron of outputNeuron) {
        inputNeuron *= 0.99;
        if (Math.random() < rate) inputNeuron = Math.max(-3, Math.min(3, inputNeuron + (Math.random() * maxAmount * 2 - maxAmount)));
        newNeuron.push(inputNeuron);
      }
      newLayer.push(newNeuron);
    }
    mutated.push(newLayer);
  }
  return mutated;
}

export function scanMap(map, enemies, px, py) {
  const freq = 12; // 12 scans, out of 360 deg
  const anglePer = (Math.PI * 2) / freq;
  const rawScans = [];
  const stepDist = 18;
  for (let i = 0; i < freq; i++) {
    const angle = anglePer * i;
    const ux = Math.cos(angle);
    const uy = Math.sin(angle);
    let num = 0;
    for (let step = 0.5; step <= stepDist; step += 0.5) {
      const dx = step * ux;
      const dy = step * uy;
      const x = px + dx;
      const y = py + dy;
      let found = false;
      if (map?.[Math.floor(y)]?.[Math.floor(x)]?.hasHitbox ?? true) {
        num = -(1 - step / stepDist);
        break;
      }
      for (const e of enemies) {
        const distX = e.x - x;
        const distY = e.y - y;
        const dist = distX * distX + distY * distY;
        if (dist <= 0.64) {
          // assuming radius is 0.8 so it doesn't slip through small gaps and miss enemies by a bit
          // enemy radius
          num = 1 - step / stepDist;
          found = true;
          break;
        }
      }
      if (found) break;
    }
    rawScans.push(num);
  }

  return rawScans;
}

export function isUsingManualAim() {
  return manualAim;
}

export function generateInputs({ map, enemies, player, projectiles, dashCooldown, upgradeMods, knockbackBlastCooldown }) {
  // slots 1 - 12: scanning the map
  // slot 13 & 14: closest enemy
  // slot 15: bomber alert
  // slot 16 & 17: nearest enemy bullet
  // slot 18: health ratio (health / maxHealth)
  // slot 19: ability ready (if the dash cooldown is less than 0)
  // slot 20: knockback blast cooldown
  // slot 21: "bias node", apparently necessary
  const inputs = [];
  inputs.push(...scanMap(map, enemies, player.x, player.y));
  let bomberIsFlashing = false;
  let nearestEnemy = { dist: Infinity, dx: Infinity, dy: Infinity };
  for (const e of enemies) {
    if (e.type === "bomber" && e.flashing) bomberIsFlashing = true;
    const dx = e.x - player.x;
    const dy = e.y - player.y;
    const d = dx * dx + dy * dy;
    if (d < nearestEnemy.dist) nearestEnemy = { dist: d, dx, dy };
  }

  // 13 & 14
  if (nearestEnemy.dist === Infinity) {
    inputs.push(0, 0);
  } else {
    const dist = Math.sqrt(nearestEnemy.dist);
    inputs.push(nearestEnemy.dx / dist, nearestEnemy.dy / dist);
  }

  inputs.push(bomberIsFlashing ? 1 : 0); // 15

  let closestProj = { dist: Infinity, dx: Infinity, dy: Infinity };
  for (const p of projectiles) {
    if (p.owner !== "enemy") continue;
    const dx = p.x - player.x;
    const dy = p.y - player.y;
    const dist = dx * dx + dy * dy;
    if (dist < closestProj.dist) closestProj = { dist, dx, dy };
  }

  // 16 & 17
  if (closestProj.dist === Infinity) {
    inputs.push(0, 0);
  } else {
    inputs.push(closestProj.dx / 15, closestProj.dy / 15);
  }

  const hp = player.health / player.maxHealth;
  inputs.push(hp < 0.3 ? -1 : hp * 2 - 1); // 18

  inputs.push(dashCooldown < 0 ? 1 : 0); // 19

  //inputs.push(upgradeMods.knockbackBlast > 0 && knockbackBlastCooldown < 0 ? 1 : 0);
  inputs.push(nearestEnemy.dist < 25 ? 1 : 0); // 25 is 5 tiles

  inputs.push(1); // bias node

  for (let i = 0; i < inputs.length; i++) {
    inputs[i] = Math.min(1, Math.max(-1, inputs[i]));
  }

  return inputs;
}

export function handleOutputs({ outputArr, px, py, screenWidth, screenHeight }) {
  // idx 0: move x
  // idx 1: move y
  // idx 2: shoot (mouseDown)
  // idx 3: dash
  // idx 4: knockback blast
  const output = { keys: {} };
  // output.keys.a = outputArr[0] < -0.3; // -0.3 to 0.3 is deadzone, -0.3 to -1 is move left
  // output.keys.d = outputArr[0] > 0.3; // same as above, but move right now

  // output.keys.w = outputArr[1] > 0.3; // deadzone same thing
  // output.keys.s = outputArr[1] < -0.3;

  output.moveX = outputArr[0];
  output.moveY = outputArr[1];

  // output.mouseX = (screenHeight / 2) * outputArr[2] + px;
  // output.mouseY = (screenHeight / 2) * outputArr[3] + py;

  output.mouseDown = outputArr[2] > 0; // shoot if more than 0, if less than 0 then don't shoot
  // in script.js thisClick and lastClick will also have to be updated

  output.keys.space = outputArr[3] > 0; // dash
  output.keys.e = outputArr[4] > 0; // knockback blast

  if (manualAim) {
    output.mouseXOffset = outputArr[5] * 10;
    output.mouseYOffset = outputArr[6] * 10;
  }

  return output;
}

// deprecated function, I don't think it'll get used since this stuff has to be done in the main script loop
// export function runGeneration(allWeights) {
//   const data = [];
//   const count = 30;
//   for (let i = 0; i < count; i++) {
//     data.push({ score: runAi(allWeights[i]), weights: allWeights[i] }); // returns the fitness score
//   }
//   data.sort((a, b) => b.score - a.score);

//   const newData = [data[0].weights, data[1].weights];
//   const mutatersRaw = data.splice(2, count / 2 + 1); // splice till 1/2 of the remaining
//   const mutaters = [];
//   for (const item of mutatersRaw) {
//     mutaters.push(item.weights);
//   }
//   for (let i = 0; i < count / 2 + 1; i++) {
//     newData.push(mutateWeights(mutaters[i]), mutateWeights(mutaters[i]));
//   }
//   // so now a generation with the top 2, then next 14 mutated twice
//   return newData;
// }
