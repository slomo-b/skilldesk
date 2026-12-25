# syntax=docker/dockerfile:1.7
# SkillDesk — production image (Next.js standalone + migration runner + embeddings)
FROM node:22-bookworm-slim AS base
WORKDIR /app

FROM base AS deps
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

FROM base AS builder
ENV NEXT_TELEMETRY_DISABLED=1
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# Keep only the Linux x64 CPU ONNX runtime: drops ~500 MB of CUDA and
# other-platform binaries from the final standalone image.
RUN rm -rf node_modules/onnxruntime-node/bin/napi-v6/darwin \
      node_modules/onnxruntime-node/bin/napi-v6/win32 \
      node_modules/onnxruntime-node/bin/napi-v6/linux/arm64 \
 && rm -f node_modules/onnxruntime-node/bin/napi-v6/linux/x64/libonnxruntime_providers_*.so
# Bake the quantized multilingual embedding model into the image for offline,
# low-latency runtime fallback.
RUN node scripts/fetch-embedding-model.mjs
RUN npm run build

FROM base AS runner
# Debian slim lacks curl/wget, which Coolify's container healthcheck expects.
RUN apt-get update \
 && apt-get install -y --no-install-recommends curl ca-certificates \
 && rm -rf /var/lib/apt/lists/*
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0 \
    EMBEDDING_CACHE_DIR=/app/models/huggingface \
    EMBEDDING_FALLBACK=true \
    EMBEDDING_THREADS=2

COPY --from=builder --chown=node:node /app/public ./public
COPY --from=builder --chown=node:node /app/.next/standalone ./
COPY --from=builder --chown=node:node /app/.next/static ./.next/static
COPY --from=builder --chown=node:node /app/content ./content
COPY --from=builder --chown=node:node /app/catalog ./catalog
COPY --from=builder --chown=node:node /app/drizzle ./drizzle
COPY --from=builder --chown=node:node /app/models ./models
# The ONNX runtime is loaded dynamically by transformers.js; copy the pruned
# Linux x64 package explicitly so standalone tracing does not drop it.
COPY --from=builder --chown=node:node /app/node_modules/onnxruntime-node ./node_modules/onnxruntime-node
COPY --from=builder --chown=node:node /app/node_modules/onnxruntime-common ./node_modules/onnxruntime-common
COPY --from=builder --chown=node:node /app/scripts/migrate.mjs ./scripts/migrate.mjs
COPY --from=builder --chown=node:node /app/scripts/server.mjs ./scripts/server.mjs

USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

# Run idempotent migrations (advisory-lock protected) before starting the server.
# This makes first deploys and updates self-contained in Coolify and plain Docker.
CMD ["sh", "-c", "node scripts/migrate.mjs && exec node scripts/server.mjs"]
