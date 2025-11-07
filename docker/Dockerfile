FROM node:18-slim

# Install system deps for LibreOffice and Playwright
RUN apt-get update && apt-get install -y --no-install-recommends     wget ca-certificates libnss3 libatk1.0-0 libcups2 libxcomposite1 libxrandr2 libgbm1 libasound2     libreoffice  && apt-get clean && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY backend/package.json backend/package-lock.json* ./
RUN npm ci --production
# Install playwright browsers
RUN npx playwright install --with-deps

COPY backend/ ./backend
COPY scripts/ ./scripts
EXPOSE 3000
ENV NODE_ENV=production
CMD ["node", "backend/server.js"]
