#!/usr/bin/env node
/**
 * Downloads the quantized ONNX embedding model into a local, offline-ready
 * cache directory. Called during Docker builds so production containers never
 * fetch model files at runtime.
 */
import { existsSync } from "node:fs";
import path from "node:path";
import { env, pipeline } from "@huggingface/transformers";

const modelId = (process.env.EMBEDDING_MODEL ?? "Xenova/multilingual-e5-small").trim();
const cacheDir = path.resolve(process.env.EMBEDDING_CACHE_DIR ?? "models/huggingface");
env.cacheDir = cacheDir;
env.allowRemoteModels = true;
env.allowLocalModels = true;

console.log(`Fetching embedding model ${modelId} into ${cacheDir} ...`);
const extractor = await pipeline("feature-extraction", modelId, { dtype: "q8" });
const output = await extractor(["query: warm up embedding model"], { pooling: "mean", normalize: true });
console.log(`Embedding model ready: ${output.dims?.[output.dims.length - 1] ?? "?"} dims, cache ${existsSync(cacheDir) ? "present" : "missing"}.`);
if (typeof extractor.dispose === "function") await extractor.dispose();
