const map = [20, 14, 7];

function inputToOutput(inputs = [], weights = [], neuronMap = map) {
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

function createWeights(nueronMap = map) {}
