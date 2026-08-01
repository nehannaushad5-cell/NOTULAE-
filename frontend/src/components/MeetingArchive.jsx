import { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { 
  Calendar, 
  Users, 
  MessageSquare, 
  ChevronRight, 
  Search, 
  Clock, 
  ArrowLeft,
  LayoutDashboard,
  Trash2
} from 'lucide-react';
import { listMeetings, searchTranscripts, deleteMeeting } from '../utils/api';
export default function MeetingArchive() {
  const navigate = useNavigate();
  const [meetings, setMeetings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [isSearching, setIsSearching] = useState(false);

  useEffect(() => {
    const fetchMeetings = async () => {
      try {
        const data = await listMeetings();
        setMeetings(data.meetings || []);
        setLoading(false);
      } catch (err) {
        console.error('Failed to fetch meeting history:', err);
        setLoading(false);
      }
    };
    fetchMeetings();
  }, []);

  useEffect(() => {
    if (!search.trim()) {
      setSearchResults([]);
      return;
    }

    setIsSearching(true);
    const timer = setTimeout(async () => {
      try {
        const data = await searchTranscripts(search);
        setSearchResults(data.results || []);
      } catch (err) {
        console.error('Search failed:', err);
      } finally {
        setIsSearching(false);
      }
    }, 400); // Debounce

    return () => clearTimeout(timer);
  }, [search]);

  // We only use filteredMeetings if it's NOT a transcript search
  const isSearchMode = search.trim().length > 0;
  
  const handleDelete = async (e, id) => {
    e.stopPropagation();
    if (window.confirm(`Are you sure you want to permanently delete this meeting record?`)) {
      try {
        await deleteMeeting(id);
        setMeetings(prev => prev.filter(m => m.meeting_id !== id));
        if (isSearchMode) {
          setSearchResults(prev => prev.filter(m => m.meeting_id !== id));
        }
      } catch (err) {
        console.error('Delete failed:', err);
        alert('Failed to delete meeting.');
      }
    }
  };

  const filteredMeetings = meetings.filter(m => 
    (m.title || '').toLowerCase().includes(search.toLowerCase()) || 
    (m.meeting_id || '').toLowerCase().includes(search.toLowerCase())
  );
  const formatDate = (ts) => {
    if (!ts) return 'Unknown';
    return new Date(ts * 1000).toLocaleDateString(undefined, {
        day: 'numeric',
        month: 'short',
        year: 'numeric'
    });
  };

  const formatTime = (ts) => {
    if (!ts) return '';
    return new Date(ts * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  return (
    <div className="archive-container">
      {/* Header */}
      <header className="archive-header">
        <div className="header-left">
          <h1 className="archive-title">Recent Intelligence</h1>
          <p className="archive-subtitle">Review insights and transcripts from <strong>{meetings.length}</strong> past sessions</p>
        </div>

        <div className="header-right">
          <div className="search-pill">
            <Search size={18} opacity={0.4} />
            <input 
              type="text" 
              placeholder="Search transcripts globally..." 
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="archive-content">
        {loading ? (
          <div className="loading-state">
            <div className="spinner" />
            <p>Syncing your archives...</p>
          </div>
        ) : isSearchMode ? (
          <div className="search-results-container">
            {isSearching ? (
               <div className="loading-state">
                 <div className="spinner" />
                 <p>Searching transcripts...</p>
               </div>
            ) : searchResults.length === 0 ? (
               <div className="empty-history">
                 <div className="empty-icon-box">
                   <Search size={48} />
                 </div>
                 <h3>No matches found</h3>
                 <p>Try searching for different keywords.</p>
               </div>
            ) : (
               <div className="meetings-list-detailed search-list">
                 {searchResults.map((res, i) => (
                   <div 
                     key={i} 
                     className="list-item search-item"
                     onClick={() => navigate(`/report/${res.meeting_id}`)}
                   >
                     <div className="item-content">
                         <div className="item-top">
                             <h3 className="item-title">{res.meeting_title}</h3>
                             <span className="item-id">ID: {res.meeting_id}</span>
                         </div>
                         <div className="search-snippet">
                            <span className="snippet-speaker">{res.speaker} <span className="snippet-ts">[{res.timestamp}]</span>:</span>
                            <p className="snippet-text">"{res.text}"</p>
                         </div>
                     </div>
                     <div className="item-actions">
                         <button 
                            className="delete-btn"
                            onClick={(e) => handleDelete(e, res.meeting_id)}
                            title="Delete Record"
                         >
                            <Trash2 size={16} />
                         </button>
                         <button className="view-details-btn">
                             Jump to Report
                             <ChevronRight size={16} />
                         </button>
                     </div>
                   </div>
                 ))}
               </div>
            )}
          </div>
        ) : filteredMeetings.length === 0 ? (
          <div className="empty-history">
            <div className="empty-icon-box">
              <Calendar size={48} />
            </div>
            <h3>No intelligence found</h3>
            <p>Your processed meetings will appear here once they are analyzed.</p>
          </div>
        ) : (
          <div className="meetings-list-detailed">
            {filteredMeetings.map(meeting => (
              <div 
                key={meeting.meeting_id} 
                className="list-item"
                onClick={() => navigate(`/report/${meeting.meeting_id}`)}
              >
                <div className="item-meta-left">
                    <div className="date-box">
                        <span className="month">{new Date(meeting.created_at * 1000).toLocaleString('default', { month: 'short' })}</span>
                        <span className="day">{new Date(meeting.created_at * 1000).getDate()}</span>
                    </div>
                </div>

                <div className="item-content">
                    <div className="item-top">
                        <h3 className="item-title">{meeting.title || "Untiled Sync Session"}</h3>
                        <span className="item-id">ID: {meeting.meeting_id}</span>
                    </div>
                    <div className="item-bottom">
                        <div className="item-tag">
                            <Clock size={12} />
                            <span>{formatTime(meeting.created_at)}</span>
                        </div>
                        <div className="item-tag participants">
                            <Users size={12} />
                            <span>Multiple Attendees</span>
                        </div>
                    </div>
                </div>

                <div className="item-actions">
                    <button 
                        className="delete-btn"
                        onClick={(e) => handleDelete(e, meeting.meeting_id)}
                        title="Delete Record"
                    >
                        <Trash2 size={16} />
                    </button>
                    <button className="view-details-btn">
                        View Report
                        <ChevronRight size={16} />
                    </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      <style>{`
        .archive-container {
          padding: 40px;
          background: var(--bg-primary);
          min-height: 100vh;
        }

        .archive-header {
          display: flex;
          justify-content: space-between;
          align-items: flex-end;
          margin-bottom: 40px;
        }

        .archive-title {
          font-size: 1.85rem;
          font-weight: 800;
          color: var(--text-primary);
          margin: 0;
          letter-spacing: -0.02em;
        }

        .archive-subtitle {
          color: var(--text-secondary);
          font-size: 0.95rem;
          margin: 8px 0 0 0;
        }

        .archive-subtitle strong {
            color: var(--accent-primary);
        }

        .search-pill {
            display: flex;
            align-items: center;
            gap: 12px;
            padding: 10px 20px;
            background: white;
            border-radius: 14px;
            border: 1px solid var(--border-color);
            width: 320px;
            box-shadow: var(--shadow-sm);
        }

        .search-pill input {
            border: none;
            outline: none;
            font-size: 0.9rem;
            color: var(--text-primary);
            flex: 1;
        }

        /* ─── List items ────────────────── */
        .meetings-list-detailed {
            display: flex;
            flex-direction: column;
            gap: 16px;
        }

        .list-item {
            background: white;
            border: 1px solid var(--border-color);
            border-radius: 16px;
            padding: 20px;
            display: flex;
            align-items: center;
            gap: 24px;
            cursor: pointer;
            transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
            box-shadow: var(--shadow-sm);
        }

        .list-item:hover {
            transform: translateX(4px);
            border-color: var(--accent-primary);
            box-shadow: var(--shadow-card);
        }

        .date-box {
            width: 60px;
            height: 60px;
            background: #f1f5f9;
            border-radius: 12px;
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
        }

        .date-box .month {
            font-size: 0.65rem;
            font-weight: 700;
            text-transform: uppercase;
            color: var(--accent-primary);
        }

        .date-box .day {
            font-size: 1.2rem;
            font-weight: 800;
            color: var(--text-primary);
        }

        .item-content {
            flex: 1;
        }

        .item-top {
            display: flex;
            align-items: baseline;
            gap: 12px;
            margin-bottom: 6px;
        }

        .item-title {
            font-size: 1.1rem;
            font-weight: 700;
            color: var(--text-primary);
            margin: 0;
        }

        .item-id {
            font-family: var(--font-mono);
            font-size: 0.75rem;
            color: var(--text-muted);
        }

        .item-bottom {
            display: flex;
            gap: 16px;
        }

        .item-tag {
            display: flex;
            align-items: center;
            gap: 6px;
            font-size: 0.8rem;
            color: var(--text-secondary);
            font-weight: 500;
        }

        .search-snippet {
            margin-top: 12px;
            padding: 12px 16px;
            background: #f8fafc;
            border-left: 3px solid var(--accent-primary);
            border-radius: 4px 8px 8px 4px;
        }

        .snippet-speaker {
            font-size: 0.75rem;
            font-weight: 800;
            color: var(--text-secondary);
            text-transform: uppercase;
            letter-spacing: 0.05em;
        }

        .snippet-ts {
            color: var(--text-muted);
            font-family: var(--font-mono);
            font-weight: 500;
        }

        .snippet-text {
            font-size: 0.95rem;
            color: var(--text-primary);
            margin: 6px 0 0 0;
            line-height: 1.5;
            font-style: italic;
        }

        .item-actions {
            display: flex;
            align-items: center;
            gap: 8px;
            opacity: 0;
            transition: opacity 0.2s;
        }

        .list-item:hover .item-actions {
            opacity: 1;
        }

        .delete-btn {
            display: flex;
            align-items: center;
            justify-content: center;
            width: 34px;
            height: 34px;
            background: #fef2f2;
            border: none;
            border-radius: 10px;
            color: #ef4444;
            cursor: pointer;
            transition: all 0.2s;
        }

        .delete-btn:hover {
            background: #ef4444;
            color: white;
        }

        .view-details-btn {
            display: flex;
            align-items: center;
            gap: 8px;
            padding: 8px 16px;
            background: #f1f5f9;
            border: none;
            border-radius: 10px;
            font-size: 0.85rem;
            font-weight: 700;
            color: var(--accent-primary);
            cursor: pointer;
            transition: all 0.2s;
        }

        .view-details-btn:hover {
            background: var(--accent-primary);
            color: white;
        }

        .loading-state, .empty-history {
            padding: 100px 40px;
            text-align: center;
            color: var(--text-muted);
        }

        .spinner {
            width: 40px;
            height: 40px;
            border: 4px solid #f1f5f9;
            border-top-color: var(--accent-primary);
            border-radius: 50%;
            animation: spin 1s linear infinite;
            margin: 0 auto 20px;
        }

        @keyframes spin {
            to { transform: rotate(360deg); }
        }

        @media (max-width: 768px) {
            .archive-header { flex-direction: column; align-items: flex-start; gap: 20px; }
            .search-pill { width: 100%; }
            .list-item { flex-direction: column; align-items: flex-start; }
            .item-actions { opacity: 1; width: 100%; }
            .view-details-btn { width: 100%; justify-content: center; }
        }
      `}</style>
    </div>
  );
}
