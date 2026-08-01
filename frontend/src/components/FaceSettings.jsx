import { useState, useEffect, useRef } from 'react';
import {
  Users,
  Plus,
  Trash2,
  Edit3,
  Upload,
  Camera,
  X,
  Check,
  Shield,
  UserPlus,
  Search,
  Sparkles,
  AlertCircle,
  ScanFace
} from 'lucide-react';
import {
  listRegisteredPersons,
  registerPerson,
  deletePerson,
  updatePerson,
} from '../utils/api';

export default function FaceSettings() {
  const [persons, setPersons] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [newName, setNewName] = useState('');
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState(null);
  const [editingName, setEditingName] = useState(null);
  const [editValue, setEditValue] = useState('');
  const [search, setSearch] = useState('');
  const fileInputRef = useRef(null);

  const fetchPersons = async () => {
    try {
      const data = await listRegisteredPersons();
      setPersons(data.persons || []);
    } catch (err) {
      console.error('Failed to fetch registry:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPersons();
  }, []);

  const handleFileSelect = (e) => {
    const file = e.target.files[0];
    if (file) {
      setSelectedFile(file);
      setPreviewUrl(URL.createObjectURL(file));
    }
  };

  const handleRegister = async () => {
    if (!newName.trim() || !selectedFile) return;
    setSubmitting(true);
    setMessage(null);
    try {
      const result = await registerPerson(newName.trim(), selectedFile);
      if (result.success) {
        setMessage({ type: 'success', text: result.message });
        setShowModal(false);
        setNewName('');
        setSelectedFile(null);
        setPreviewUrl(null);
        await fetchPersons();
      } else {
        setMessage({ type: 'error', text: result.message });
      }
    } catch (err) {
      setMessage({ type: 'error', text: 'Registration failed. Is the backend running?' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (name) => {
    if (!confirm(`Remove "${name}" from the registry?`)) return;
    try {
      const result = await deletePerson(name);
      if (result.success) {
        await fetchPersons();
      }
    } catch (err) {
      console.error('Delete failed:', err);
    }
  };

  const handleRename = async (oldName) => {
    if (!editValue.trim() || editValue.trim() === oldName) {
      setEditingName(null);
      return;
    }
    try {
      const result = await updatePerson(oldName, { newName: editValue.trim() });
      if (result.success) {
        await fetchPersons();
      }
    } catch (err) {
      console.error('Rename failed:', err);
    }
    setEditingName(null);
  };

  const filteredPersons = persons.filter(p =>
    p.name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="settings-container">
      {/* Header */}
      <header className="settings-header">
        <div className="header-left">
          <div className="settings-badge">
            <ScanFace size={14} />
            <span>Face Recognition</span>
          </div>
          <h1 className="settings-title">Person Registry</h1>
          <p className="settings-subtitle">
            Register team members so NOTULAE automatically identifies them during meetings.
            <strong> {persons.length}</strong> {persons.length === 1 ? 'person' : 'people'} registered.
          </p>
        </div>

        <div className="header-actions">
          <div className="search-pill">
            <Search size={16} opacity={0.4} />
            <input
              type="text"
              placeholder="Search people..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <button className="btn btn-primary" onClick={() => setShowModal(true)}>
            <UserPlus size={18} />
            <span>Add Person</span>
          </button>
        </div>
      </header>

      {/* Stats Bar */}
      <div className="stats-bar">
        <div className="stat-chip">
          <Users size={16} />
          <span><strong>{persons.length}</strong> Registered</span>
        </div>
        <div className="stat-chip">
          <Shield size={16} />
          <span>Tolerance: <strong>0.50</strong></span>
        </div>
        <div className="stat-chip">
          <Sparkles size={16} />
          <span>Model: <strong>dlib CNN</strong></span>
        </div>
      </div>

      {/* Main Content */}
      <main className="settings-content">
        {loading ? (
          <div className="loading-state">
            <div className="spinner" />
            <p>Loading face registry...</p>
          </div>
        ) : filteredPersons.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon-wrap">
              <ScanFace size={56} />
            </div>
            <h3>{persons.length === 0 ? 'No one registered yet' : 'No results found'}</h3>
            <p>
              {persons.length === 0
                ? 'Add team members to enable automatic face recognition during meetings.'
                : 'Try a different search term.'}
            </p>
            {persons.length === 0 && (
              <button className="btn btn-primary" onClick={() => setShowModal(true)}>
                <UserPlus size={18} />
                <span>Register First Person</span>
              </button>
            )}
          </div>
        ) : (
          <div className="persons-grid">
            {filteredPersons.map((person) => (
              <div key={person.name} className="person-card">
                <div className="card-face-wrap">
                  <img
                    src={person.face_url}
                    alt={person.name}
                    className="card-face-img"
                    onError={(e) => { e.target.src = ''; e.target.style.background = '#e2e8f0'; }}
                  />
                  <div className="card-samples-badge">{person.samples} sample{person.samples !== 1 ? 's' : ''}</div>
                </div>
                <div className="card-info">
                  {editingName === person.name ? (
                    <div className="inline-edit">
                      <input
                        className="edit-input"
                        value={editValue}
                        onChange={(e) => setEditValue(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && handleRename(person.name)}
                        autoFocus
                      />
                      <button className="edit-confirm" onClick={() => handleRename(person.name)}>
                        <Check size={14} />
                      </button>
                      <button className="edit-cancel" onClick={() => setEditingName(null)}>
                        <X size={14} />
                      </button>
                    </div>
                  ) : (
                    <h3 className="card-name">{person.name}</h3>
                  )}
                  <span className="card-date">
                    Added {person.registered_at
                      ? new Date(person.registered_at * 1000).toLocaleDateString(undefined, { dateStyle: 'medium' })
                      : 'Unknown'}
                  </span>
                </div>
                <div className="card-actions">
                  <button
                    className="action-btn edit"
                    title="Rename"
                    onClick={() => { setEditingName(person.name); setEditValue(person.name); }}
                  >
                    <Edit3 size={15} />
                  </button>
                  <button
                    className="action-btn delete"
                    title="Remove"
                    onClick={() => handleDelete(person.name)}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      {/* Registration Modal */}
      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Register New Person</h2>
              <button className="modal-close" onClick={() => setShowModal(false)}>
                <X size={20} />
              </button>
            </div>
            <div className="modal-body">
              <div className="form-group">
                <label>Full Name</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="e.g. Alen Saji"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                />
              </div>
              <div className="form-group">
                <label>Face Photo</label>
                <div
                  className={`upload-zone ${previewUrl ? 'has-preview' : ''}`}
                  onClick={() => fileInputRef.current?.click()}
                >
                  {previewUrl ? (
                    <img src={previewUrl} alt="Preview" className="upload-preview" />
                  ) : (
                    <>
                      <Upload size={32} opacity={0.3} />
                      <span className="upload-text">Click to upload a face photo</span>
                      <span className="upload-hint">JPG, PNG — clear front-facing photo</span>
                    </>
                  )}
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleFileSelect}
                    style={{ display: 'none' }}
                  />
                </div>
              </div>
              {message && (
                <div className={`form-message ${message.type}`}>
                  <AlertCircle size={16} />
                  <span>{message.text}</span>
                </div>
              )}
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
              <button
                className="btn btn-primary"
                onClick={handleRegister}
                disabled={!newName.trim() || !selectedFile || submitting}
              >
                {submitting ? 'Registering...' : 'Register Person'}
              </button>
            </div>
          </div>
        </div>
      )}

      <style>{`
        .settings-container {
          padding: 40px;
          background: var(--bg-primary);
          min-height: 100vh;
        }

        .settings-header {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          margin-bottom: 24px;
        }

        .settings-badge {
          display: inline-flex;
          align-items: center;
          gap: 6px;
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

        .settings-title {
          font-size: 1.85rem;
          font-weight: 800;
          color: var(--text-primary);
          margin: 0;
          letter-spacing: -0.02em;
        }

        .settings-subtitle {
          color: var(--text-secondary);
          font-size: 0.95rem;
          margin: 8px 0 0 0;
        }

        .settings-subtitle strong {
          color: var(--accent-primary);
        }

        .header-actions {
          display: flex;
          gap: 12px;
          align-items: center;
        }

        .search-pill {
          display: flex;
          align-items: center;
          gap: 10px;
          padding: 10px 18px;
          background: white;
          border-radius: 12px;
          border: 1px solid var(--border-color);
          width: 240px;
          box-shadow: var(--shadow-sm);
        }

        .search-pill input {
          border: none;
          outline: none;
          font-size: 0.85rem;
          color: var(--text-primary);
          flex: 1;
          background: transparent;
        }

        .btn {
          display: flex;
          align-items: center;
          gap: 8px;
          padding: 10px 20px;
          border-radius: 12px;
          font-weight: 700;
          font-size: 0.85rem;
          cursor: pointer;
          border: none;
          transition: all 0.2s;
        }

        .btn-primary {
          background: var(--accent-primary);
          color: white;
          box-shadow: 0 4px 12px rgba(45, 102, 246, 0.25);
        }

        .btn-primary:hover:not(:disabled) {
          transform: translateY(-1px);
          box-shadow: 0 6px 20px rgba(45, 102, 246, 0.35);
        }

        .btn-primary:disabled {
          opacity: 0.5;
          cursor: not-allowed;
        }

        .btn-secondary {
          background: white;
          color: var(--text-primary);
          border: 1px solid var(--border-color);
        }

        /* Stats Bar */
        .stats-bar {
          display: flex;
          gap: 16px;
          margin-bottom: 32px;
        }

        .stat-chip {
          display: flex;
          align-items: center;
          gap: 8px;
          padding: 8px 16px;
          background: white;
          border: 1px solid var(--border-color);
          border-radius: 10px;
          font-size: 0.8rem;
          color: var(--text-secondary);
          box-shadow: var(--shadow-sm);
        }

        .stat-chip strong {
          color: var(--text-primary);
        }

        /* Persons Grid */
        .persons-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
          gap: 20px;
        }

        .person-card {
          background: white;
          border: 1px solid var(--border-color);
          border-radius: 16px;
          padding: 24px;
          display: flex;
          flex-direction: column;
          align-items: center;
          text-align: center;
          transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
          box-shadow: var(--shadow-sm);
          position: relative;
        }

        .person-card:hover {
          transform: translateY(-3px);
          box-shadow: var(--shadow-card);
          border-color: var(--accent-primary);
        }

        .card-face-wrap {
          position: relative;
          margin-bottom: 16px;
        }

        .card-face-img {
          width: 96px;
          height: 96px;
          border-radius: 50%;
          object-fit: cover;
          border: 3px solid #f1f5f9;
          background: #f1f5f9;
        }

        .card-samples-badge {
          position: absolute;
          bottom: -4px;
          right: -4px;
          background: var(--accent-primary);
          color: white;
          font-size: 0.65rem;
          font-weight: 700;
          padding: 2px 8px;
          border-radius: 8px;
          border: 2px solid white;
        }

        .card-info {
          margin-bottom: 16px;
        }

        .card-name {
          font-size: 1.05rem;
          font-weight: 800;
          color: var(--text-primary);
          margin: 0 0 4px 0;
        }

        .card-date {
          font-size: 0.75rem;
          color: var(--text-muted);
        }

        .inline-edit {
          display: flex;
          gap: 6px;
          align-items: center;
          justify-content: center;
        }

        .edit-input {
          padding: 4px 10px;
          border: 1px solid var(--accent-primary);
          border-radius: 8px;
          font-size: 0.9rem;
          font-weight: 700;
          outline: none;
          width: 140px;
          text-align: center;
        }

        .edit-confirm, .edit-cancel {
          width: 28px;
          height: 28px;
          border-radius: 8px;
          border: none;
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
        }

        .edit-confirm { background: #10b981; color: white; }
        .edit-cancel { background: #f1f5f9; color: var(--text-muted); }

        .card-actions {
          display: flex;
          gap: 8px;
        }

        .action-btn {
          width: 36px;
          height: 36px;
          border-radius: 10px;
          border: 1px solid var(--border-color);
          background: #f8fafc;
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          transition: all 0.2s;
          color: var(--text-muted);
        }

        .action-btn.edit:hover {
          background: rgba(45, 102, 246, 0.08);
          color: var(--accent-primary);
          border-color: var(--accent-primary);
        }

        .action-btn.delete:hover {
          background: rgba(239, 68, 68, 0.08);
          color: #ef4444;
          border-color: #ef4444;
        }

        /* Empty / Loading State */
        .loading-state, .empty-state {
          padding: 80px 40px;
          text-align: center;
          color: var(--text-muted);
        }

        .empty-icon-wrap {
          width: 100px;
          height: 100px;
          border-radius: 50%;
          background: #f1f5f9;
          display: flex;
          align-items: center;
          justify-content: center;
          margin: 0 auto 24px;
          color: var(--accent-primary);
          opacity: 0.5;
        }

        .empty-state h3 {
          font-size: 1.3rem;
          font-weight: 800;
          color: var(--text-primary);
          margin: 0 0 8px;
        }

        .empty-state p {
          color: var(--text-secondary);
          margin: 0 0 24px;
        }

        .spinner {
          width: 40px;
          height: 40px;
          border: 4px solid #f1f5f9;
          border-top-color: var(--accent-primary);
          border-radius: 50%;
          animation: spin 1s linear infinite;
          margin: 0 auto 16px;
        }

        @keyframes spin { to { transform: rotate(360deg); } }

        /* Modal */
        .modal-overlay {
          position: fixed;
          inset: 0;
          background: rgba(15, 23, 42, 0.5);
          backdrop-filter: blur(4px);
          display: flex;
          align-items: center;
          justify-content: center;
          z-index: 1000;
          animation: fadeIn 0.2s ease;
        }

        @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }

        .modal-card {
          background: white;
          border-radius: 20px;
          width: 480px;
          max-width: 90vw;
          box-shadow: 0 25px 50px rgba(0, 0, 0, 0.15);
          animation: slideUp 0.3s cubic-bezier(0.4, 0, 0.2, 1);
        }

        @keyframes slideUp {
          from { transform: translateY(20px); opacity: 0; }
          to { transform: translateY(0); opacity: 1; }
        }

        .modal-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 24px 28px;
          border-bottom: 1px solid var(--border-color);
        }

        .modal-header h2 {
          font-size: 1.2rem;
          font-weight: 800;
          color: var(--text-primary);
          margin: 0;
        }

        .modal-close {
          width: 36px;
          height: 36px;
          border: none;
          border-radius: 10px;
          background: #f8fafc;
          color: var(--text-muted);
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          transition: all 0.2s;
        }

        .modal-close:hover {
          background: #f1f5f9;
          color: var(--text-primary);
        }

        .modal-body {
          padding: 28px;
        }

        .form-group {
          margin-bottom: 20px;
        }

        .form-group label {
          display: block;
          font-size: 0.85rem;
          font-weight: 700;
          color: var(--text-primary);
          margin-bottom: 8px;
        }

        .form-input {
          width: 100%;
          padding: 12px 16px;
          border: 1px solid var(--border-color);
          border-radius: 12px;
          font-size: 0.95rem;
          outline: none;
          transition: border-color 0.2s;
          box-sizing: border-box;
        }

        .form-input:focus {
          border-color: var(--accent-primary);
          box-shadow: 0 0 0 3px rgba(45, 102, 246, 0.1);
        }

        .upload-zone {
          border: 2px dashed var(--border-color);
          border-radius: 16px;
          padding: 40px;
          text-align: center;
          cursor: pointer;
          transition: all 0.2s;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 8px;
        }

        .upload-zone:hover {
          border-color: var(--accent-primary);
          background: rgba(45, 102, 246, 0.02);
        }

        .upload-zone.has-preview {
          padding: 12px;
          border-style: solid;
        }

        .upload-preview {
          width: 120px;
          height: 120px;
          border-radius: 50%;
          object-fit: cover;
        }

        .upload-text {
          font-size: 0.9rem;
          font-weight: 600;
          color: var(--text-secondary);
        }

        .upload-hint {
          font-size: 0.75rem;
          color: var(--text-muted);
        }

        .form-message {
          display: flex;
          align-items: center;
          gap: 8px;
          padding: 10px 14px;
          border-radius: 10px;
          font-size: 0.85rem;
          font-weight: 600;
        }

        .form-message.success {
          background: #ecfdf5;
          color: #059669;
          border: 1px solid #a7f3d0;
        }

        .form-message.error {
          background: #fef2f2;
          color: #dc2626;
          border: 1px solid #fecaca;
        }

        .modal-footer {
          display: flex;
          justify-content: flex-end;
          gap: 12px;
          padding: 20px 28px;
          border-top: 1px solid var(--border-color);
        }

        @media (max-width: 768px) {
          .settings-header { flex-direction: column; gap: 20px; }
          .header-actions { flex-direction: column; width: 100%; }
          .search-pill { width: 100%; }
          .persons-grid { grid-template-columns: 1fr; }
          .stats-bar { flex-wrap: wrap; }
        }
      `}</style>
    </div>
  );
}
