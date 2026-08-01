import { useState, useCallback, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Dashboard from './Dashboard';
import { useSSE } from '../hooks/useWebSocket';

export default function LiveMeeting() {
  const navigate = useNavigate();
  const {
    connected,
    persons,
    transcripts,
    activeSpeaker,
    elapsed,
    meetingStatus,
    meetingId: sseMeetingId,
    setMeetingStatus,
    setTranscripts,
    setMeetingId
  } = useSSE();

  const [localMeetingId, setLocalMeetingId] = useState(null);

  // Sync meeting ID from SSE or local state
  const meetingId = sseMeetingId || localMeetingId;

  const handleStatusChange = useCallback((status, id) => {
    setMeetingStatus(status);
    if (id) {
        setLocalMeetingId(id);
        setMeetingId(id);
    }
    if (status === 'active') {
      setTranscripts([]);
    }
  }, [setMeetingStatus, setTranscripts, setMeetingId]);

  // Handle meeting end - redirect to report
  useEffect(() => {
    if (meetingStatus === 'ended' && meetingId) {
      // Small delay to ensure last transcripts are saved/processed
      setTimeout(() => {
        navigate(`/report/${meetingId}`);
      }, 1500);
    }
  }, [meetingStatus, meetingId, navigate]);

  const isRunning = meetingStatus === 'active';

  return (
    <Dashboard
      isRunning={isRunning}
      persons={persons}
      transcripts={transcripts}
      activeSpeaker={activeSpeaker}
      elapsed={elapsed}
      onStatusChange={handleStatusChange}
    />
  );
}
