#!/bin/bash
# Setup script for Metadata Service
set -e

echo "=================================================="
echo "🚀 Setting up Metadata Service (svc-meta)"
echo "=================================================="
echo ""

# Check PostgreSQL
echo "1️⃣  Checking PostgreSQL..."
if command -v psql >/dev/null 2>&1; then
    echo "✅ PostgreSQL is installed"
    psql --version
else
    echo "❌ PostgreSQL not found. Installing..."
    brew install postgresql@15
    brew services start postgresql@15
fi
echo ""

# Create database
echo "2️⃣  Creating database..."
if psql -lqt | cut -d \| -f 1 | grep -qw retail_shelf_meta; then
    echo "⚠️  Database 'retail_shelf_meta' already exists"
else
    createdb retail_shelf_meta
    echo "✅ Database 'retail_shelf_meta' created"
fi
echo ""

# Create virtual environment
echo "3️⃣  Setting up Python virtual environment..."
if [ ! -d "venv" ]; then
    python3 -m venv venv
    echo "✅ Virtual environment created"
else
    echo "⚠️  Virtual environment already exists"
fi
echo ""

# Install dependencies
echo "4️⃣  Installing Python dependencies..."
source venv/bin/activate
pip install -q --upgrade pip
pip install -q -r requirements.txt
echo "✅ Dependencies installed"
echo ""

# Run migrations
echo "5️⃣  Running database migrations..."
python3 << EOF
from database import init_db
init_db()
print("✅ Migrations completed")
EOF
echo ""

echo "=================================================="
echo "✅ Setup complete!"
echo "=================================================="
echo ""
echo "To start the server:"
echo "  cd svc-meta"
echo "  source venv/bin/activate"
echo "  python3 main.py"
echo ""
echo "API will be available at:"
echo "  http://localhost:8001"
echo "  http://localhost:8001/docs (Swagger UI)"
echo ""
