# syntax=docker/dockerfile:1
FROM node:20-alpine
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm ci || npm i --production
COPY . .
EXPOSE 8787
CMD ["npm", "start"]
