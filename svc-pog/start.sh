#!/bin/bash
# Start script for Planogram Matcher Service

set -e

echo "=========================================="
echo "Starting Planogram Matcher Service"
echo "=========================================="
echo ""

# Check if virtual environment exists
if [ ! -d "venv" ]; then
    echo "❌ Virtual environment not found!"
    echo "Please run ./setup.sh first"
    exit 1
fi

# Activate virtual environment
echo "Activating virtual environment..."
source venv/bin/activate

# Check if config exists
if [ ! -f "config.yml" ]; then
    echo "❌ config.yml not found!"
    exit 1
fi

# Start the service
echo "Starting service on port 8003..."
echo ""
echo "Service will be available at:"
echo "  - Health: http://localhost:8003/health"
echo "  - Docs: http://localhost:8003/docs"
echo "  - Compare: POST http://localhost:8003/compare"
echo "  - Actions: POST http://localhost:8003/actions"
echo ""
echo "Press Ctrl+C to stop"
echo ""

python3 main.py
