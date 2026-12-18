# Build from the repository root, so that shared/ is included:
#   docker build -f api/Dockerfile .
FROM node:22-alpine AS build
WORKDIR /app/api
COPY api/package*.json ./
RUN npm ci
COPY shared ../shared
COPY api .
RUN npm run build && npm prune --omit=dev

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app/api/package.json ./
COPY --from=build /app/api/node_modules ./node_modules
COPY --from=build /app/api/dist ./dist
COPY --from=build /app/api/db ./db
USER node
EXPOSE 3000
CMD ["node", "dist/api/src/main.js"]
