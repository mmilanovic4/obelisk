# The digest makes builds repeatable. Update it together with the version, which
# `docker buildx imagetools inspect node:26-alpine` shows.
FROM node:26.15.1-alpine@sha256:5f34ae846dc28d3666d2929d94301a3cf79ca946c36f467525ee869dfb171e33 AS base
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

FROM base AS build
# The postinstall script generates the Prisma client from the schema.
COPY package.json package-lock.json prisma.config.mjs ./
COPY prisma/schema.prisma prisma/
RUN --mount=type=cache,target=/root/.npm npm ci
COPY next.config.mjs postcss.config.mjs jsconfig.json ./
COPY src src
COPY public public
RUN npm run build

FROM base
ENV NODE_ENV=production \
    HOSTNAME=0.0.0.0 \
    PORT=3000
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
COPY --from=build /app/public ./public
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1:3000/api/health || exit 1
CMD ["node", "server.js"]
