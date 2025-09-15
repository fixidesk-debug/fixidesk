# syntax=docker/dockerfile:1
FROM node:20-alpine AS base

# Install security updates and required packages
RUN apk update && apk upgrade && \
    apk add --no-cache dumb-init && \
    rm -rf /var/cache/apk/*

# Create non-root user
RUN addgroup -g 1001 -S nodejs && \
    adduser -S aiorch -u 1001

WORKDIR /app

# Copy package files
COPY package*.json ./

# Install dependencies with optimizations
RUN npm install --only=production --no-audit --no-fund && \
    npm cache clean --force

# Copy application code
COPY --chown=aiorch:nodejs . .

# Create logs directory
RUN mkdir -p logs && chown aiorch:nodejs logs

# Switch to non-root user
USER aiorch

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=60s --retries=3 \
    CMD wget --no-verbose --tries=1 --spider http://localhost:8888/health || exit 1

EXPOSE 8888

# Use dumb-init for proper signal handling
ENTRYPOINT ["dumb-init", "--"]
CMD ["node", "index.js"]
