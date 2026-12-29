# Checks, tests and builds everything. If any of it fails, nothing is deployed.
FROM node:22-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY frontend/package.json frontend/
COPY backend/package.json backend/
RUN npm ci
COPY . .
RUN npm run typecheck && npm test && npm run build
RUN find frontend/dist -type f \( -name '*.js' -o -name '*.css' -o -name '*.wasm' -o -name '*.tflite' \) -exec gzip -9 -k {} +

# The one server that runs both the site and the rooms.
FROM node:22-slim
ENV NODE_ENV=production API_PORT=8080 HOST=0.0.0.0 TRUST_PROXY=1 SITE_DIR=/app/site
WORKDIR /app
COPY package.json package-lock.json ./
COPY frontend/package.json frontend/
COPY backend/package.json backend/
RUN npm ci --omit=dev -w backend
COPY --from=build /app/backend/dist backend/dist
COPY --from=build /app/frontend/dist site
USER node
EXPOSE 8080
CMD ["node", "--experimental-sqlite", "backend/dist/index.js"]
