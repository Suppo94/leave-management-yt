#!/bin/bash

# Deployment Script for Leave Management System
# This script helps automate the deployment process

set -e

echo "🚀 Leave Management System - Deployment Script"
echo "=============================================="

# Colors for output
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m' # No Color

# Check if .env file exists
if [ ! -f .env ]; then
    echo -e "${YELLOW}⚠️  .env file not found${NC}"
    echo "Creating .env from .env.example..."
    if [ -f .env.example ]; then
        cp .env.example .env
        echo -e "${YELLOW}Please fill in your .env file with production values${NC}"
        exit 1
    else
        echo -e "${RED}❌ .env.example not found${NC}"
        exit 1
    fi
fi

# Check Node.js version
echo "Checking Node.js version..."
NODE_VERSION=$(node -v | cut -d'v' -f2 | cut -d'.' -f1)
if [ "$NODE_VERSION" -lt 18 ]; then
    echo -e "${RED}❌ Node.js 18+ required. Current: $(node -v)${NC}"
    exit 1
fi
echo -e "${GREEN}✅ Node.js version OK${NC}"

# Install dependencies
echo "Installing dependencies..."
npm install

# Generate Prisma Client
echo "Generating Prisma Client..."
npx prisma generate

# Build the application
echo "Building application..."
npm run build

echo -e "${GREEN}✅ Build successful!${NC}"
echo ""
echo "Next steps:"
echo "1. Set up your database and run migrations:"
echo "   npx prisma migrate deploy"
echo ""
echo "2. Deploy to your platform:"
echo "   - Vercel: vercel --prod"
echo "   - Railway: railway up"
echo ""
echo "3. Set up environment variables in your platform"
echo "4. Import initial data (holidays, etc.)"

