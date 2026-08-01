"""
Server: Flask HTTP API + WebSocket for real-time communication.
Serves the meeting dashboard API and streams real-time updates.
"""

import asyncio
import json
import threading
import time
import os
import sys
import base64
import queue
from dotenv import load_dotenv

# Load environment variables before anything else
load_dotenv()

from flask import Flask, jsonify, request, send_file, Response
from flask_cors import CORS

sys.path.append(os.path.dirname(os.path.abspath(__file__)))
import config
from main import MeetingPipeline
from modules.ai_analyzer import AIAnalyzer
from modules.face_recognizer import FaceRecognizer

# ─── Flask App ──────────────────────────────────────────────────
app = Flask(__name__)
CORS(app, resources={r"/api/*": {"origins": "*"}})

# Global pipeline instance
pipeline = MeetingPipeline()
analyzer = AIAnalyzer()

# ─── SSE Broadcast Manager ──────────────────────────────────────
class SSEManager:
    """Manages multi-client SSE broadcasting."""
    def __init__(self):
        self.clients = []
        self._lock = threading.Lock()

    def subscribe(self):
        q = queue.Queue()
        with self._lock:
            self.clients.append(q)
        return q

    def unsubscribe(self, q):
        with self._lock:
            if q in self.clients:
                self.clients.remove(q)

    def broadcast(self, data):
        with self._lock:
            for q in self.clients:
                q.put(data)

sse_manager = SSEManager()

def broadcaster_loop():
    """Bridges the pipeline's single queue to all SSE clients."""
    while True:
        try:
            # Block until an event is available in the pipeline queue
            event = pipeline.event_queue.get()
            if event:
                sse_manager.broadcast(event)
        except Exception as e:
            print(f"[Broadcaster] Error: {e}")
            time.sleep(0.1)

# Start broadcaster thread
threading.Thread(target=broadcaster_loop, daemon=True).start()


# ─── HTTP API Routes ────────────────────────────────────────────

@app.route("/api/health", methods=["GET"])
def health():
    """Health check endpoint."""
    return jsonify({"status": "ok", "timestamp": time.time()})


@app.route("/api/meeting/start", methods=["POST"])
def start_meeting():
    """Start a new meeting session."""
    data = request.get_json(silent=True) or {}
    title = data.get("title", None)

    meeting_id = pipeline.start(title)
    if meeting_id:
        return jsonify({
            "success": True,
            "meeting_id": meeting_id,
            "message": "Meeting started successfully"
        })
    else:
        return jsonify({
            "success": False,
            "message": "Failed to start meeting. Check camera/microphone."
        }), 500


@app.route("/api/meeting/stop", methods=["POST"])
def stop_meeting():
    """Stop the current meeting."""
    pipeline.stop()
    return jsonify({
        "success": True,
        "message": "Meeting stopped",
        "total_transcripts": len(pipeline.all_transcripts)
    })


@app.route("/api/meeting/status", methods=["GET"])
def meeting_status():
    """Get current meeting status and data."""
    if not pipeline.is_running and not pipeline.meeting_id:
        return jsonify({
            "is_running": False,
            "meeting_id": None,
            "message": "No active meeting"
        })

    return jsonify(pipeline.get_meeting_data())


@app.route("/api/meeting/<meeting_id>/data", methods=["GET"])
def get_meeting_data(meeting_id):
    """Get full data for a specific meeting, with duplicate speakers merged and ghosts filtered."""
    data = pipeline.database.get_meeting(meeting_id)
    if not data:
        return jsonify({"error": "Meeting not found"}), 404

    # Merge speakers that share the same display_name (e.g. p1 and p3 both = "Naveen")
    speakers = data.get("speakers", {})
    transcripts = data.get("transcripts", [])
    merged = {}
    pid_to_merged_key = {}

    # Collect all person_ids that actually spoke
    spoke_pids = set(t.get("person_id", "") for t in transcripts)

    for pid, info in speakers.items():
        display = info.get("display_name", pid)
        if display != pid and display in merged:
            # This person was already seen under a different tracker ID — merge
            existing = merged[display]
            existing["transcripts"] = existing.get("transcripts", []) + info.get("transcripts", [])
            if info.get("face_url") and not existing.get("face_url"):
                existing["face_url"] = info["face_url"]
            pid_to_merged_key[pid] = display
        else:
            key = display if display != pid else pid
            merged[key] = dict(info)
            merged[key]["display_name"] = display
            pid_to_merged_key[pid] = key

    # Filter out ghost participants: keep only those who:
    # 1. Were recognized by face recognition (display_name != person_id), OR
    # 2. Actually spoke (have transcripts attributed to them)
    filtered = {}
    for key, info in merged.items():
        display = info.get("display_name", key)
        person_id = info.get("person_id", key)
        has_transcripts = person_id in spoke_pids or key in spoke_pids
        is_recognized = display != person_id  # Face recognition gave a name
        has_own_transcripts = len(info.get("transcripts", [])) > 0

        if is_recognized or has_transcripts or has_own_transcripts:
            filtered[key] = info

    data["speakers"] = filtered

    # Update transcript display_names
    for t in transcripts:
        old_pid = t.get("person_id", "")
        if old_pid in pid_to_merged_key:
            merged_key = pid_to_merged_key[old_pid]
            merged_info = filtered.get(merged_key, merged.get(merged_key, {}))
            t["display_name"] = merged_info.get("display_name", old_pid)

    return jsonify(data)


