import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';
import { 
  FileText, 
  CheckCircle2, 
  TrendingUp, 
  MessageSquare, 
  Users, 
  ArrowLeft, 
  Download,
  Share2,
  Sparkles,
  Clock,
  ExternalLink,
  Calendar,
  BookOpen,
  HelpCircle,
  AlertCircle
} from 'lucide-react';
import { getMeetingData, analyzeMeeting } from '../utils/api';
import Timeline from './Timeline';
import StatsPanel from './StatsPanel';

export default function PostMeetingReport() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [meeting, setMeeting] = useState(null);
  const [analysis, setAnalysis] = useState(null);
  const [loading, setLoading] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const reportRef = useRef(null);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const data = await getMeetingData(id);
        if (!data || data.error) {
             navigate('/history');
             return;
        }
        setMeeting(data);
        setLoading(false);

        // Auto-trigger AI analysis
        setAnalyzing(true);
        const aiData = await analyzeMeeting(id);
        setAnalysis(aiData);
        setAnalyzing(false);
      } catch (err) {
        console.error('Failed to load meeting report:', err);
        setLoading(false);
        setAnalyzing(false);
      }
    };
    fetchData();
  }, [id, navigate]);

  if (loading) {
    return (
      <div className="report-loading">
        <div className="spinner" />
        <p>Generating meeting intelligence report...</p>
      </div>
    );
  }

  const duration = meeting.ended_at ? Math.round((meeting.ended_at - meeting.created_at) / 60) : 0;

  const generatePDF = async () => {
    if (!reportRef.current) return;
    setIsGenerating(true);
    
    try {
      // Temporarily hide action buttons on PDF capture
      const buttons = document.querySelector('.header-right');
      if (buttons) buttons.style.opacity = '0';
      
      const canvas = await html2canvas(reportRef.current, {
        scale: 2, 
        useCORS: true,
        backgroundColor: '#f8fafc' // Matches var(--bg-primary)
      });
      
      if (buttons) buttons.style.opacity = '1';

      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF('p', 'mm', 'a4');
      
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = (canvas.height * pdfWidth) / canvas.width;
      
      // If height is larger than 1 page, we could paginate, but for now we scale it to fit or let it overflow (jsPDF naturally handles multi-image, but just fitting it works for most reports)
      pdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, pdfHeight);
      
      pdf.save(`NOTULAE_Report_${meeting.meeting_id}.pdf`);
    } catch (err) {
      console.error('Failed to generate PDF:', err);
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="report-container" ref={reportRef}>
      {/* Header */}
      <header className="report-header">
        <div className="header-left">
          <div className="report-badge">AI Intelligence Report</div>
          <h1 className="meeting-title">{meeting.title || 'Executive Session Sync'}</h1>
          <div className="meeting-context">
             <div className="context-item">
                <Calendar size={14} />
                <span>{new Date(meeting.created_at * 1000).toLocaleDateString(undefined, { dateStyle: 'long' })}</span>
             </div>
             <div className="context-item">
                <Clock size={14} />
                <span>{duration} Minute Session</span>
             </div>
             <div className="context-item">
                <Users size={14} />
                <span>{Object.keys(meeting.speakers || {}).length} Participants</span>
             </div>
          </div>
        </div>

        <div className="header-right">
           <button className="export-btn secondary">
             <Share2 size={16} />
             <span>Share</span>
           </button>
           <button className="export-btn primary" onClick={generatePDF} disabled={isGenerating}>
             {isGenerating ? <div className="spinner-small" /> : <Download size={16} />}
             <span>{isGenerating ? 'Exporting...' : 'Export PDF'}</span>
           </button>
        </div>
      </header>

      {/* Main Grid */}
      <div className="report-grid">
        {/* Left: AI Insights */}
        <div className="report-main-col">
          <div className="insight-section card">
            <div className="section-title-wrap">
               <Sparkles size={20} className="ai-brand-color" />
               <h3>Executive Summary</h3>
               {analyzing && <span className="ai-loading-pill">Llama 3 is analyzing...</span>}
            </div>
            
            <div className="section-body">
               {analysis ? (
                 <div className="summary-content">
                    <p className="summary-lead">{analysis.summary}</p>
                 </div>
               ) : analyzing ? (
                 <div className="skeleton-summary">
                    <div className="s-line" />
                    <div className="s-line" />
                    <div className="s-line short" />
                 </div>
               ) : (
                 <div className="report-error">AI Analysis failed. Please check backend logs.</div>
               )}
            </div>
          </div>

          <div className="insight-section card">
            <div className="section-title-wrap">
               <CheckCircle2 size={20} className="success-color" />
               <h3>Action Items</h3>
            </div>
            <div className="section-body">
               {analysis?.action_items?.length > 0 ? (
                 <div className="action-grid">
                    {analysis.action_items.map((item, index) => (
                        <div key={index} className="action-card">
                            <div className="action-checkbox">
                                <CheckCircle2 size={16} />
                            </div>
                            <span className="action-text">{item}</span>
                        </div>
                    ))}
                 </div>
               ) : analyzing ? (
                 <div className="skeleton-actions" />
               ) : (
                 <p className="empty-notice">No specific actions identified.</p>
               )}
            </div>
          </div>

          <div className="insight-section card">
            <div className="section-title-wrap">
               <BookOpen size={20} className="primary-color" />
               <h3>Topic Chapters</h3>
            </div>
            <div className="section-body">
               {analysis?.chapters?.length > 0 ? (
                 <div className="chapters-timeline">
                    {analysis.chapters.map((ch, idx) => (
                        <div key={idx} className="chapter-node">
                            <div className="chapter-time-badge">
                                {ch.start_timestamp}
                            </div>
                            <div className="chapter-content">
                                <h4>{ch.title}</h4>
                                <p>{ch.summary}</p>
                            </div>
                        </div>
                    ))}
                 </div>
               ) : analyzing ? (
                 <div className="skeleton-actions" />
               ) : (
                 <p className="empty-notice">No chapters identified.</p>
               )}
            </div>
          </div>

          <div className="insight-section card">
            <div className="section-title-wrap">
               <HelpCircle size={20} className="warning-color" />
               <h3>Detected Questions</h3>
            </div>
            <div className="section-body">
               {analysis?.questions?.length > 0 ? (
                 <div className="questions-list">
                    {analysis.questions.map((q, idx) => (
                        <div key={idx} className="question-item">
                            <div className="q-meta">
                                <span className="q-asker">{q.asked_by}</span>
                                <span className={`q-badge ${q.is_answered ? 'answered' : 'unanswered'}`}>
                                    {q.is_answered ? '✓ Answered' : '⚠ Unanswered'}
                                </span>
                            </div>
                            <p className="q-text">"{q.question_text}"</p>
                        </div>
                    ))}
                 </div>
               ) : analyzing ? (
                 <div className="skeleton-actions" />
               ) : (
                 <p className="empty-notice">No questions detected in this session.</p>
               )}
            </div>
          </div>

          <div className="transcript-section card">
            <div className="section-title-wrap">
               <MessageSquare size={20} className="primary-color" />
               <h3>Full Meeting Transcript</h3>
            </div>
            <div className="transcript-canvas">
               <Timeline transcripts={meeting.transcripts || []} isStatic />
            </div>
          </div>
        </div>

        {/* Right: Analytics & Participants */}
        <div className="report-side-col">
            <div className="side-metric-card card">
               <div className="section-title-wrap">
                 <TrendingUp size={18} className="warning-color" />
                 <h3>Sentiment Analysis</h3>
               </div>
               <div className="sentiment-display">
                  <div className="sentiment-box">
                     <span className="s-label">Overall Sentiment</span>
                     <span className={`s-value ${analysis?.sentiment?.toLowerCase() || ''}`}>
                        {analysis?.sentiment || 'Neutral'}
                     </span>
                  </div>
               </div>
            </div>

            <div className="side-stats-wrap card">
               <StatsPanel 
                 persons={Object.values(meeting.speakers || {})} 
                 transcripts={meeting.transcripts || []} 
               />
            </div>

            <div className="participants-card card">
               <div className="section-title-wrap">
                 <Users size={18} className="primary-color" />
                 <h3>Participants</h3>
               </div>
               <div className="p-list-simple">
                  {Object.values(meeting.speakers || {}).map(person => (
                    <div key={person.person_id} className="p-item">
                       <img src={person.face_url || '/placeholder-face.jpg'} alt={person.person_id} className="p-img" />
                       <div className="p-details">
                         <span className="p-name">
                            {person.display_name && person.display_name !== person.person_id
                              ? person.display_name
                              : `Attendee ${person.person_id.replace('p', '')}`}
                          </span>
                         <span className="p-meta">{person.transcripts?.length || 0} sentences spoken</span>
                       </div>
                    </div>
                  ))}
               </div>
            </div>
        </div>
      </div>

      {/* PDF Generation Footer */}
      <div className="pdf-footer">
         <div className="pdf-footer-brand">
            <Sparkles size={16} />
            Generated via NOTULAE AI
         </div>
         <div className="pdf-footer-meta">
            Document ID: {meeting.meeting_id} • Exported on {new Date().toLocaleDateString()}
         </div>
      </div>

      <style>{`
        .report-container {
          padding: 40px 60px;
          background: var(--bg-primary);
          min-height: 100vh;
          animation: fadeIn 0.5s ease;
        }

        /* ─── Header ────────────────── */
        .report-header {
          display: flex;
          justify-content: space-between;
          align-items: flex-end;
          margin-bottom: 48px;
        }

        .report-badge {
            display: inline-block;
            padding: 4px 12px;
            background: rgba(45, 102, 246, 0.08);
            color: var(--accent-primary);
            border-radius: 8px;
            font-size: 0.75rem;
            font-weight: 700;
            text-transform: uppercase;
            letter-spacing: 0.05em;
            margin-bottom: 12px;
        }

        .meeting-title {
          font-size: 2.2rem;
          font-weight: 800;
          color: var(--text-primary);
          margin: 0 0 16px 0;
          letter-spacing: -0.025em;
        }

        .meeting-context {
            display: flex;
            gap: 24px;
        }

        .context-item {
            display: flex;
            align-items: center;
            gap: 8px;
            color: var(--text-secondary);
            font-size: 0.9rem;
            font-weight: 500;
        }

        .header-right {
           display: flex;
           gap: 12px;
        }

        .export-btn {
            display: flex;
            align-items: center;
            gap: 10px;
            padding: 10px 20px;
            border-radius: 12px;
            font-weight: 700;
            cursor: pointer;
            transition: all 0.2s;
            border: none;
            font-size: 0.9rem;
        }

        .export-btn.primary {
            background: var(--accent-primary);
            color: white;
            box-shadow: 0 4px 12px rgba(45, 102, 246, 0.2);
        }

        .export-btn.secondary {
            background: white;
            color: var(--text-primary);
            border: 1px solid var(--border-color);
        }

        .export-btn:hover { transform: translateY(-2px); box-shadow: var(--shadow-md); }

        /* ─── Grid Layout ────────────────── */
        .report-grid {
          display: grid;
          grid-template-columns: 1fr 380px;
          gap: 32px;
        }

        .report-main-col {
            display: flex;
            flex-direction: column;
            gap: 24px;
        }

        .report-side-col {
            display: flex;
            flex-direction: column;
            gap: 24px;
        }

        .card {
            background: white;
            border: 1px solid var(--border-color);
            border-radius: 20px;
            padding: 32px;
            box-shadow: var(--shadow-sm);
        }

        .section-title-wrap {
            display: flex;
            align-items: center;
            gap: 12px;
            margin-bottom: 24px;
        }

        .section-title-wrap h3 {
            font-size: 1.1rem;
            font-weight: 800;
            color: var(--text-primary);
            margin: 0;
        }

        .ai-brand-color { color: #f59e0b; }
        .success-color { color: #10b981; }
        .warning-color { color: #f97316; }
        .primary-color { color: var(--accent-primary); }

        .ai-loading-pill {
            font-size: 0.7rem;
            font-weight: 700;
            background: #fffbeb;
            color: #b45309;
            padding: 4px 10px;
            border-radius: 20px;
            border: 1px solid #fde68a;
            animation: pulse 2s infinite;
        }

        .summary-lead {
            font-size: 1.15rem;
            line-height: 1.6;
            color: var(--text-secondary);
            font-weight: 450;
        }

        .action-grid {
            display: grid;
            grid-template-columns: 1fr;
            gap: 12px;
        }

        .action-card {
            display: flex;
            align-items: center;
            gap: 16px;
            padding: 16px;
            background: #f8fafc;
            border-radius: 12px;
            border: 1px solid var(--border-color);
            transition: border-color 0.2s;
        }

        .action-card:hover {
            border-color: var(--accent-green);
        }

        .action-checkbox {
            color: #10b981;
            opacity: 0.4;
        }

        .action-text {
            font-size: 0.95rem;
            font-weight: 500;
            color: var(--text-primary);
        }

        .sentiment-box {
            background: #f8fafc;
            padding: 20px;
            border-radius: 16px;
            text-align: center;
            border: 1px solid var(--border-color);
        }

        .s-label {
            display: block;
            font-size: 0.75rem;
            font-weight: 700;
            color: var(--text-muted);
            text-transform: uppercase;
            margin-bottom: 8px;
        }

        .s-value {
            font-size: 1.5rem;
            font-weight: 800;
            text-transform: capitalize;
        }

        .s-value.positive { color: #10b981; }
        .s-value.negative { color: #ef4444; }
        .s-value.neutral { color: var(--accent-primary); }

        .p-list-simple {
            display: flex;
            flex-direction: column;
            gap: 16px;
        }

        .p-item {
            display: flex;
            align-items: center;
            gap: 12px;
        }

        .p-img {
            width: 44px;
            height: 44px;
            border-radius: 12px;
            object-fit: cover;
            background: #f1f5f9;
        }

        .p-name {
            display: block;
            font-size: 0.9rem;
            font-weight: 700;
            color: var(--text-primary);
        }

        .p-meta {
            display: block;
            font-size: 0.75rem;
            color: var(--text-muted);
        }

        @keyframes pulse {
            0% { opacity: 0.6; }
            50% { opacity: 1; }
            100% { opacity: 0.6; }
        }

        @media (max-width: 1200px) {
            .report-grid { grid-template-columns: 1fr; }
            .report-side-col { order: -1; }
        }

        /* ─── Chapters Timeline ───────────────── */
        .chapters-timeline {
            display: flex;
            flex-direction: column;
            gap: 20px;
            position: relative;
        }

        .chapters-timeline::before {
            content: '';
            position: absolute;
            left: 28px;
            top: 10px;
            bottom: 10px;
            width: 2px;
            background: #e2e8f0;
            z-index: 0;
        }

        .chapter-node {
            display: flex;
            gap: 20px;
            position: relative;
            z-index: 1;
        }

        .chapter-time-badge {
            background: white;
            border: 2px solid var(--accent-primary);
            color: var(--accent-primary);
            font-size: 0.75rem;
            font-weight: 700;
            font-family: var(--font-mono);
            border-radius: 20px;
            padding: 4px 10px;
            height: max-content;
            min-width: 60px;
            text-align: center;
        }

        .chapter-content {
            background: white;
            border: 1px solid var(--border-color);
            padding: 16px;
            border-radius: 12px;
            flex: 1;
            box-shadow: var(--shadow-sm);
        }

        .chapter-content h4 {
            margin: 0 0 6px 0;
            font-size: 1rem;
            font-weight: 700;
            color: var(--text-primary);
        }

        .chapter-content p {
            margin: 0;
            font-size: 0.9rem;
            color: var(--text-secondary);
            line-height: 1.5;
        }

        /* ─── Questions List ──────────────────── */
        .questions-list {
            display: flex;
            flex-direction: column;
            gap: 12px;
        }

        .question-item {
            background: #f8fafc;
            border: 1px solid var(--border-color);
            border-radius: 10px;
            padding: 16px;
        }

        .q-meta {
            display: flex;
            justify-content: space-between;
            align-items: center;
            margin-bottom: 8px;
        }

        .q-asker {
            font-size: 0.75rem;
            font-weight: 800;
            color: var(--text-secondary);
            text-transform: uppercase;
            letter-spacing: 0.05em;
        }

        .q-badge {
            font-size: 0.65rem;
            font-weight: 700;
            padding: 4px 8px;
            border-radius: 6px;
            text-transform: uppercase;
        }

        .q-badge.answered {
            background: #dcfce7;
            color: #166534;
        }

        .q-badge.unanswered {
            background: #fee2e2;
            color: #991b1b;
        }

        .q-text {
            margin: 0;
            font-size: 1rem;
            color: var(--text-primary);
            font-weight: 500;
            font-style: italic;
        }

        .pdf-footer {
            margin-top: 40px;
            padding-top: 20px;
            border-top: 1px dashed var(--border-color);
            display: flex;
            justify-content: space-between;
            align-items: center;
        }

        .pdf-footer-brand {
            display: flex;
            align-items: center;
            gap: 8px;
            font-weight: 800;
            color: var(--accent-primary);
        }

        .pdf-footer-meta {
            font-size: 0.75rem;
            color: var(--text-muted);
            font-family: var(--font-mono);
        }

        .spinner-small {
            width: 16px;
            height: 16px;
            border: 2px solid rgba(255,255,255,0.3);
            border-top: 2px solid white;
            border-radius: 50%;
            animation: spin 1s linear infinite;
        }
      `}</style>
    </div>
  );
}
