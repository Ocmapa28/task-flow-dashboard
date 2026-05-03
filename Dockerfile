FROM node:20-slim

# Install system dependencies needed for sqlite3 and other native modules
RUN apt-get update && apt-get install -y \
    python3 \
    make \
    g++ \
    && rm -rf /var/lib/apt/lists/*

# Install pnpm
RUN corepack enable && corepack prepare pnpm@10.33.2 --activate

WORKDIR /app

# Copy root configurations
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.json tsconfig.base.json ./

# Copy all directories containing code
COPY scripts ./scripts
COPY lib ./lib
COPY artifacts ./artifacts

# Install dependencies and build all packages
RUN pnpm install --frozen-lockfile
RUN pnpm run build

# Expose the API server port
EXPOSE 3000

# Set environment variables for production
ENV NODE_ENV=production
ENV PORT=3000

# Railway passes its port via $PORT
# Use a start script that binds to the port provided by Railway
CMD ["node", "artifacts/api-server/dist/index.mjs"]
