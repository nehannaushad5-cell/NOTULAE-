"""
Face Recognition Module.
Uses dlib's CNN model (via face_recognition library) to generate 128-d face
embeddings, maintain a named person registry, and identify faces in real-time.
"""

import os
import sys
import time
import json
import threading
import numpy as np
import cv2
import face_recognition

sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import config
from utils.helpers import ensure_directory, save_json, load_json


class FaceRecognizer:
    """Manage a face registry and identify people by their face embeddings."""

    def __init__(self):
        self.registry = {}              # {name: {"embeddings": [...], "face_url": ..., ...}}
        self.tolerance = config.FACE_RECOGNITION_TOLERANCE
        self.model = config.FACE_RECOGNITION_MODEL
        self.registry_path = config.FACE_REGISTRY_PATH
        self.images_dir = config.FACE_REGISTRY_IMAGES
        self.max_embeddings = config.MAX_EMBEDDINGS_PER_PERSON
        self._lock = threading.Lock()

        ensure_directory(self.images_dir)
        self._load_registry()
        print(f"[FaceRecognizer] Initialized – {len(self.registry)} persons registered, model={self.model}")

    # ──────────────────────────────────────────────────────────────
    # Registry persistence
    # ──────────────────────────────────────────────────────────────

    def _load_registry(self):
        """Load the face registry from disk."""
        data = load_json(self.registry_path)
        if not data:
            self.registry = {}
            return

        # Convert stored lists back to numpy arrays
        for name, info in data.items():
            embeddings = [np.array(e) for e in info.get("embeddings", [])]
            self.registry[name] = {
                "embeddings": embeddings,
                "face_url": info.get("face_url", ""),
                "registered_at": info.get("registered_at", 0),
            }

    def _save_registry(self):
        """Persist registry to disk (thread-safe)."""
        serializable = {}
        for name, info in self.registry.items():
            serializable[name] = {
                "embeddings": [e.tolist() for e in info["embeddings"]],
                "face_url": info.get("face_url", ""),
                "registered_at": info.get("registered_at", 0),
            }
        save_json(serializable, self.registry_path)

    # ──────────────────────────────────────────────────────────────
    # Registration
    # ──────────────────────────────────────────────────────────────

    def register_person(self, name, face_image):
        """
        Register a person with a face image.

        Args:
            name:       Display name for this person (e.g. "Naveen").
            face_image: BGR numpy array (from cv2) or file path string.

        Returns:
            dict: {"success": bool, "message": str, "face_url": str}
        """
        # Load image if path
        if isinstance(face_image, str):
            face_image = cv2.imread(face_image)
            if face_image is None:
                return {"success": False, "message": "Could not read image file."}

        # Convert BGR → RGB for face_recognition
        rgb = cv2.cvtColor(face_image, cv2.COLOR_BGR2RGB)

        # Detect faces
        face_locations = face_recognition.face_locations(rgb, model=self.model)
        if not face_locations:
            return {"success": False, "message": "No face detected in the image."}

        # Use the largest face (closest to camera)
        if len(face_locations) > 1:
            face_locations = sorted(
                face_locations,
                key=lambda loc: (loc[2] - loc[0]) * (loc[1] - loc[3]),
                reverse=True,
            )

        # Generate 128-d embedding
        encodings = face_recognition.face_encodings(rgb, [face_locations[0]])
        if not encodings:
            return {"success": False, "message": "Failed to compute face embedding."}

        embedding = encodings[0]

        # Save face image locally
        safe_name = name.lower().replace(" ", "_")
        img_path = os.path.join(self.images_dir, f"{safe_name}.jpg")
        cv2.imwrite(img_path, face_image)
        face_url = f"/api/registry/faces/{safe_name}.jpg"

        with self._lock:
            if name in self.registry:
                # Add another embedding sample (up to max)
                embeds = self.registry[name]["embeddings"]
                if len(embeds) < self.max_embeddings:
                    embeds.append(embedding)
                else:
                    # Replace oldest
                    embeds.pop(0)
                    embeds.append(embedding)
                self.registry[name]["face_url"] = face_url
            else:
                self.registry[name] = {
                    "embeddings": [embedding],
                    "face_url": face_url,
                    "registered_at": time.time(),
                }
            self._save_registry()

        print(f"[FaceRecognizer] Registered: {name} ({len(self.registry[name]['embeddings'])} samples)")
        return {"success": True, "message": f"'{name}' registered successfully.", "face_url": face_url}

    # ──────────────────────────────────────────────────────────────
    # Identification
    # ──────────────────────────────────────────────────────────────

    def identify(self, face_crop):
        """
        Identify a face crop against the registry.

        Args:
            face_crop: BGR numpy array of a cropped face.

        Returns:
            tuple: (name: str | None, confidence: float)
                   name is None when no match is found.
                   confidence is 1 - distance (higher = better match).
        """
        if not self.registry:
            return None, 0.0

        rgb = cv2.cvtColor(face_crop, cv2.COLOR_BGR2RGB)

        # Use "hog" for live-speed identification regardless of registry model
        encodings = face_recognition.face_encodings(rgb)
        if not encodings:
            return None, 0.0

        unknown_encoding = encodings[0]

        best_name = None
        best_distance = float("inf")

        with self._lock:
            for name, info in self.registry.items():
                for known_encoding in info["embeddings"]:
                    distance = face_recognition.face_distance([known_encoding], unknown_encoding)[0]
                    if distance < best_distance:
                        best_distance = distance
                        best_name = name

        if best_distance <= self.tolerance:
            confidence = round(max(0.0, 1.0 - best_distance), 2)
            return best_name, confidence
        return None, 0.0

    def identify_batch(self, face_crops):
        """
        Identify multiple face crops at once (more efficient).

        Args:
            face_crops: list of (person_id, face_crop_bgr) tuples.

        Returns:
            dict: {person_id: {"name": str|None, "confidence": float}}
        """
        results = {}
        for pid, crop in face_crops:
            name, confidence = self.identify(crop)
            results[pid] = {"name": name, "confidence": confidence}
        return results

    # ──────────────────────────────────────────────────────────────
    # Registry management
    # ──────────────────────────────────────────────────────────────

    def get_all_persons(self):
        """Return list of registered person dicts."""
        persons = []
        with self._lock:
            for name, info in self.registry.items():
                persons.append({
                    "name": name,
                    "face_url": info.get("face_url", ""),
                    "samples": len(info.get("embeddings", [])),
                    "registered_at": info.get("registered_at", 0),
                })
        return persons

    def delete_person(self, name):
        """Remove a person from the registry."""
        with self._lock:
            if name not in self.registry:
                return {"success": False, "message": f"'{name}' not found in registry."}

            # Delete image file
            safe_name = name.lower().replace(" ", "_")
            img_path = os.path.join(self.images_dir, f"{safe_name}.jpg")
            if os.path.exists(img_path):
                os.remove(img_path)

            del self.registry[name]
            self._save_registry()

        print(f"[FaceRecognizer] Deleted: {name}")
        return {"success": True, "message": f"'{name}' removed from registry."}

    def update_person(self, old_name, new_name=None, face_image=None):
        """Rename a person and/or update their face image."""
        with self._lock:
            if old_name not in self.registry:
                return {"success": False, "message": f"'{old_name}' not found."}

            info = self.registry[old_name]

            # Handle rename
            target_name = new_name if new_name else old_name
            if new_name and new_name != old_name:
                if new_name in self.registry:
                    return {"success": False, "message": f"'{new_name}' already exists."}
                # Rename image file
                old_safe = old_name.lower().replace(" ", "_")
                new_safe = new_name.lower().replace(" ", "_")
                old_img = os.path.join(self.images_dir, f"{old_safe}.jpg")
                new_img = os.path.join(self.images_dir, f"{new_safe}.jpg")
                if os.path.exists(old_img):
                    os.rename(old_img, new_img)
                info["face_url"] = f"/api/registry/faces/{new_safe}.jpg"
                del self.registry[old_name]
                self.registry[new_name] = info

        # If a new face image is provided, re-register
        if face_image is not None:
            return self.register_person(target_name, face_image)

        with self._lock:
            self._save_registry()

        return {"success": True, "message": f"Updated to '{target_name}'."}

    def get_person(self, name):
        """Get a single person's info."""
        with self._lock:
            info = self.registry.get(name)
            if not info:
                return None
            return {
                "name": name,
                "face_url": info.get("face_url", ""),
                "samples": len(info.get("embeddings", [])),
                "registered_at": info.get("registered_at", 0),
            }
