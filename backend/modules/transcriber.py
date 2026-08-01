"""
Speech-to-Text Module.
Uses the SpeechRecognition library for real-time audio transcription.
Supports Google Web Speech API (online) and Vosk (offline).
"""

import threading
import queue
import time
import numpy as np
import sys
import os
import io
import wave
import speech_recognition as sr

sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import config

class Transcriber:
    """Convert audio chunks to text using the SpeechRecognition library."""

    def __init__(self, engine=None, language=None):
        self.engine = engine or config.STT_ENGINE
        self.language = language or config.STT_LANGUAGE
        
        self.recognizer = sr.Recognizer()
        self.recognizer.energy_threshold = config.STT_ENERGY_THRESHOLD
        
        self.transcript_queue = queue.Queue()
        self._running = False
        self._thread = None

        print(f"[Transcriber] Initialized with {self.engine} engine.")

    def transcribe_chunk(self, audio_data, sample_rate=16000):
        """
        Transcribe a single audio chunk.
        
        Args:
            audio_data: numpy array of audio samples (float32)
            sample_rate: sample rate of the audio
            
        Returns:
            List of transcript segments
        """
        try:
            # Ensure audio is float32 numpy array and normalized
            if not isinstance(audio_data, np.ndarray):
                audio_data = np.array(audio_data, dtype=np.float32)
            
            # Simple RMS silence detection
            rms = np.sqrt(np.mean(audio_data ** 2))
            if rms < 0.003:
                return []

            # Convert float32 [-1, 1] to int16 [-32768, 32767]
            audio_int16 = (audio_data * 32767).astype(np.int16)
            raw_data = audio_int16.tobytes()

            # Create AudioData object for SpeechRecognition
            # sample_width is 2 for 16-bit audio
            audio_sr = sr.AudioData(raw_data, sample_rate, 2)

            print(f"[Transcriber] Sending chunk to {self.engine} ({len(audio_data)/sample_rate:.1f}s)...")
            
            text = ""
            if self.engine == "google":
                # Google Web Speech API (Online)
                text = self.recognizer.recognize_google(audio_sr, language=self.language)
            else:
                # Fallback or other engines could be added here
                print(f"[Transcriber] Engine {self.engine} not fully implemented for streaming.")
                return []

            if text:
                print(f"[Transcriber] Recognized: '{text}'")
                return [{
                    "text": text,
                    "start": 0.0,
                    "end": len(audio_data) / sample_rate
                }]
            
            return []

        except sr.UnknownValueError:
            # Google Speech Recognition could not understand audio
            return []
        except sr.RequestError as e:
            print(f"[Transcriber] Could not request results from Google; {e}")
            return []
        except Exception as e:
            print(f"[Transcriber] Transcription error: {e}")
            return []

    def start_continuous(self, audio_queue):
        """Start continuous transcription loop."""
        if self._running:
            return

        self._running = True
        self._thread = threading.Thread(
            target=self._transcription_loop,
            args=(audio_queue,),
            daemon=True
        )
        self._thread.start()
        print("[Transcriber] Started continuous transcription thread.")

    def _transcription_loop(self, audio_queue):
        """Main loop that pulls chunks from audio_queue and transcribes them."""
        while self._running:
            try:
                chunk = audio_queue.get(timeout=1.0)
                if chunk is None:
                    continue

                audio_data = chunk["audio"]
                base_timestamp = chunk["timestamp"]
                sample_rate = chunk["sample_rate"]

                segments = self.transcribe_chunk(audio_data, sample_rate)

                for seg in segments:
                    transcript = {
                        "text": seg["text"],
                        "timestamp": base_timestamp, # Simplified for chunk-based
                        "end_time": base_timestamp + seg["end"],
                        "duration": seg["end"]
                    }
                    self.transcript_queue.put(transcript)

            except queue.Empty:
                continue
            except Exception as e:
                print(f"[Transcriber] Transcription loop error: {e}")
                time.sleep(0.5)

    def get_transcript(self, timeout=None):
        """Pops and returns the next transcript from the queue."""
        try:
            return self.transcript_queue.get(timeout=timeout)
        except queue.Empty:
            return None

    def stop(self):
        """Stops the transcription thread."""
        self._running = False
        if self._thread:
            self._thread.join(timeout=5)
            self._thread = None
        print("[Transcriber] Transcription thread stopped.")

    def is_running(self):
        return self._running

    def reset(self):
        """Clears the transcript queue."""
        while not self.transcript_queue.empty():
            self.transcript_queue.get()
