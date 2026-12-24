FROM node:22-bookworm-slim

# Chromium renders the PDFs. The font packages are free, metric-compatible stand-ins for the
# Windows fonts the print templates use (Calibri, Cambria, Arial, Times New Roman, Century Gothic).
RUN apt-get update \
  && apt-get install -y --no-install-recommends \
    chromium \
    openssl \
    sqlite3 \
    fontconfig \
    fonts-liberation2 \
    fonts-crosextra-carlito \
    fonts-crosextra-caladea \
    fonts-dejavu-core \
    fonts-urw-base35 \
  && rm -rf /var/lib/apt/lists/*

COPY docker/fonts.conf /etc/fonts/local.conf
# Optional: put licensed copies of the original .ttf/.otf fonts in ./fonts for an exact match.
COPY fonts/ /usr/share/fonts/truetype/ojt/
RUN fc-cache -f

WORKDIR /app

COPY package.json package-lock.json ./
COPY prisma ./prisma
RUN npm ci

COPY . .
# The build gets a throwaway database in case any page is prerendered with a query.
RUN npx prisma generate \
  && DATABASE_URL=file:/tmp/build.db npx prisma db push --skip-generate \
  && DATABASE_URL=file:/tmp/build.db npm run build \
  && rm -f /tmp/build.db

RUN mkdir -p /data/storage && chown -R node:node /data /app
COPY docker/entrypoint.sh /usr/local/bin/entrypoint.sh
# Strip Windows line endings in case the project was copied from a Windows machine.
RUN sed -i 's/\r$//' /usr/local/bin/entrypoint.sh && chmod +x /usr/local/bin/entrypoint.sh

ENV NODE_ENV=production \
    PORT=3000 \
    DATABASE_URL=file:/data/ojt.db \
    STORAGE_DIR=/data/storage \
    BROWSER_PATH=/usr/bin/chromium

USER node
EXPOSE 3000
VOLUME ["/data"]
ENTRYPOINT ["/usr/local/bin/entrypoint.sh"]
