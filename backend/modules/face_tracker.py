"""
Face Tracking Module.
Wraps the SORT algorithm to provide persistent face tracking with unique IDs.
Supports identity overrides from face recognition.
"""

import numpy as np
import sys
import os

sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import config
from utils.sort import Sort
from utils.helpers import generate_person_id


class FaceTracker:
    """Track faces across frames using SORT algorithm."""

    def __init__(self, max_age=None, min_hits=None, iou_threshold=None):
        self.max_age = max_age or config.TRACKER_MAX_AGE
        self.min_hits = min_hits or config.TRACKER_MIN_HITS
        self.iou_threshold = iou_threshold or config.TRACKER_IOU_THRESHOLD

        self.tracker = Sort(
            max_age=self.max_age,
            min_hits=self.min_hits,
            iou_threshold=self.iou_threshold
        )

        # Map tracker IDs to person IDs
        self.person_map = {}
        # Map person IDs (p1, p2) to recognized names ("Naveen", "John")
        self.recognized_names = {}

    def update(self, detections):
        """
        Update tracker with new detections.

        Args:
            detections: numpy array of shape (N, 5) [x1, y1, x2, y2, confidence]
                        or list of detection dicts with "bbox" and "confidence"

        Returns:
            List of tracked persons:
            [
                {
                    "person_id": "p1",
                    "display_name": "Naveen" or "p1",
                    "tracker_id": 1,
                    "bbox": [x1, y1, x2, y2]
                },
                ...
            ]
        """
        # Convert list of dicts to numpy array if needed
        if isinstance(detections, list):
            if len(detections) == 0:
                det_array = np.empty((0, 5))
            else:
                det_array = np.array([
                    [d["bbox"][0], d["bbox"][1], d["bbox"][2], d["bbox"][3], d["confidence"]]
                    for d in detections
                ])
        else:
            det_array = detections

        # Update SORT tracker
        tracked = self.tracker.update(det_array)

        results = []
        for t in tracked:
            x1, y1, x2, y2, track_id = t
            track_id = int(track_id)

            # Map to person_id
            if track_id not in self.person_map:
                self.person_map[track_id] = generate_person_id(track_id)

            pid = self.person_map[track_id]
            display_name = self.recognized_names.get(pid, pid)

            results.append({
                "person_id": pid,
                "display_name": display_name,
                "tracker_id": track_id,
                "bbox": [int(x1), int(y1), int(x2), int(y2)]
            })

        return results

    def update_person_identity(self, person_id, recognized_name):
        """
        Override a generic person_id with a recognized name.

        Args:
            person_id: The generic ID (e.g. "p1")
            recognized_name: The real name (e.g. "Naveen")
        """
        self.recognized_names[person_id] = recognized_name

    def get_display_name(self, person_id):
        """Get the display name for a person (recognized name or generic ID)."""
        return self.recognized_names.get(person_id, person_id)

    def draw_tracks(self, frame, tracked_persons, color=(0, 255, 0), thickness=2):
        """Draw tracked person bounding boxes with IDs on frame."""
        import cv2

        colors = [
            (0, 255, 0), (255, 0, 0), (0, 0, 255),
            (255, 255, 0), (0, 255, 255), (255, 0, 255),
            (128, 255, 0), (255, 128, 0), (0, 128, 255),
        ]

        for person in tracked_persons:
            x1, y1, x2, y2 = person["bbox"]
            display = person.get("display_name", person["person_id"])
            tid = person["tracker_id"]
            c = colors[tid % len(colors)]

            cv2.rectangle(frame, (x1, y1), (x2, y2), c, thickness)

            label = f"{display}"
            label_size, _ = cv2.getTextSize(label, cv2.FONT_HERSHEY_SIMPLEX, 0.7, 2)
            cv2.rectangle(frame, (x1, y1 - label_size[1] - 10), (x1 + label_size[0], y1), c, -1)
            cv2.putText(frame, label, (x1, y1 - 5),
                        cv2.FONT_HERSHEY_SIMPLEX, 0.7, (255, 255, 255), 2)

        return frame

    def get_active_person_ids(self):
        """Get all currently tracked person IDs."""
        return list(self.person_map.values())

    def reset(self):
        """Reset the tracker."""
        self.tracker.reset()
        self.person_map = {}
        self.recognized_names = {}
