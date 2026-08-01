# NOTULAE — AI-Powered Intelligence System for Meeting Management

NOTULAE is an end-to-end meeting intelligence platform that captures offline discussions, recognizes participants in real-time, extracts actionable insights using LLMs, and provides a sleek live control center.

## 🚀 Key Features

- **Real-time Face Recognition**: Distinguishes between registered participants using HOG/CNN models and tracks them using SORT (Kalman + Hungarian filtering).
- **Intelligent Speaker Diarization**: Detects active speakers through advanced lip motion analysis (MediaPipe Face Mesh) to map speech with near-perfect accuracy.
- **Multilingual Support**: Seamlessly switch between **English** and **Malayalam** speech-to-text engines.
- **AI Intelligence Hub**:
    - **Live Briefing**: Instant meeting summaries generated on-demand using Llama 3.
    - **Action Item Extraction**: Automated detection of tasks, owners, and deadlines.
    - **Sentiment Analysis**: Real-time monitoring of meeting tone and engagement.
- **Command Center Dashboard**: High-fidelity React interface with glassmorphism, real-time analytics, and persistent speaker monitoring.
- **Premium Utilities**:
    - **Snapshot Capture**: Instantly save frames from the meeting as JPEG references.
    - **Meeting Archive**: Searchable history with deep-dives into past transcripts.
    - **High-Fidelity PDF Exports**: Export meetings into professional documents with full transcripts and insights.

## 🛠 Architecture

```
┌─────────────┐     ┌──────────────────────────────────────────────────┐
│  Camera      ├────►│  Face Detection (MediaPipe)                      │
│  (Video)     │     │  → Face Tracking (SORT) + Person ID Recognition  │
└──────────────┘     │  → Mouth Movement (Active Speaker Detection)      │
                     │  → Face Cropping & Smart Storage (Cloudinary)     │
┌──────────────┐     │                                                  │
│  Microphone  ├────►│  Audio Capture → Speech-to-Text (Faster-Whisper) │
│  (Audio)     │     │  → Multilingual Support (EN/ML)                  │
└──────────────┘     │  → Speaker Mapping & Database Persistence        │
                     └────────────┬─────────────────────────────┬──────┘
                                  │ SSE + MJPEG                 │
                     ┌────────────▼─────────────────────────────▼──────┐
                     │          React Command Dashboard                │
                     │  • Live Intelligence Hub (Llama 3 via Groq)     │
                     │  • Real-time Speaker Interaction Timeline       │
                     │  • Analytics & Sentiment Visualization          │
                     │  • Meeting History & PDF Export Engine          │
                     └─────────────────────────────────────────────────┘
```

## 🚥 Quick Start

### 1. Backend Setup

```bash
cd backend

# Create & activate environment
python -m venv venv
venv\Scripts\activate       # Windows

# Install dependencies
pip install -r requirements.txt

# Run the server
python server.py
```

### 2. Frontend Setup

```bash
cd frontend

# Install dependencies
npm install

# Start development server
npm run dev
```

## 📦 Project Structure

```
backend/
├── modules/
│   ├── ai_analyzer.py      # Llama 3 Integration (Groq)
│   ├── face_recognizer.py  # Face recognition (registered users)
│   ├── face_detector.py    # MediaPipe detection
│   ├── transcriber.py      # Faster-Whisper (Multilingual)
│   └── tracker.py          # SORT-based tracking logic
├── storage/                # Local database & media assets
└── server.py               # Flask API & SSE orchestration

frontend/
├── src/
│   ├── components/         # Dashboard, AI-Hub, Timeline, Stats
│   └── utils/api.js        # API client for live intelligence
└── index.html              # Core application shell
```

## 🔧 Configuration

Add your API keys to `backend/.env` to enable cloud features:
- `GROQ_API_KEY`: Required for AI Intelligence Hub (Summaries/Tasks).
- `CLOUDINARY_URL`: For persistent face image storage.
- `FIREBASE_PROJECT_ID`: For secure, sync-able database persistence.

## 💻 Tech Stack

| Component | Technology |
|-----------|------------|
| **Core AI Model** | Llama 3 (via Groq Cloud) |
| **Face Detection** | MediaPipe |
| **Face Recognition**| dlib / face-recognition |
| **Tracking** | SORT Algorithm |
| **Speech-to-Text** | Faster-Whisper |
| **Backend** | Flask + SSE (Server-Sent Events) |
| **Frontend** | React + Vite + Lucide Icons |
| **Styling** | Vanilla CSS (Glassmorphism / Grid) |
| **Storage** | Firebase Firestore + Cloudinary |
