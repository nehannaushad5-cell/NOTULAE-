import { useEffect, useRef } from 'react';
import { User, Clock } from 'lucide-react';

const SPEAKER_COLORS = [
  '#2d66f6', '#10b981', '#f59e0b', '#8b5cf6',
  '#ec4899', '#06b6d4', '#f97316', '#6366f1'
];

function getSpeakerColor(personId) {
  if (!personId || personId === 'unknown') return '#94a3b8';
  const num = parseInt(personId.replace('p', '')) || 0;
  return SPEAKER_COLORS[(num - 1) % SPEAKER_COLORS.length];
}

export default function Timeline({ transcripts, isStatic }) {
  const bottomRef = useRef(null);

  useEffect(() => {
    if (!isStatic) {
        bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [transcripts.length, isStatic]);

  return (
    <div className="timeline-container">
      <div className="timeline-list">
        {transcripts.length === 0 ? (
          <div className="timeline-empty">
            <div className="empty-icon">
              <Clock size={32} />
            </div>
            <p>Awaiting captured speech...</p>
          </div>
        ) : (
          transcripts.map((t, i) => {
            const color = getSpeakerColor(t.person_id);
            return (
              <div key={i} className="timeline-item fade-in">
                <div className="timeline-aside">
                   <div className="timeline-dot" style={{ borderColor: color }} />
                   <div className="timeline-thread" />
                </div>
                <div className="timeline-bubble">
                  <div className="bubble-header">
                    <span className="bubble-speaker" style={{ color }}>
                      {t.display_name && t.display_name !== t.person_id
                        ? t.display_name
                        : `Attendee ${t.person_id.replace('p', '')}`}
                    </span>
                    <span className="bubble-time">{t.timestamp}</span>
                  </div>
                  <div className="bubble-content">
                    <p className="bubble-text">{t.text}</p>
                  </div>
                </div>
              </div>
            );
          })
        )}
        {!isStatic && <div ref={bottomRef} />}
      </div>

      <style>{`
        .timeline-container {
          flex: 1;
          display: flex;
          flex-direction: column;
          overflow-y: auto;
          padding: 8px 0;
          scrollbar-width: thin;
        }

        .timeline-empty {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          padding: 80px 20px;
          color: var(--text-muted);
          gap: 12px;
        }

        .empty-icon {
          opacity: 0.3;
        }

        .timeline-empty p {
          font-size: 0.8rem;
          font-weight: 600;
        }

        .timeline-list {
          display: flex;
          flex-direction: column;
        }

        .timeline-item {
          display: flex;
          gap: 16px;
          padding-bottom: 4px;
        }

        .timeline-aside {
          display: flex;
          flex-direction: column;
          align-items: center;
          width: 12px;
          flex-shrink: 0;
        }

        .timeline-dot {
          width: 10px;
          height: 10px;
          border-radius: 50%;
          border: 2px solid #e2e8f0;
          background: white;
          margin-top: 12px;
          z-index: 1;
        }

        .timeline-thread {
          flex: 1;
          width: 2px;
          background: #f1f5f9;
        }

        .timeline-item:last-child .timeline-thread {
          display: none;
        }

        .timeline-bubble {
          flex: 1;
          background: #f8fafc;
          border-radius: 12px;
          padding: 10px 14px;
          border: 1px solid rgba(0,0,0,0.02);
          margin-bottom: 12px;
          transition: transform 0.2s ease;
        }

        .timeline-bubble:hover {
          background: white;
          box-shadow: 0 4px 12px rgba(0,0,0,0.03);
          transform: translateX(2px);
        }

        .bubble-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          margin-bottom: 4px;
        }

        .bubble-speaker {
          font-size: 0.75rem;
          font-weight: 800;
          letter-spacing: -0.01em;
        }

        .bubble-time {
          font-family: var(--font-mono);
          font-size: 0.6rem;
          color: var(--text-muted);
          font-weight: 700;
        }

        .bubble-text {
          font-size: 0.875rem;
          color: var(--text-primary);
          line-height: 1.55;
          margin: 0;
          font-weight: 500;
        }

        .fade-in {
            animation: fadeIn 0.3s ease forwards;
        }

        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(6px); }
          to { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  );
}
