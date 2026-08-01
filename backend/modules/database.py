"""
Database Storage Module.
Handles Firebase Firestore and local JSON fallback storage.
Organizes data into meeting-specific directories.
"""

import json
import os
import time
import uuid
import sys

sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import config
from utils.helpers import ensure_directory, save_json, load_json


class Database:
    """Store meeting data in Firebase Firestore or local JSON."""

    def __init__(self):
        self.use_firebase = self._get_env_bool("USE_FIREBASE")
        self.db = None
        self.current_meeting_id = None

        # Local storage base
        self.local_meetings_dir = config.MEETING_STORAGE
        ensure_directory(self.local_meetings_dir)

        if self.use_firebase:
            self._init_firebase()

    def _get_env_bool(self, key, default=False):
        """Helper to get boolean from env."""
        val = os.getenv(key, str(default)).lower()
        return val in ("true", "1", "yes")

    def _init_firebase(self):
        """Initialize Firebase Firestore."""
        try:
            import firebase_admin
            from firebase_admin import credentials, firestore

            if not firebase_admin._apps:
                # Try JSON from env first, then file path
                service_json = config.FIREBASE_SERVICE_ACCOUNT_JSON.strip()
                if service_json:
                    # Remove potential surrounding single/double quotes from .env
                    if (service_json.startswith("'") and service_json.endswith("'")) or \
                       (service_json.startswith('"') and service_json.endswith('"')):
                        service_json = service_json[1:-1].strip()
                        
                    try:
                        cred_dict = json.loads(service_json)
                        cred = credentials.Certificate(cred_dict)
                        print("[Database] Using Firebase credentials from environment variable.")
                    except Exception as e:
                        print(f"[Database] Error parsing FIREBASE_SERVICE_ACCOUNT_JSON: {e}")
                        cred = credentials.Certificate(config.FIREBASE_CREDENTIALS_PATH)
                else:
                    cred = credentials.Certificate(config.FIREBASE_CREDENTIALS_PATH)
                
                firebase_admin.initialize_app(cred)

            self.db = firestore.client()
            print("[Database] Firebase Firestore initialized successfully.")
        except Exception as e:
            print(f"[Database] Firebase init failed: {e}. Falling back to local.")
            self.use_firebase = False

    def create_meeting(self, title=None):
        """Create a new meeting session with its own storage directory."""
        meeting_id = str(uuid.uuid4())[:8]
        self.current_meeting_id = meeting_id

        # Setup meeting directory
        meeting_dir = ensure_directory(os.path.join(self.local_meetings_dir, meeting_id))
        ensure_directory(os.path.join(meeting_dir, "faces"))

        meeting_data = {
            "meeting_id": meeting_id,
            "title": title or f"Meeting {meeting_id}",
            "created_at": time.time(),
            "status": "active",
            "speakers": {},
            "transcripts": []
        }

        if self.use_firebase:
            try:
                self.db.collection("meetings").document(meeting_id).set(meeting_data)
            except Exception as e:
                print(f"[Database] Firebase write failed: {e}")

        # Save locally in its own folder
        filepath = os.path.join(meeting_dir, "meeting_data.json")
        save_json(meeting_data, filepath)

        print(f"[Database] Meeting created: {meeting_id} (Storage: {meeting_dir})")
        return meeting_id

    def add_speaker(self, meeting_id, person_id, face_url="", display_name=None):
        """Add or update a speaker."""
        speaker_data = {
            "person_id": person_id,
            "display_name": display_name or person_id,
            "face_url": face_url,
            "joined_at": time.time(),
            "transcripts": []
        }

        if self.use_firebase:
            try:
                ref = self.db.collection("meetings").document(meeting_id)
                ref.update({f"speakers.{person_id}": speaker_data})
            except Exception as e:
                print(f"[Database] Firebase speaker update failed: {e}")

        # Update local — preserve existing transcripts if speaker already exists
        meeting_dir = os.path.join(self.local_meetings_dir, meeting_id)
        filepath = os.path.join(meeting_dir, "meeting_data.json")
        data = load_json(filepath)
        if data:
            if "speakers" not in data:
                data["speakers"] = {}
            existing = data["speakers"].get(person_id, {})
            # Preserve transcripts from existing speaker entry
            speaker_data["transcripts"] = existing.get("transcripts", [])
            # Preserve joined_at if already set
            if "joined_at" in existing:
                speaker_data["joined_at"] = existing["joined_at"]
            data["speakers"][person_id] = speaker_data
            save_json(data, filepath)

    def update_speaker_display_name(self, meeting_id, person_id, display_name):
        """Update a speaker's display_name after face recognition."""
        if self.use_firebase:
            try:
                ref = self.db.collection("meetings").document(meeting_id)
                ref.update({f"speakers.{person_id}.display_name": display_name})
            except Exception as e:
                print(f"[Database] Firebase display_name update failed: {e}")

        meeting_dir = os.path.join(self.local_meetings_dir, meeting_id)
        filepath = os.path.join(meeting_dir, "meeting_data.json")
        data = load_json(filepath)
        if data and person_id in data.get("speakers", {}):
            data["speakers"][person_id]["display_name"] = display_name
            save_json(data, filepath)

    def add_transcript(self, meeting_id, mapped_transcript):
        """Add a mapped transcript."""
        transcript_entry = {
            "person_id": mapped_transcript.get("person_id", "unknown"),
            "text": mapped_transcript.get("text", ""),
            "timestamp": mapped_transcript.get("timestamp", ""),
            "raw_timestamp": mapped_transcript.get("raw_timestamp", 0),
            "confidence": mapped_transcript.get("confidence", 0),
            "face_url": mapped_transcript.get("face_url", ""),
            "created_at": time.time()
        }

        if self.use_firebase:
            try:
                from google.cloud.firestore_v1 import ArrayUnion
                ref = self.db.collection("meetings").document(meeting_id)
                ref.update({"transcripts": ArrayUnion([transcript_entry])})
                pid = transcript_entry["person_id"]
                ref.update({f"speakers.{pid}.transcripts": ArrayUnion([transcript_entry])})
            except Exception as e:
                print(f"[Database] Firebase transcript update failed: {e}")

        # Update local
        meeting_dir = os.path.join(self.local_meetings_dir, meeting_id)
        filepath = os.path.join(meeting_dir, "meeting_data.json")
        data = load_json(filepath)
        if data:
            if "transcripts" not in data:
                data["transcripts"] = []
            data["transcripts"].append(transcript_entry)
            pid = transcript_entry["person_id"]
            if pid in data.get("speakers", {}):
                if "transcripts" not in data["speakers"][pid]:
                    data["speakers"][pid]["transcripts"] = []
                data["speakers"][pid]["transcripts"].append(transcript_entry)
            save_json(data, filepath)

    def update_speaker_face(self, meeting_id, person_id, face_url):
        """Update face URL."""
        if self.use_firebase:
            try:
                ref = self.db.collection("meetings").document(meeting_id)
                ref.update({f"speakers.{person_id}.face_url": face_url})
            except Exception as e:
                print(f"[Database] Firebase face update failed: {e}")

        meeting_dir = os.path.join(self.local_meetings_dir, meeting_id)
        filepath = os.path.join(meeting_dir, "meeting_data.json")
        data = load_json(filepath)
        if data and person_id in data.get("speakers", {}):
            data["speakers"][person_id]["face_url"] = face_url
            save_json(data, filepath)

    def end_meeting(self, meeting_id):
        """End a meeting."""
        end_data = {"status": "ended", "ended_at": time.time()}
        if self.use_firebase:
            try:
                self.db.collection("meetings").document(meeting_id).update(end_data)
            except Exception as e:
                print(f"[Database] Firebase end meeting failed: {e}")

        meeting_dir = os.path.join(self.local_meetings_dir, meeting_id)
        filepath = os.path.join(meeting_dir, "meeting_data.json")
        data = load_json(filepath)
        if data:
            data.update(end_data)
            save_json(data, filepath)
        print(f"[Database] Meeting ended: {meeting_id}")

    def delete_meeting(self, meeting_id):
        """Delete a meeting completely."""
        import shutil
        
        if self.use_firebase:
            try:
                self.db.collection("meetings").document(meeting_id).delete()
            except Exception as e:
                print(f"[Database] Firebase delete failed: {e}")

        meeting_dir = os.path.join(self.local_meetings_dir, meeting_id)
        if os.path.exists(meeting_dir):
            try:
                shutil.rmtree(meeting_dir)
                print(f"[Database] Meeting deleted locally: {meeting_id}")
            except Exception as e:
                print(f"[Database] Local delete failed: {e}")
                return False
        return True

    def get_meeting(self, meeting_id):
        """Get meeting data from local folder."""
        filepath = os.path.join(self.local_meetings_dir, meeting_id, "meeting_data.json")
        return load_json(filepath)

    def list_meetings(self):
        """List all meeting folders."""
        meetings = []
        if os.path.exists(self.local_meetings_dir):
            for d in os.listdir(self.local_meetings_dir):
                dir_path = os.path.join(self.local_meetings_dir, d)
                if os.path.isdir(dir_path):
                    json_path = os.path.join(dir_path, "meeting_data.json")
                    data = load_json(json_path)
                    if data:
                        meetings.append({
                            "meeting_id": data.get("meeting_id"),
                            "title": data.get("title"),
                            "status": data.get("status"),
                            "created_at": data.get("created_at")
                        })
        return sorted(meetings, key=lambda x: x["created_at"], reverse=True)
