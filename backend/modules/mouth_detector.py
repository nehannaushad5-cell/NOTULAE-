"""
Mouth Movement Detection Module.
Uses MediaPipe Face Mesh on the FULL frame to detect speaking activity based on lip motion.
Matches detected face meshes to tracked persons by bounding box overlap.
"""

import cv2
import mediapipe as mp
import numpy as np
from collections import defaultdict, deque
import sys
import os

sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import config


class MouthDetector:
    """Detect speaking activity by analysing mouth/lip movements."""

    # Key lip landmark indices in MediaPipe Face Mesh (468 landmarks)
    UPPER_LIP_TOP = 13
    LOWER_LIP_BOTTOM = 14
    LEFT_LIP_CORNER = 78
    RIGHT_LIP_CORNER = 308

    def __init__(self, threshold=None, window_size=None, speaking_ratio=None):
        self.threshold = threshold or config.MOUTH_OPEN_THRESHOLD
        self.window_size = window_size or config.MOUTH_WINDOW_SIZE
        self.speaking_ratio = speaking_ratio or config.MOUTH_SPEAKING_RATIO

        self.mp_face_mesh = mp.solutions.face_mesh
        self.face_mesh = self.mp_face_mesh.FaceMesh(
            static_image_mode=False,
            max_num_faces=10,
            refine_landmarks=True,
            min_detection_confidence=0.4,
            min_tracking_confidence=0.4
        )

        # Sliding windows of MAR values per person
        self.mar_history = defaultdict(lambda: deque(maxlen=self.window_size))
        # Track cumulative speaking activity per person per time window
        self.speaking_scores = defaultdict(float)
        # Debug: track raw MAR values
        self._debug_count = 0

    def calculate_mar(self, landmarks, h, w):
        """
        Calculate Mouth Aspect Ratio (MAR).
        MAR = vertical_distance / horizontal_distance
        """
        upper = np.array([landmarks[self.UPPER_LIP_TOP].x * w, landmarks[self.UPPER_LIP_TOP].y * h])
        lower = np.array([landmarks[self.LOWER_LIP_BOTTOM].x * w, landmarks[self.LOWER_LIP_BOTTOM].y * h])
        left = np.array([landmarks[self.LEFT_LIP_CORNER].x * w, landmarks[self.LEFT_LIP_CORNER].y * h])
        right = np.array([landmarks[self.RIGHT_LIP_CORNER].x * w, landmarks[self.RIGHT_LIP_CORNER].y * h])

        vertical = np.linalg.norm(upper - lower)
        horizontal = np.linalg.norm(left - right)

        if horizontal < 1e-6:
            return 0.0
        return float(vertical / horizontal)

    def _get_face_bbox_from_landmarks(self, landmarks, h, w):
        """Extract bounding box from face mesh landmarks."""
        xs = [lm.x * w for lm in landmarks]
        ys = [lm.y * h for lm in landmarks]
        return [int(min(xs)), int(min(ys)), int(max(xs)), int(max(ys))]

    def _bbox_iou(self, box1, box2):
        """Calculate IoU between two boxes [x1,y1,x2,y2]."""
        x1 = max(box1[0], box2[0])
        y1 = max(box1[1], box2[1])
        x2 = min(box1[2], box2[2])
        y2 = min(box1[3], box2[3])

        inter = max(0, x2 - x1) * max(0, y2 - y1)
        area1 = max(1, (box1[2] - box1[0]) * (box1[3] - box1[1]))
        area2 = max(1, (box2[2] - box2[0]) * (box2[3] - box2[1]))

        return inter / (area1 + area2 - inter)

    def analyze_frame(self, frame, tracked_persons):
        """
        Analyze mouth movement for each tracked person.
        Processes the FULL frame with Face Mesh and matches results to tracked persons.
        """
        results = []
        h, w = frame.shape[:2]

        # Process the FULL frame with Face Mesh
        rgb_frame = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
        mesh_results = self.face_mesh.process(rgb_frame)

        # Build list of detected face meshes with their bboxes and MAR values
        mesh_faces = []
        if mesh_results.multi_face_landmarks:
            for face_landmarks in mesh_results.multi_face_landmarks:
                mar = self.calculate_mar(face_landmarks.landmark, h, w)
                bbox = self._get_face_bbox_from_landmarks(face_landmarks.landmark, h, w)
                mesh_faces.append({"bbox": bbox, "mar": mar})

        # Debug: print MAR values every 30 frames
        self._debug_count += 1
        if self._debug_count % 30 == 0 and mesh_faces:
            mars = [f"{mf['mar']:.4f}" for mf in mesh_faces]
            print(f"[MouthDetector] MAR values: {mars} | threshold: {self.threshold}")

        # Match each tracked person to the closest face mesh by IoU
        for person in tracked_persons:
            pid = person["person_id"]
            person_bbox = person["bbox"]

            best_mar = 0.0
            best_iou = 0.0

            for mf in mesh_faces:
                iou = self._bbox_iou(person_bbox, mf["bbox"])
                if iou > best_iou:
                    best_iou = iou
                    best_mar = mf["mar"]

            # If no good match found (IoU too low), try center-point containment
            if best_iou < 0.1:
                px_center = (person_bbox[0] + person_bbox[2]) / 2
                py_center = (person_bbox[1] + person_bbox[3]) / 2
                for mf in mesh_faces:
                    mx1, my1, mx2, my2 = mf["bbox"]
                    if mx1 <= px_center <= mx2 and my1 <= py_center <= my2:
                        best_mar = mf["mar"]
                        best_iou = 0.5
                        break

            # Update sliding window
            self.mar_history[pid].append(best_mar)

            # Determine if speaking using sliding window
            window = list(self.mar_history[pid])
            open_frames = sum(1 for m in window if m > self.threshold)
            total_frames = len(window)

            is_speaking = False
            confidence = 0.0

            if total_frames > 0:
                speaking_frac = open_frames / total_frames
                confidence = speaking_frac
                is_speaking = speaking_frac >= self.speaking_ratio

            # Update cumulative speaking score
            if is_speaking:
                self.speaking_scores[pid] += best_mar

            results.append({
                "person_id": pid,
                "is_speaking": is_speaking,
                "mouth_ratio": round(best_mar, 4),
                "confidence": round(confidence, 4),
                "bbox": person["bbox"]
            })

        return results

    def get_active_speaker(self, mouth_results):
        """From mouth analysis results, determine who is the active speaker."""
        speakers = [r for r in mouth_results if r["is_speaking"]]
        if not speakers:
            return None
        active = max(speakers, key=lambda r: r["mouth_ratio"])
        return active["person_id"]

    def get_speaking_scores(self):
        """Get cumulative speaking scores for all persons."""
        return dict(self.speaking_scores)

    def reset_speaking_scores(self):
        """Reset cumulative speaking scores."""
        self.speaking_scores = defaultdict(float)

    def draw_mouth_status(self, frame, mouth_results):
        """Draw speaking status indicators on frame."""
        for result in mouth_results:
            x1, y1, x2, y2 = result["bbox"]

            if result["is_speaking"]:
                cv2.rectangle(frame, (x1, y1), (x2, y2), (0, 255, 0), 3)
                label = f"{result['person_id']} SPEAKING"
                color = (0, 255, 0)
            else:
                cv2.rectangle(frame, (x1, y1), (x2, y2), (128, 128, 128), 1)
                label = f"{result['person_id']}"
                color = (128, 128, 128)

            mar_text = f"MAR: {result['mouth_ratio']:.3f}"
            cv2.putText(frame, label, (x1, y2 + 20),
                        cv2.FONT_HERSHEY_SIMPLEX, 0.5, color, 2)
            cv2.putText(frame, mar_text, (x1, y2 + 40),
                        cv2.FONT_HERSHEY_SIMPLEX, 0.4, color, 1)

        return frame

    def release(self):
        """Release MediaPipe resources."""
        if self.face_mesh:
            self.face_mesh.close()
            self.face_mesh = None

    def reinitialize(self):
        """Re-create the Face Mesh detector (needed after release)."""
        self.face_mesh = self.mp_face_mesh.FaceMesh(
            static_image_mode=False,
            max_num_faces=10,
            refine_landmarks=True,
            min_detection_confidence=0.4,
            min_tracking_confidence=0.4
        )
        self.mar_history.clear()
        self.speaking_scores.clear()
        self._debug_count = 0
