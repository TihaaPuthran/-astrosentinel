#!/bin/bash

echo ""
echo "================================================"
echo "   🛰️  SPACE WEATHER INTELLIGENCE DASHBOARD  🛰️"
echo "================================================"
echo ""

# Check if Python is installed
if ! command -v python3 &> /dev/null; then
    echo "[ERROR] Python3 is not installed!"
    echo "Please install Python from https://www.python.org/downloads/"
    exit 1
fi

echo "[INFO] Python found!"
echo ""

# Check if .env exists, if not copy from example
if [ ! -f "backend/.env" ]; then
    if [ -f "backend/.env.example" ]; then
        echo "[INFO] Creating .env from .env.example..."
        cp backend/.env.example backend/.env
    fi
fi

# Install dependencies
echo "[INFO] Installing Python dependencies..."
cd backend
pip3 install -r requirements.txt -q
cd ..
echo "[OK] Dependencies installed!"
echo ""

echo "================================================"
echo "  Starting servers..."
echo "================================================"
echo ""
echo "  Backend:  http://localhost:5000"
echo "  Frontend: http://localhost:8080"
echo ""
echo "  Press Ctrl+C to stop the servers"
echo "================================================"
echo ""

# Function to cleanup on exit
cleanup() {
    echo ""
    echo "[INFO] Shutting down servers..."
    kill $BACKEND_PID 2>/dev/null
    kill $FRONTEND_PID 2>/dev/null
    exit 0
}

trap cleanup INT

# Start backend
cd backend
python3 app.py &
BACKEND_PID=$!
cd ..

# Wait for backend to start
sleep 2

# Start frontend
cd frontend
python3 -m http.server 8080 &
FRONTEND_PID=$!
cd ..

# Wait and open browser
sleep 2

# Try to open browser (works on most systems)
if command -v xdg-open &> /dev/null; then
    xdg-open http://localhost:8080
elif command -v open &> /dev/null; then
    open http://localhost:8080
fi

echo "[INFO] Dashboard running at http://localhost:8080"
echo ""

# Wait for processes
wait
