#!/bin/bash

echo "=========================================="
echo "Retail Shelf Intelligence - Minimal Setup"
echo "For Mobile App Development"
echo "=========================================="
echo ""

# Check if Docker Desktop is running
if docker info > /dev/null 2>&1; then
    echo "✅ Docker is running"
    echo ""
    echo "Starting services with Docker..."
    cd infra

    # Try docker compose (new) first, then docker-compose (old)
    if docker compose version > /dev/null 2>&1; then
        docker compose up -d
    elif command -v docker-compose > /dev/null 2>&1; then
        docker-compose up -d
    else
        echo "❌ Docker Compose not found"
        echo "Please install Docker Compose or use manual setup"
        exit 1
    fi
else
    echo "⚠️  Docker is not running or not installed"
    echo ""
    echo "Starting API service manually..."
    echo ""

    # Check if Python is available
    if ! command -v python3 > /dev/null 2>&1; then
        echo "❌ Python3 is not installed"
        echo "Please install Python 3.9+ and try again"
        exit 1
    fi

    # Create upload directory
    mkdir -p data/uploads

    # Start API service in background
    cd svc-api

    # Create virtual environment if it doesn't exist
    if [ ! -d "venv" ]; then
        echo "Creating Python virtual environment..."
        python3 -m venv venv
    fi

    # Activate and install dependencies
    source venv/bin/activate

    if [ ! -f ".deps_installed" ]; then
        echo "Installing dependencies..."
        pip install -q -r requirements.txt
        touch .deps_installed
    fi

    echo ""
    echo "Starting API service on port 8000..."
    uvicorn main:app --host 0.0.0.0 --port 8000 > ../api.log 2>&1 &
    API_PID=$!

    # Wait for API to start
    echo "Waiting for API to start..."
    sleep 3

    # Test API
    if curl -s http://localhost:8000/health > /dev/null; then
        echo "✅ API service started successfully"
    else
        echo "❌ API service failed to start"
        echo "Check api.log for errors"
        exit 1
    fi

    cd ..
fi

# Get local IP address
LOCAL_IP=$(ifconfig | grep "inet " | grep -v 127.0.0.1 | awk '{print $2}' | head -1)

echo ""
echo "=========================================="
echo "Services Started!"
echo "=========================================="
echo "✅ API Service: http://localhost:8000"
echo "✅ API Docs:    http://localhost:8000/docs"
echo ""
echo "For mobile app, use your local IP:"
echo "   http://$LOCAL_IP:8000"
echo ""
echo "=========================================="
echo "Next Steps"
echo "=========================================="
echo "1. Edit app-mobile/src/config/api.ts"
echo "   Set BASE_URL to: http://$LOCAL_IP:8000"
echo ""
echo "2. Start mobile app:"
echo "   cd app-mobile && npm install && npm start"
echo ""
echo "3. Scan QR code with Expo Go app"
echo ""
echo "=========================================="
echo ""

# Save PID for cleanup
if [ ! -z "$API_PID" ]; then
    echo $API_PID > .api.pid
    echo "To stop API: kill \$(cat .api.pid)"
fi
