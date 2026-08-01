"""
Face Cropping & Storage Module.
Crops detected faces from frames and stores them in meeting-specific folders.
Uses Cloudinary as primary storage (if enabled) and local storage as backup.
Cloudinary uploads are ASYNC to prevent blocking the video processing thread.
"""

import cv2
import os
import time
import sys
import threading
from PIL import Image
import numpy as np

sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import config
from utils.helpers import ensure_directory


class FaceCropper:
    """Crop and store face images from video frames."""

    def __init__(self, meeting_id=None):
        self.meeting_id = meeting_id
        self.crop_interval = config.FACE_CROP_INTERVAL
        self.padding = config.FACE_CROP_PADDING
        self.image_size = config.FACE_IMAGE_SIZE

        self.frame_count = 0
        self.face_urls = {}  # person_id -> latest face image URL/path
        self.save_dir = None
        self._upload_lock = threading.Lock()

        # Determine if Cloudinary should be used
        self.use_cloudinary = self._get_env_bool("USE_CLOUDINARY")
        if self.use_cloudinary:
            try:
                import cloudinary
                import cloudinary.uploader
                cloudinary.config(
                    cloud_name=config.CLOUDINARY_CLOUD_NAME,
                    api_key=config.CLOUDINARY_API_KEY,
                    api_secret=config.CLOUDINARY_API_SECRET,
                    secure=True
                )
                self.cloudinary_uploader = cloudinary.uploader
                print("[FaceCropper] Cloudinary initialized successfully.")
            except Exception as e:
                print(f"[FaceCropper] Cloudinary setup failed: {e}. Using local storage.")
                self.use_cloudinary = False

        if meeting_id:
            self.set_meeting_id(meeting_id)

    def _get_env_bool(self, key, default=False):
        """Helper to get boolean from env."""
        val = os.getenv(key, str(default)).lower()
        return val in ("true", "1", "yes")

    def set_meeting_id(self, meeting_id):
        """Update the storage directory for the current meeting."""
        self.meeting_id = meeting_id
        # storage/meetings/{meeting_id}/faces
        self.save_dir = os.path.join(config.MEETING_STORAGE, meeting_id, "faces")
        ensure_directory(self.save_dir)
        print(f"[FaceCropper] Storage path set: {self.save_dir}")

    def crop_and_store(self, frame, tracked_persons, force=False):
        """
        Crop faces from frame and store them.
        Cloudinary uploads happen in background threads to avoid blocking video.
        """
        self.frame_count += 1
        if not self.save_dir:
            return self.face_urls

        h, w = frame.shape[:2]

        for person in tracked_persons:
            pid = person["person_id"]
            
            # If this is the FIRST time we see this person, force a crop immediately
            is_new_person = pid not in self.face_urls
            
            if not force and not is_new_person and (self.frame_count % self.crop_interval != 0):
                continue

            x1, y1, x2, y2 = person["bbox"]

            # Add padding
            x1 = max(0, x1 - self.padding)
            y1 = max(0, y1 - self.padding)
            x2 = min(w, x2 + self.padding)
            y2 = min(h, y2 + self.padding)

            # Crop face
            face_crop = frame[y1:y2, x1:x2]
            if face_crop.size == 0:
                continue

            # Resize
            face_crop = cv2.resize(face_crop, self.image_size)

            # Local Save path
            filename = f"{pid}.jpg"
            filepath = os.path.join(self.save_dir, filename)
            cv2.imwrite(filepath, face_crop)

            # Primary Storage: Cloudinary (async) or local
            if self.use_cloudinary:
                # Set a local URL immediately so the UI has something
                local_url = f"/api/meeting/{self.meeting_id}/faces/{pid}.jpg"
                if is_new_person:
                    self.face_urls[pid] = local_url
                # Upload to Cloudinary in background thread
                threading.Thread(
                    target=self._async_upload_cloudinary,
                    args=(filepath, pid),
                    daemon=True
                ).start()
            else:
                url = f"/api/meeting/{self.meeting_id}/faces/{pid}.jpg"
                self.face_urls[pid] = url

            if is_new_person:
                print(f"[FaceCropper] Initial face crop for {pid} saved successfully.")

        return self.face_urls

    def _async_upload_cloudinary(self, filepath, person_id):
        """Upload face image to Cloudinary in background thread."""
        try:
            folder_name = f"meeting_intelligence/{self.meeting_id}"
            result = self.cloudinary_uploader.upload(
                filepath,
                folder=folder_name,
                public_id=person_id,
                overwrite=True,
                resource_type="image"
            )
            url = result["secure_url"]
            with self._upload_lock:
                self.face_urls[person_id] = url
        except Exception as e:
            print(f"[FaceCropper] Cloudinary upload failed for {person_id}: {e}")
            with self._upload_lock:
                self.face_urls[person_id] = f"/api/meeting/{self.meeting_id}/faces/{person_id}.jpg"

    def get_latest_face_url(self, person_id):
        return self.face_urls.get(person_id, None)

    def get_all_face_urls(self):
        """Get all current face URLs."""
        return dict(self.face_urls)

    def reset(self):
        """Reset state but keep meeting_id if it's set."""
        self.frame_count = 0
        self.face_urls = {}