@app.route("/api/meetings", methods=["GET"])
def list_meetings():
    """List all meetings."""
    meetings = pipeline.database.list_meetings()
    return jsonify({"meetings": meetings})


@app.route("/api/meeting/transcripts", methods=["GET"])
def get_transcripts():
    """Get all transcripts for the current meeting."""
    return jsonify({
        "transcripts": pipeline.all_transcripts,
        "total": len(pipeline.all_transcripts)
    })


@app.route("/api/meeting/language", methods=["POST"])
def set_language():
    """Set the STT language dynamically."""
    data = request.json or {}
    lang = data.get("language", "en-US")
    if hasattr(pipeline, "transcriber") and pipeline.transcriber:
        pipeline.transcriber.language = lang
        return jsonify({"success": True, "language": lang})
    return jsonify({"error": "Transcriber not initialized"}), 400


@app.route("/api/meeting/<meeting_id>/analyze", methods=["GET"])
def analyze_meeting(meeting_id):
    """Trigger AI analysis for a specific meeting."""
    data = pipeline.database.get_meeting(meeting_id)
    if not data:
        return jsonify({"error": "Meeting not found"}), 404
        
    analysis = analyzer.analyze_meeting(data)
    return jsonify(analysis)


@app.route("/api/meeting/live/analyze", methods=["GET"])
def analyze_live_meeting():
    """Trigger AI analysis for the current active meeting."""
    if not pipeline.is_running and not pipeline.meeting_id:
        return jsonify({"error": "No active meeting"}), 400
        
    data = pipeline.get_meeting_data()
    analysis = analyzer.analyze_meeting(data)
    return jsonify(analysis)


@app.route("/api/meeting/<meeting_id>", methods=["DELETE"])
def delete_meeting(meeting_id):
    """Delete a meeting from storage."""
    success = pipeline.database.delete_meeting(meeting_id)
    if success:
        return jsonify({"success": True, "message": "Meeting deleted."})
    return jsonify({"error": "Failed to delete meeting."}), 500


@app.route("/api/search", methods=["GET"])
def search_transcripts():
    """Global search across all meeting transcripts."""
    query = request.args.get("q", "").strip().lower()
    if not query:
        return jsonify({"results": []})
        
    results = []
    meetings = pipeline.database.list_meetings()
    
    for m in meetings:
        mid = m["meeting_id"]
        data = pipeline.database.get_meeting(mid)
        if not data:
            continue
            
        transcripts = data.get("transcripts", [])
        m_title = data.get("title", f"Meeting {mid}")
        
        for t in transcripts:
            text = t.get("text", "")
            if query in text.lower():
                # Provide some context by including speaker and timestamp
                speaker = t.get("display_name", t.get("person_id", "Unknown"))
                timestamp = t.get("timestamp", "00:00")
                results.append({
                    "meeting_id": mid,
                    "meeting_title": m_title,
                    "text": text,
                    "speaker": speaker,
                    "timestamp": timestamp,
                    "meeting_date": data.get("created_at", 0)
                })
                
    # Sort by meeting date descending, then timestamp ascending (approximate)
    results.sort(key=lambda x: (x["meeting_date"], x["timestamp"]), reverse=True)
    return jsonify({"results": results})


# ─── Face Image Serving ─────────────────────────────────────────


@app.route("/api/meeting/<meeting_id>/faces/<filename>", methods=["GET"])
def serve_meeting_face(meeting_id, filename):
    """Serve a locally stored face image from a specific meeting folder."""
    filepath = os.path.join(config.MEETING_STORAGE, meeting_id, "faces", filename)
    if os.path.exists(filepath):
        return send_file(filepath, mimetype="image/jpeg")
    return jsonify({"error": "Image not found"}), 404


# ─── Face Registry API ──────────────────────────────────────────

@app.route("/api/registry/persons", methods=["GET"])
def list_registry_persons():
    """List all registered persons."""
    persons = pipeline.face_recognizer.get_all_persons()
    return jsonify({"persons": persons})


