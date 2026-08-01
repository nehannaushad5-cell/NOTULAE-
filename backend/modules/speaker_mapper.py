"""
Speaker Mapping Module.
Maps transcribed speech to the correct speaker using mouth movement analysis.
Enhanced with tighter time windows, display_name propagation, and proper talk_time tracking.
"""

import time
from collections import defaultdict
import sys
import os

sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from utils.helpers import format_duration


class SpeakerMapper:
    """Map transcriptions to speakers based on mouth movement correlation."""

    def __init__(self):
        # Time-windowed speaking activity: {person_id: [(timestamp, mar_value), ...]}
        self.speaking_timeline = defaultdict(list)
        # All mapped transcripts
        self.mapped_transcripts = []
        # Meeting start time
        self.start_time = None
        # Map person_id → display_name (from face recognizer)
        self.display_names = {}

    def start_session(self):
        """Start a new meeting session."""
        self.start_time = time.time()
        self.speaking_timeline.clear()
        self.mapped_transcripts = []
        self.display_names = {}

    def update_display_name(self, person_id, display_name):
        """Update display name for a person (called by face recognizer)."""
        self.display_names[person_id] = display_name

    def record_mouth_activity(self, mouth_results, timestamp=None):
        """
        Record mouth activity at a given timestamp.

        Args:
            mouth_results: list of mouth analysis dicts from MouthDetector
            timestamp: elapsed time in seconds since meeting start (already relative)
        """
        if timestamp is None:
            timestamp = time.time() - self.start_time if self.start_time else 0

        relative_ts = timestamp

        for result in mouth_results:
            pid = result["person_id"]
            mar = result["mouth_ratio"]
            is_speaking = result["is_speaking"]

            self.speaking_timeline[pid].append({
                "timestamp": relative_ts,
                "mar": mar,
                "is_speaking": is_speaking
            })

            # Keep only recent history (last 60 seconds)
            cutoff = relative_ts - 60
            self.speaking_timeline[pid] = [
                e for e in self.speaking_timeline[pid]
                if e["timestamp"] > cutoff
            ]

    def _find_recent_speaker(self, lookback_seconds=5):
        """Fallback: find the person who spoke most recently (within lookback)."""
        best_pid = None
        best_ts = -1
        now = time.time() - self.start_time if self.start_time else 0

        for pid, timeline in self.speaking_timeline.items():
            speaking_entries = [
                e for e in timeline
                if e["is_speaking"] and (now - e["timestamp"]) < lookback_seconds
            ]
            if speaking_entries:
                latest = max(speaking_entries, key=lambda e: e["timestamp"])
                if latest["timestamp"] > best_ts:
                    best_ts = latest["timestamp"]
                    best_pid = pid

        return best_pid

    def map_transcript(self, transcript, face_urls=None):
        """
        Map a transcript to the most likely speaker.

        Uses a tighter ±2s window around the transcript timestamp, with a
        secondary ±5s fallback if no activity found in the primary window.

        Args:
            transcript: dict with "text", "timestamp", "end_time", "duration"
            face_urls: dict of {person_id: face_url}

        Returns:
            Mapped transcript dict with person_id, display_name, text, timestamps
        """
        if not transcript or not transcript.get("text"):
            return None

        text = transcript["text"]
        ts_start = transcript.get("timestamp", 0)
        ts_end = transcript.get("end_time", ts_start + 3)

        # --- Primary window: tight ±2s match ---
        best_speaker, best_score = self._score_speakers(ts_start, ts_end, margin=2)

        # --- Fallback window: wider ±5s if primary found nothing ---
        if best_speaker is None:
            best_speaker, best_score = self._score_speakers(ts_start, ts_end, margin=5)

        # --- Last resort: most recent speaker within 5s ---
        if best_speaker is None:
            best_speaker = self._find_recent_speaker(lookback_seconds=5)
            if best_speaker:
                best_score = 0.05  # Very low confidence for last-resort

        # Build mapped result
        face_urls = face_urls or {}
        confidence = min(best_score / 0.5, 1.0) if best_score > 0 else 0

        # Resolve display_name
        display_name = self.display_names.get(best_speaker, best_speaker) if best_speaker else "unknown"

        mapped = {
            "person_id": best_speaker or "unknown",
            "display_name": display_name,
            "face_url": face_urls.get(best_speaker, "") if best_speaker else "",
            "text": text,
            "timestamp": format_duration(ts_start),
            "raw_timestamp": ts_start,
            "end_time": format_duration(ts_end),
            "confidence": round(confidence, 2)
        }

        print(f"[SpeakerMapper] Mapping: ts={ts_start:.1f}-{ts_end:.1f}s → {display_name} ({mapped['person_id']}) (score={best_score:.3f})")

        self.mapped_transcripts.append(mapped)
        return mapped

    def _score_speakers(self, ts_start, ts_end, margin=2):
        """
        Score all speakers based on mouth activity within [ts_start-margin, ts_end+margin].

        Returns:
            (best_speaker_pid, best_score)
        """
        best_speaker = None
        best_score = 0

        for pid, timeline in self.speaking_timeline.items():
            window_entries = [
                e for e in timeline
                if (ts_start - margin) <= e["timestamp"] <= (ts_end + margin)
            ]

            if not window_entries:
                continue

            # Calculate score: weighted sum of MAR values where speaking was detected
            score = 0
            speaking_count = 0
            for entry in window_entries:
                if entry["is_speaking"]:
                    score += entry["mar"]
                    speaking_count += 1

            # Normalize by number of entries
            if len(window_entries) > 0:
                score = score * (speaking_count / len(window_entries))

            if score > best_score:
                best_score = score
                best_speaker = pid

        return best_speaker, best_score

    def get_all_transcripts(self):
        """Get all mapped transcripts."""
        return list(self.mapped_transcripts)

    def get_person_transcripts(self, person_id):
        """Get all transcripts for a specific person."""
        return [t for t in self.mapped_transcripts if t["person_id"] == person_id]

    def get_speaker_stats(self):
        """
        Get speaking statistics per person.

        Returns:
            Dict: {person_id: {"word_count": int, "sentences": int, "talk_time": float, "display_name": str}}
        """
        stats = defaultdict(lambda: {"word_count": 0, "sentences": 0, "talk_time": 0.0, "display_name": ""})

        for transcript in self.mapped_transcripts:
            pid = transcript["person_id"]
            text = transcript["text"]

            stats[pid]["word_count"] += len(text.split())
            stats[pid]["sentences"] += 1
            stats[pid]["display_name"] = transcript.get("display_name", pid)

            # Estimate talk time from word count (~150 wpm average speaking rate)
            words = len(text.split())
            stats[pid]["talk_time"] += words / 2.5  # ~2.5 words/second

        return dict(stats)

    def reset(self):
        """Reset mapper state."""
        self.speaking_timeline.clear()
        self.mapped_transcripts = []
        self.start_time = None
        self.display_names = {}
