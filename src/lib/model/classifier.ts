import type { SparseFeature } from "./features";

export interface LinearClassifier {
  dim: number;
  classes: number;
  w: Float32Array;
  b: Float32Array;
}

export interface ClassifierExample {
  features: SparseFeature[];
  label: number;
  weight: number;
}

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function softmaxFromLogits(logits: Float32Array | number[], temperature = 1): Float32Array {
  const n = logits.length;
  const out = new Float32Array(n);
  const invT = 1 / Math.max(0.05, temperature);
  let max = -Infinity;
  for (let i = 0; i < n; i += 1) {
    const v = logits[i] * invT;
    if (v > max) max = v;
  }
  let sum = 0;
  for (let i = 0; i < n; i += 1) {
    const e = Math.exp(logits[i] * invT - max);
    out[i] = e;
    sum += e;
  }
  const invSum = 1 / (sum || 1);
  for (let i = 0; i < n; i += 1) out[i] *= invSum;
  return out;
}

export function classifierLogits(model: LinearClassifier, features: SparseFeature[]): Float32Array {
  const { classes, w, b } = model;
  const logits = new Float32Array(classes);
  logits.set(b);
  for (const feature of features) {
    const offset = feature.index * classes;
    const value = feature.value;
    for (let c = 0; c < classes; c += 1) {
      logits[c] += w[offset + c] * value;
    }
  }
  return logits;
}

export function classifierProbabilities(
  model: LinearClassifier,
  features: SparseFeature[],
  temperature = 1,
): Float32Array {
  return softmaxFromLogits(classifierLogits(model, features), temperature);
}

export interface TrainClassifierOptions {
  classes: number;
  dim: number;
  epochs: number;
  learningRate?: number;
  l2?: number;
  seed?: number;
  onEpoch?: (epoch: number, loss: number) => void;
}

export interface TrainedClassifier {
  model: LinearClassifier;
  epochs: number;
  finalLoss: number;
  lossHistory: number[];
}

export function trainLinearSoftmax(
  examples: ClassifierExample[],
  options: TrainClassifierOptions,
): TrainedClassifier {
  const { classes, dim } = options;
  const epochs = Math.max(1, options.epochs);
  const lr = options.learningRate ?? 0.35;
  const l2 = options.l2 ?? 2e-5;
  const rand = mulberry32(options.seed ?? 1337);
  const w = new Float32Array(dim * classes);
  const b = new Float32Array(classes);
  const accW = new Float32Array(dim * classes);
  const accB = new Float32Array(classes);
  const eps = 1e-6;
  const logits = new Float32Array(classes);
  const probs = new Float32Array(classes);
  const order = examples.map((_, index) => index);
  const lossHistory: number[] = [];

  for (let epoch = 0; epoch < epochs; epoch += 1) {
    // Fisher-Yates shuffle with deterministic PRNG.
    for (let i = order.length - 1; i > 0; i -= 1) {
      const j = Math.floor(rand() * (i + 1));
      const tmp = order[i];
      order[i] = order[j];
      order[j] = tmp;
    }
    const epochLr = lr / (1 + epoch * 0.03);
    let epochLoss = 0;
    for (const orderIndex of order) {
      const example = examples[orderIndex];
      logits.set(b);
      for (const feature of example.features) {
        const offset = feature.index * classes;
        const value = feature.value;
        for (let c = 0; c < classes; c += 1) logits[c] += w[offset + c] * value;
      }
      let max = -Infinity;
      for (let c = 0; c < classes; c += 1) if (logits[c] > max) max = logits[c];
      let sum = 0;
      for (let c = 0; c < classes; c += 1) {
        probs[c] = Math.exp(logits[c] - max);
        sum += probs[c];
      }
      const invSum = 1 / (sum || 1);
      for (let c = 0; c < classes; c += 1) probs[c] *= invSum;
      const targetProb = Math.max(probs[example.label], 1e-9);
      epochLoss += -Math.log(targetProb) * example.weight;

      const weight = example.weight;
      for (let c = 0; c < classes; c += 1) {
        const diff = (probs[c] - (c === example.label ? 1 : 0)) * weight;
        const g = diff + l2 * b[c];
        accB[c] += diff * diff;
        b[c] -= (epochLr * g) / Math.sqrt(accB[c] + eps);
      }
      for (const feature of example.features) {
        const offset = feature.index * classes;
        const value = feature.value;
        for (let c = 0; c < classes; c += 1) {
          const diff = (probs[c] - (c === example.label ? 1 : 0)) * weight * value;
          const g = diff + l2 * w[offset + c];
          const idx = offset + c;
          accW[idx] += diff * diff;
          w[idx] -= (epochLr * g) / Math.sqrt(accW[idx] + eps);
        }
      }
    }
    const avgLoss = epochLoss / Math.max(1, examples.reduce((sum, ex) => sum + ex.weight, 0));
    lossHistory.push(avgLoss);
    options.onEpoch?.(epoch + 1, avgLoss);
  }

  return {
    model: { dim, classes, w, b },
    epochs,
    finalLoss: lossHistory[lossHistory.length - 1] ?? 0,
    lossHistory,
  };
}
