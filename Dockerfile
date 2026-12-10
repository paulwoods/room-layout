FROM node:26-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

# Pinned like 3dlabel and kitchen, so a redeploy never changes the server
# underneath an unchanged app. Plain HTTP behind Caddy, which terminates TLS.
FROM nginx:1.31.9-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
