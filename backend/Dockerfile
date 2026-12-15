# --- build: compile TypeScript (also used by the integration-tests service, since it has dev deps) ---
FROM node:22-alpine AS build
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY tsconfig.json tsconfig.build.json jest.config.js jest.integration.config.js ./
COPY src ./src
COPY tests ./tests
RUN npm run build

# --- runtime: production deps + compiled output only ---
FROM node:22-alpine AS runtime
ENV NODE_ENV=production
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY --from=build /app/dist ./dist

USER node
EXPOSE 3000
CMD ["node", "dist/index.js"]
