#!/bin/bash

# GCP Tools Repository Cleanup Script
# This script removes cached files, build artifacts, and other files that should be ignored

set -e  # Exit on any error

echo "🧹 Starting GCP Tools repository cleanup..."

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Function to print colored output
print_status() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

print_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# Check if we're in a git repository
if ! git rev-parse --git-dir > /dev/null 2>&1; then
    print_error "Not in a git repository. Please run this script from the project root."
    exit 1
fi

print_status "Removing cached files from git..."

# Remove files that are now in .gitignore but were previously tracked
git rm -r --cached node_modules/ 2>/dev/null || print_warning "node_modules/ not found in git cache"
git rm -r --cached dist/ 2>/dev/null || print_warning "dist/ not found in git cache"
git rm -r --cached logs/ 2>/dev/null || print_warning "logs/ not found in git cache"
git rm --cached .DS_Store 2>/dev/null || print_warning ".DS_Store not found in git cache"
git rm --cached *.log 2>/dev/null || print_warning "*.log files not found in git cache"
git rm --cached .gcp-tools.json 2>/dev/null || print_warning ".gcp-tools.json not found in git cache"
git rm --cached config/projects.json 2>/dev/null || print_warning "config/projects.json not found in git cache"

print_status "Cleaning up build artifacts..."

# Remove build directories
[ -d "dist/" ] && rm -rf dist/ && print_success "Removed dist/"
[ -d "build/" ] && rm -rf build/ && print_success "Removed build/"
[ -d "coverage/" ] && rm -rf coverage/ && print_success "Removed coverage/"
[ -d ".nyc_output/" ] && rm -rf .nyc_output/ && print_success "Removed .nyc_output/"

print_status "Cleaning up cache directories..."

# Remove cache directories
[ -d ".cache/" ] && rm -rf .cache/ && print_success "Removed .cache/"
[ -d ".parcel-cache/" ] && rm -rf .parcel-cache/ && print_success "Removed .parcel-cache/"
[ -f ".eslintcache" ] && rm -f .eslintcache && print_success "Removed .eslintcache"
[ -d ".npm/" ] && rm -rf .npm/ && print_success "Removed .npm/"

print_status "Cleaning up temporary files..."

# Remove temporary files
[ -d "tmp/" ] && rm -rf tmp/ && print_success "Removed tmp/"
[ -d "temp/" ] && rm -rf temp/ && print_success "Removed temp/"
rm -f *.backup 2>/dev/null || true
rm -f *.bak 2>/dev/null || true
rm -f *.tmp 2>/dev/null || true

print_status "Cleaning up OS files..."

# Remove macOS files
find . -name ".DS_Store" -delete 2>/dev/null || true
find . -name "._*" -delete 2>/dev/null || true

# Remove Windows files
find . -name "Thumbs.db" -delete 2>/dev/null || true
find . -name "ehthumbs.db" -delete 2>/dev/null || true

print_status "Cleaning up IDE files..."

# Remove IDE directories
[ -d ".vscode/" ] && rm -rf .vscode/ && print_success "Removed .vscode/"
[ -d ".idea/" ] && rm -rf .idea/ && print_success "Removed .idea/"

# Remove editor swap files
find . -name "*.swp" -delete 2>/dev/null || true
find . -name "*.swo" -delete 2>/dev/null || true
find . -name "*~" -delete 2>/dev/null || true

print_status "Cleaning up test files..."

# Remove test files
[ -d "test-results/" ] && rm -rf test-results/ && print_success "Removed test-results/"
[ -d "playwright-report/" ] && rm -rf playwright-report/ && print_success "Removed playwright-report/"
rm -f test-results.xml 2>/dev/null || true

print_status "Cleaning up package files..."

# Remove package files
rm -f *.tgz 2>/dev/null || true
rm -f .yarn-integrity 2>/dev/null || true

print_status "Checking git status..."

# Show git status
echo ""
echo "📊 Git Status:"
git status --short

echo ""
print_success "Repository cleanup completed!"

# Ask if user wants to commit changes
echo ""
read -p "Do you want to commit the .gitignore changes? (y/N): " -n 1 -r
echo
if [[ $REPLY =~ ^[Yy]$ ]]; then
    print_status "Adding .gitignore to git..."
    git add .gitignore
    
    print_status "Committing changes..."
    git commit -m "Update .gitignore to exclude build artifacts, cache files, and local configs"
    
    print_success "Changes committed successfully!"
else
    print_warning "Changes not committed. You can commit them later with:"
    echo "  git add .gitignore"
    echo "  git commit -m 'Update .gitignore to exclude build artifacts, cache files, and local configs'"
fi

echo ""
print_success "Cleanup script completed! 🎉"
