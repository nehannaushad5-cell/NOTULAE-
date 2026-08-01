const API_BASE = '';

export async function startMeeting(title = '') {
  const res = await fetch(`${API_BASE}/api/meeting/start`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ title })
  });
  return res.json();
}

export async function stopMeeting() {
  const res = await fetch(`${API_BASE}/api/meeting/stop`, {
    method: 'POST'
  });
  return res.json();
}

export async function getMeetingStatus() {
  const res = await fetch(`${API_BASE}/api/meeting/status`);
  return res.json();
}

export async function setLanguage(language) {
  const res = await fetch(`${API_BASE}/api/meeting/language`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ language })
  });
  return res.json();
}

export async function getMeetingData(meetingId) {
  const res = await fetch(`${API_BASE}/api/meeting/${meetingId}/data`);
  return res.json();
}

export async function getTranscripts() {
  const res = await fetch(`${API_BASE}/api/meeting/transcripts`);
  return res.json();
}

export async function analyzeMeeting(meetingId) {
  const res = await fetch(`${API_BASE}/api/meeting/${meetingId}/analyze`);
  return res.json();
}
export async function analyzeLiveMeeting() {
  const res = await fetch(`${API_BASE}/api/meeting/live/analyze`);
  return res.json();
}

export async function listMeetings() {
  const res = await fetch(`${API_BASE}/api/meetings`);
  return res.json();
}

export async function deleteMeeting(meetingId) {
  const res = await fetch(`${API_BASE}/api/meeting/${meetingId}`, {
    method: 'DELETE'
  });
  return res.json();
}

export async function searchTranscripts(query) {
  const res = await fetch(`${API_BASE}/api/search?q=${encodeURIComponent(query)}`);
  return res.json();
}

export async function getVideoFrame() {
  const res = await fetch(`${API_BASE}/api/video/frame`);
  return res.json();
}

export function getVideoStreamUrl() {
  return `${API_BASE}/api/video/stream`;
}

export function getLatestFaceUrl(personId) {
  return `${API_BASE}/api/faces/${personId}/${personId}.jpg`;
}

export function getSSEUrl() {
  return `${API_BASE}/api/events`;
}

// ─── Face Registry API ─────────────────────────────────────────

export async function listRegisteredPersons() {
  const res = await fetch(`${API_BASE}/api/registry/persons`);
  return res.json();
}

export async function registerPerson(name, faceFile) {
  const formData = new FormData();
  formData.append('name', name);
  formData.append('face', faceFile);
  const res = await fetch(`${API_BASE}/api/registry/persons`, {
    method: 'POST',
    body: formData,
  });
  return res.json();
}

export async function updatePerson(name, { newName, faceFile } = {}) {
  const formData = new FormData();
  if (newName) formData.append('new_name', newName);
  if (faceFile) formData.append('face', faceFile);
  const res = await fetch(`${API_BASE}/api/registry/persons/${encodeURIComponent(name)}`, {
    method: 'PUT',
    body: formData,
  });
  return res.json();
}

export async function deletePerson(name) {
  const res = await fetch(`${API_BASE}/api/registry/persons/${encodeURIComponent(name)}`, {
    method: 'DELETE',
  });
  return res.json();
}

export async function testIdentifyFace(faceFile) {
  const formData = new FormData();
  formData.append('face', faceFile);
  const res = await fetch(`${API_BASE}/api/registry/identify`, {
    method: 'POST',
    body: formData,
  });
  return res.json();
}
