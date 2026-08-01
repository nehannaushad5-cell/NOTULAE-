import { useState } from 'react';
import { Play, Square, Loader2, Circle } from 'lucide-react';
import { startMeeting, stopMeeting } from '../utils/api';

export default function MeetingControls({ isRunning, elapsed, onStatusChange }) {
  const [loading, setLoading] = useState(false);
  const [title, setTitle] = useState('');

  const handleStart = async () => {
    setLoading(true);
    try {
      const result = await startMeeting(title || undefined);
      if (result.success) {
        onStatusChange('active', result.meeting_id);
      }
    } catch (err) {
      console.error('Failed to start meeting:', err);
    }
    setLoading(false);
  };

  const handleStop = async () => {
    setLoading(true);
    try {
      await stopMeeting();
      onStatusChange('ended');
    } catch (err) {
      console.error('Failed to stop meeting:', err);
    }
    setLoading(false);
  };

  return (
    <div className={`controls-pill ${isRunning ? 'running' : ''}`}>
      {!isRunning ? (
        <div className="pill-content start-mode">
          <input
            type="text"
            placeholder="Name this session..."
            value={title}
            onChange={e => setTitle(e.target.value)}
            className="meeting-input"
            onKeyDown={e => e.key === 'Enter' && handleStart()}
          />
          <button
            onClick={handleStart}
            disabled={loading}
            className="pill-btn start-btn"
          >
            {loading ? <Loader2 size={16} className="spin" /> : <Play size={16} fill="white" />}
            <span>{loading ? 'Starting' : 'Start'}</span>
          </button>
        </div>
      ) : (
        <div className="pill-content active-mode">
          <div className="timer-section">
            <div className="rec-indicator" />
            <span className="timer-val">{elapsed}</span>
          </div>
          <div className="divider" />
          <button
            onClick={handleStop}
            disabled={loading}
            className="pill-btn stop-btn"
          >
            {loading ? <Loader2 size={16} className="spin" /> : <Square size={16} fill="white" />}
            <span>{loading ? 'Ending' : 'End Meeting'}</span>
          </button>
        </div>
      )}

      <style>{`
        .controls-pill {
          background: white;
          border: 1px solid #e2e8f0;
          border-radius: 40px;
          height: 48px;
          display: flex;
          align-items: center;
          padding: 4px;
          box-shadow: 0 4px 20px rgba(0,0,0,0.04);
          transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
        }

        .controls-pill.running {
          background: #f8fafc;
          border-color: rgba(239, 68, 68, 0.1);
        }

        .pill-content {
          display: flex;
          align-items: center;
          gap: 4px;
          height: 100%;
        }

        .start-mode { padding-left: 12px; }
        .active-mode { padding-left: 16px; min-width: 200px; }

        .meeting-input {
          border: none;
          background: transparent;
          outline: none;
          font-size: 0.85rem;
          font-weight: 600;
          color: var(--text-primary);
          width: 160px;
        }

        .pill-btn {
          display: flex;
          align-items: center;
          gap: 8px;
          height: 40px;
          padding: 0 16px;
          border: none;
          border-radius: 40px;
          font-size: 0.8rem;
          font-weight: 700;
          cursor: pointer;
          transition: all 0.2s;
        }

        .start-btn {
          background: var(--gradient-primary);
          color: white;
        }

        .start-btn:hover {
          filter: brightness(1.1);
          transform: scale(1.02);
        }

        .stop-btn {
          background: var(--accent-red);
          color: white;
        }

        .stop-btn:hover {
          filter: brightness(1.1);
          transform: scale(1.02);
        }

        .timer-section {
          display: flex;
          align-items: center;
          gap: 12px;
          padding-right: 12px;
        }

        .rec-indicator {
          width: 10px;
          height: 10px;
          background: var(--accent-red);
          border-radius: 50%;
          animation: blink 1.5s infinite;
          box-shadow: 0 0 8px rgba(239, 68, 68, 0.4);
        }

        .timer-val {
          font-family: var(--font-mono);
          font-size: 1rem;
          font-weight: 800;
          color: var(--text-primary);
        }

        .divider {
          width: 1px;
          height: 20px;
          background: #e2e8f0;
          margin: 0 8px;
        }

        .spin {
          animation: spin 1s linear infinite;
        }

        @keyframes blink {
          0%, 100% { opacity: 1; transform: scale(1); }
          50% { opacity: 0.4; transform: scale(0.9); }
        }

        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
}
