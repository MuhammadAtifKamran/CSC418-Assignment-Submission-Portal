FROM node:22-alpine

WORKDIR /app

# Copy package files first for better layer caching
COPY package*.json ./
RUN npm ci

# Copy the rest of the application
COPY . .

# Default environment variables
ENV PORT=3000
ENV DATA_DIR=/data

# Create the data directory inside the container
RUN mkdir -p /data

EXPOSE 3000

CMD ["node", "server.js"]
