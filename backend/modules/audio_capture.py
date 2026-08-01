"""
Audio Capture Module.
Captures continuous audio from microphone in a background thread.
"""

import numpy as np
import threading
import queue
import time
import sys
import os

sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import config


class AudioCapture:
    """Capture audio from microphone in background thread."""

    def __init__(self, sample_rate=None, channels=None, chunk_duration=None):
        self.sample_rate = sample_rate or config.AUDIO_SAMPLE_RATE
        self.channels = channels or config.AUDIO_CHANNELS
        self.chunk_duration = chunk_duration or config.AUDIO_CHUNK_DURATION
        self.dtype = config.AUDIO_DTYPE

        self.audio_queue = queue.Queue()
        self._running = False
        self._thread = None
        self._buffer = []
        self._buffer_lock = threading.Lock()
        self._start_time = None

    def start(self):
        """Start audio capture in background thread."""
        if self._running:
            return

        self._running = True
        self._start_time = time.time()
        self._thread = threading.Thread(target=self._capture_loop, daemon=True)
        self._thread.start()
        print("[AudioCapture] Started recording.")

    def _capture_loop(self):
        """Main capture loop running in background thread."""
        try:
            import sounddevice as sd

            chunk_samples = int(self.sample_rate * self.chunk_duration)

            # Define overlap duration (0.5s)
            overlap_samples = int(self.sample_rate * 0.5)
            
            # Track total buffered samples to avoid concatenating on every callback
            total_buffered = 0

            def audio_callback(indata, frames, time_info, status):
                nonlocal total_buffered
                if status and 'input overflow' not in str(status):
                    print(f"[AudioCapture] Status: {status}")
                if self._running:
                    with self._buffer_lock:
                        self._buffer.append(indata.copy())
                        total_buffered += len(indata)

                        # Only concatenate when we have enough for a full chunk
                        if total_buffered >= chunk_samples:
                            combined = np.concatenate(self._buffer, axis=0)
                            
                            # Extract current chunk
                            chunk = combined[:chunk_samples]
                            
                            # Keep the last 0.5s for overlap (rolling window)
                            remaining = combined[chunk_samples - overlap_samples:]
                            self._buffer = [remaining]
                            total_buffered = len(remaining)

                            # Calculate timestamp
                            elapsed = time.time() - self._start_time
                            timestamp = elapsed - self.chunk_duration

                            self.audio_queue.put({
                                "audio": chunk.flatten(),
                                "timestamp": max(0, timestamp),
                                "duration": self.chunk_duration,
                                "sample_rate": self.sample_rate
                            })

            with sd.InputStream(
                samplerate=self.sample_rate,
                channels=self.channels,
                dtype=self.dtype,
                callback=audio_callback,
                blocksize=int(self.sample_rate * 0.1)  # 100ms blocks
            ):
                while self._running:
                    time.sleep(0.1)

        except Exception as e:
            print(f"[AudioCapture] Error: {e}")
            self._running = False

    def get_chunk(self, timeout=None):
        """
        Get the next audio chunk from the queue.

        Args:
            timeout: seconds to wait (None for non-blocking)

        Returns:
            Audio chunk dict or None if no data available
        """
        try:
            return self.audio_queue.get(timeout=timeout)
        except queue.Empty:
            return None

    def get_queue_size(self):
        """Get number of chunks waiting in queue."""
        return self.audio_queue.qsize()

    def stop(self):
        """Stop audio capture."""
        self._running = False
        if self._thread:
            self._thread.join(timeout=5)
            self._thread = None

        # Flush remaining buffer
        with self._buffer_lock:
            if self._buffer:
                combined = np.concatenate(self._buffer, axis=0)
                if len(combined) > self.sample_rate * 0.5:  # At least 0.5s
                    elapsed = time.time() - self._start_time if self._start_time else 0
                    self.audio_queue.put({
                        "audio": combined.flatten(),
                        "timestamp": max(0, elapsed - len(combined) / self.sample_rate),
                        "duration": len(combined) / self.sample_rate,
                        "sample_rate": self.sample_rate
                    })
                self._buffer = []

        print("[AudioCapture] Stopped recording.")

    def is_running(self):
        """Check if audio capture is active."""
        return self._running

    def reset(self):
        """Reset audio capture state."""
        self.stop()
        while not self.audio_queue.empty():
            self.audio_queue.get()
        self._buffer = []
        self._start_time = None
