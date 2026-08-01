import { getLatestFaceUrl } from '../utils/api';
import { MessageSquare, CheckCircle2 } from 'lucide-react';

export default function SpeakerCard({ person, transcripts, isActive }) {
  const personTranscripts = transcripts
    .filter(t => t.person_id === person.person_id)
    .slice(-5);

  const lastTranscript = personTranscripts[personTranscripts.length - 1];

  return (
    <div className={`speaker-card ${person.is_speaking ? 'speaking' : ''} ${isActive ? 'active-speaker' : ''}`}>
      <div className="speaker-header">
        <div className="speaker-avatar-wrapper">
          <img
            src={person.face_url || getLatestFaceUrl(person.person_id)}
            alt={person.person_id}
            className="speaker-avatar"
            onError={(e) => {
              e.target.style.display = 'none';
              const fallback = e.target.parentNode.querySelector('.speaker-avatar-fallback');
              if (fallback) fallback.style.display = 'flex';
            }}
          />
          <div className="speaker-avatar-fallback" style={{ display: 'none' }}>
            {(person.display_name || person.person_id).charAt(0).toUpperCase()}
          </div>
          {person.is_speaking && (
            <div className="speaking-status-pip" />
          )}
        </div>

        <div className="speaker-info">
          <div className="speaker-name-row">
            <h3 className="speaker-name">
              {person.display_name && person.display_name !== person.person_id
                ? person.display_name
                : `Attendee ${person.person_id.replace('p', '')}`}
            </h3>
            {person.display_name && person.display_name !== person.person_id && (
              <span className="recognized-badge">
                 <CheckCircle2 size={10} />
                 Identified
              </span>
            )}
          </div>
          <span className={`speaker-role ${person.is_speaking ? 'speaking' : ''}`}>
            {person.is_speaking ? 'Speaking now...' : 'Participant'}
          </span>
        </div>

        <div className="speaker-meta">
          <div className="line-count-pill" title="Total transcript segments">
            <MessageSquare size={10} />
            <span>{personTranscripts.length}</span>
          </div>
        </div>
      </div>

      <div className="speaker-transcript-summary">
        {lastTranscript ? (
          <p className="summary-text">"{lastTranscript.text}"</p>
        ) : (
          <p className="no-summary">Silent...</p>
        )}
      </div>

      <style>{`
        .speaker-card {
          background: white;
          border: 1px solid rgba(0,0,0,0.05);
          border-radius: 16px;
          padding: 16px;
          transition: all 0.25s cubic-bezier(0.4, 0, 0.2, 1);
          position: relative;
          box-shadow: 0 2px 10px rgba(0,0,0,0.02);
        }

        .speaker-card:hover {
          transform: translateY(-2px);
          box-shadow: 0 8px 24px rgba(0,0,0,0.06);
          border-color: rgba(45, 102, 246, 0.1);
        }

        .speaker-card.speaking {
          border-color: var(--accent-green);
          background: rgba(34, 197, 94, 0.03);
          box-shadow: 0 0 0 1px var(--accent-green), 0 8px 30px rgba(34, 197, 94, 0.08);
        }

        .speaker-card.active-speaker {
          border-color: var(--accent-primary);
          box-shadow: 0 0 0 3px rgba(45, 102, 246, 0.1);
        }

        .speaker-header {
          display: flex;
          align-items: center;
          gap: 14px;
          margin-bottom: 12px;
        }

        .speaker-avatar-wrapper {
          position: relative;
          flex-shrink: 0;
        }

        .speaker-avatar {
          width: 44px;
          height: 44px;
          border-radius: 12px;
          object-fit: cover;
          background: #f1f5f9;
          border: 1px solid rgba(0,0,0,0.05);
        }

        .speaker-avatar-fallback {
          width: 44px;
          height: 44px;
          border-radius: 12px;
          background: var(--gradient-primary);
          color: white;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 0.85rem;
          font-weight: 800;
        }

        .speaking-status-pip {
            position: absolute;
            top: -4px;
            right: -4px;
            width: 14px;
            height: 14px;
            background: var(--accent-green);
            border: 3px solid white;
            border-radius: 50%;
            box-shadow: 0 0 10px rgba(34, 197, 94, 0.5);
            animation: pulse 1.5s infinite;
        }

        .speaker-info {
          flex: 1;
          display: flex;
          flex-direction: column;
          gap: 2px;
        }

        .speaker-name-row {
          display: flex;
          align-items: center;
          gap: 8px;
          flex-wrap: wrap;
        }

        .speaker-name {
          font-size: 0.9rem;
          font-weight: 800;
          color: var(--text-primary);
          margin: 0;
          letter-spacing: -0.01em;
        }

        .speaker-role {
          font-size: 0.725rem;
          color: var(--text-muted);
          font-weight: 600;
        }

        .speaker-role.speaking {
            color: var(--accent-green);
            font-weight: 800;
            text-transform: uppercase;
            letter-spacing: 0.02em;
        }

        .recognized-badge {
            display: inline-flex;
            align-items: center;
            gap: 4px;
            font-size: 0.55rem;
            font-weight: 800;
            padding: 2px 8px;
            border-radius: 20px;
            background: rgba(16, 185, 129, 0.08);
            color: #059669;
            text-transform: uppercase;
            letter-spacing: 0.05em;
            border: 1px solid rgba(16, 185, 129, 0.1);
        }

        .speaker-meta {
            text-align: right;
        }

        .line-count-pill {
            display: flex;
            align-items: center;
            gap: 4px;
            font-size: 0.65rem;
            color: var(--text-muted);
            background: #f1f5f9;
            padding: 2px 8px;
            border-radius: 20px;
            font-weight: 700;
            border: 1px solid rgba(0,0,0,0.02);
        }

        .speaker-transcript-summary {
            padding: 10px 12px;
            background: #f8fafc;
            border-radius: 12px;
            border: 1px solid rgba(0,0,0,0.02);
        }

        .summary-text {
            font-size: 0.8rem;
            color: var(--text-secondary);
            margin: 0;
            line-height: 1.45;
            font-style: italic;
            display: -webkit-box;
            -webkit-line-clamp: 2;
            -webkit-box-orient: vertical;
            overflow: hidden;
            font-weight: 500;
        }

        .no-summary {
            font-size: 0.75rem;
            color: var(--text-muted);
            margin: 0;
            font-weight: 500;
        }

        @keyframes pulse {
          0% { transform: scale(1); opacity: 1; }
          50% { transform: scale(1.2); opacity: 0.8; }
          100% { transform: scale(1); opacity: 1; }
        }
      `}</style>
    </div>
  );
}
