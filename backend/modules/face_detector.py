"""
Face Detection Module.
Uses MediaPipe Face Detection for robust real-time face detection.
Returns bounding boxes and confidence scores.
"""

import cv2
import mediapipe as mp
import numpy as np
import sys
import os

sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import config


class FaceDetector:
    """Detect faces in video frames using MediaPipe."""

    def __init__(self, min_confidence=None, model_selection=None):
        self.min_confidence = min_confidence or config.FACE_DETECTION_CONFIDENCE
        self.model_selection = model_selection if model_selection is not None else config.FACE_DETECTION_MODEL

        self.mp_face_detection = mp.solutions.face_detection
        self.mp_drawing = mp.solutions.drawing_utils

        self.detector = self.mp_face_detection.FaceDetection(
            min_detection_confidence=self.min_confidence,
            model_selection=self.model_selection
        )

    def detect(self, frame):
        """
        Detect faces in a frame.

        Args:
            frame: BGR image (numpy array)

        Returns:
            List of detections, each as dict:
            {
                "bbox": [x1, y1, x2, y2],
                "confidence": float,
                "bbox_xywh": [x, y, w, h]
            }
        """
        h, w, _ = frame.shape
        rgb_frame = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
        results = self.detector.process(rgb_frame)

        detections = []
        if results.detections:
            for detection in results.detections:
                bbox = detection.location_data.relative_bounding_box
                confidence = detection.score[0]

                # Convert relative coordinates to absolute
                x1 = int(bbox.xmin * w)
                y1 = int(bbox.ymin * h)
                bw = int(bbox.width * w)
                bh = int(bbox.height * h)
                x2 = x1 + bw
                y2 = y1 + bh

                # Clamp to image boundaries
                x1 = max(0, x1)
                y1 = max(0, y1)
                x2 = min(w, x2)
                y2 = min(h, y2)

                detections.append({
                    "bbox": [x1, y1, x2, y2],
                    "confidence": float(confidence),
                    "bbox_xywh": [x1, y1, bw, bh]
                })

        return detections

    def detect_as_array(self, frame):
        """
        Detect faces and return as numpy array for SORT tracker.

        Returns:
            numpy array of shape (N, 5): [x1, y1, x2, y2, confidence]
        """
        detections = self.detect(frame)
        if not detections:
            return np.empty((0, 5))

        result = np.array([
            [d["bbox"][0], d["bbox"][1], d["bbox"][2], d["bbox"][3], d["confidence"]]
            for d in detections
        ])
        return result

    def draw_detections(self, frame, detections, color=(0, 255, 0), thickness=2):
        """Draw bounding boxes on frame."""
        for det in detections:
            x1, y1, x2, y2 = det["bbox"]
            conf = det["confidence"]
            cv2.rectangle(frame, (x1, y1), (x2, y2), color, thickness)
            label = f"Face {conf:.2f}"
            cv2.putText(frame, label, (x1, y1 - 10),
                        cv2.FONT_HERSHEY_SIMPLEX, 0.5, color, 1)
        return frame

    def release(self):
        """Release MediaPipe resources."""
        if self.detector:
            self.detector.close()
            self.detector = None

    def reinitialize(self):
        """Re-create the MediaPipe detector (needed after release)."""
        self.detector = self.mp_face_detection.FaceDetection(
            min_detection_confidence=self.min_confidence,
            model_selection=self.model_selection
        )
