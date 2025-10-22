#!/bin/bash

# Voxa Backend Setup Script
# Quick setup for local development

set -e

echo "🚀 Voxa Backend Setup"
echo "===================="
echo ""

# Check Node.js
if ! command -v node &> /dev/null; then
    echo "❌ Node.js not found. Please install Node.js 18+ first."
    echo "   Visit: https://nodejs.org/"
    exit 1
fi

NODE_VERSION=$(node -v | cut -d'v' -f2 | cut -d'.' -f1)
if [ "$NODE_VERSION" -lt 18 ]; then
    echo "❌ Node.js 18+ required. You have: $(node -v)"
    exit 1
fi

echo "✅ Node.js $(node -v) detected"
echo ""

# Install dependencies
echo "📦 Installing dependencies..."
npm install
echo "✅ Dependencies installed"
echo ""

# Create .env file
if [ ! -f .env ]; then
    echo "🔧 Creating .env file..."
    cp .env.example .env
    echo "✅ .env file created"
    echo ""
    echo "⚠️  IMPORTANT: Edit .env and add your Gemini API key!"
    echo "   Get your key from: https://aistudio.google.com/app/apikey"
    echo ""
    read -p "Press Enter to open .env file (or Ctrl+C to skip)..."
    ${EDITOR:-nano} .env
else
    echo "✅ .env file already exists"
fi

echo ""
echo "🎉 Setup complete!"
echo ""
echo "Next steps:"
echo "1. Make sure GEMINI_API_KEY is set in .env"
echo "2. Run: npm start"
echo "3. Test: curl http://localhost:3000/health"
echo ""
echo "For deployment to Render.com:"
echo "See DEPLOYMENT_GUIDE.md"
echo ""
