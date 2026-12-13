# Produkcja: build Vite + nginx (konfiguracja i nagrania montowane z infra/ i media/ w docker-compose.yml)
FROM node:20 AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM nginx:alpine
COPY --from=build /app/dist /usr/share/nginx/html
