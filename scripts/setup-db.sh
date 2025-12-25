#!/bin/bash

# Database Setup Script
# Run this after deploying to set up the database

set -e

echo "🗄️  Database Setup Script"
echo "========================"

# Check if DATABASE_URL is set
if [ -z "$DATABASE_URL" ]; then
    echo "❌ DATABASE_URL environment variable not set"
    echo "Please set it in your .env file or environment"
    exit 1
fi

echo "✅ DATABASE_URL found"

# Run migrations
echo "Running database migrations..."
npx prisma migrate deploy

echo "✅ Migrations completed"

# Generate Prisma Client
echo "Generating Prisma Client..."
npx prisma generate

echo "✅ Prisma Client generated"

echo ""
echo "Database setup complete! 🎉"
echo ""
echo "Next steps:"
echo "1. Import holidays via admin interface"
echo "2. Set up Ramadan periods"
echo "3. Create admin user"
echo "4. Import employee data"

