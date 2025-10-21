#!/bin/bash

# GCP Tools Installation Script
# Installs the unified GCP tools CLI

set -e

echo "🚀 Installing GCP Tools..."

# Check if Node.js is installed
if ! command -v node &> /dev/null; then
    echo "❌ Node.js is required but not installed. Please install Node.js 18+ first."
    exit 1
fi

# Check Node.js version
NODE_VERSION=$(node -v | cut -d'v' -f2 | cut -d'.' -f1)
if [ "$NODE_VERSION" -lt 18 ]; then
    echo "❌ Node.js 18+ is required. Current version: $(node -v)"
    exit 1
fi

echo "✅ Node.js $(node -v) detected"

# Install dependencies
echo "📦 Installing dependencies..."
npm install

# Make CLI executable
echo "🔧 Making CLI executable..."
chmod +x src/cli.js

# Link globally
echo "🔗 Linking CLI globally..."
npm link

# Create config if it doesn't exist
if [ ! -f "config/projects.json" ]; then
    echo "⚙️  Creating configuration file..."
    cat > config/projects.json << EOF
{
  "rm-titan-dev": {
    "projectId": "rm-titan-dev",
    "region": "us-central1",
    "serviceAccount": "/path/to/rm-titan-dev-sa.json",
    "firebaseAlias": "rm-titan-dev",
    "environment": "development"
  },
  "rm-titan-prod": {
    "projectId": "rm-titan-prod",
    "region": "us-central1",
    "serviceAccount": "/path/to/rm-titan-prod-sa.json",
    "firebaseAlias": "rm-titan-prod",
    "environment": "production"
  },
  "teamsWebhookUrl": "https://your-teams-webhook-url"
}
EOF
    echo "📝 Please edit config/projects.json with your project details"
fi

echo ""
echo "🎉 Installation complete!"
echo ""
echo "Next steps:"
echo "1. Edit config/projects.json with your project details"
echo "2. Run 'gcp-tools --help' to see available commands"
echo "3. Run 'node migrate.js' to migrate from legacy tools"
echo ""
echo "Example usage:"
echo "  gcp-tools secrets list --project rm-titan-dev"
echo "  gcp-tools deploy functions --environment prod"
echo "  gcp-tools check pre-deploy --environment prod"
