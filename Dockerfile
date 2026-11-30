# LAX Labs standard: Node.js 20. Official Apify MCP templates may ship a newer
# Node image; keep this at 20 unless the whole lab standard is bumped.
FROM apify/actor-node:20 AS builder

COPY --chown=myuser:myuser package*.json ./

RUN if [ -f package-lock.json ]; then npm ci --include=dev --audit=false; else npm install --include=dev --audit=false; fi

COPY --chown=myuser:myuser . ./

RUN npm run build

FROM apify/actor-node:20

COPY --chown=myuser:myuser package*.json ./

RUN npm --quiet set progress=false \
 && if [ -f package-lock.json ]; then npm ci --omit=dev --omit=optional; else npm install --omit=dev --omit=optional; fi \
 && echo "Installed NPM packages:" \
 && (npm list --omit=dev --all || true) \
 && echo "Node.js version:" \
 && node --version \
 && echo "NPM version:" \
 && npm --version \
 && rm -r ~/.npm

COPY --from=builder --chown=myuser:myuser /usr/src/app/dist ./dist

COPY --chown=myuser:myuser . ./

CMD ["node", "dist/main.js"]
