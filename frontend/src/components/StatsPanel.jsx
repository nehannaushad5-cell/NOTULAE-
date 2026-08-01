const SPEAKER_COLORS = [
  '#2d66f6', '#10b981', '#f59e0b', '#8b5cf6',
  '#ec4899', '#06b6d4', '#f97316', '#6366f1'
];

function getSpeakerColor(personId) {
  if (!personId || personId === 'unknown') return '#94a3b8';
  const num = parseInt(personId.replace('p', '')) || 0;
  return SPEAKER_COLORS[(num - 1) % SPEAKER_COLORS.length];
}

export default function StatsPanel({ persons, transcripts }) {
  // Calculate stats — merge by display_name so p1+p3="Naveen" become one bar
  const speakerStats = {};
  for (const t of transcripts) {
    const name = t.display_name || t.person_id;
    if (!speakerStats[name]) {
      speakerStats[name] = { words: 0, sentences: 0 };
    }
    speakerStats[name].words += (t.text || '').split(' ').length;
    speakerStats[name].sentences += 1;
  }

  // Deduplicate persons by display_name
  const uniquePersons = new Set(persons.map(p => p.display_name || p.person_id || p));
  const totalWords = Object.values(speakerStats).reduce((s, v) => s + v.words, 0);

  return (
    <div className="stats-inner">
      <div className="stats-main-metrics">
        <div className="metric-box">
           <span className="m-label">Total Words</span>
           <span className="m-value">{totalWords}</span>
        </div>
        <div className="metric-box middle">
           <span className="m-label">Sentences</span>
           <span className="m-value">{transcripts.length}</span>
        </div>
        <div className="metric-box">
           <span className="m-label">Participants</span>
           <span className="m-value">{uniquePersons.size}</span>
        </div>
      </div>

      {Object.keys(speakerStats).length > 0 && (
        <div className="distribution-list">
          <h4 className="dist-heading">Talk Distribution</h4>
          {Object.entries(speakerStats)
            .sort((a, b) => b[1].words - a[1].words)
            .map(([name, stats], idx) => {
              const pct = totalWords > 0 ? (stats.words / totalWords * 100) : 0;
              const color = SPEAKER_COLORS[idx % SPEAKER_COLORS.length];
              return (
                <div key={name} className="dist-row">
                  <div className="dist-info">
                    <span className="dist-speaker" style={{ color }}>
                      {name}
                    </span>
                    <span className="dist-pct">{Math.round(pct)}%</span>
                  </div>
                  <div className="dist-track">
                    <div 
                      className="dist-fill" 
                      style={{ width: `${pct}%`, backgroundColor: color }} 
                    />
                  </div>
                </div>
              );
            })}
        </div>
      )}

      <style>{`
        .stats-inner {
          padding: 20px;
          display: flex;
          flex-direction: column;
          gap: 24px;
        }

        .stats-main-metrics {
            display: flex;
            justify-content: space-between;
            align-items: center;
            background: #f8fafc;
            padding: 16px;
            border-radius: 12px;
            border: 1px solid var(--border-color);
        }

        .metric-box {
            flex: 1;
            display: flex;
            flex-direction: column;
            align-items: center;
            gap: 4px;
        }

        .metric-box.middle {
            border-left: 1px solid var(--border-color);
            border-right: 1px solid var(--border-color);
        }

        .m-label {
            font-size: 0.65rem;
            font-weight: 700;
            color: var(--text-muted);
            text-transform: uppercase;
            letter-spacing: 0.05em;
        }

        .m-value {
            font-size: 1.25rem;
            font-weight: 800;
            color: var(--text-primary);
            font-family: var(--font-mono);
        }

        .dist-heading {
            font-size: 0.8rem;
            font-weight: 700;
            color: var(--text-secondary);
            margin-bottom: 16px;
        }

        .distribution-list {
            display: flex;
            flex-direction: column;
            gap: 12px;
        }

        .dist-row {
            display: flex;
            flex-direction: column;
            gap: 6px;
        }

        .dist-info {
            display: flex;
            justify-content: space-between;
            align-items: baseline;
        }

        .dist-speaker {
            font-size: 0.75rem;
            font-weight: 800;
            font-family: var(--font-mono);
        }

        .dist-pct {
            font-size: 0.7rem;
            font-weight: 600;
            color: var(--text-muted);
        }

        .dist-track {
            height: 6px;
            background: #f1f5f9;
            border-radius: 10px;
            overflow: hidden;
        }

        .dist-fill {
            height: 100%;
            border-radius: 10px;
            transition: width 0.6s cubic-bezier(0.4, 0, 0.2, 1);
        }
      `}</style>
    </div>
  );
}
