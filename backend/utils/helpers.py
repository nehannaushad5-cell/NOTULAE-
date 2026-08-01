"""
Utility helper functions for the Meeting Intelligence System.
"""

import time
import os
import json
import threading
from datetime import datetime


# Thread lock for file operations
_file_locks = {}
_file_locks_lock = threading.Lock()


def _get_file_lock(filepath):
    """Get or create a lock for a specific file path."""
    with _file_locks_lock:
        if filepath not in _file_locks:
            _file_locks[filepath] = threading.Lock()
        return _file_locks[filepath]


def get_timestamp():
    """Get current timestamp as formatted string."""
    return datetime.now().strftime("%H:%M:%S")


def get_timestamp_seconds():
    """Get current time in seconds since epoch."""
    return time.time()


def format_duration(seconds):
    """Format seconds into HH:MM:SS."""
    hours = int(seconds // 3600)
    minutes = int((seconds % 3600) // 60)
    secs = int(seconds % 60)
    return f"{hours:02d}:{minutes:02d}:{secs:02d}"


def ensure_directory(path):
    """Create directory if it doesn't exist."""
    os.makedirs(path, exist_ok=True)
    return path


def save_json(data, filepath):
    """Save data as JSON file (thread-safe)."""
    ensure_directory(os.path.dirname(filepath))
    lock = _get_file_lock(filepath)
    with lock:
        with open(filepath, 'w', encoding='utf-8') as f:
            json.dump(data, f, indent=2, ensure_ascii=False, default=str)


def load_json(filepath):
    """Load data from JSON file (thread-safe)."""
    if not os.path.exists(filepath):
        return {}
    lock = _get_file_lock(filepath)
    with lock:
        try:
            with open(filepath, 'r', encoding='utf-8') as f:
                return json.load(f)
        except (json.JSONDecodeError, IOError) as e:
            print(f"[helpers] Warning: Failed to read {filepath}: {e}")
            return {}


def clamp(value, min_val, max_val):
    """Clamp a value between min and max."""
    return max(min_val, min(value, max_val))


def generate_person_id(tracker_id):
    """Generate a readable person ID from tracker ID."""
    return f"p{int(tracker_id)}"


class ThreadedVideoCapture:
    """Read frames from camera in a background thread for maximum performance."""
    def __init__(self, camera_index=0, width=1280, height=720):
        import cv2
        self.cap = cv2.VideoCapture(camera_index)
        self.cap.set(cv2.CAP_PROP_FRAME_WIDTH, width)
        self.cap.set(cv2.CAP_PROP_FRAME_HEIGHT, height)
        
        self.grabbed, self.frame = self.cap.read()
        self.started = False
        self.read_lock = threading.Lock()

    def start(self):
        if self.started:
            return self
        self.started = True
        self.thread = threading.Thread(target=self.update, args=())
        self.thread.daemon = True
        self.thread.start()
        return self

    def update(self):
        while self.started:
            grabbed, frame = self.cap.read()
            with self.read_lock:
                self.grabbed = grabbed
                self.frame = frame
            time.sleep(0.001)  # Prevent 100% CPU burn; <1ms is plenty for 30fps

    def read(self):
        with self.read_lock:
            frame = self.frame.copy() if self.frame is not None else None
            return self.grabbed, frame

    def release(self):
        self.started = False
        if hasattr(self, 'thread'):
            self.thread.join()
        self.cap.release()

    def isOpened(self):
        return self.cap.isOpened()

