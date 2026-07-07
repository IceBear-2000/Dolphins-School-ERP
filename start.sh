#!/usr/bin/env bash
# One-command dev environment: Postgres (Docker) + backend + frontend.
# Usage: ./start.sh
set -euo pipefail
cd "$(dirname "$0")"

DB_CONTAINER="school_erp_db"
DB_NAME="school_erp"
DB_USER="erp_user"
DB_PASSWORD="erp_password_2024"
DEFAULT_PORT=5000
FALLBACK_PORT=5050

log() { echo "==> $1"; }

# --- Docker ---
if ! command -v docker >/dev/null 2>&1; then
  echo "Docker is required but not installed. Install Docker Desktop and re-run this script." >&2
  exit 1
fi

if ! docker info >/dev/null 2>&1; then
  log "Docker daemon not running, attempting to start it..."
  if [[ "$OSTYPE" == "darwin"* ]]; then
    open -a Docker
    for _ in $(seq 1 30); do
      docker info >/dev/null 2>&1 && break
      sleep 2
    done
  fi
  docker info >/dev/null 2>&1 || { echo "Docker did not start in time. Start Docker Desktop manually and re-run." >&2; exit 1; }
fi

log "Starting Postgres container..."
docker compose up -d postgres >/dev/null

log "Waiting for Postgres to accept connections..."
for _ in $(seq 1 30); do
  docker exec "$DB_CONTAINER" pg_isready -U "$DB_USER" -d "$DB_NAME" >/dev/null 2>&1 && break
  sleep 1
done

# --- Backend port (macOS AirPlay Receiver squats on 5000) ---
BACKEND_PORT=$DEFAULT_PORT
if lsof -i TCP:$DEFAULT_PORT -sTCP:LISTEN >/dev/null 2>&1; then
  log "Port $DEFAULT_PORT is in use (often macOS AirPlay Receiver) — using $FALLBACK_PORT instead."
  BACKEND_PORT=$FALLBACK_PORT
fi

# --- backend/.env ---
if [ ! -f backend/.env ]; then
  log "Creating backend/.env"
  JWT_SECRET=$(openssl rand -hex 32 2>/dev/null || echo "dev_jwt_secret_change_me")
  cat > backend/.env <<EOF
PORT=$BACKEND_PORT
DATABASE_URL=postgresql://$DB_USER:$DB_PASSWORD@localhost:5432/$DB_NAME
JWT_SECRET=$JWT_SECRET
JWT_EXPIRES_IN=7d
NODE_ENV=development
EOF
else
  # Keep an existing .env in sync with the port we're actually using.
  sed -i.bak "s/^PORT=.*/PORT=$BACKEND_PORT/" backend/.env && rm -f backend/.env.bak
fi

# --- frontend/.env.local ---
cat > frontend/.env.local <<EOF
NEXT_PUBLIC_API_URL=http://localhost:$BACKEND_PORT
EOF

# --- deps ---
if [ ! -d backend/node_modules ]; then
  log "Installing backend dependencies..."
  (cd backend && npm install)
fi
if [ ! -d frontend/node_modules ]; then
  log "Installing frontend dependencies..."
  (cd frontend && npm install)
fi

# --- schema ---
TABLE_COUNT=$(docker exec "$DB_CONTAINER" psql -U "$DB_USER" -d "$DB_NAME" -tAc \
  "SELECT count(*) FROM information_schema.tables WHERE table_name = 'roles';")
if [ "$TABLE_COUNT" = "0" ]; then
  log "Applying database schema..."
  docker exec -i "$DB_CONTAINER" psql -U "$DB_USER" -d "$DB_NAME" < backend/src/config/schema.sql >/dev/null
fi

log "Running migrations..."
(cd backend && node migrate.js)

log "Seeding Super Admin (safe to re-run)..."
(cd backend && npm run seed:admin)

# --- run ---
cleanup() {
  log "Shutting down..."
  kill "${BACKEND_PID:-}" "${FRONTEND_PID:-}" 2>/dev/null || true
}
trap cleanup EXIT INT TERM

log "Starting backend on port $BACKEND_PORT..."
(cd backend && npm run dev) &
BACKEND_PID=$!

log "Starting frontend on port 3000..."
(cd frontend && npm run dev) &
FRONTEND_PID=$!

echo ""
echo "School ERP is starting up:"
echo "  Frontend: http://localhost:3000"
echo "  Backend:  http://localhost:$BACKEND_PORT"
echo "  Login:    admin@schoolerp.com / Admin@12345"
echo ""

wait
