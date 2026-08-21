FROM node:22-slim

WORKDIR /app

COPY package*.json ./
COPY engine/package.json ./engine/
COPY server/package.json ./server/
COPY client/package.json ./client/
RUN npm ci

COPY . .
RUN npm run build

ENV PORT=8080
EXPOSE 8080
CMD ["npm", "start"]