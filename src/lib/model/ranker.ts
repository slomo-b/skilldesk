import { mulberry32 } from "./classifier";
import type { RankerWeights } from "./types";

export interface RankerSample {
  /** One feature vector per candidate skill. */
  candidates: number[][];
  trueIndex: number;
  /** Candidate indices that count as correct (includes duplicate-name aliases). */
  positiveIndices?: number[];
  weight: number;
}

export function positiveIndicesOf(sample: RankerSample): number[] {
  if (sample.positiveIndices && sample.positiveIndices.length > 0) return sample.positiveIndices;
  return [sample.trueIndex];
}

export function createRanker(inputs: number, hidden: number, seed = 42): RankerWeights {
  const rand = mulberry32(seed);
  const scale1 = Math.sqrt(1 / inputs);
  const scale2 = Math.sqrt(1 / hidden);
  const w1 = new Array<number>(inputs * hidden);
  for (let i = 0; i < w1.length; i += 1) w1[i] = (rand() * 2 - 1) * scale1;
  const b1 = new Array<number>(hidden).fill(0);
  const w2 = new Array<number>(hidden);
  for (let i = 0; i < hidden; i += 1) w2[i] = (rand() * 2 - 1) * scale2;
  return { inputs, hidden, w1, b1, w2, b2: 0 };
}

function hiddenLayer(model: RankerWeights, x: number[]): number[] {
  const h = new Array<number>(model.hidden);
  for (let j = 0; j < model.hidden; j += 1) {
    let sum = model.b1[j];
    const offset = j * model.inputs;
    for (let i = 0; i < model.inputs; i += 1) sum += model.w1[offset + i] * x[i];
    h[j] = Math.tanh(sum);
  }
  return h;
}

export function rankerLogit(model: RankerWeights, x: number[]): number {
  const h = hiddenLayer(model, x);
  let z = model.b2;
  for (let j = 0; j < model.hidden; j += 1) z += model.w2[j] * h[j];
  return z;
}

export function rankerLogits(model: RankerWeights, candidates: number[][]): number[] {
  return candidates.map((x) => rankerLogit(model, x));
}

function softmax(zs: number[]): number[] {
  let max = -Infinity;
  for (const z of zs) if (z > max) max = z;
  const exps = zs.map((z) => Math.exp(z - max));
  const sum = exps.reduce((a, b) => a + b, 0) || 1;
  return exps.map((e) => e / sum);
}

export interface TrainRankerOptions {
  inputs: number;
  hidden: number;
  epochs?: number;
  learningRate?: number;
  l2?: number;
  seed?: number;
  onEpoch?: (epoch: number, loss: number, accuracy: number) => void;
}

export interface TrainedRanker {
  model: RankerWeights;
  epochs: number;
  finalLoss: number;
  finalAccuracy: number;
  lossHistory: number[];
}

/**
 * Trains the listwise re-ranker: for every training task, all candidates are
 * scored jointly with a softmax and the true skill's log-probability is
 * maximised. One tiny shared MLP (12 -> 16 -> 1) scores every candidate.
 */
