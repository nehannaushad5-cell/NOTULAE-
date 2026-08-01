import os
import time
from groq import Groq
from dotenv import load_dotenv

load_dotenv()

class AIAnalyzer:
    """Analyze meeting transcripts using Groq (Llama 3)."""

    def __init__(self):
        api_key = os.getenv("GROQ_API_KEY")
        if not api_key:
            print("[AIAnalyzer] WARNING: GROQ_API_KEY not found in .env. AI features will be disabled.")
            self.client = None
        else:
            self.client = Groq(api_key=api_key)
            print("[AIAnalyzer] Initialized with Llama 3 via Groq.")

    def analyze_meeting(self, meeting_data):
        """
        Generate summary and action items from meeting data.
        
        Args:
            meeting_data (dict): Result of database.get_meeting(id)
            
        Returns:
            dict: { "summary": str, "action_items": list, "sentiment": str }
        """
        if not self.client:
            return {
                "summary": "AI Summarization is currently disabled. Please add a GROQ_API_KEY to your backend/.env file.",
                "action_items": ["Add GROQ_API_KEY to enable automated task extraction."],
                "sentiment": "Neutral (AI Disabled)"
            }

        transcripts = meeting_data.get("transcripts", [])
        if not transcripts:
            return {
                "summary": "No speech was recorded during this meeting.",
                "action_items": [],
                "sentiment": "N/A"
            }

        # Format transcript for LLM — use display_name for readability
        formatted_transcript = ""
        for t in transcripts:
            # Prefer display_name (from face recognition) over raw person_id
            person = t.get("display_name") or t.get("person_id", "Unknown")
            text = t.get("text", "")
            ts = t.get("timestamp", "00:00")
            formatted_transcript += f"[{ts}] {person}: {text}\n"

        # Construct prompt
        system_prompt = (
            "You are an expert meeting intelligence assistant. "
            "Analyze the following meeting transcript and provide highly structured insights. "
            "Output MUST be in valid JSON format with the following strictly defined keys:\n"
            "- 'summary': A concise string summarizing the meeting.\n"
            "- 'action_items': A list of strings detailing actionable items and owners.\n"
            "- 'sentiment': A string summarizing the overall tone (e.g., 'Positive', 'Neutral', 'Tense').\n"
            "- 'chapters': A list of objects detailing the topics discussed. Each object must have 'title' (max 5 words), 'start_timestamp' (e.g., '00:00'), 'end_timestamp', and 'summary' (one sentence).\n"
            "- 'questions': A list of objects for questions asked. Each object must have 'question_text', 'asked_by', and 'is_answered' (boolean).\n"
            "Respond ONLY with the JSON object."
        )
        
        user_prompt = f"Meeting Title: {meeting_data.get('title')}\n\nTranscript:\n{formatted_transcript}"

        try:
            completion = self.client.chat.completions.create(
                model="llama-3.3-70b-versatile", # Extremely fast and high quality
                messages=[
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": user_prompt}
                ],
                response_format={"type": "json_object"},
                temperature=0.2,
                max_tokens=1024
            )
            
            import json
            analysis = json.loads(completion.choices[0].message.content)
            return analysis
        except Exception as e:
            print(f"[AIAnalyzer] Error during analysis: {e}")
            return {
                "summary": f"Failed to generate summary: {str(e)}",
                "action_items": [],
                "sentiment": "Error"
            }
