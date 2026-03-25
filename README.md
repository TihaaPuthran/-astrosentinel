# AstroSentinel

NASA satellite tracking & asteroid detection platform with ML-powered risk analysis.

![Python](https://img.shields.io/badge/Python-3.9+-blue.svg)
![React](https://img.shields.io/badge/React-18.2-61dafb.svg)
![FastAPI](https://img.shields.io/badge/FastAPI-0.100+-009688.svg)

## Features

- **Real-time Satellite Tracking** - Track NASA satellites with live position data
- **Asteroid Detection** - Near-Earth object monitoring with ML risk classification
- **3D Visualization** - Interactive 3D Earth with satellite orbits
- **Space Weather** - Solar activity and geomagnetic storm alerts
- **AI Insights** - GPT-powered space event analysis

## Tech Stack

### Frontend
- React 18 + Vite
- Three.js / React Three Fiber (3D rendering)
- Tailwind CSS
- Framer Motion (animations)
- Lucide React (icons)

### Backend
- Python FastAPI
- NASA Open APIs (NeoWS, SATVOX, EPIC, Mars)
- NOAA Space Weather API
- OpenRouter AI (GPT-4o analysis)
- In-memory caching with TTL

## Getting Started

### Prerequisites

- Node.js 18+
- Python 3.9+
- NASA API Key (free at https://api.nasa.gov)

### Frontend Setup

```bash
cd frontend
npm install
npm run dev
```

### Backend Setup

```bash
cd backend
cp .env.example .env
# Add your NASA_API_KEY in .env
pip install -r requirements.txt
python app.py
```

### Quick Start (Full Stack)

```bash
# macOS/Linux
./start.sh

# Windows
start.bat
```

## Environment Variables

### Frontend (.env)
```
VITE_API_URL=http://localhost:8000
```

### Backend (.env)
```
NASA_API_KEY=your_nasa_api_key
OPENROUTER_API_KEY=your_openrouter_key  # Optional, for AI insights
```

## API Endpoints

| Endpoint | Description |
|----------|-------------|
| `GET /api/satellites` | List all tracked satellites |
| `GET /api/satellites/{id}` | Satellite details with TLE |
| `GET /api/asteroids` | Near-Earth asteroids (today) |
| `GET /api/asteroids/tomorrow` | Tomorrow's close approaches |
| `GET /api/space-weather` | Current solar activity |
| `GET /api/insights` | AI-generated space analysis |

## Project Structure

```
├── backend/
│   ├── services/          # API clients & business logic
│   │   ├── nasa_client.py
│   │   ├── neo_client.py  # Near-Earth Objects
│   │   ├── ml_service.py  # Risk classification
│   │   └── ...
│   ├── utils/             # Utilities
│   └── app.py             # FastAPI application
├── frontend/
│   ├── src/
│   │   ├── components/    # React components
│   │   └── App.jsx        # Main app
│   ├── js/                # Vanilla JS modules
│   └── public/            # Static assets
└── start.sh / start.bat   # Quick launcher
```

## License

MIT
