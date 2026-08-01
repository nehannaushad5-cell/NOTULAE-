"""
Configuration for the AI Meeting Intelligence System.
Central place for all tunable parameters.
"""

import os
import json

# ─── Paths ───────────────────────────────────────────────────────
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
STORAGE_DIR = os.path.join(BASE_DIR, "storage")
MEETING_STORAGE = os.path.join(STORAGE_DIR, "meetings")

# ─── Audio Settings ─────────────────────────────────────────────
AUDIO_SAMPLE_RATE = 16000       # 16kHz mono (optimal for STT)
AUDIO_CHANNELS = 1
AUDIO_CHUNK_DURATION = 4        # seconds per audio chunk
AUDIO_DTYPE = "float32"

# ─── Camera Settings ─────────────────────────────────────────────
CAMERA_INDEX = 0                # webcam index (0 = default)
FRAME_WIDTH = 1280              # capture width
FRAME_HEIGHT = 720              # capture height

# ─── Face Detection Settings ────────────────────────────────────
FACE_DETECTION_CONFIDENCE = 0.5
FACE_DETECTION_MODEL = 1        # 0 = short-range, 1 = full-range

# ─── Face Tracking Settings ─────────────────────────────────────
TRACKER_MAX_AGE = 90            # frames before track is deleted (~6s at 15fps, prevents ID splits)
TRACKER_MIN_HITS = 5            # min detections before track is confirmed (prevents ghost IDs)
TRACKER_IOU_THRESHOLD = 0.3     # IoU threshold for matching

# ─── Mouth Movement Settings ───────────────────────────────────
MOUTH_OPEN_THRESHOLD = 0.025    # MAR threshold for "speaking" (tuned to avoid false positives from jaw tension)
MOUTH_WINDOW_SIZE = 5           # sliding window size (frames)
MOUTH_SPEAKING_RATIO = 0.3     # fraction of window frames with open mouth

# ─── Speech-to-Text (STT) Settings ──────────────────────────
STT_ENGINE = "google"           # google (online), vosk (offline)
STT_LANGUAGE = "en-US"
STT_ENERGY_THRESHOLD = 300      # recognizer energy threshold

# ─── Face Cropping Settings ─────────────────────────────────────
FACE_CROP_INTERVAL = 30         # crop every N frames
FACE_CROP_PADDING = 20          # pixels around face bbox
FACE_IMAGE_SIZE = (128, 128)    # stored face image dimensions

# ─── Face Recognition Settings ──────────────────────────────────
FACE_RECOGNITION_TOLERANCE = 0.5    # Euclidean distance threshold (lower = stricter)
FACE_RECOGNITION_MODEL = "hog"      # "hog" (fast, CPU) or "cnn" (accurate, GPU)
FACE_REGISTRY_PATH = os.path.join(STORAGE_DIR, "face_registry.json")
FACE_REGISTRY_IMAGES = os.path.join(STORAGE_DIR, "registry_faces")
MAX_EMBEDDINGS_PER_PERSON = 5       # Store up to N samples per person for robustness
FACE_RECOGNITION_INTERVAL = 30      # Run recognition every N frames (expensive op)

# ─── Speaker Mapping Settings ───────────────────────────────────
SPEAKER_MAP_WINDOW = 5.0        # seconds around transcript to check for mouth activity
SPEAKER_MAP_MIN_CONFIDENCE = 0.1

# ─── Server Settings ────────────────────────────────────────────
HTTP_HOST = "0.0.0.0"
HTTP_PORT = 5001
VIDEO_STREAM_QUALITY = 70       # JPEG quality for MJPEG stream

# ─── Cloudinary Settings ─────────────────────────────────────────
USE_CLOUDINARY = False         # set to True in .env if needed
CLOUDINARY_CLOUD_NAME = os.getenv("CLOUDINARY_CLOUD_NAME", "")
CLOUDINARY_API_KEY = os.getenv("CLOUDINARY_API_KEY", "")
CLOUDINARY_API_SECRET = os.getenv("CLOUDINARY_API_SECRET", "")

# ─── Firebase Settings ───────────────────────────────────────────
USE_FIREBASE = False           # set to True in .env if needed
FIREBASE_SERVICE_ACCOUNT_JSON = os.getenv("FIREBASE_SERVICE_ACCOUNT_JSON", "")
FIREBASE_CREDENTIALS_PATH = os.getenv("FIREBASE_CREDENTIALS_PATH", "serviceAccountKey.json")