export function trainRanker(samples: RankerSample[], options: TrainRankerOptions): TrainedRanker {
  const model = createRanker(options.inputs, options.hidden, options.seed ?? 42);
  const epochs = Math.max(1, options.epochs ?? 90);
  const baseLr = options.learningRate ?? 0.02;
  const l2 = options.l2 ?? 1e-4;
  const nW1 = model.w1.length;
  const nW2 = model.w2.length;
  const mW1 = new Float64Array(nW1);
  const vW1 = new Float64Array(nW1);
  const mB1 = new Float64Array(model.hidden);
  const vB1 = new Float64Array(model.hidden);
  const mW2 = new Float64Array(nW2);
  const vW2 = new Float64Array(nW2);
  const lossHistory: number[] = [];
  let finalLoss = 0;
  let finalAccuracy = 0;
  const totalWeight = samples.reduce((sum, s) => sum + s.weight, 0) || 1;
  const beta1 = 0.9;
  const beta2 = 0.999;
  const eps = 1e-8;

  for (let epoch = 1; epoch <= epochs; epoch += 1) {
    const gW1 = new Float64Array(nW1);
    const gB1 = new Float64Array(model.hidden);
    const gW2 = new Float64Array(nW2);
    let gB2 = 0;
    let epochLoss = 0;
    let correct = 0;

    for (const sample of samples) {
      const hidden: number[][] = [];
      const zs: number[] = [];
      for (const x of sample.candidates) {
        const h = hiddenLayer(model, x);
        hidden.push(h);
        let z = model.b2;
        for (let j = 0; j < model.hidden; j += 1) z += model.w2[j] * h[j];
        zs.push(z);
      }
      const probs = softmax(zs);
      const positives = positiveIndicesOf(sample);
      const positiveSet = new Set(positives);
      const positiveMass = Math.max(1e-12, positives.reduce((sum, index) => sum + (probs[index] ?? 0), 0));
      epochLoss += -Math.log(positiveMass) * sample.weight;
      let best = 0;
      for (let i = 1; i < zs.length; i += 1) if (zs[i] > zs[best]) best = i;
      if (positiveSet.has(best)) correct += 1;
      const targetPerPositive = 1 / positives.length;

      for (let i = 0; i < sample.candidates.length; i += 1) {
        const target = positiveSet.has(i) ? targetPerPositive : 0;
        const dz = (probs[i] - target) * sample.weight;
        if (dz === 0) continue;
        const h = hidden[i];
        const x = sample.candidates[i];
        gB2 += dz;
        for (let j = 0; j < model.hidden; j += 1) {
          gW2[j] += dz * h[j];
          const dh = dz * model.w2[j] * (1 - h[j] * h[j]);
          gB1[j] += dh;
          const offset = j * model.inputs;
          for (let k = 0; k < model.inputs; k += 1) gW1[offset + k] += dh * x[k];
        }
      }
    }

    const lr = baseLr * (1 / Math.sqrt(1 + epoch * 0.01));
    const b1Corr = 1 - Math.pow(beta1, epoch);
    const b2Corr = 1 - Math.pow(beta2, epoch);
    for (let i = 0; i < nW1; i += 1) {
      const g = gW1[i] / totalWeight + l2 * model.w1[i];
      mW1[i] = beta1 * mW1[i] + (1 - beta1) * g;
      vW1[i] = beta2 * vW1[i] + (1 - beta2) * g * g;
      model.w1[i] -= (lr * (mW1[i] / b1Corr)) / (Math.sqrt(vW1[i] / b2Corr) + eps);
    }
    for (let j = 0; j < model.hidden; j += 1) {
      const g = gB1[j] / totalWeight;
      mB1[j] = beta1 * mB1[j] + (1 - beta1) * g;
      vB1[j] = beta2 * vB1[j] + (1 - beta2) * g * g;
      model.b1[j] -= (lr * (mB1[j] / b1Corr)) / (Math.sqrt(vB1[j] / b2Corr) + eps);
    }
    for (let j = 0; j < nW2; j += 1) {
      const g = gW2[j] / totalWeight + l2 * model.w2[j];
      mW2[j] = beta1 * mW2[j] + (1 - beta1) * g;
      vW2[j] = beta2 * vW2[j] + (1 - beta2) * g * g;
      model.w2[j] -= (lr * (mW2[j] / b1Corr)) / (Math.sqrt(vW2[j] / b2Corr) + eps);
    }
    const g = gB2 / totalWeight;
    model.b2 -= lr * g;

    finalLoss = epochLoss / totalWeight;
    finalAccuracy = correct / Math.max(1, samples.length);
    lossHistory.push(finalLoss);
    options.onEpoch?.(epoch, finalLoss, finalAccuracy);
  }

  return { model, epochs, finalLoss, finalAccuracy, lossHistory };
}
