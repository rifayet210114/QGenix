import React, { useState, useEffect } from 'react';
import { 
  Video, Users, Plus, CheckCircle2, Clock, Calendar, 
  ExternalLink, Sparkles, BookOpen, Layers, Radio, AlertCircle,
  Copy, Check, PhoneOff, RefreshCw, Eye, Globe, Monitor
} from 'lucide-react';
import { API_BASE } from '../../config';
import { useAuth } from '../../contexts/AuthContext';
import { useProfile } from '../../contexts/ProfileContext';
import { useAdminData } from '../../contexts/AdminDataContext';
import JitsiClassroom from '../../components/JitsiClassroom';

export default function TeacherOnlineClass() {
  const { user } = useAuth();
  const { profile } = useProfile();
  const { allocations = [] } = useAdminData() || {};

  const teacherName = user?.first_name
    ? `${user.first_name} ${user.last_name || ''}`.trim()
    : (user?.name || profile?.fullName || user?.username || 'Teacher');

  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeSession, setActiveSession] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [copiedId, setCopiedId] = useState(null);

  // Available options loaded from database
  const [courses, setCourses] = useState([]);
  const [batches, setBatches] = useState([]);

  // Form state
  const [formData, setFormData] = useState({
    course_code: '',
    course_title: '',
    batch: 'Batch 2023 - 2024',
    semester: '5th Semester',
    section: 'A',
    title: '',
    platform: 'google_meet', // 'google_meet' | 'in_app'
    meeting_link: ''
  });

  const semestersList = [
    '1st Semester', '2nd Semester', '3rd Semester', '4th Semester',
    '5th Semester', '6th Semester', '7th Semester', '8th Semester'
  ];

  const sectionsList = ['All', 'A', 'B', 'C', 'D'];

  // Fetch courses and batches from database (prefer teacher's allocated courses when available)
  useEffect(() => {
    const fetchOptions = async () => {
      try {
        const [cRes, bRes] = await Promise.all([
          fetch(`${API_BASE}/api/auth/courses/`).then(r => r.json()).catch(() => []),
          fetch(`${API_BASE}/api/auth/batches/`).then(r => r.json()).catch(() => [])
        ]);

        const allCourses = Array.isArray(cRes) ? cRes : cRes?.results || [];
        const loadedBatches = Array.isArray(bRes) ? bRes : bRes?.results || [];

        const cleanT = teacherName.toLowerCase().replace(/^(dr\.|mr\.|mrs\.|ms\.|prof\.|engr\.)\s*/i, '').trim();
        const myAllocCodes = new Set(
          (allocations || [])
            .filter(a => {
              const at = (a.teacher || '').toLowerCase();
              return cleanT && (at.includes(cleanT) || cleanT.includes(at));
            })
            .map(a => (a.courseCode || a.course_code || '').toUpperCase())
            .filter(Boolean)
        );
        const teacherCourses = myAllocCodes.size > 0
          ? allCourses.filter(c => myAllocCodes.has((c.code || c.course_code || '').toUpperCase()))
          : allCourses;
        const loadedCourses = teacherCourses.length > 0 ? teacherCourses : allCourses;

        setCourses(loadedCourses);
        setBatches(loadedBatches);

        if (loadedCourses.length > 0) {
          setFormData(prev => ({
            ...prev,
            course_code: loadedCourses[0].code || loadedCourses[0].course_code || 'CSE-301',
            course_title: loadedCourses[0].title || loadedCourses[0].course_title || 'Database Systems'
          }));
        }
        if (loadedBatches.length > 0) {
          setFormData(prev => ({
            ...prev,
            batch: loadedBatches[0].name || loadedBatches[0].batch_name || 'Batch 2023 - 2024'
          }));
        }
      } catch (err) {
        console.warn('Error fetching options:', err);
      }
    };
    fetchOptions();
  }, [allocations, teacherName]);

  // Fetch online class sessions for this teacher
  const fetchSessions = async () => {
    try {
      setLoading(true);
      const url = teacherName && teacherName !== 'Teacher'
        ? `${API_BASE}/api/auth/online-classes/?teacher=${encodeURIComponent(teacherName)}`
        : `${API_BASE}/api/auth/online-classes/`;
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        const list = Array.isArray(data) ? data : data?.results || [];
        setSessions(list);
      }
    } catch (err) {
      console.warn('Error fetching sessions:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSessions();
    const interval = setInterval(fetchSessions, 15000);
    return () => clearInterval(interval);
  }, []);

  const handleCourseChange = (e) => {
    const selectedCode = e.target.value;
    const selectedCourse = courses.find(c => (c.code || c.course_code) === selectedCode);
    setFormData(prev => ({
      ...prev,
      course_code: selectedCode,
      course_title: selectedCourse ? (selectedCourse.title || selectedCourse.course_title) : prev.course_title
    }));
  };

  const handleCreateGoogleMeet = () => {
    window.open('https://meet.google.com/new', '_blank');
  };

  const handleLaunchSession = async (e) => {
    e.preventDefault();
    if (!formData.title.trim()) {
      alert('Please enter a class topic / title');
      return;
    }

    if (formData.platform === 'google_meet' && !formData.meeting_link.trim()) {
      alert('Please paste your Google Meet link (click "Create Google Meet" to get one)');
      return;
    }

    try {
      setSubmitting(true);
      const roomId = `qgenix-class-${Date.now().toString(36)}`;
      let finalLink = formData.meeting_link.trim();
      if (formData.platform === 'in_app' || !finalLink) {
        finalLink = `https://p2p.mirotalk.com/join?room=${roomId}&name=${encodeURIComponent(teacherName)}&audio=1&video=1&chat=1&screen=1`;
      }

      const payload = {
        title: formData.title.trim(),
        course_code: formData.course_code || 'CSE-301',
        course_title: formData.course_title || 'Live Lecture Session',
        teacher: teacherName,
        batch: formData.batch,
        semester: formData.semester,
        section: formData.section,
        room_id: roomId,
        meeting_link: finalLink,
        scheduled_time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        status: 'LIVE',
        is_active: true
      };

      const res = await fetch(`${API_BASE}/api/auth/online-classes/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.detail || errData.error || `Server error (${res.status})`);
      }
      const newSession = await res.json();

      // Broadcast event so any active student tabs immediately receive notification toast
      try {
        const channel = new BroadcastChannel('qgenix_online_class_sync');
        channel.postMessage({
          type: 'CLASS_STARTED',
          session: newSession,
          timestamp: Date.now()
        });
        localStorage.setItem('qgenix_latest_online_class', JSON.stringify(newSession));
        window.dispatchEvent(new Event('qgenix_notices_updated'));
      } catch (broadcastErr) {
        console.warn('Broadcast sync error:', broadcastErr);
      }

      setShowModal(false);
      setFormData(prev => ({ ...prev, title: '', meeting_link: '' }));
      await fetchSessions();
      setActiveSession(newSession);

      // If Google Meet, also open it in new tab for the teacher
      if (formData.platform === 'google_meet' && finalLink) {
        window.open(finalLink, '_blank');
      }
    } catch (err) {
      console.error('Failed to launch online class:', err);
      alert('Failed to launch session. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleEndSession = async (sessionId) => {
    if (!window.confirm('Are you sure you want to conclude and end this live class session?')) return;
    try {
      await fetch(`${API_BASE}/api/auth/online-classes/${sessionId}/end/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });
      if (activeSession && activeSession.id === sessionId) {
        setActiveSession(null);
      }
      await fetchSessions();
      
      try {
        const channel = new BroadcastChannel('qgenix_online_class_sync');
        channel.postMessage({ type: 'CLASS_ENDED', sessionId });
      } catch (e) {}
    } catch (err) {
      console.error('Error ending session:', err);
    }
  };

  const copyRoomLink = (session) => {
    const link = session.meeting_link || `https://p2p.mirotalk.com/join?room=${session.room_id}`;
    navigator.clipboard.writeText(link);
    setCopiedId(session.id);
    setTimeout(() => setCopiedId(null), 2500);
  };

  // Stats calculation
  const liveCount = sessions.filter(s => s.status === 'LIVE' && s.is_active).length;
  const totalConducted = sessions.filter(s => s.status === 'COMPLETED').length;
  const totalAttendees = sessions.reduce((acc, s) => acc + (s.joined_students?.length || 0), 0);

  const isGoogleMeet = (link) => (link || '').includes('meet.google.com');

  return (
    <div className="page-pad-responsive" style={{ minHeight: '100%', color: 'var(--text-primary)' }}>
      {/* Header Section */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '28px', flexWrap: 'wrap', gap: '16px' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '6px' }}>
            <div style={{ padding: '8px', borderRadius: '12px', background: 'rgba(139, 92, 246, 0.15)', color: 'var(--accent-primary)', border: '1px solid var(--border-color-light)' }}>
              <Video size={24} />
            </div>
            <h1 style={{ fontSize: '1.85rem', fontWeight: '800', letterSpacing: '-0.02em', margin: 0, color: 'var(--text-primary)' }}>
              Online Live Classroom
            </h1>
          </div>
          <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.95rem', maxWidth: '680px' }}>
            Conduct real-time interactive lectures for your specific batch, semester, and section. Automatic high-priority notifications are dispatched to enrolled students immediately.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '12px' }}>
          <button
            onClick={() => fetchSessions()}
            className="btn btn-secondary"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              padding: '10px 16px',
              borderRadius: '10px',
              fontWeight: '600',
              cursor: 'pointer'
            }}
          >
            <RefreshCw size={16} /> Refresh
          </button>

          <button
            onClick={() => setShowModal(true)}
            className="btn btn-primary"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              padding: '10px 20px',
              borderRadius: '10px',
              fontWeight: '700',
              fontSize: '0.95rem',
              cursor: 'pointer'
            }}
          >
            <Plus size={18} /> Start New Online Class
          </button>
        </div>
      </div>

      {/* KPI Stats Overview */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '16px', marginBottom: '28px' }}>
        <div className="glass-panel" style={{ padding: '20px', borderRadius: '16px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
            <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', fontWeight: '600' }}>Active Live Sessions</span>
            <span style={{ padding: '4px 8px', borderRadius: '20px', background: liveCount > 0 ? 'rgba(239, 68, 68, 0.2)' : 'rgba(156, 163, 175, 0.15)', color: liveCount > 0 ? '#ef4444' : 'var(--text-muted)', fontSize: '0.75rem', fontWeight: '700' }}>
              {liveCount > 0 ? '● LIVE' : 'IDLE'}
            </span>
          </div>
          <div style={{ fontSize: '2rem', fontWeight: '800', color: liveCount > 0 ? '#ef4444' : 'var(--text-primary)' }}>{liveCount}</div>
        </div>

        <div className="glass-panel" style={{ padding: '20px', borderRadius: '16px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
            <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', fontWeight: '600' }}>Completed Classes</span>
            <CheckCircle2 size={18} style={{ color: 'var(--accent-success)' }} />
          </div>
          <div style={{ fontSize: '2rem', fontWeight: '800', color: 'var(--text-primary)' }}>{totalConducted}</div>
        </div>

        <div className="glass-panel" style={{ padding: '20px', borderRadius: '16px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
            <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', fontWeight: '600' }}>Student Attendances</span>
            <Users size={18} style={{ color: 'var(--accent-secondary)' }} />
          </div>
          <div style={{ fontSize: '2rem', fontWeight: '800', color: 'var(--text-primary)' }}>{totalAttendees}</div>
        </div>

        <div className="glass-panel" style={{ padding: '20px', borderRadius: '16px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
            <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', fontWeight: '600' }}>Hosting Instructor</span>
            <Sparkles size={18} style={{ color: 'var(--accent-primary)' }} />
          </div>
          <div style={{ fontSize: '1.15rem', fontWeight: '700', color: 'var(--text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {teacherName}
          </div>
        </div>
      </div>

      {/* Active Live Session Studio (When a class is active / selected) */}
      {activeSession && (
        <div style={{ marginBottom: '32px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px', flexWrap: 'wrap', gap: '10px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <span style={{ width: '12px', height: '12px', borderRadius: '50%', backgroundColor: '#ef4444', boxShadow: '0 0 10px #ef4444' }} />
              <h2 style={{ fontSize: '1.25rem', fontWeight: '700', margin: 0, color: '#ffffff' }}>
                Active Session — {activeSession.course_code}: {activeSession.title}
              </h2>
            </div>
            <div style={{ display: 'flex', gap: '10px' }}>
              <button
                onClick={() => copyRoomLink(activeSession)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '6px 14px',
                  borderRadius: '8px',
                  background: 'rgba(255, 255, 255, 0.08)',
                  border: '1px solid rgba(255, 255, 255, 0.15)',
                  color: '#d1d5db',
                  fontSize: '0.85rem',
                  cursor: 'pointer'
                }}
              >
                {copiedId === activeSession.id ? <Check size={16} color="#34d399" /> : <Copy size={16} />}
                {copiedId === activeSession.id ? 'Link Copied!' : 'Copy Link'}
              </button>
              <button
                onClick={() => handleEndSession(activeSession.id)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '6px 14px',
                  borderRadius: '8px',
                  background: 'rgba(239, 68, 68, 0.2)',
                  border: '1px solid rgba(239, 68, 68, 0.5)',
                  color: '#f87171',
                  fontSize: '0.85rem',
                  fontWeight: '600',
                  cursor: 'pointer'
                }}
              >
                <PhoneOff size={16} /> Conclude Session
              </button>
            </div>
          </div>

          {/* Conditional Stage: Google Meet / External vs Built-in */}
          {isGoogleMeet(activeSession.meeting_link) ? (
            <div className="online-live-grid">
              {/* Google Meet Command Center Card */}
              <div
                style={{
                  borderRadius: '16px',
                  background: 'linear-gradient(135deg, rgba(30, 41, 59, 0.8), rgba(15, 23, 42, 0.95))',
                  border: '1px solid rgba(139, 92, 246, 0.3)',
                  padding: '36px',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'center',
                  alignItems: 'center',
                  textAlign: 'center',
                  minHeight: '440px'
                }}
              >
                <div style={{ width: '64px', height: '64px', borderRadius: '50%', background: 'rgba(59, 130, 246, 0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '20px', color: '#60a5fa' }}>
                  <Globe size={32} />
                </div>
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '4px 12px', borderRadius: '20px', background: 'rgba(239, 68, 68, 0.2)', color: '#f87171', fontSize: '0.8rem', fontWeight: '800', marginBottom: '12px' }}>
                  <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#ef4444' }} />
                  GOOGLE MEET CLASSROOM ACTIVE
                </div>
                <h3 style={{ fontSize: '1.45rem', fontWeight: '800', color: '#ffffff', margin: '0 0 8px 0' }}>
                  {activeSession.title}
                </h3>
                <p style={{ color: '#c084fc', fontSize: '1rem', fontWeight: '600', margin: '0 0 20px 0' }}>
                  {activeSession.course_code}: {activeSession.course_title}
                </p>

                <div style={{ display: 'flex', gap: '14px', flexWrap: 'wrap', justifyContent: 'center' }}>
                  <a
                    href={activeSession.meeting_link}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '8px',
                      padding: '14px 28px',
                      borderRadius: '12px',
                      background: 'linear-gradient(135deg, #10b981, #059669)',
                      color: '#ffffff',
                      fontWeight: '700',
                      fontSize: '1rem',
                      textDecoration: 'none',
                      boxShadow: '0 8px 20px rgba(16, 185, 129, 0.4)'
                    }}
                  >
                    <ExternalLink size={18} /> Open Google Meet Window
                  </a>
                  <button
                    onClick={() => copyRoomLink(activeSession)}
                    style={{
                      padding: '14px 20px',
                      borderRadius: '12px',
                      background: 'rgba(255, 255, 255, 0.08)',
                      border: '1px solid rgba(255, 255, 255, 0.15)',
                      color: '#ffffff',
                      fontWeight: '600',
                      cursor: 'pointer'
                    }}
                  >
                    Copy Meeting Link
                  </button>
                </div>

                <div style={{ marginTop: '24px', fontSize: '0.85rem', color: '#9ca3af', maxWidth: '440px' }}>
                  Your Google Meet is running with 100% native HD audio, video, and screen sharing. Students in <strong>{activeSession.batch} ({activeSession.semester})</strong> are notified and joining below.
                </div>
              </div>

              {/* Attendance Side Panel */}
              <div
                style={{
                  borderRadius: '16px',
                  background: 'rgba(17, 24, 39, 0.85)',
                  border: '1px solid rgba(255, 255, 255, 0.08)',
                  padding: '20px',
                  display: 'flex',
                  flexDirection: 'column',
                  height: '440px',
                  backdropFilter: 'blur(10px)'
                }}
              >
                <h3 style={{ fontSize: '1rem', fontWeight: '700', marginBottom: '12px', color: '#ffffff', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Users size={18} color="#c084fc" />
                  Live Attendance Roster
                </h3>

                <div style={{ padding: '12px', borderRadius: '10px', background: 'rgba(139, 92, 246, 0.1)', border: '1px solid rgba(139, 92, 246, 0.2)', marginBottom: '16px' }}>
                  <div style={{ fontSize: '0.75rem', color: '#c084fc', textTransform: 'uppercase', fontWeight: '700', marginBottom: '4px' }}>Target Cohort</div>
                  <div style={{ fontSize: '0.85rem', fontWeight: '600', color: '#e5e7eb' }}>{activeSession.batch}</div>
                  <div style={{ fontSize: '0.8rem', color: '#9ca3af' }}>{activeSession.semester} • Section {activeSession.section}</div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                  <span style={{ fontSize: '0.8rem', color: '#9ca3af', fontWeight: '600' }}>Checked-In Students</span>
                  <span style={{ fontSize: '0.8rem', padding: '2px 8px', borderRadius: '10px', background: 'rgba(52, 211, 153, 0.2)', color: '#34d399', fontWeight: '700' }}>
                    {activeSession.joined_students?.length || 0} Present
                  </span>
                </div>

                <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {activeSession.joined_students && activeSession.joined_students.length > 0 ? (
                    activeSession.joined_students.map((stu, i) => (
                      <div
                        key={i}
                        style={{
                          padding: '10px 12px',
                          borderRadius: '8px',
                          background: 'rgba(255, 255, 255, 0.04)',
                          border: '1px solid rgba(255, 255, 255, 0.06)',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center'
                        }}
                      >
                        <div>
                          <div style={{ fontSize: '0.85rem', fontWeight: '600', color: '#f3f4f6' }}>{stu.name || 'Student'}</div>
                          <div style={{ fontSize: '0.72rem', color: '#9ca3af' }}>ID: {stu.id || 'N/A'}</div>
                        </div>
                        <div style={{ fontSize: '0.75rem', color: '#34d399', fontWeight: '500' }}>
                          {stu.joined_at || 'Just now'}
                        </div>
                      </div>
                    ))
                  ) : (
                    <div style={{ padding: '30px 10px', textAlign: 'center', color: '#6b7280', fontSize: '0.85rem' }}>
                      Waiting for students to click Join in their student portal...
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : (
            /* Built-in WebRTC Classroom stage with dedicated window popout option */
            <div className="online-live-grid-sm">
              <JitsiClassroom
                roomName={activeSession.room_id}
                meetingLink={activeSession.meeting_link}
                subject={`${activeSession.course_code} - ${activeSession.title}`}
                userDisplayName={teacherName}
                userEmail={user?.email || 'teacher@qgenix.edu'}
                isTeacher={true}
                height="620px"
                onLeave={() => setActiveSession(null)}
              />

              {/* Side Panel: Audience & Attendance Roster */}
              <div
                style={{
                  borderRadius: '16px',
                  background: 'rgba(17, 24, 39, 0.85)',
                  border: '1px solid rgba(255, 255, 255, 0.08)',
                  padding: '20px',
                  display: 'flex',
                  flexDirection: 'column',
                  height: '620px',
                  backdropFilter: 'blur(10px)'
                }}
              >
                <h3 style={{ fontSize: '1rem', fontWeight: '700', marginBottom: '12px', color: '#ffffff', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Users size={18} color="#c084fc" />
                  Target & Attendance
                </h3>

                <div style={{ padding: '12px', borderRadius: '10px', background: 'rgba(139, 92, 246, 0.1)', border: '1px solid rgba(139, 92, 246, 0.2)', marginBottom: '16px' }}>
                  <div style={{ fontSize: '0.75rem', color: '#c084fc', textTransform: 'uppercase', fontWeight: '700', marginBottom: '4px' }}>Target Audience</div>
                  <div style={{ fontSize: '0.85rem', fontWeight: '600', color: '#e5e7eb' }}>{activeSession.batch}</div>
                  <div style={{ fontSize: '0.8rem', color: '#9ca3af' }}>{activeSession.semester} • Section {activeSession.section}</div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                  <span style={{ fontSize: '0.8rem', color: '#9ca3af', fontWeight: '600' }}>Joined Students</span>
                  <span style={{ fontSize: '0.8rem', padding: '2px 8px', borderRadius: '10px', background: 'rgba(52, 211, 153, 0.2)', color: '#34d399', fontWeight: '700' }}>
                    {activeSession.joined_students?.length || 0} Present
                  </span>
                </div>

                <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {activeSession.joined_students && activeSession.joined_students.length > 0 ? (
                    activeSession.joined_students.map((stu, i) => (
                      <div
                        key={i}
                        style={{
                          padding: '10px 12px',
                          borderRadius: '8px',
                          background: 'rgba(255, 255, 255, 0.04)',
                          border: '1px solid rgba(255, 255, 255, 0.06)',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center'
                        }}
                      >
                        <div>
                          <div style={{ fontSize: '0.85rem', fontWeight: '600', color: '#f3f4f6' }}>{stu.name || 'Student'}</div>
                          <div style={{ fontSize: '0.72rem', color: '#9ca3af' }}>ID: {stu.id || 'N/A'}</div>
                        </div>
                        <div style={{ fontSize: '0.75rem', color: '#34d399', fontWeight: '500' }}>
                          {stu.joined_at || 'Just now'}
                        </div>
                      </div>
                    ))
                  ) : (
                    <div style={{ padding: '30px 10px', textAlign: 'center', color: '#6b7280', fontSize: '0.85rem' }}>
                      Waiting for students to join from their student portal...
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Sessions History & Directory */}
      <div
        className="glass-panel"
        style={{
          borderRadius: '16px',
          overflow: 'hidden'
        }}
      >
        <div style={{ padding: '20px 24px', borderBottom: '1px solid var(--border-color)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: '700', color: 'var(--text-primary)' }}>Class Sessions Log</h3>
            <p style={{ margin: '4px 0 0 0', color: 'var(--text-secondary)', fontSize: '0.85rem' }}>
              Real-time records of all live and previous online lectures conducted via QGenix
            </p>
          </div>
        </div>

        {loading ? (
          <div style={{ padding: '60px', textAlign: 'center', color: '#9ca3af' }}>Loading session records...</div>
        ) : sessions.length === 0 ? (
          <div style={{ padding: '60px 20px', textAlign: 'center' }}>
            <Video size={40} style={{ color: '#4b5563', marginBottom: '12px' }} />
            <div style={{ fontSize: '1.1rem', fontWeight: '600', color: '#d1d5db', marginBottom: '6px' }}>No Online Classes Created Yet</div>
            <p style={{ color: '#9ca3af', fontSize: '0.9rem', maxWidth: '440px', margin: '0 auto 18px auto' }}>
              Start an interactive online class session for your students. You can choose specific batches, semesters, and sections.
            </p>
            <button
              onClick={() => setShowModal(true)}
              style={{
                padding: '8px 18px',
                borderRadius: '8px',
                background: '#8b5cf6',
                border: 'none',
                color: '#fff',
                fontWeight: '600',
                cursor: 'pointer'
              }}
            >
              Start First Class
            </button>
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.9rem' }}>
              <thead>
                <tr style={{ background: 'rgba(255, 255, 255, 0.02)', color: '#9ca3af', borderBottom: '1px solid rgba(255, 255, 255, 0.08)' }}>
                  <th style={{ padding: '14px 20px' }}>Course & Topic</th>
                  <th style={{ padding: '14px 20px' }}>Platform</th>
                  <th style={{ padding: '14px 20px' }}>Target Audience</th>
                  <th style={{ padding: '14px 20px' }}>Teacher</th>
                  <th style={{ padding: '14px 20px' }}>Status</th>
                  <th style={{ padding: '14px 20px' }}>Attendees</th>
                  <th style={{ padding: '14px 20px' }}>Date / Time</th>
                  <th style={{ padding: '14px 20px', textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {sessions.map((sess) => {
                  const isLive = sess.status === 'LIVE' && sess.is_active;
                  const isGMeet = isGoogleMeet(sess.meeting_link);

                  return (
                    <tr
                      key={sess.id}
                      style={{
                        borderBottom: '1px solid rgba(255, 255, 255, 0.05)',
                        background: isLive ? 'rgba(139, 92, 246, 0.05)' : 'transparent',
                        transition: 'background 0.2s'
                      }}
                    >
                      <td style={{ padding: '16px 20px' }}>
                        <div style={{ fontWeight: '700', color: '#ffffff' }}>{sess.title}</div>
                        <div style={{ fontSize: '0.8rem', color: '#c084fc', marginTop: '2px' }}>
                          {sess.course_code}: {sess.course_title}
                        </div>
                      </td>

                      <td style={{ padding: '16px 20px' }}>
                        <span
                          style={{
                            padding: '3px 8px',
                            borderRadius: '6px',
                            background: isGMeet ? 'rgba(59, 130, 246, 0.15)' : 'rgba(168, 85, 247, 0.15)',
                            color: isGMeet ? '#60a5fa' : '#c084fc',
                            fontSize: '0.78rem',
                            fontWeight: '600'
                          }}
                        >
                          {isGMeet ? 'Google Meet' : 'Built-in Studio'}
                        </span>
                      </td>

                      <td style={{ padding: '16px 20px' }}>
                        <div style={{ fontWeight: '600', color: '#e5e7eb' }}>{sess.batch}</div>
                        <div style={{ fontSize: '0.8rem', color: '#9ca3af' }}>
                          {sess.semester} • Sec {sess.section}
                        </div>
                      </td>

                      <td style={{ padding: '16px 20px', color: '#d1d5db' }}>
                        {sess.teacher}
                      </td>

                      <td style={{ padding: '16px 20px' }}>
                        {isLive ? (
                          <span
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '6px',
                              padding: '4px 10px',
                              borderRadius: '20px',
                              background: 'rgba(239, 68, 68, 0.2)',
                              border: '1px solid rgba(239, 68, 68, 0.5)',
                              color: '#f87171',
                              fontSize: '0.78rem',
                              fontWeight: '700'
                            }}
                          >
                            <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#ef4444' }} />
                            LIVE NOW
                          </span>
                        ) : (
                          <span
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '6px',
                              padding: '4px 10px',
                              borderRadius: '20px',
                              background: 'rgba(156, 163, 175, 0.15)',
                              color: '#9ca3af',
                              fontSize: '0.78rem',
                              fontWeight: '600'
                            }}
                          >
                            COMPLETED
                          </span>
                        )}
                      </td>

                      <td style={{ padding: '16px 20px' }}>
                        <span style={{ fontWeight: '600', color: '#d1d5db' }}>
                          {sess.joined_students?.length || 0} students
                        </span>
                      </td>

                      <td style={{ padding: '16px 20px', color: '#9ca3af', fontSize: '0.82rem' }}>
                        {sess.created_at ? new Date(sess.created_at).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : 'Today'}
                      </td>

                      <td style={{ padding: '16px 20px', textAlign: 'right' }}>
                        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                          {isLive ? (
                            <>
                              <button
                                onClick={() => setActiveSession(sess)}
                                style={{
                                  padding: '6px 12px',
                                  borderRadius: '6px',
                                  background: '#8b5cf6',
                                  border: 'none',
                                  color: '#fff',
                                  fontSize: '0.82rem',
                                  fontWeight: '600',
                                  cursor: 'pointer'
                                }}
                              >
                                View Stage
                              </button>
                              <button
                                onClick={() => handleEndSession(sess.id)}
                                style={{
                                  padding: '6px 12px',
                                  borderRadius: '6px',
                                  background: 'rgba(239, 68, 68, 0.2)',
                                  border: '1px solid rgba(239, 68, 68, 0.4)',
                                  color: '#f87171',
                                  fontSize: '0.82rem',
                                  fontWeight: '600',
                                  cursor: 'pointer'
                                }}
                              >
                                End
                              </button>
                            </>
                          ) : (
                            <button
                              onClick={() => copyRoomLink(sess)}
                              style={{
                                padding: '6px 10px',
                                borderRadius: '6px',
                                background: 'rgba(255, 255, 255, 0.05)',
                                border: '1px solid rgba(255, 255, 255, 0.1)',
                                color: '#9ca3af',
                                fontSize: '0.82rem',
                                cursor: 'pointer'
                              }}
                            >
                              Copy Link
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal: Start New Online Class */}
      {showModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0, 0, 0, 0.75)',
            backdropFilter: 'blur(8px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 9999,
            padding: '20px'
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowModal(false);
          }}
        >
          <div
            style={{
              width: '100%',
              maxWidth: '560px',
              borderRadius: '20px',
              background: 'linear-gradient(145deg, #182234, #0f172a)',
              border: '1px solid rgba(139, 92, 246, 0.3)',
              boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.8), 0 0 30px rgba(139, 92, 246, 0.2)',
              overflow: 'hidden'
            }}
          >
            {/* Modal Header */}
            <div
              style={{
                padding: '20px 24px',
                borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div style={{ padding: '8px', borderRadius: '10px', background: 'rgba(139, 92, 246, 0.2)', color: '#c084fc' }}>
                  <Radio size={20} />
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: '1.2rem', fontWeight: '700', color: '#ffffff' }}>
                    Launch Online Class
                  </h3>
                  <div style={{ fontSize: '0.8rem', color: '#9ca3af' }}>
                    Enrolled students in the target cohort will be notified automatically
                  </div>
                </div>
              </div>

              <button
                onClick={() => setShowModal(false)}
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: '#9ca3af',
                  fontSize: '1.2rem',
                  cursor: 'pointer'
                }}
              >
                ✕
              </button>
            </div>

            {/* Modal Form */}
            <form onSubmit={handleLaunchSession} style={{ padding: '24px' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                
                {/* Platform Selector */}
                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: '600', color: '#d1d5db', marginBottom: '8px' }}>
                    Classroom Platform
                  </label>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                    <div
                      onClick={() => setFormData(prev => ({ ...prev, platform: 'google_meet' }))}
                      style={{
                        padding: '12px 14px',
                        borderRadius: '12px',
                        background: formData.platform === 'google_meet' ? 'rgba(59, 130, 246, 0.2)' : 'rgba(255, 255, 255, 0.04)',
                        border: formData.platform === 'google_meet' ? '2px solid #3b82f6' : '1px solid rgba(255, 255, 255, 0.1)',
                        cursor: 'pointer',
                        transition: 'all 0.2s'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: '700', color: '#ffffff', fontSize: '0.9rem', marginBottom: '4px' }}>
                        <Globe size={18} color="#60a5fa" />
                        Google Meet
                      </div>
                      <div style={{ fontSize: '0.74rem', color: '#9ca3af' }}>
                        Recommended • 100% HD Mic & Screen Share
                      </div>
                    </div>

                    <div
                      onClick={() => setFormData(prev => ({ ...prev, platform: 'in_app' }))}
                      style={{
                        padding: '12px 14px',
                        borderRadius: '12px',
                        background: formData.platform === 'in_app' ? 'rgba(139, 92, 246, 0.2)' : 'rgba(255, 255, 255, 0.04)',
                        border: formData.platform === 'in_app' ? '2px solid #8b5cf6' : '1px solid rgba(255, 255, 255, 0.1)',
                        cursor: 'pointer',
                        transition: 'all 0.2s'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: '700', color: '#ffffff', fontSize: '0.9rem', marginBottom: '4px' }}>
                        <Monitor size={18} color="#c084fc" />
                        Built-in Web Studio
                      </div>
                      <div style={{ fontSize: '0.74rem', color: '#9ca3af' }}>
                        Instant 1-Click Room • Dedicated Window
                      </div>
                    </div>
                  </div>
                </div>

                {/* Google Meet Link Input & Generator */}
                {formData.platform === 'google_meet' && (
                  <div style={{ padding: '14px', borderRadius: '12px', background: 'rgba(59, 130, 246, 0.08)', border: '1px solid rgba(59, 130, 246, 0.25)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                      <label style={{ fontSize: '0.85rem', fontWeight: '700', color: '#93c5fd' }}>
                        Google Meet Link / Code *
                      </label>
                      <button
                        type="button"
                        onClick={handleCreateGoogleMeet}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                          padding: '4px 10px',
                          borderRadius: '6px',
                          background: '#3b82f6',
                          color: '#fff',
                          fontSize: '0.75rem',
                          fontWeight: '700',
                          border: 'none',
                          cursor: 'pointer'
                        }}
                      >
                        <Sparkles size={12} /> Create Google Meet
                      </button>
                    </div>
                    <input
                      type="url"
                      required
                      placeholder="e.g. https://meet.google.com/xyz-abcd-efg"
                      value={formData.meeting_link}
                      onChange={(e) => setFormData(prev => ({ ...prev, meeting_link: e.target.value }))}
                      style={{
                        width: '100%',
                        padding: '10px 14px',
                        borderRadius: '8px',
                        background: 'rgba(0, 0, 0, 0.3)',
                        border: '1px solid rgba(59, 130, 246, 0.4)',
                        color: '#ffffff',
                        fontSize: '0.9rem',
                        outline: 'none'
                      }}
                    />
                    <div style={{ fontSize: '0.75rem', color: '#9ca3af', marginTop: '6px' }}>
                      Click "Create Google Meet" to open a meeting room, copy its URL and paste it here.
                    </div>
                  </div>
                )}

                {/* Course Selection */}
                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: '600', color: '#d1d5db', marginBottom: '6px' }}>
                    Course
                  </label>
                  <select
                    value={formData.course_code}
                    onChange={handleCourseChange}
                    style={{
                      width: '100%',
                      padding: '10px 14px',
                      borderRadius: '10px',
                      background: 'rgba(255, 255, 255, 0.05)',
                      border: '1px solid rgba(255, 255, 255, 0.15)',
                      color: '#ffffff',
                      fontSize: '0.9rem',
                      outline: 'none'
                    }}
                  >
                    {courses.length > 0 ? (
                      courses.map(c => (
                        <option key={c.id || c.code} value={c.code || c.course_code} style={{ background: '#1e293b', color: '#fff' }}>
                          {c.code || c.course_code} - {c.title || c.course_title}
                        </option>
                      ))
                    ) : (
                      <>
                        <option value="CSE-301" style={{ background: '#1e293b', color: '#fff' }}>CSE-301 - Data Structures & Algorithms II</option>
                        <option value="CSE-303" style={{ background: '#1e293b', color: '#fff' }}>CSE-303 - Operating Systems</option>
                        <option value="CSE-305" style={{ background: '#1e293b', color: '#fff' }}>CSE-305 - Database Management Systems</option>
                      </>
                    )}
                  </select>
                </div>

                {/* Batch Selection */}
                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: '600', color: '#d1d5db', marginBottom: '6px' }}>
                    Target Batch
                  </label>
                  <select
                    value={formData.batch}
                    onChange={(e) => setFormData(prev => ({ ...prev, batch: e.target.value }))}
                    style={{
                      width: '100%',
                      padding: '10px 14px',
                      borderRadius: '10px',
                      background: 'rgba(255, 255, 255, 0.05)',
                      border: '1px solid rgba(255, 255, 255, 0.15)',
                      color: '#ffffff',
                      fontSize: '0.9rem',
                      outline: 'none'
                    }}
                  >
                    {batches.length > 0 ? (
                      batches.map(b => (
                        <option key={b.id || b.name} value={b.name || b.batch_name} style={{ background: '#1e293b', color: '#fff' }}>
                          {b.name || b.batch_name}
                        </option>
                      ))
                    ) : (
                      <>
                        <option value="Batch 2023 - 2024" style={{ background: '#1e293b', color: '#fff' }}>Batch 2023 - 2024</option>
                        <option value="Batch 2022 - 2023" style={{ background: '#1e293b', color: '#fff' }}>Batch 2022 - 2023</option>
                        <option value="Batch 2021 - 2022" style={{ background: '#1e293b', color: '#fff' }}>Batch 2021 - 2022</option>
                      </>
                    )}
                  </select>
                </div>

                {/* Semester & Section Grid */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: '600', color: '#d1d5db', marginBottom: '6px' }}>
                      Target Semester
                    </label>
                    <select
                      value={formData.semester}
                      onChange={(e) => setFormData(prev => ({ ...prev, semester: e.target.value }))}
                      style={{
                        width: '100%',
                        padding: '10px 14px',
                        borderRadius: '10px',
                        background: 'rgba(255, 255, 255, 0.05)',
                        border: '1px solid rgba(255, 255, 255, 0.15)',
                        color: '#ffffff',
                        fontSize: '0.9rem',
                        outline: 'none'
                      }}
                    >
                      {semestersList.map(s => (
                        <option key={s} value={s} style={{ background: '#1e293b', color: '#fff' }}>{s}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: '600', color: '#d1d5db', marginBottom: '6px' }}>
                      Section
                    </label>
                    <select
                      value={formData.section}
                      onChange={(e) => setFormData(prev => ({ ...prev, section: e.target.value }))}
                      style={{
                        width: '100%',
                        padding: '10px 14px',
                        borderRadius: '10px',
                        background: 'rgba(255, 255, 255, 0.05)',
                        border: '1px solid rgba(255, 255, 255, 0.15)',
                        color: '#ffffff',
                        fontSize: '0.9rem',
                        outline: 'none'
                      }}
                    >
                      {sectionsList.map(sec => (
                        <option key={sec} value={sec} style={{ background: '#1e293b', color: '#fff' }}>
                          Section {sec}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Class Topic / Title */}
                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: '600', color: '#d1d5db', marginBottom: '6px' }}>
                    Lecture Topic / Class Title *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Chapter 6: CPU Scheduling & Deadlock Resolution"
                    value={formData.title}
                    onChange={(e) => setFormData(prev => ({ ...prev, title: e.target.value }))}
                    style={{
                      width: '100%',
                      padding: '12px 14px',
                      borderRadius: '10px',
                      background: 'rgba(255, 255, 255, 0.05)',
                      border: '1px solid rgba(255, 255, 255, 0.15)',
                      color: '#ffffff',
                      fontSize: '0.9rem',
                      outline: 'none'
                    }}
                  />
                </div>

                {/* Instant Alert info banner */}
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    padding: '12px 16px',
                    borderRadius: '10px',
                    background: 'rgba(59, 130, 246, 0.12)',
                    border: '1px solid rgba(59, 130, 246, 0.3)',
                    color: '#93c5fd',
                    fontSize: '0.82rem',
                    lineHeight: '1.4'
                  }}
                >
                  <AlertCircle size={18} style={{ flexShrink: 0 }} />
                  <span>
                    When you click launch, students matching <strong>{formData.batch}</strong>, <strong>{formData.semester}</strong>, and <strong>Section {formData.section}</strong> will receive an instant notification in their portal.
                  </span>
                </div>
              </div>

              {/* Submit Buttons */}
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '24px' }}>
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  style={{
                    padding: '10px 18px',
                    borderRadius: '10px',
                    background: 'rgba(255, 255, 255, 0.06)',
                    border: '1px solid rgba(255, 255, 255, 0.12)',
                    color: '#d1d5db',
                    fontWeight: '600',
                    cursor: 'pointer'
                  }}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={submitting}
                  style={{
                    padding: '10px 22px',
                    borderRadius: '10px',
                    background: 'linear-gradient(135deg, #8b5cf6, #6366f1)',
                    border: 'none',
                    color: '#ffffff',
                    fontWeight: '700',
                    fontSize: '0.92rem',
                    cursor: submitting ? 'not-allowed' : 'pointer',
                    boxShadow: '0 8px 20px -4px rgba(139, 92, 246, 0.5)'
                  }}
                >
                  {submitting ? 'Broadcasting & Launching...' : '🚀 Launch Class & Notify Students'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
