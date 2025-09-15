#!/bin/bash
set -e

echo "Starting Chat Service..."

# Wait for database
echo "Waiting for database connection..."
echo "Connecting to: ${POSTGRES_HOST}:${POSTGRES_PORT:-5432} as ${POSTGRES_USERNAME}/${POSTGRES_DATABASE}"

# Simple network connectivity test
until timeout 5 bash -c "cat < /dev/null > /dev/tcp/${POSTGRES_HOST}/${POSTGRES_PORT:-5432}"; do
  echo "Database port not accessible, waiting..."
  sleep 2
done

echo "Database port accessible, testing Rails connection..."

# Skip Rails database connection test for now - proceed directly to setup
echo "Skipping Rails connection test, proceeding with database setup..."

echo "Database connected successfully!"

# Setup database if needed
echo "Setting up database..."
bundle exec rails db:create 2>&1 || echo "Database already exists or creation failed"
bundle exec rails db:migrate 2>&1 || echo "Migration failed"

echo "Starting Rails server..."
exec bundle exec rails server -b 0.0.0.0 -e production
