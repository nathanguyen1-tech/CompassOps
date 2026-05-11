# CompassOps — image self-host (Next.js 16 + SQLite/Prisma 7).
FROM node:22-slim AS base
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
# openssl cho Prisma; build tools nếu cần biên dịch better-sqlite3 (native).
RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl ca-certificates python3 make g++ \
  && rm -rf /var/lib/apt/lists/*

# Cài deps (schema + prisma.config.ts cần có trước để postinstall `prisma generate` chạy được).
COPY package.json package-lock.json prisma.config.ts ./
COPY prisma ./prisma
RUN npm ci

# Mã nguồn + build.
COPY . .
RUN npm run build

ENV NODE_ENV=production
ENV PORT=3000
ENV HOSTNAME=0.0.0.0
EXPOSE 3000

# Áp dụng migration rồi chạy server. DATABASE_URL truyền qua env (xem docker-compose.yml).
CMD ["sh", "-c", "npx prisma migrate deploy && npm run start -- -H 0.0.0.0 -p ${PORT}"]
