import { useState, useEffect, useCallback, useRef } from 'react';
import { getSSEUrl, getTranscripts, getMeetingStatus } from '../utils/api';

export function useSSE() {
  const [events, setEvents] = useState([]);
  const [lastEvent, setLastEvent] = useState(null);
  const [connected, setConnected] = useState(false);
  const [persons, setPersons] = useState([]);
  const [transcripts, setTranscripts] = useState([]);
  const [activeSpeaker, setActiveSpeaker] = useState(null);
  const [elapsed, setElapsed] = useState('00:00:00');
  const [meetingStatus, setMeetingStatus] = useState('idle'); // idle, active, ended
  const [meetingId, setMeetingId] = useState(null);
  const eventSourceRef = useRef(null);

  const connect = useCallback(() => {
    if (eventSourceRef.current) {
      eventSourceRef.current.close();
    }

    const eventSource = new EventSource(getSSEUrl());
    eventSourceRef.current = eventSource;

    eventSource.onopen = async () => {
      setConnected(true);
      
      // Fetch initial state when connection opens
      try {
        const [statusData, transcriptData] = await Promise.all([
          getMeetingStatus(),
          getTranscripts()
        ]);
        
        if (statusData.is_running) {
          setMeetingStatus('active');
          if (statusData.meeting_id) setMeetingId(statusData.meeting_id);
          if (statusData.elapsed) setElapsed(statusData.elapsed);
          if (statusData.persons) setPersons(statusData.persons);
        }
        
        if (transcriptData.transcripts) {
          setTranscripts(transcriptData.transcripts);
        }
      } catch (err) {
        console.error('Initial state fetch error:', err);
      }
    };

    eventSource.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        setLastEvent(data);

        if (data.type === 'heartbeat') return;

        setEvents(prev => [...prev.slice(-100), data]);

        switch (data.type) {
          case 'meeting_started':
            setMeetingStatus('active');
            setTranscripts([]);
            setPersons([]);
            break;

          case 'meeting_ended':
            setMeetingStatus('ended');
            break;

          case 'frame_update':
            if (data.persons) setPersons(data.persons);
            if (data.active_speaker) setActiveSpeaker(data.active_speaker);
            if (data.elapsed) setElapsed(data.elapsed);
            break;

          case 'new_transcript':
            if (data.transcript) {
              setTranscripts(prev => [...prev, data.transcript]);
            }
            break;
        }
      } catch (e) {
        console.error('SSE parse error:', e);
      }
    };

    eventSource.onerror = () => {
      setConnected(false);
      eventSource.close();
      // Auto-reconnect after 3 seconds
      setTimeout(() => {
        if (eventSourceRef.current === eventSource) {
          connect();
        }
      }, 3000);
    };

    return eventSource;
  }, []);

  const disconnect = useCallback(() => {
    if (eventSourceRef.current) {
      eventSourceRef.current.close();
      eventSourceRef.current = null;
    }
    setConnected(false);
  }, []);

  useEffect(() => {
    connect();
    return () => disconnect();
  }, [connect, disconnect]);

  return {
    connected,
    persons,
    transcripts,
    activeSpeaker,
    elapsed,
    meetingStatus,
    meetingId,
    lastEvent,
    events,
    setMeetingStatus,
    setTranscripts,
    setMeetingId,
    connect,
    disconnect
  };
}
