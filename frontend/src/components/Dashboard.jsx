import { Link } from 'react-router-dom';
import { useState } from 'react';
import { Sparkles, Search, MessageSquare, Users, Settings, LogOut, Radio, Globe, X, Loader2, ClipboardCheck, Camera } from 'lucide-react';
import VideoFeed from './VideoFeed';
import SpeakerCard from './SpeakerCard';
import Timeline from './Timeline';
import MeetingControls from './MeetingControls';
import StatsPanel from './StatsPanel';
import { setLanguage, analyzeLiveMeeting, getVideoFrame } from '../utils/api';

export default function Dashboard({ 
  isRunning,
  persons,
  transcripts,
  activeSpeaker,
  elapsed,
  onStatusChange 
}) {
  const [isMalayalam, setIsMalayalam] = useState(false);
  const [aiModal, setAiModal] = useState(null); // 'briefing' | 'tasks' | null
  const [aiData, setAiData] = useState(null);
  const [aiLoading, setAiLoading] = useState(false);

  const handleLanguageToggle = async () => {
    const newLang = !isMalayalam ? 'ml-IN' : 'en-US';
    setIsMalayalam(!isMalayalam);
    try {
      await setLanguage(newLang);
    } catch (e) {
      console.error('Failed to set language:', e);
    }
  };

  const handleAIAction = async (type) => {
    setAiModal(type);
    setAiLoading(true);
    setAiData(null);
    try {
      const data = await analyzeLiveMeeting();
      setAiData(data);
    } catch (e) {
      console.error('AI Analysis failed:', e);
      setAiData({ error: 'Failed to connect to AI server. Check backend logging.' });
    }
    setAiLoading(false);
  };

  const handleSnapshot = async () => {
     try {
       const res = await getVideoFrame();
       if (res.frame) {
         const link = document.createElement('a');
         link.href = `data:image/jpeg;base64,${res.frame}`;
         link.download = `NOTULAE_Snap_${new Date().getTime()}.jpg`;
         link.click();
       }
     } catch (e) {
       console.error('Snapshot failed:', e);
     }
  };

  return (
    <div className="dashboard">
      {/* Top Bar - Clean & White */}
      <header className="dashboard-header">
        <div className="header-left">
          <div className="brand-group">
            <div className="brand-pill">
              <Sparkles size={16} className="ai-status-pulse" />
              <span>NOTULAE AI</span>
            </div>
            <h2 className="current-meeting-title">
              {isRunning ? "Weekly Sync & Product Review" : "Ready to Start"}
            </h2>
            <div className="status-indicator">
              <span className={`status-dot ${isRunning ? 'active' : ''}`} />
              <span className="status-text">{isRunning ? "Live Session" : "System Standby"}</span>
            </div>
          </div>
        </div>
        
        <div className="header-center">
          <div className="meeting-controls-wrapper">
            <MeetingControls 
              isRunning={isRunning}
              elapsed={elapsed}
              onStatusChange={onStatusChange}
            />
          </div>
        </div>

        <div className="header-right">
          <div className="header-tools">
            <div className="lang-switcher">
              <button 
                className={`lang-btn ${!isMalayalam ? 'active' : ''}`}
                onClick={() => isMalayalam && handleLanguageToggle()}
              >
                EN
              </button>
              <button 
                className={`lang-btn ${isMalayalam ? 'active' : ''}`}
                onClick={() => !isMalayalam && handleLanguageToggle()}
              >
                ML
              </button>
            </div>
            
            <div className="utility-group">
               <button className="util-btn" title="Capture Meeting Snapshot" onClick={handleSnapshot}>
                  <Camera size={16} />
               </button>
               <div className="search-pill">
                 <Search size={16} />
                 <input type="text" placeholder="Live search..." />
               </div>
            </div>

            <div className="ai-hub">
               <button 
                 className={`ai-hub-btn secondary ${aiModal === 'tasks' ? 'active' : ''}`}
                 onClick={() => handleAIAction('tasks')}
                 title="Show Action Items List"
               >
                  <ClipboardCheck size={16} />
                  <span>Tasks</span>
               </button>
               <button 
                 className={`ai-hub-btn primary ${aiModal === 'briefing' ? 'active' : ''}`}
                 onClick={() => handleAIAction('briefing')}
                 title="Generate Live AI Briefing"
               >
                  <Sparkles size={16} />
                  <span>AI Briefing</span>
               </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="dashboard-main">
        {/* Left: Video & Insights */}
        <section className="dashboard-col col-left">
          <div className="module-group">
            <div className="section-label">
              <Radio size={14} className="live-icon" />
              <span>Intelligent Camera Feed</span>
            </div>
            <div className="video-card card accent-border">
               <VideoFeed isRunning={isRunning} />
            </div>
          </div>

          <div className="module-group">
            <div className="section-label">
              <Sparkles size={14} className="ai-icon" />
              <span>Real-time Talk Metrics</span>
            </div>
            <div className="stats-card card">
               <StatsPanel persons={persons} transcripts={transcripts} />
            </div>
          </div>
        </section>

        {/* Center: Participants */}
        <section className="dashboard-col col-center">
          <div className="module-header">
            <div className="header-title-group">
              <Users size={18} />
              <h3>Identified Attendees</h3>
            </div>
            <span className="count-chip">{persons.length}</span>
          </div>

          <div className="speakers-list">
            {persons.length === 0 ? (
              <div className="empty-state">
                <div className="empty-icon-box">
                  <Users size={40} />
                </div>
                <h3>Awaiting detection</h3>
                <p>Ensure participants are visible to the AI camera.</p>
              </div>
            ) : (
              persons.map(person => (
                <SpeakerCard
                  key={person.person_id}
                  person={person}
                  transcripts={transcripts}
                  isActive={activeSpeaker === person.person_id}
                />
              ))
            )}
          </div>
        </section>

        {/* Right: Timeline */}
        <section className="dashboard-col col-right">
          <div className="timeline-card card glass-timeline">
            <div className="module-header">
              <div className="header-title-group">
                <MessageSquare size={18} />
                <h3>Knowledge Stream</h3>
              </div>
              <div className="header-actions">
                 <button className="action-ic-btn" title="Filter Stream">
                    <Search size={14} />
                 </button>
              </div>
            </div>
            <div className="timeline-wrapper">
              <Timeline transcripts={transcripts} />
            </div>
          </div>
        </section>
      </main>

      {/* AI Intelligence Modal */}
      {aiModal && (
        <div className="ai-modal-overlay">
           <div className="ai-modal card fade-in">
              <div className="modal-header">
                  <div className="modal-title">
                     {aiModal === 'briefing' ? <Sparkles size={20} /> : <ClipboardCheck size={20} />}
                     <h3>{aiModal === 'briefing' ? 'Live AI Briefing' : 'Detected Action Items'}</h3>
                  </div>
                  <button className="close-btn" onClick={() => setAiModal(null)}>
                     <X size={20} />
                  </button>
              </div>
              
              <div className="modal-body">
                {aiLoading ? (
                  <div className="modal-loading">
                    <Loader2 size={32} className="spin-ai" />
                    <p>AI is distilling your meeting transcripts...</p>
                  </div>
                ) : aiData ? (
                  <div className="modal-content">
                    {aiData.error ? (
                      <div className="ai-error">{aiData.error}</div>
                    ) : aiModal === 'briefing' ? (
                      <div className="briefing-content">
                         <div className="briefing-section">
                            <h4>Current Summary</h4>
                            <p>{aiData.summary || "Summarizing key points..."}</p>
                         </div>
                         {aiData.chapters && aiData.chapters.length > 0 && (
                           <div className="briefing-section">
                              <h4>Discussed Topics</h4>
                              <div className="chapter-list">
                                 {aiData.chapters.map((c, i) => (
                                   <div key={i} className="chapter-item">
                                      <span className="chapter-ts">{c.start_timestamp}</span>
                                      <span className="chapter-title">{c.title}</span>
                                   </div>
                                 ))}
                              </div>
                           </div>
                         )}
                         <div className="briefing-section">
                            <h4>Overall Tone</h4>
                            <span className="sentiment-chip">{aiData.sentiment || "Neutral"}</span>
                         </div>
                      </div>
                    ) : (
                      <div className="tasks-content">
                        {aiData.action_items && aiData.action_items.length > 0 ? (
                          <div className="tasks-list">
                            {aiData.action_items.map((item, i) => (
                              <div key={i} className="task-item">
                                 <div className="task-bullet" />
                                 <p>{item}</p>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <p className="no-tasks">No clear action items detected yet.</p>
                        )}
                      </div>
                    )}
                  </div>
                ) : (
                  <p>Awaiting insights...</p>
                )}
              </div>
           </div>
        </div>
      )}

      <style>{`
        .dashboard {
          padding: 24px 32px;
          display: flex;
          flex-direction: column;
          gap: 24px;
          background: #f8fafc;
          min-height: 100vh;
          animation: fadeIn 0.4s ease;
        }

        /* ─── Header ────────────────── */
        .dashboard-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          background: white;
          padding: 12px 24px;
          border-radius: 20px;
          box-shadow: 0 4px 15px rgba(0,0,0,0.03);
          border: 1px solid rgba(0,0,0,0.05);
          backdrop-filter: blur(10px);
          position: sticky;
          top: 0;
          z-index: 50;
        }

        .brand-group {
          display: flex;
          align-items: center;
          gap: 20px;
        }

        .brand-pill {
          display: flex;
          align-items: center;
          gap: 8px;
          padding: 4px 12px;
          background: rgba(45, 102, 246, 0.08);
          color: var(--accent-primary);
          border-radius: 20px;
          font-size: 0.65rem;
          font-weight: 800;
          letter-spacing: 0.05em;
        }

        .ai-status-pulse {
          animation: pulse 2s infinite;
        }

        .current-meeting-title {
            font-size: 1.1rem;
            font-weight: 800;
            color: var(--text-primary);
            margin: 0;
            letter-spacing: -0.02em;
        }

        .status-indicator {
            display: flex;
            align-items: center;
            gap: 8px;
            padding-left: 12px;
            border-left: 1px solid #e2e8f0;
        }

        .status-dot {
            width: 8px;
            height: 8px;
            border-radius: 50%;
            background: var(--text-muted);
        }

        .status-dot.active {
            background: var(--accent-green);
            box-shadow: 0 0 10px rgba(34, 197, 94, 0.4);
            animation: pulse 2s infinite;
        }

        .status-text {
            font-size: 0.75rem;
            font-weight: 600;
            color: var(--text-secondary);
        }

        .header-tools {
          display: flex;
          align-items: center;
          gap: 16px;
        }

        .utility-group {
          display: flex;
          align-items: center;
          gap: 8px;
          padding-right: 16px;
          border-right: 1px solid #e2e8f0;
        }

        .util-btn {
          width: 36px;
          height: 36px;
          display: flex;
          align-items: center;
          justify-content: center;
          background: #f8fafc;
          border: 1px solid #e2e8f0;
          border-radius: 10px;
          color: var(--text-secondary);
          cursor: pointer;
          transition: all 0.2s;
        }

        .util-btn:hover {
          background: white;
          color: var(--accent-primary);
          border-color: var(--accent-primary);
          box-shadow: 0 2px 8px rgba(0,0,0,0.05);
        }

        /* AI Hub Group */
        .ai-hub {
          display: flex;
          align-items: center;
          gap: 8px;
        }

        .ai-hub-btn {
          display: flex;
          align-items: center;
          gap: 8px;
          padding: 8px 16px;
          border-radius: 12px;
          font-size: 0.75rem;
          font-weight: 700;
          cursor: pointer;
          transition: all 0.2s;
          border: none;
        }

        .ai-hub-btn.primary {
          background: var(--gradient-primary);
          color: white;
          box-shadow: 0 4px 12px rgba(45, 102, 246, 0.15);
        }

        .ai-hub-btn.secondary {
          background: #f1f5f9;
          color: var(--text-primary);
          border: 1px solid #e2e8f0;
        }

        .ai-hub-btn:hover {
          transform: translateY(-1px);
          filter: brightness(1.05);
        }

        /* Lang Switcher */
        .lang-switcher {
          display: flex;
          gap: 2px;
          background: #f1f5f9;
          padding: 3px;
          border-radius: 10px;
          border: 1px solid #e2e8f0;
        }

        .lang-btn {
          padding: 4px 8px;
          font-size: 0.65rem;
          font-weight: 800;
          border: none;
          background: transparent;
          color: var(--text-muted);
          border-radius: 6px;
          cursor: pointer;
          transition: all 0.2s;
        }

        .lang-btn.active {
          background: white;
          color: var(--accent-primary);
          box-shadow: 0 2px 4px rgba(0,0,0,0.05);
        }

        .search-pill {
            display: flex;
            align-items: center;
            gap: 10px;
            padding: 8px 16px;
            background: #f8fafc;
            border-radius: 12px;
            border: 1px solid #e2e8f0;
            transition: all 0.2s;
            color: var(--text-muted);
        }

        .search-pill:focus-within {
            background: white;
            border-color: var(--accent-primary);
            box-shadow: 0 0 0 4px rgba(45, 102, 246, 0.06);
            color: var(--accent-primary);
        }

        .search-pill input {
            border: none;
            background: transparent;
            outline: none;
            font-size: 0.85rem;
            width: 120px;
            color: var(--text-primary);
            font-weight: 600;
        }

        /* ─── Modal Styles ────────────── */
        .ai-modal-overlay {
          position: fixed;
          top: 0; left: 0; right: 0; bottom: 0;
          background: rgba(15, 23, 42, 0.4);
          backdrop-filter: blur(8px);
          display: flex;
          align-items: center;
          justify-content: center;
          z-index: 1000;
          padding: 20px;
          animation: fadeIn 0.3s ease;
        }

        .ai-modal {
          width: 100%;
          max-width: 600px;
          max-height: 80vh;
          background: white;
          border-radius: 28px;
          display: flex;
          flex-direction: column;
          box-shadow: 0 30px 60px rgba(0,0,0,0.15);
          border: 1px solid rgba(255,255,255,0.2);
          overflow: hidden;
          transform-origin: center;
          animation: scaleUp 0.3s cubic-bezier(0.34, 1.56, 0.64, 1);
        }

        .modal-header {
          padding: 20px 24px;
          border-bottom: 1px solid #f1f5f9;
          display: flex;
          align-items: center;
          justify-content: space-between;
          background: #f8fafc;
        }

        .modal-title {
          display: flex;
          align-items: center;
          gap: 12px;
          color: var(--accent-primary);
        }

        .modal-title h3 {
          font-size: 1rem;
          font-weight: 800;
          color: var(--text-primary);
          margin: 0;
        }

        .close-btn {
          width: 36px;
          height: 36px;
          border-radius: 50%;
          border: none;
          background: white;
          color: var(--text-muted);
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          transition: all 0.2s;
          box-shadow: 0 2px 5px rgba(0,0,0,0.05);
        }

        .close-btn:hover {
          background: #fee2e2;
          color: #ef4444;
          transform: rotate(90deg);
        }

        .modal-body {
          flex: 1;
          overflow-y: auto;
          padding: 24px;
        }

        .modal-loading {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          padding: 60px 0;
          gap: 16px;
          color: var(--text-muted);
        }

        .spin-ai {
          color: var(--accent-primary);
          animation: spin 2s linear infinite;
        }

        .briefing-section {
          margin-bottom: 24px;
        }

        .briefing-section h4 {
          font-size: 0.75rem;
          text-transform: uppercase;
          letter-spacing: 0.05em;
          color: var(--text-muted);
          margin-bottom: 10px;
          font-weight: 800;
        }

        .briefing-section p {
          font-size: 0.95rem;
          line-height: 1.6;
          color: var(--text-primary);
          font-weight: 500;
        }

        .chapter-list {
          display: flex;
          flex-direction: column;
          gap: 8px;
        }

        .chapter-item {
          display: flex;
          gap: 12px;
          padding: 8px 12px;
          background: #f8fafc;
          border-radius: 10px;
          font-size: 0.85rem;
          border: 1px solid #f1f5f9;
        }

        .chapter-ts {
          font-family: var(--font-mono);
          font-weight: 700;
          color: var(--accent-primary);
          min-width: 50px;
        }

        .chapter-title {
          font-weight: 600;
          color: var(--text-secondary);
        }

        .sentiment-chip {
           display: inline-block;
           padding: 4px 12px;
           background: var(--accent-primary);
           color: white;
           border-radius: 20px;
           font-size: 0.75rem;
           font-weight: 700;
           box-shadow: 0 4px 10px rgba(45, 102, 246, 0.2);
        }

        .task-item {
          display: flex;
          gap: 12px;
          margin-bottom: 12px;
          padding: 14px;
          background: #f0fdf4;
          border-radius: 16px;
          border: 1px solid #dcfce7;
        }

        .task-bullet {
          width: 8px; height: 8px;
          background: #22c55e;
          border-radius: 50%;
          margin-top: 6px;
          flex-shrink: 0;
        }

        .task-item p {
          font-size: 0.9rem;
          color: #166534;
          font-weight: 600;
          margin: 0;
        }

        @keyframes scaleUp {
          from { opacity: 0; transform: scale(0.9); }
          to { opacity: 1; transform: scale(1); }
        }

        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }

        /* ─── Main Grid Layout ─────────── */
        .dashboard-main {
          display: grid;
          grid-template-columns: 1.15fr 360px 1fr;
          gap: 24px;
          flex: 1;
        }

        .dashboard-col {
          display: flex;
          flex-direction: column;
          gap: 24px;
        }

        .module-group {
          display: flex;
          flex-direction: column;
          gap: 10px;
        }

        .section-label {
          display: flex;
          align-items: center;
          gap: 8px;
          padding-left: 8px;
          font-size: 0.65rem;
          font-weight: 800;
          color: var(--text-muted);
          text-transform: uppercase;
          letter-spacing: 0.08em;
        }

        .live-icon { color: var(--accent-red); }
        .ai-icon { color: var(--accent-primary); }

        .card {
            background: white;
            border: 1px solid rgba(0,0,0,0.05);
            border-radius: 24px;
            box-shadow: 0 10px 30px rgba(0,0,0,0.03);
            overflow: hidden;
        }

        .video-card {
            min-height: 440px;
            display: flex;
            flex-direction: column;
        }

        .stats-card {
            flex: 0 0 auto;
        }

        .accent-border {
            border: 1px solid rgba(45, 102, 246, 0.15);
        }

        .module-header {
            display: flex;
            align-items: center;
            justify-content: space-between;
            padding: 4px 8px;
            margin-bottom: 2px;
        }

        .header-title-group {
            display: flex;
            align-items: center;
            gap: 10px;
            color: var(--text-primary);
        }

        .header-title-group h3 {
            font-size: 0.85rem;
            font-weight: 800;
            letter-spacing: -0.01em;
            margin: 0;
        }

        .count-chip {
            background: white;
            padding: 2px 10px;
            border-radius: 20px;
            font-size: 0.75rem;
            font-weight: 800;
            color: var(--accent-primary);
            border: 1px solid rgba(45, 102, 246, 0.1);
        }

        .speakers-list {
            display: flex;
            flex-direction: column;
            gap: 12px;
        }

        .timeline-card {
          display: flex;
          flex-direction: column;
          gap: 20px;
          min-height: 600px;
          background: white;
          padding: 24px;
        }

        .timeline-wrapper {
          flex: 1;
        }

        .empty-state {
            padding: 60px 20px;
            text-align: center;
            color: var(--text-muted);
            background: white;
            border-radius: 24px;
            border: 2px dashed #e2e8f0;
        }

        .empty-icon-box {
            margin-bottom: 16px;
            opacity: 0.2;
        }

        .empty-state h3 {
            font-size: 0.95rem;
            font-weight: 700;
            color: var(--text-secondary);
            margin-bottom: 4px;
        }

        .empty-state p {
            font-size: 0.8rem;
        }

        .action-ic-btn {
          width: 28px;
          height: 28px;
          display: flex;
          align-items: center;
          justify-content: center;
          border-radius: 8px;
          border: 1px solid #e2e8f0;
          background: white;
          color: var(--text-muted);
          cursor: pointer;
          transition: all 0.2s;
        }

        .action-ic-btn:hover {
          color: var(--accent-primary);
          border-color: var(--accent-primary);
          background: rgba(45, 102, 246, 0.04);
        }

        @keyframes pulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.5; }
        }

        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: translateY(0); }
        }

        @media (max-width: 1400px) {
            .dashboard-main { 
                grid-template-columns: 1fr 1fr;
            }
            .col-right { 
                grid-column: span 2;
            }
        }

        @media (max-width: 1000px) {
            .dashboard-main { 
                grid-template-columns: 1fr;
            }
            .col-right, .col-center {
                grid-column: span 1;
            }
        }
      `}</style>
    </div>
  );
}