@app.route("/api/registry/persons", methods=["POST"])
def register_person():
    """Register a new person with a face image."""
    import cv2
    import numpy as np

    name = request.form.get("name", "").strip()
    if not name:
        return jsonify({"success": False, "message": "Name is required."}), 400

    face_file = request.files.get("face")
    if not face_file:
        return jsonify({"success": False, "message": "Face image is required."}), 400

    # Read image from upload
    file_bytes = np.frombuffer(face_file.read(), np.uint8)
    img = cv2.imdecode(file_bytes, cv2.IMREAD_COLOR)
    if img is None:
        return jsonify({"success": False, "message": "Invalid image file."}), 400

    result = pipeline.face_recognizer.register_person(name, img)
    status = 200 if result["success"] else 400
    return jsonify(result), status


@app.route("/api/registry/persons/<name>", methods=["PUT"])
def update_registry_person(name):
    """Update a registered person's name or face."""
    import cv2
    import numpy as np

    new_name = request.form.get("new_name", "").strip() or None
    face_file = request.files.get("face")
    face_image = None

    if face_file:
        file_bytes = np.frombuffer(face_file.read(), np.uint8)
        face_image = cv2.imdecode(file_bytes, cv2.IMREAD_COLOR)

    result = pipeline.face_recognizer.update_person(name, new_name=new_name, face_image=face_image)
    status = 200 if result["success"] else 400
    return jsonify(result), status


@app.route("/api/registry/persons/<name>", methods=["DELETE"])
def delete_registry_person(name):
    """Remove a person from the registry."""
    result = pipeline.face_recognizer.delete_person(name)
    status = 200 if result["success"] else 404
    return jsonify(result), status


@app.route("/api/registry/faces/<filename>", methods=["GET"])
def serve_registry_face(filename):
    """Serve a registered person's face image."""
    filepath = os.path.join(config.FACE_REGISTRY_IMAGES, filename)
    if os.path.exists(filepath):
        return send_file(filepath, mimetype="image/jpeg")
    return jsonify({"error": "Image not found"}), 404


@app.route("/api/registry/identify", methods=["POST"])
def test_identify():
    """Test-identify a face image against the registry."""
    import cv2
    import numpy as np

    face_file = request.files.get("face")
    if not face_file:
        return jsonify({"error": "Face image is required."}), 400

    file_bytes = np.frombuffer(face_file.read(), np.uint8)
    img = cv2.imdecode(file_bytes, cv2.IMREAD_COLOR)
    if img is None:
        return jsonify({"error": "Invalid image file."}), 400

    name, confidence = pipeline.face_recognizer.identify(img)
    return jsonify({
        "identified": name is not None,
        "name": name,
        "confidence": confidence
    })


# ─── Video Stream ────────────────────────────────────────────────

def generate_video_stream():
    """Generator for MJPEG video stream."""
    while True:
        frame_bytes = pipeline.get_latest_frame_jpeg()
        if frame_bytes:
            yield (b'--frame\r\n'
                   b'Content-Type: image/jpeg\r\n\r\n' +
                   frame_bytes + b'\r\n')
        time.sleep(0.01)  # ~100 fps limit (allows smoother rendering)


@app.route("/api/video/stream")
def video_stream():
    """MJPEG video stream endpoint."""
    return Response(
        generate_video_stream(),
        mimetype='multipart/x-mixed-replace; boundary=frame'
    )


@app.route("/api/video/frame")
def video_frame():
    """Get a single video frame as base64."""
    frame_b64 = pipeline.get_latest_frame_base64()
    if frame_b64:
        return jsonify({"frame": frame_b64})
    return jsonify({"frame": None})


# ─── Server-Sent Events (SSE) for real-time updates ─────────────

def event_stream():
    """Generator for SSE event stream (multi-client safe)."""
    q = sse_manager.subscribe()
    try:
        while True:
            try:
                # Wait for broadcasted events
                event = q.get(timeout=2.0)
                data = json.dumps(event)
                yield f"data: {data}\n\n"
            except queue.Empty:
                # Send heartbeat to keep connection alive
                yield f"data: {json.dumps({'type': 'heartbeat'})}\n\n"
    finally:
        sse_manager.unsubscribe(q)


@app.route("/api/events")
def sse_events():
    """Server-Sent Events endpoint for real-time updates."""
    return Response(
        event_stream(),
        mimetype='text/event-stream',
        headers={
            'Cache-Control': 'no-cache',
            'Connection': 'keep-alive',
            'Access-Control-Allow-Origin': '*'
        }
    )


# ─── Main ────────────────────────────────────────────────────────

if __name__ == "__main__":
    print("=" * 60)
    print("  AI Meeting Intelligence System - Server")
    print("=" * 60)
    print(f"  HTTP API:      http://localhost:{config.HTTP_PORT}")
    print(f"  Video Stream:  http://localhost:{config.HTTP_PORT}/api/video/stream")
    print(f"  SSE Events:    http://localhost:{config.HTTP_PORT}/api/events")
    print(f"  Dashboard:     http://localhost:5173")
    print("=" * 60)

    app.run(
        host=config.HTTP_HOST,
        port=config.HTTP_PORT,
        debug=False,
        threaded=True
    )
