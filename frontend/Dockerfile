
# Stage 1: Build the React application
FROM node:22-alpine AS build

WORKDIR /app

# Install dependencies using the lockfile
COPY package.json package-lock.json ./
RUN npm ci

# Copy the application source
COPY . .

# Browser API calls will use the Nginx reverse proxy.
ARG VITE_API_BASE_URL=/
ENV VITE_API_BASE_URL=${VITE_API_BASE_URL}

RUN npm run build


# Stage 2: Serve the production build with Nginx
FROM nginx:stable-alpine

# Replace the default Nginx configuration
COPY nginx.conf /etc/nginx/conf.d/default.conf

# Copy the compiled React application
COPY --from=build \
    /app/dist \
    /usr/share/nginx/html

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
