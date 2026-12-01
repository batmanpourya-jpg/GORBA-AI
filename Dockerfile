# GORBA AI — production container (Node + ffmpeg + SQLite, zero API keys)
FROM oven/bun:1-debian

# ffmpeg powers the local cinematic video engine — required
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg curl \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# deps first (cached layer)
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile

# source
COPY . .

# prisma client + database paths (SQLite file inside the container)
RUN bunx prisma generate
ENV DATABASE_URL=file:/app/db/custom.db
RUN mkdir -p db/media

# build the standalone Next.js output
RUN bun run build

ENV NODE_ENV=production \
    PORT=3000 \
    HOSTNAME=0.0.0.0

EXPOSE 3000
CMD ["bun", ".next/standalone/server.js"]
