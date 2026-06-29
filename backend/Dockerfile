FROM node:22-alpine
WORKDIR /app/backend

COPY package.json package-lock.json /app/
COPY backend/package.json backend/package-lock.json ./

RUN npm ci

COPY backend/ ./

ENV NODE_ENV=production
ENV PORT=4000

EXPOSE 4000

CMD ["npm", "run", "start:docker"]
