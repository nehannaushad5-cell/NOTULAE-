"""
Main Pipeline Orchestrator.
Coordinates all modules in a multi-threaded pipeline for real-time meeting analysis.
"""

import cv2
import numpy as np
import threading
import time
import json
import queue
import sys
import os
import base64

sys.path.append(os.path.dirname(os.path.abspath(__file__)))

import config
from modules.face_detector import FaceDetector
from modules.face_tracker import FaceTracker
from modules.face_cropper import FaceCropper
from modules.face_recognizer import FaceRecognizer
from modules.mouth_detector import MouthDetector
from modules.audio_capture import AudioCapture
from modules.transcriber import Transcriber
from modules.speaker_mapper import SpeakerMapper
from modules.database import Database
from utils.helpers import format_duration, ensure_directory, ThreadedVideoCapture


class MeetingPipeline:
    """
    Main pipeline orchestrating all modules for meeting intelligence.

    Architecture:
        Thread 1 (Video): Camera → Face Detection → Tracking → Mouth Analysis → Face Cropping
        Thread 2 (Audio): Microphone → Audio Capture → Transcription
        Main Loop: Speaker Mapping → Database → WebSocket Broadcast
    """

    def __init__(self):
        # Initialize modules
        self.face_detector = FaceDetector()
        self.face_tracker = FaceTracker()
        self.face_cropper = FaceCropper()
        self.face_recognizer = FaceRecognizer()
        self.mouth_detector = MouthDetector()
        self.audio_capture = AudioCapture()
        self.transcriber = Transcriber()
        self.speaker_mapper = SpeakerMapper()
        self.database = Database()

        # Pipeline state
        self.is_running = False
        self.meeting_id = None
        self.start_time = None

        # Video capture
        self.cap = None

        # Communication queues
        self.event_queue = queue.Queue()  # Events for WebSocket broadcast

        # Latest frame for streaming
        self._latest_frame = None
        self._latest_jpeg = None
        self._frame_lock = threading.Lock()

        # Tracked data
        self.current_persons = []
        self.current_mouth_results = []
        self.all_transcripts = []

        # Threads
        self._video_thread = None
        self._mapping_thread = None

        # Ensure storage directories
        ensure_directory(config.MEETING_STORAGE)

    def start(self, meeting_title=None):
        """Start the meeting pipeline."""
        if self.is_running:
            print("[Pipeline] Already running.")
            return self.meeting_id

        print("[Pipeline] Starting meeting pipeline...")

        # Re-initialize MediaPipe detectors (in case they were released by a previous stop)
        self.face_detector.reinitialize()
        self.mouth_detector.reinitialize()

        # Reset stateful modules for new meeting
        self.face_tracker.reset()
        self.face_cropper.reset()
        self.current_persons = []
        self.current_mouth_results = []
        self.all_transcripts = []

        # Create meeting in database
        self.meeting_id = self.database.create_meeting(meeting_title)
        self.face_cropper.set_meeting_id(self.meeting_id)
        self.start_time = time.time()
        self.is_running = True

        # Start speaker mapper session
        self.speaker_mapper.start_session()

        # Initialize camera
        self.cap = ThreadedVideoCapture(
            config.CAMERA_INDEX, 
            config.FRAME_WIDTH, 
            config.FRAME_HEIGHT
        ).start()

        if not self.cap.isOpened():
            print("[Pipeline] ERROR: Could not open camera!")
            self.is_running = False
            return None

        # Start audio capture
        self.audio_capture.start()

        # Start transcription
        self.transcriber.start_continuous(self.audio_capture.audio_queue)

        # Start video processing thread
        self._video_thread = threading.Thread(target=self._video_loop, daemon=True)
        self._video_thread.start()

        # Start mapping thread
        self._mapping_thread = threading.Thread(target=self._mapping_loop, daemon=True)
        self._mapping_thread.start()

        # Broadcast start event
        self.event_queue.put({
            "type": "meeting_started",
            "meeting_id": self.meeting_id,
            "timestamp": time.time()
        })

        print(f"[Pipeline] Meeting started: {self.meeting_id}")
        return self.meeting_id

    def _video_loop(self):
        # Pre-calculate resize scale for optimization
        # We process at 640x360 internally for speed
        process_w, process_h = 640, 360
        frame_count = 0
        
        while self.is_running:
            ret, frame = self.cap.read()
            if not ret or frame is None:
                time.sleep(0.005)
                continue

            frame_count += 1
            current_time = time.time()
            elapsed = current_time - self.start_time
            
            h, w = frame.shape[:2]
            scale_x = w / process_w
            scale_y = h / process_h

            # Create a smaller frame for AI processing
            small_frame = cv2.resize(frame, (process_w, process_h))

            # 1. Face Detection (every 3rd frame for performance, all frames in first 10)
            if frame_count % 3 == 0 or frame_count < 10:
                detections = self.face_detector.detect(small_frame)
                
                # Scale detections back to original size
                scaled_detections = []
                for d in detections:
                    x1, y1, x2, y2 = d["bbox"]
                    scaled_detections.append({
                        "bbox": [int(x1 * scale_x), int(y1 * scale_y), int(x2 * scale_x), int(y2 * scale_y)],
                        "confidence": d["confidence"]
                    })
                
                # 2. Face Tracking
                tracked_persons = self.face_tracker.update(scaled_detections)
                self.current_persons = tracked_persons
            else:
                tracked_persons = self.current_persons

            # 3. Mouth Movement Analysis (every 5th frame — Face Mesh is expensive)
            if frame_count % 5 == 0:
                mouth_results = self.mouth_detector.analyze_frame(frame, tracked_persons)
                self.current_mouth_results = mouth_results
            else:
                mouth_results = self.current_mouth_results if self.current_mouth_results else []

            # Record mouth activity for speaker mapping
            self.speaker_mapper.record_mouth_activity(mouth_results, elapsed)

            # 4. Face Cropping (at intervals — Cloudinary uploads are now async)
            face_urls = self.face_cropper.crop_and_store(frame, tracked_persons)

            # Update speaker face URLs in database only when new crops were made
            if face_urls and self.face_cropper.frame_count % self.face_cropper.crop_interval == 0:
                for pid, url in face_urls.items():
                    display = self.face_tracker.get_display_name(pid)
                    self.database.add_speaker(self.meeting_id, pid, url, display_name=display)

            # 5. Face Recognition (at intervals — expensive operation)
            # Only run on detection frames when we have fresh bboxes
            if frame_count % config.FACE_RECOGNITION_INTERVAL == 0 and frame_count % 3 == 0:
                for person in tracked_persons:
                    pid = person["person_id"]
                    x1, y1, x2, y2 = person["bbox"]
                    x1c, y1c = max(0, x1), max(0, y1)
                    x2c, y2c = min(w, x2), min(h, y2)
                    if x2c <= x1c or y2c <= y1c:
                        continue
                    face_crop = frame[y1c:y2c, x1c:x2c]
                    if face_crop.size == 0:
                        continue
                    try:
                        name, confidence = self.face_recognizer.identify(face_crop)
                        if name:
                            old_name = self.face_tracker.get_display_name(pid)
                            self.face_tracker.update_person_identity(pid, name)
                            self.speaker_mapper.update_display_name(pid, name)
                            self.database.update_speaker_display_name(
                                self.meeting_id, pid, name
                            )
                            if old_name != name:
                                print(f"[FaceRecognizer] Identified {pid} → {name} (confidence={confidence})")
                    except Exception as e:
                        pass

            # 6. Draw annotations directly on the frame (no copy needed — frame is discarded)
            self.face_tracker.draw_tracks(frame, tracked_persons)
            self.mouth_detector.draw_mouth_status(frame, mouth_results)

            # Add meeting info overlay
            elapsed_str = format_duration(elapsed)
            cv2.putText(frame, f"Meeting: {self.meeting_id} | {elapsed_str}",
                        (10, 30), cv2.FONT_HERSHEY_SIMPLEX, 0.7, (255, 255, 255), 2)
            cv2.putText(frame, f"Persons: {len(tracked_persons)}",
                        (10, 60), cv2.FONT_HERSHEY_SIMPLEX, 0.6, (0, 255, 255), 2)

            # Pre-encode JPEG for efficient streaming
            with self._frame_lock:
                self._latest_frame = frame
                _, buffer = cv2.imencode('.jpg', frame, [cv2.IMWRITE_JPEG_QUALITY, config.VIDEO_STREAM_QUALITY])
                self._latest_jpeg = buffer.tobytes()

            # Broadcast person updates every 15 frames (less SSE overhead)
            if frame_count % 15 == 0:
                active_speaker = self.mouth_detector.get_active_speaker(mouth_results)
                self.event_queue.put({
                    "type": "frame_update",
                    "persons": [
                        {
                            "person_id": p["person_id"],
                            "display_name": p.get("display_name", p["person_id"]),
                            "bbox": p["bbox"],
                            "is_speaking": any(
                                m["person_id"] == p["person_id"] and m["is_speaking"]
                                for m in mouth_results
                            ),
                            "face_url": face_urls.get(p["person_id"], "")
                        }
                        for p in tracked_persons
                    ],
                    "active_speaker": active_speaker,
                    "elapsed": elapsed_str,
                    "timestamp": elapsed
                })

            # Small delay to prevent maxing out CPU
            time.sleep(0.01)

    def _mapping_loop(self):
        """Speaker mapping loop: get transcripts and map to speakers."""
        while self.is_running:
            try:
                # Check for new transcripts
                transcript = self.transcriber.get_transcript(timeout=0.5)
                if transcript is None:
                    continue

                # Get current face URLs
                face_urls = self.face_cropper.get_all_face_urls()

                # Map transcript to speaker
                mapped = self.speaker_mapper.map_transcript(transcript, face_urls)

                if mapped:
                    self.all_transcripts.append(mapped)

                    # Store in database
                    self.database.add_transcript(self.meeting_id, mapped)

                    # Broadcast to WebSocket
                    self.event_queue.put({
                        "type": "new_transcript",
                        "transcript": mapped
                    })

                    print(f"[Pipeline] [{mapped['timestamp']}] {mapped['person_id']}: {mapped['text']}")

            except Exception as e:
                print(f"[Pipeline] Mapping error: {e}")
                time.sleep(0.5)

    def get_latest_frame(self):
        """Get the latest annotated video frame."""
        with self._frame_lock:
            if self._latest_frame is not None:
                return self._latest_frame.copy()
        return None

    def get_latest_frame_jpeg(self):
        """Get the latest pre-encoded JPEG bytes."""
        with self._frame_lock:
            return self._latest_jpeg

    def get_latest_frame_base64(self):
        """Get the latest frame as base64 string."""
        jpeg = self.get_latest_frame_jpeg()
        if jpeg:
            return base64.b64encode(jpeg).decode('utf-8')
        return None

    def get_meeting_data(self):
        """Get current meeting data summary."""
        elapsed = time.time() - self.start_time if self.start_time else 0
        return {
            "meeting_id": self.meeting_id,
            "is_running": self.is_running,
            "elapsed": format_duration(elapsed),
            "elapsed_seconds": elapsed,
            "person_count": len(self.current_persons),
            "persons": [
                {
                    "person_id": p["person_id"],
                    "display_name": p.get("display_name", p["person_id"]),
                    "face_url": self.face_cropper.get_latest_face_url(p["person_id"]) or "",
                    "is_speaking": any(
                        m["person_id"] == p["person_id"] and m["is_speaking"]
                        for m in self.current_mouth_results
                    )
                }
                for p in self.current_persons
            ],
            "transcripts": self.all_transcripts[-50:],  # Last 50 transcripts
            "total_transcripts": len(self.all_transcripts),
            "speaker_stats": self.speaker_mapper.get_speaker_stats()
        }

    def stop(self):
        """Stop the meeting pipeline."""
        if not self.is_running:
            return

        print("[Pipeline] Stopping meeting pipeline...")
        self.is_running = False

        # Stop components
        self.audio_capture.stop()
        self.transcriber.stop()

        # Wait for threads
        if self._video_thread:
            self._video_thread.join(timeout=5)
        if self._mapping_thread:
            self._mapping_thread.join(timeout=5)

        # Release camera
        if self.cap:
            self.cap.release()
            self.cap = None

        # Release MediaPipe resources
        self.face_detector.release()
        self.mouth_detector.release()

        # End meeting in database
        if self.meeting_id:
            self.database.end_meeting(self.meeting_id)

        # Broadcast stop event
        self.event_queue.put({
            "type": "meeting_ended",
            "meeting_id": self.meeting_id,
            "total_transcripts": len(self.all_transcripts)
        })

        print(f"[Pipeline] Meeting ended: {self.meeting_id}")
        print(f"[Pipeline] Total transcripts: {len(self.all_transcripts)}")

    def reset(self):
        """Full reset of the pipeline."""
        self.stop()
        self.face_tracker.reset()
        self.face_cropper.reset()
        self.speaker_mapper.reset()
        self.current_persons = []
        self.current_mouth_results = []
        self.all_transcripts = []
        self.meeting_id = None
        self.start_time = None


if __name__ == "__main__":
    # Quick standalone test
    pipeline = MeetingPipeline()

    try:
        meeting_id = pipeline.start("Test Meeting")
        if meeting_id:
            print(f"Meeting {meeting_id} started. Press Ctrl+C to stop.")

            while pipeline.is_running:
                # Display frame locally
                frame = pipeline.get_latest_frame()
                if frame is not None:
                    cv2.imshow("Meeting Intelligence", frame)
                    if cv2.waitKey(1) & 0xFF == ord('q'):
                        break

                time.sleep(0.03)

    except KeyboardInterrupt:
        print("\nStopping...")
    finally:
        pipeline.stop()
        cv2.destroyAllWindows()
