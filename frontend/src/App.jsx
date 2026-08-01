import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import MainLayout from './components/MainLayout';
import LiveMeeting from './components/LiveMeeting';
import MeetingArchive from './components/MeetingArchive';
import PostMeetingReport from './components/PostMeetingReport';
import FaceSettings from './components/FaceSettings';
import './App.css';

function App() {
  return (
    <Router>
      <MainLayout>
        <Routes>
          <Route path="/" element={<LiveMeeting />} />
          <Route path="/history" element={<MeetingArchive />} />
          <Route path="/report/:id" element={<PostMeetingReport />} />
          <Route path="/settings" element={<FaceSettings />} />
        </Routes>
      </MainLayout>
    </Router>
  );
}

export default App;
