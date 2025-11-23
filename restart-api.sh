#!/bin/bash

echo "🔄 Restarting RetailShelf API Server..."
echo ""

# Find and kill existing API server process
API_PID=$(ps aux | grep "[p]ython.*main.py" | awk '{print $2}')

if [ -n "$API_PID" ]; then
    echo "🛑 Stopping existing API server (PID: $API_PID)..."
    kill $API_PID
    sleep 2
    echo "✅ API server stopped"
else
    echo "ℹ️  No existing API server found"
fi

echo ""
echo "🚀 Starting API server..."
cd "$(dirname "$0")/svc-api"

# Activate virtual environment if it exists
if [ -d "venv" ]; then
    source venv/bin/activate
fi

# Start the server
python3 main.py &

sleep 3

echo ""
echo "✅ API server restarted!"
echo ""
echo "📊 Check status at: http://localhost:8000/docs"
echo "🔍 Test endpoint: http://localhost:8000/health"
echo ""
echo "Press Ctrl+C to view logs, or just close this terminal."
