FROM node:25-alpine AS build
WORKDIR /repo
RUN npm install --global pnpm@11.21.0
COPY . .
RUN pnpm install --frozen-lockfile --filter "@asset-lens/api..." --filter asset-lens
RUN pnpm --filter "@asset-lens/api..." run build
# Install again with only what is needed to run.
RUN rm -rf node_modules apps/*/node_modules packages/*/node_modules apps/web \
  && CI=true pnpm install --prod --frozen-lockfile --filter "@asset-lens/api..."

FROM node:25-alpine
WORKDIR /repo/apps/api
ENV NODE_ENV=production HOST=0.0.0.0
COPY --from=build --chown=node:node /repo/node_modules /repo/node_modules
COPY --from=build --chown=node:node /repo/packages /repo/packages
COPY --from=build --chown=node:node /repo/apps/api /repo/apps/api
USER node
EXPOSE 3001
CMD ["node", "dist/main.js"]
