# Build the static bundle
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

# Serve it
FROM nginx:alpine
# The same server block as the native install, pointed at the image's paths.
COPY nginx.conf.example /etc/nginx/conf.d/default.conf
# The IPv6 listener is dropped: it stops nginx on hosts with IPv6 disabled.
RUN sed -i -e '/\[::\]/d' -e 's/8090/80/g' -e 's#/var/www/weather-window#/usr/share/nginx/html#' /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO /dev/null http://127.0.0.1/ || exit 1
