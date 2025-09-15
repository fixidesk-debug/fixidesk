# syntax=docker/dockerfile:1
FROM node:20-alpine AS base

# Install security updates and required packages
RUN apk update && apk upgrade && \
    apk add --no-cache dumb-init && \
    rm -rf /var/cache/apk/*

# Create non-root user
RUN addgroup -g 1001 -S nodejs && \
    adduser -S fixidesk -u 1001

WORKDIR /app

# Copy package files
COPY package*.json ./

# Install dependencies with optimizations
RUN npm install --only=production --no-audit --no-fund && \
    npm cache clean --force

# Copy application code
COPY --chown=fixidesk:nodejs . .

# Create logs directory
RUN mkdir -p logs && chown fixidesk:nodejs logs

# Switch to non-root user
USER fixidesk

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=40s --retries=3 \
    CMD wget --no-verbose --tries=1 --spider http://localhost:3217/health || exit 1

EXPOSE 3217

# Use dumb-init for proper signal handling
ENTRYPOINT ["dumb-init", "--"]
CMD ["node", "server.js"]
