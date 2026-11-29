FROM node:22-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends util-linux && rm -rf /var/lib/apt/lists/*
WORKDIR /opt/opencode-ha
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund
COPY run.sh /run.sh
COPY *.mjs ./
COPY mobile ./mobile
COPY translations ./translations
RUN chmod +x /run.sh
EXPOSE 4096
CMD ["/run.sh"]
