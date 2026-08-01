import { useState, useRef, useEffect } from 'react';
import { getVideoStreamUrl } from '../utils/api';

export default function VideoFeed({ isRunning }) {
  const [error, setError] = useState(false);
  const imgRef = useRef(null);

  useEffect(() => {
    setError(false);
  }, [isRunning]);

  return (
    <div className="video-inner">
      <div className="video-viewport">
        {isRunning && !error ? (
          <img
            ref={imgRef}
            src={getVideoStreamUrl()}
            alt="Meeting Video Feed"
            className="video-stream"
            onError={() => setError(true)}
          />
        ) : (
          <div className="video-placeholder-modern">
            <div className="placeholder-brand">
              <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" opacity="0.3">
                <path d="M23 7l-7 5 7 5V7z" />
                <rect x="1" y="5" width="15" height="14" rx="3" ry="3" />
              </svg>
            </div>
            <p className="placeholder-msg">
              {error ? 'Streaming Unavailable' : 'Camera Feed Ready'}
            </p>
            {!isRunning && <span className="start-prompt">System standby</span>}
          </div>
        )}
      </div>

      <style>{`
        .video-inner {
          height: 100%;
          display: flex;
          flex-direction: column;
          background: #000;
        }

        .video-viewport {
          position: relative;
          width: 100%;
          flex: 1;
          display: flex;
          align-items: center;
          justify-content: center;
          background: #111;
        }

        .video-stream {
          width: 100%;
          height: 100%;
          object-fit: cover;
        }

        .video-placeholder-modern {
          width: 100%;
          height: 100%;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 16px;
          background: #f8fafc;
        }

        .placeholder-brand {
          color: var(--accent-primary);
        }

        .placeholder-msg {
          color: var(--text-primary);
          font-weight: 700;
          font-size: 0.95rem;
          margin: 0;
        }

        .start-prompt {
            font-size: 0.75rem;
            font-weight: 600;
            color: var(--text-muted);
            text-transform: uppercase;
            letter-spacing: 0.05em;
        }

        @keyframes pulse {
            0% { opacity: 0.6; }
            50% { opacity: 1; }
            100% { opacity: 0.6; }
        }
      `}</style>
    </div>
  );
}
