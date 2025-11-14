#!/bin/bash
# Quick start script for Metadata Service (SQLite version - no PostgreSQL needed!)
set -e

cd "$(dirname "$0")"

echo "🚀 Starting Metadata Service (SQLite)"
echo "===================================="
echo ""

# Create venv if needed
if [ ! -d "venv" ]; then
    echo "Creating virtual environment..."
    python3 -m venv venv
fi

# Activate and install
source venv/bin/activate
pip install -q --upgrade pip
pip install -q -r requirements_sqlite.txt

# Start server
echo "✅ Starting server on http://localhost:8001"
echo "📚 API docs at http://localhost:8001/docs"
echo ""
python3 main_sqlite.py
