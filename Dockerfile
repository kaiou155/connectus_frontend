# Instruções para o Railway montar o FRONT do Conectus

# 1) Monta o site React
FROM node:22-slim AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
# endereço do back (vem da variável VITE_API_URL configurada no Railway)
ARG VITE_API_URL
ENV VITE_USE_MOCK=false
ENV VITE_API_URL=$VITE_API_URL
RUN npm run build

# 2) Coloca o site no ar com o Caddy
FROM caddy:2-alpine
COPY Caddyfile /etc/caddy/Caddyfile
COPY --from=build /app/dist /srv
