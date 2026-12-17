// ============================================================================
// Notices.jsx — QGenix Teacher Notice Board & Broadcast Panel
// ============================================================================
// Features:
//   1. Notice Feed: Split-pane layout (List on left, detail panel on right)
//   2. Notice Publisher: Form allowing teachers to specify Title, Content,
//      Category, Target Batch, Target Semester, and Attachments.
//   3. Delete Notice: Allows course instructors to delete notices they posted.
//   4. Roster Sync: Shares notice list with student board via 'qgenix_notices'.
//
// [Bengali Note]:
// ============================================================================

import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Bell, Search, SlidersHorizontal, ChevronRight, Download, FileText, 
  Calendar, Clock, User, Mail, ChevronLeft, AlertTriangle, Info,
  PlusCircle, Trash2, Send, CheckCircle2, RefreshCw, X
} from 'lucide-react';
import Card from '../../components/Card';
import { useDeleteConfirm } from '../../contexts/DeleteConfirmContext';
import { useAuth } from '../../contexts/AuthContext';
import { useAdminData } from '../../contexts/AdminDataContext';

// ----------------------------------------------------------------------------
// 1. INITIAL MOCK DATA (Matches Student notice database)
// ----------------------------------------------------------------------------
const initialNoticesData = [
  {
    id: 1,
    title: 'Midterm Examination Guidelines & Secure Proctoring Instructions',
    content: 'Dear Students, please be informed that the upcoming Midterm Examinations will start on June 25, 2026. All exams will be conducted under secure online proctoring. You must verify your face recognition setup and webcam equipment before the exam session begins. The Vite fullscreen lock will be enabled, and tab switching will be flagged automatically.',
    category: 'Urgent',
    sender: 'Office of the Controller of Examinations',
    senderRole: 'Administration',
    senderEmail: 'controller@qgenix.edu',
    date: '2026-06-20',
    time: '09:30 AM',
    targetBatch: 'All',
    targetSemester: 'All',
    attachments: [
      { name: 'Midterm_Proctoring_Rules.pdf', size: '1.4 MB' }
    ]
  },
  {
    id: 2,
    title: 'Advanced Data Structures Assignment 3 Released',
    content: 'Hello everyone, Assignment 3 (Graph Algorithms & MST) has been posted. The deadline for submission is July 10, 2026, at 11:59 PM. Please review the BFS/DFS and Kruskal\'s algorithm slides in the course materials. Late submissions will result in a 10% penalty per day.',
    category: 'Academic',
    sender: 'Dr. Sarah Ahmed',
    senderRole: 'Course Instructor',
    senderEmail: 'sarah.ahmed@qgenix.edu',
    date: '2026-06-19',
    time: '02:15 PM',
    targetBatch: 'Batch 21',
    targetSemester: '5th Semester',
    attachments: [
      { name: 'CSE301_Assignment_3_Spec.pdf', size: '840 KB' }
    ]
  },
  {
    id: 3,
    title: 'QGenix Annual Tech Fest & Hackathon 2026 Registration Open',
    content: 'We are excited to announce that registration for the QGenix Annual Hackathon is now live! The hackathon will take place from July 12-14 in the Main Hall. Categories include Web App Development, AI/ML Innovations, and Cyber Security. Team sizes can range from 2 to 4 members. Register before July 5 to secure your spot.',
    category: 'Events',
    sender: 'Club Coordinator',
    senderRole: 'Student Affairs',
    senderEmail: 'techfest@qgenix.edu',
    date: '2026-06-18',
    time: '11:00 AM',
    targetBatch: 'All',
    targetSemester: 'All',
    attachments: [
      { name: 'TechFest_Rules_and_Prizes.pdf', size: '2.5 MB' }
    ]
  },
  {
    id: 4,
    title: 'Notice Regarding National Holiday (Friday, June 26)',
    content: 'All academic activities, labs, and office services will remain closed on Friday, June 26, 2026, on the occasion of the National Holiday. Ongoing exams scheduled for that day are moved to the fallback slot on Saturday, June 27. Please check your routine tab for the updated schedules.',
    category: 'Administrative',
    sender: 'Registrar Office',
    senderRole: 'Administration',
    senderEmail: 'registrar@qgenix.edu',
    date: '2026-06-15',
    time: '08:00 AM',
    targetBatch: 'All',
    targetSemester: 'All',
    attachments: []
  }
];

export default function TeacherNotices() {
  const { confirmDelete } = useDeleteConfirm();
  const { user } = useAuth();
  const {
    notices: dbNotices = [],
    batches = [],
    addNotice,
    deleteNotice
  } = useAdminData() || {};

  const teacherName = user?.first_name
    ? `${user.first_name} ${user.last_name || ''}`.trim()
    : (user?.name || user?.username || 'Course Instructor');
  const teacherEmail = user?.email || 'faculty@qgenix.edu';

  const [isLightMode, setIsLightMode] = useState(document.body.classList.contains('light-mode'));
  
  useEffect(() => {
    const observer = new MutationObserver(() => {
      setIsLightMode(document.body.classList.contains('light-mode'));
    });
    observer.observe(document.body, { attributes: true, attributeFilter: ['class'] });
    return () => observer.disconnect();
  }, []);

  // Sync state with DB notices from AdminDataContext (falling back to localStorage only if DB is empty)
  const [notices, setNotices] = useState(() => {
    if (Array.isArray(dbNotices) && dbNotices.length > 0) return dbNotices;
    try {
      const saved = localStorage.getItem('qgenix_notices');
      return saved ? JSON.parse(saved) : initialNoticesData;
    } catch (_) {
      return initialNoticesData;
    }
  });

  useEffect(() => {
    if (Array.isArray(dbNotices) && dbNotices.length > 0) {
      setNotices(dbNotices);
    }
  }, [dbNotices]);

  // Re-sync whenever notices are updated across any tab/portal
  useEffect(() => {
    const handleSync = () => {
      if (Array.isArray(dbNotices) && dbNotices.length > 0) {
        setNotices(dbNotices);
        return;
      }
      const saved = localStorage.getItem('qgenix_notices');
      if (saved) {
        try {
          const list = JSON.parse(saved);
          if (Array.isArray(list) && list.length > 0) {
            setNotices(list);
          }
        } catch (e) {}
      }
    };

    window.addEventListener('storage', handleSync);
    window.addEventListener('qgenix_notices_updated', handleSync);

    return () => {
      window.removeEventListener('storage', handleSync);
      window.removeEventListener('qgenix_notices_updated', handleSync);
    };
  }, [dbNotices]);

  // Mark all teacher notices as read upon opening this page
  useEffect(() => {
    try {
      const teacherNotices = notices.filter(n => {
        const aud = (n.audience || '').toLowerCase();
        return !n.audience || aud === 'all students & teachers' || aud === 'teachers only' || (aud.includes('teacher') && !aud.includes('student'));
      });
      const ids = teacherNotices.map(n => String(n.id));
      localStorage.setItem('qgenix_read_notices_teacher', JSON.stringify(ids));
      window.dispatchEvent(new Event('qgenix_read_status_updated'));
    } catch (e) {}
  }, [notices]);

  // Tab State: 'feed' | 'publish'
  const [activeTab, setActiveTab] = useState('feed');

  // Search & Categories filters
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState('All');

  // Active popup notice state (null = closed)
  const [selectedNoticeId, setSelectedNoticeId] = useState(null);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);

  // Form states
  const [pubTitle, setPubTitle] = useState('');
  const [pubCategory, setPubCategory] = useState('Academic');
  const [pubBatch, setPubBatch] = useState('All');
  const [pubSemester, setPubSemester] = useState('All');
  const [pubContent, setPubContent] = useState('');
  const [pubAttachmentName, setPubAttachmentName] = useState('');

  // UI Loaders
  const [isPublishing, setIsPublishing] = useState(false);
  const [publishProgress, setPublishProgress] = useState(0);
  const [toastMessage, setToastMessage] = useState(null);

  const triggerToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  // Filter notice records computed list
  const filteredNotices = useMemo(() => {
    return notices.filter(notice => {
      // 1. Audience filtering: Only notices meant for teachers!
      const aud = (notice.audience || '').trim().toLowerCase();
      const isForTeacher = !notice.audience || aud === 'all students & teachers' || aud === 'teachers only' || (aud.includes('teacher') && !aud.includes('student'));
      if (!isForTeacher) return false;

      const titleStr = (notice.title || '').toLowerCase();
      const contentStr = (notice.content || '').toLowerCase();
      const senderStr = (notice.sender || notice.author || '').toLowerCase();
      const q = searchQuery.toLowerCase();
      const matchesSearch = titleStr.includes(q) || contentStr.includes(q) || senderStr.includes(q);

      const matchesCategory = activeCategory === 'All' || notice.category === activeCategory;
      return matchesSearch && matchesCategory;
    });
  }, [notices, searchQuery, activeCategory]);

  // Selected Notice record metadata
  const selectedNotice = useMemo(() => {
    return filteredNotices.find(n => n.id === selectedNoticeId) || filteredNotices[0] || notices[0];
  }, [filteredNotices, notices, selectedNoticeId]);

  // Normalize attachments list from array or individual fields
  const attachmentsList = useMemo(() => {
    if (!selectedNotice) return [];
    const list = [];
    if (Array.isArray(selectedNotice.attachments)) {
      selectedNotice.attachments.forEach(att => {
        if (typeof att === 'string') {
          list.push({ name: att, size: selectedNotice.attachmentSize || 'Document' });
        } else if (att && typeof att === 'object') {
          list.push({ name: att.name || 'Attachment.pdf', size: att.size || 'Document' });
        }
      });
    }
    if (selectedNotice.attachment && !list.some(f => f.name === selectedNotice.attachment)) {
      list.push({
        name: selectedNotice.attachment,
        size: selectedNotice.attachmentSize || 'Document'
      });
    }
    return list;
  }, [selectedNotice]);

  const triggerAttachmentDownload = (fileName) => {
    if (selectedNotice?.attachmentData) {
      const link = document.createElement('a');
      link.href = selectedNotice.attachmentData;
      link.download = fileName || selectedNotice.attachment || 'Notice_Attachment.pdf';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      triggerToast(`Downloaded file: "${fileName || selectedNotice.attachment}" successfully.`);
      return;
    }
    triggerToast(`Downloaded file: "${fileName}" successfully.`);
  };

  // Publish dynamic notices directly to Database + AdminDataContext
  const handlePublishNotice = async (e) => {
    e.preventDefault();
    if (!pubTitle || !pubContent) {
      triggerToast('Please fill out Notice Title and Notice Content.');
      return;
    }

    setIsPublishing(true);
    setPublishProgress(25);

    try {
      const now = new Date();
      const formattedDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
      let hours = now.getHours();
      const ampm = hours >= 12 ? 'PM' : 'AM';
      hours = hours % 12 || 12;
      const minutes = now.getMinutes().toString().padStart(2, '0');
      const formattedTime = `${hours}:${minutes} ${ampm}`;

      const targetNote = (pubBatch !== 'All' || pubSemester !== 'All')
        ? `\n\n[Target Cohort: ${pubBatch} • ${pubSemester}]`
        : '';

      const newNoticePayload = {
        title: pubTitle.trim(),
        content: `${pubContent.trim()}${targetNote}`,
        category: pubCategory,
        audience: 'All Students & Teachers',
        priority: pubCategory === 'Urgent' ? 'High' : 'Medium',
        pinned: true,
        author: teacherName,
        sender: teacherName,
        senderRole: user?.designation || 'Course Instructor',
        senderEmail: teacherEmail,
        date: formattedDate,
        time: formattedTime,
        targetBatch: pubBatch,
        targetSemester: pubSemester,
        attachment: pubAttachmentName.trim() || null
      };

      setPublishProgress(70);
      if (addNotice) {
        await addNotice(newNoticePayload);
      } else {
        const updatedList = [{ id: Date.now(), ...newNoticePayload }, ...notices];
        setNotices(updatedList);
        localStorage.setItem('qgenix_notices', JSON.stringify(updatedList));
        window.dispatchEvent(new Event('qgenix_notices_updated'));
      }
      setPublishProgress(100);

      // Reset fields
      setPubTitle('');
      setPubContent('');
      setPubAttachmentName('');
      setPubBatch('All');
      setPubSemester('All');
      setPubCategory('Academic');

      setActiveTab('feed');
      triggerToast('Broadcast notice successfully published to database & student rosters.');
    } catch (err) {
      triggerToast('Failed to publish notice. Please try again.');
    } finally {
      setIsPublishing(false);
      setPublishProgress(0);
    }
  };

  // Delete posted notice function (persisted in DB)
  const handleDeleteNotice = (id) => {
    const targetNotice = notices.find(n => n.id === id);
    confirmDelete({
      title: 'Delete Notice Announcement',
      itemName: targetNotice?.title ? `"${targetNotice.title}"` : 'Notice',
      itemType: 'Broadcast Notice',
      warningText: 'This action cannot be undone. The notice will be permanently deleted from the broadcast feed.',
      confirmBtnText: 'Delete Notice',
      onConfirm: async () => {
        if (deleteNotice) {
          await deleteNotice(id);
        }
        const remainingNotices = notices.filter(n => n.id !== id);
        setNotices(remainingNotices);
        localStorage.setItem('qgenix_notices', JSON.stringify(remainingNotices));
        window.dispatchEvent(new Event('qgenix_notices_updated'));
        
        if (remainingNotices.length > 0) {
          setSelectedNoticeId(remainingNotices[0].id);
        } else {
          setSelectedNoticeId(null);
        }

        setIsDetailModalOpen(false);
        triggerToast('Notice deleted successfully.');
      }
    });
  };

  return (
    <div className="flex-col gap-6 w-full relative z-10" style={{ display: 'flex' }}>
      
      {/* Page Inline CSS */}
      <style>{`
        .glass-card-notices {
          position: relative;
          background: linear-gradient(
            135deg,
            rgba(10, 20, 42, 0.38) 0%,
            rgba(6, 12, 28, 0.48) 100%
          ) !important;
          border: 1px solid rgba(255, 255, 255, 0.12) !important;
          border-radius: 20px !important;
          backdrop-filter: blur(40px) saturate(220%) !important;
          -webkit-backdrop-filter: blur(40px) saturate(220%) !important;
          box-shadow:
            inset 0 1.5px 0   rgba(255, 255, 255, 0.14),
            inset 0 12px 24px rgba(255, 255, 255, 0.02),
            0 8px 32px -8px   rgba(0, 0, 0, 0.4) !important;
          transition: transform 0.4s cubic-bezier(0.25, 1, 0.5, 1), box-shadow 0.4s cubic-bezier(0.25, 1, 0.5, 1);
        }

        .glass-card-notices:hover {
          transform: translateY(-2px) !important;
          box-shadow:
            inset 0 1.5px 0   rgba(255, 255, 255, 0.20),
            0 16px 40px -12px rgba(0, 0, 0, 0.55),
            0 0 25px -5px     rgba(139, 92, 246, 0.15) !important;
        }

        body.light-mode .glass-card-notices {
          background: rgba(255, 255, 255, 0.28) !important;
          border: 1px solid rgba(0, 0, 0, 0.08) !important;
          box-shadow: 0 8px 30px -10px rgba(100, 160, 220, 0.15) !important;
        }

        body.light-mode .glass-card-notices:hover {
          background: rgba(255, 255, 255, 0.4) !important;
          box-shadow: 0 12px 40px -10px rgba(100, 160, 220, 0.2) !important;
        }

        .notice-list-item {
          padding: 16px;
          border-radius: 16px;
          border: 1px solid transparent;
          background: rgba(255, 255, 255, 0.015);
          cursor: pointer;
          transition: all 0.3s cubic-bezier(0.25, 1, 0.5, 1);
          display: flex;
          flex-direction: column;
          gap: 10px;
        }

        .notice-list-item:hover {
          background: rgba(56, 189, 248, 0.08);
          transform: translateY(-2px);
          border-color: rgba(56, 189, 248, 0.28);
        }

        .notice-list-item-selected {
          background: rgba(14, 165, 233, 0.14) !important;
          border-color: rgba(56, 189, 248, 0.42) !important;
          box-shadow: 0 4px 16px rgba(14, 165, 233, 0.16);
        }

        body.light-mode .notice-list-item {
          background: rgba(0, 0, 0, 0.01);
          border: 1px solid rgba(0, 0, 0, 0.03);
        }

        body.light-mode .notice-list-item:hover {
          background: rgba(0, 0, 0, 0.02);
          border-color: rgba(139, 92, 246, 0.3);
        }

        body.light-mode .notice-list-item-selected {
          background: rgba(139, 92, 246, 0.05) !important;
        }

        .notices-filter-bar {
          display: flex;
          gap: 8px;
          background: rgba(255, 255, 255, 0.015);
          border: 1px solid var(--border-color);
          border-radius: 16px;
          padding: 6px;
          width: fit-content;
          overflow-x: auto;
        }
        body.light-mode .notices-filter-bar {
          background: rgba(0, 0, 0, 0.02);
        }

        .filter-btn {
          padding: 8px 18px;
          border-radius: 12px;
          font-weight: 700;
          font-size: 0.85rem;
          border: none;
          background: transparent;
          color: var(--text-secondary);
          cursor: pointer;
          transition: all 0.25s ease;
          white-space: nowrap;
        }
        .filter-btn:hover {
          color: var(--text-primary);
        }
        .filter-btn-active {
          background: linear-gradient(135deg, var(--accent-primary), var(--accent-secondary)) !important;
          color: white !important;
          box-shadow: 0 4px 12px rgba(139, 92, 246, 0.2);
        }

        .badge-urgent { background: rgba(239, 68, 68, 0.12); color: #EF4444; }
        .badge-academic { background: rgba(59, 130, 246, 0.12); color: #3B82F6; }
        .badge-events { background: rgba(16, 185, 129, 0.12); color: #10B981; }
        .badge-admin { background: rgba(245, 158, 11, 0.12); color: #F59E0B; }

        .notices-scroll-pane {
          max-height: 560px;
          overflow-y: auto;
          scrollbar-width: thin;
          scrollbar-color: rgba(56, 189, 248, 0.24) transparent;
          padding-right: 4px;
        }
        body.light-mode .notices-scroll-pane {
          scrollbar-color: rgba(36, 70, 46, 0.24) transparent;
        }
        .notices-scroll-pane::-webkit-scrollbar {
          width: 6px;
        }
        .notices-scroll-pane::-webkit-scrollbar-track {
          background: transparent !important;
        }
        .notices-scroll-pane::-webkit-scrollbar-thumb {
          background: rgba(56, 189, 248, 0.24);
          border-radius: 999px;
        }
        body.light-mode .notices-scroll-pane::-webkit-scrollbar-thumb {
          background: rgba(36, 70, 46, 0.24);
        }

        .tabs-notices-bar {
          display: flex;
          gap: 10px;
          background: rgba(255, 255, 255, 0.015);
          border: 1px solid var(--border-color);
          border-radius: 16px;
          padding: 6px;
          width: fit-content;
        }
        body.light-mode .tabs-notices-bar {
          background: rgba(0, 0, 0, 0.02);
        }

        .tab-notices-btn {
          padding: 8px 18px;
          border-radius: 12px;
          font-weight: 700;
          font-size: 0.85rem;
          border: none;
          background: transparent;
          color: var(--text-secondary);
          cursor: pointer;
          transition: all 0.25s ease;
        }
        .tab-notices-btn:hover {
          color: var(--text-primary);
        }
        .tab-notices-btn-active {
          background: linear-gradient(135deg, var(--accent-primary), var(--accent-secondary)) !important;
          color: white !important;
          box-shadow: 0 4px 15px rgba(139, 92, 246, 0.25);
        }
      `}</style>

      {/* Decorative Glow Orbs */}
      <div style={{ top: '10%', left: '-5%', position: 'absolute', width: '320px', height: '320px', borderRadius: '50%', background: 'radial-gradient(circle, rgba(139, 92, 246, 0.08) 0%, rgba(139, 92, 246, 0) 70%)', filter: 'blur(60px)', pointerEvents: 'none', zIndex: 0 }} />
      <div style={{ bottom: '15%', right: '-5%', position: 'absolute', width: '300px', height: '300px', borderRadius: '50%', background: 'radial-gradient(circle, rgba(59, 130, 246, 0.06) 0%, rgba(59, 130, 246, 0) 70%)', filter: 'blur(55px)', pointerEvents: 'none', zIndex: 0 }} />

      {/* =======================================================================
         SECTION 1: PAGE HEADER
         ======================================================================= */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%', paddingBottom: '4px' }}>
        <div>
          <h1 style={{ margin: 0, color: 'var(--text-primary)', fontSize: '2.1rem', fontWeight: 800, letterSpacing: '-0.02em', fontFamily: 'var(--font-heading)' }} className="flex items-center gap-3">
            <Bell className="text-violet-500" size={32} />
            Circulars & Notice Board
          </h1>
          <p style={{ color: 'var(--text-secondary)', margin: '4px 0 0 0', fontSize: '1rem', fontWeight: '500' }}>
            Review official announcements, post notices for specific cohorts, and manage academic broadcasts.
          </p>
        </div>
      </div>

      {/* =======================================================================
         SECTION 2: NAVIGATION TABS
         ======================================================================= */}
      <div className="tabs-notices-bar">
        <button
          onClick={() => setActiveTab('feed')}
          className={`tab-notices-btn ${activeTab === 'feed' ? 'tab-notices-btn-active' : ''}`}
        >
          Notice Feed
        </button>
        <button
          onClick={() => setActiveTab('publish')}
          className={`tab-notices-btn ${activeTab === 'publish' ? 'tab-notices-btn-active' : ''}`}
        >
          Broadcast New Notice
        </button>
      </div>

      {/* =======================================================================
         SECTION 3: TOAST NOTIFICATIONS
         ======================================================================= */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div
            initial={{ opacity: 0, y: 30, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 30, scale: 0.95 }}
            style={{
              position: 'fixed',
              bottom: '24px',
              right: '24px',
              background: 'rgba(139, 92, 246, 0.15)',
              border: '1px solid rgba(139, 92, 246, 0.3)',
              borderRadius: '16px',
              padding: '16px 24px',
              display: 'flex',
              alignItems: 'center',
              gap: '12px',
              color: 'var(--text-primary)',
              fontWeight: '600',
              fontSize: '0.88rem',
              boxShadow: '0 10px 30px rgba(0,0,0,0.3)',
              backdropFilter: 'blur(16px)',
              zIndex: 2000
            }}
          >
            <CheckCircle2 size={18} style={{ color: 'var(--accent-primary)' }} />
            <span>{toastMessage}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* =======================================================================
         SECTION 4: ACTIVE TAB PANES
         ======================================================================= */}
      <AnimatePresence mode="wait">
        
        {/* TAB 1: FULL-WIDTH NOTICE BOARD FEED + POPUP DETAILS */}
        {activeTab === 'feed' && (
          <motion.div
            key="feed-tab"
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -15 }}
            style={{ width: '100%' }}
          >
            <Card className="glass-card-notices" style={{ padding: '28px', width: '100%' }}>
              {/* Full-Width Search & Category Filter Toolbar */}
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '16px', marginBottom: '22px' }}>
                <div style={{ position: 'relative', flex: '1 1 280px', maxWidth: '460px' }}>
                  <Search size={16} style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                  <input 
                    type="text"
                    placeholder="Search notices..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="input-field"
                    style={{ paddingLeft: '38px', borderRadius: '12px', fontSize: '0.85rem', height: '40px' }}
                  />
                </div>

                <div className="notices-filter-bar" style={{ padding: '4px' }}>
                  {['All', 'Urgent', 'Academic', 'Administrative'].map(cat => (
                    <button
                      key={cat}
                      onClick={() => setActiveCategory(cat)}
                      className={`filter-btn ${activeCategory === cat ? 'filter-btn-active' : ''}`}
                      style={{ padding: '7px 14px', fontSize: '0.8rem', borderRadius: '8px' }}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              {/* Full-Screen Notice Cards Grid */}
              {filteredNotices.length === 0 ? (
                <div style={{ padding: '56px 16px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.9rem' }}>
                  No notices matched your criteria.
                </div>
              ) : (
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 340px), 1fr))',
                    gap: '16px',
                    width: '100%'
                  }}
                >
                  {filteredNotices.map((notice) => {
                    const isSelected = isDetailModalOpen && notice.id === selectedNoticeId;
                    const badgeClass = notice.category === 'Urgent' ? 'badge-urgent' :
                                       notice.category === 'Academic' ? 'badge-academic' :
                                       notice.category === 'Events' ? 'badge-events' : 'badge-admin';

                    return (
                      <div
                        key={notice.id}
                        onClick={() => {
                          setSelectedNoticeId(notice.id);
                          setIsDetailModalOpen(true);
                        }}
                        className={`notice-list-item ${isSelected ? 'notice-list-item-selected' : ''}`}
                        style={{ justifyContent: 'space-between', minHeight: '150px' }}
                      >
                        <div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                            <span style={{ fontSize: '0.68rem', fontWeight: '800', padding: '3px 9px', borderRadius: '6px', textTransform: 'uppercase' }} className={badgeClass}>
                              {notice.category}
                            </span>
                            <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)', fontWeight: 600 }}>{notice.date}</span>
                          </div>

                          <h4 style={{ margin: '0 0 6px 0', fontSize: '0.98rem', fontWeight: 700, color: 'var(--text-primary)', lineHeight: 1.35 }}>
                            {notice.title}
                          </h4>
                          <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', lineHeight: 1.45 }}>
                            {notice.content}
                          </p>
                        </div>

                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid var(--border-color)', paddingTop: '10px', marginTop: '6px', fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                          <span>Sender: {(notice.sender || notice.author || 'Admin').substring(0, 24)}</span>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '4px', color: 'var(--accent-secondary)', fontWeight: 600 }}>
                            <span>Batch: {notice.targetBatch || 'All'}</span>
                            <ChevronRight size={14} />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>
          </motion.div>
        )}

        {/* TAB 2: BROADCAST PUBLISHER FORM */}
        {activeTab === 'publish' && (
          <motion.div
            key="publish-tab"
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -15 }}
            style={{ width: '100%' }}
          >
            <Card title="Broadcast & Publish Official Notice" className="glass-card-notices" style={{ padding: '28px' }}>
              
              <form onSubmit={handlePublishNotice} style={{ display: 'flex', flexDirection: 'column', gap: '24px', marginTop: '12px' }}>
                
                {/* Form inputs grid */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '16px' }}>
                  
                  {/* Title */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', gridColumn: 'span 2' }}>
                    <label style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', fontWeight: 'bold' }}>Notice Subject / Title *</label>
                    <input 
                      type="text"
                      required
                      placeholder="e.g. Schedule Update: Algortihms Lab Midterm Practical Viva"
                      value={pubTitle}
                      onChange={(e) => setPubTitle(e.target.value)}
                      className="input-field"
                      style={{ height: '38px', fontSize: '0.85rem' }}
                    />
                  </div>

                  {/* Category dropdown */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    <label style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', fontWeight: 'bold' }}>Notice Category *</label>
                    <select
                      value={pubCategory}
                      onChange={(e) => setPubCategory(e.target.value)}
                      className="input-field"
                      style={{ height: '38px', fontSize: '0.85rem', background: 'var(--bg-primary)', padding: '0 10px' }}
                    >
                      <option value="Academic">Academic</option>
                      <option value="Urgent">Urgent Alert</option>
                      <option value="Administrative">Administrative</option>
                    </select>
                  </div>

                  {/* Target Semester */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    <label style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', fontWeight: 'bold' }}>Target Semester *</label>
                    <select
                      value={pubSemester}
                      onChange={(e) => setPubSemester(e.target.value)}
                      className="input-field"
                      style={{ height: '38px', fontSize: '0.85rem', background: 'var(--bg-primary)', padding: '0 10px' }}
                    >
                      <option value="All">All Semesters</option>
                      {['1st Semester', '2nd Semester', '3rd Semester', '4th Semester', '5th Semester', '6th Semester', '7th Semester', '8th Semester'].map(sem => (
                        <option key={sem} value={sem}>{sem}</option>
                      ))}
                    </select>
                  </div>

                  {/* Target Batch */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    <label style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', fontWeight: 'bold' }}>Target Batch *</label>
                    <select
                      value={pubBatch}
                      onChange={(e) => setPubBatch(e.target.value)}
                      className="input-field"
                      style={{ height: '38px', fontSize: '0.85rem', background: 'var(--bg-primary)', padding: '0 10px' }}
                    >
                      <option value="All">All Batches</option>
                      {batches && batches.length > 0 ? (
                        batches.map(b => (
                          <option key={b.id || b.name} value={b.name}>{b.name}</option>
                        ))
                      ) : (
                        <>
                          <option value="Batch 20">Batch 20</option>
                          <option value="Batch 21">Batch 21</option>
                          <option value="Batch 22">Batch 22</option>
                        </>
                      )}
                    </select>
                  </div>

                  {/* Optional attachment naming */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    <label style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', fontWeight: 'bold' }}>Add Attachment File Name (Optional)</label>
                    <input 
                      type="text"
                      placeholder="e.g. Lab_Viva_Guidelines.pdf"
                      value={pubAttachmentName}
                      onChange={(e) => setPubAttachmentName(e.target.value)}
                      className="input-field"
                      style={{ height: '38px', fontSize: '0.85rem' }}
                    />
                  </div>

                </div>

                {/* Content text area */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <label style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', fontWeight: 'bold' }}>Notice Broadcast Message Content *</label>
                  <textarea 
                    required
                    rows="6"
                    placeholder="Enter detailed notice content body text. Describe instructions clearly..."
                    value={pubContent}
                    onChange={(e) => setPubContent(e.target.value)}
                    className="input-field"
                    style={{ fontSize: '0.85rem', padding: '10px 14px', height: 'auto', resize: 'vertical' }}
                  />
                </div>

                {/* Progress bar loader overlay */}
                <AnimatePresence>
                  {isPublishing && (
                    <motion.div 
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: '6px' }}
                    >
                      <div style={{ width: '100%', background: 'rgba(255,255,255,0.05)', height: '4px', borderRadius: '2px', overflow: 'hidden' }}>
                        <div style={{ width: `${publishProgress}%`, height: '100%', background: 'linear-gradient(90deg, #8B5CF6, #3B82F6)', transition: 'width 0.15s linear' }} />
                      </div>
                      <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                        Validating notice payload and broadcasting notification emails... {publishProgress}%
                      </span>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Form Actions */}
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', borderTop: '1px solid var(--border-color)', paddingTop: '16px' }}>
                  <button 
                    type="button" 
                    onClick={() => setActiveTab('feed')}
                    className="btn btn-secondary"
                    style={{ padding: '8px 16px', fontSize: '0.82rem', borderRadius: '10px' }}
                  >
                    Cancel
                  </button>
                  
                  <button
                    type="submit"
                    disabled={isPublishing}
                    className="btn btn-primary"
                    style={{ padding: '8px 18px', fontSize: '0.82rem', borderRadius: '10px', display: 'flex', alignItems: 'center', gap: '6px', opacity: isPublishing ? 0.7 : 1 }}
                  >
                    {isPublishing ? (
                      <RefreshCw size={14} className="animate-spin" />
                    ) : (
                      <Send size={14} />
                    )}
                    <span>{isPublishing ? 'Publishing...' : 'Broadcast Notice'}</span>
                  </button>
                </div>

              </form>

            </Card>
          </motion.div>
        )}

      </AnimatePresence>

      {/* ==================== NOTICE DETAIL POP-UP MODAL ==================== */}
      {isDetailModalOpen && selectedNotice && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(2, 8, 22, 0.72)',
            backdropFilter: 'blur(8px)',
            WebkitBackdropFilter: 'blur(8px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 10000,
            padding: '20px'
          }}
          onClick={() => setIsDetailModalOpen(false)}
        >
          <div
            className="glass-panel"
            style={{
              width: '100%',
              maxWidth: '680px',
              maxHeight: '88vh',
              overflowY: 'auto',
              padding: '28px',
              borderRadius: '20px',
              border: '1px solid var(--border-color-light)'
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px', marginBottom: '18px' }}>
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                <span
                  style={{ fontSize: '0.7rem', fontWeight: '800', padding: '4px 10px', borderRadius: '8px', textTransform: 'uppercase', display: 'inline-block' }}
                  className={
                    selectedNotice.category === 'Urgent' ? 'badge-urgent' :
                    selectedNotice.category === 'Academic' ? 'badge-academic' :
                    selectedNotice.category === 'Events' ? 'badge-events' : 'badge-admin'
                  }
                >
                  {selectedNotice.category} Notice
                </span>

                <span style={{ fontSize: '0.74rem', background: 'rgba(255,255,255,0.03)', border: '1px solid var(--border-color)', color: 'var(--text-secondary)', padding: '3px 10px', borderRadius: '6px' }}>
                  Target: {selectedNotice.targetSemester || 'All'} Sem • {selectedNotice.targetBatch || 'All'} Batch
                </span>
              </div>

              <button
                type="button"
                onClick={() => setIsDetailModalOpen(false)}
                style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: '4px', flexShrink: 0 }}
                aria-label="Close notice details"
              >
                <X size={20} />
              </button>
            </div>

            <h3 style={{ margin: '0 0 18px 0', fontSize: '1.3rem', fontWeight: 800, color: 'var(--text-primary)', lineHeight: 1.35 }}>
              {selectedNotice.title}
            </h3>

            {/* Sender Profile Header */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '16px', padding: '16px', background: 'rgba(255,255,255,0.02)', border: '1px solid var(--border-color)', borderRadius: '14px', alignItems: 'center', marginBottom: '20px' }}>
              <div style={{ width: '42px', height: '42px', borderRadius: '50%', background: 'rgba(14, 165, 233, 0.16)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--accent-primary)', fontWeight: 'bold', flexShrink: 0 }}>
                <User size={18} />
              </div>
              <div style={{ flex: 1, minWidth: '180px' }}>
                <h4 style={{ margin: 0, fontSize: '0.9rem', fontWeight: '700', color: 'var(--text-primary)' }}>
                  {selectedNotice.sender || selectedNotice.author || 'Office of the Administrator'}
                </h4>
                <span style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', display: 'block', marginTop: '2px' }}>
                  {selectedNotice.senderRole || 'Official Administration'} ({selectedNotice.senderEmail || 'admin@qgenix.edu'})
                </span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '3px', fontSize: '0.74rem', color: 'var(--text-secondary)' }}>
                <span style={{ fontWeight: '700' }} className="flex items-center gap-1">
                  <Calendar size={12} />
                  {selectedNotice.date}
                </span>
                <span className="flex items-center gap-1">
                  <Clock size={12} />
                  {selectedNotice.time || '10:00 AM'}
                </span>
              </div>
            </div>

            {/* Content Body */}
            <div style={{ borderBottom: '1px solid var(--border-color)', paddingBottom: '20px', marginBottom: '20px' }}>
              <p style={{ margin: 0, fontSize: '0.94rem', color: 'var(--text-secondary)', lineHeight: 1.65, whiteSpace: 'pre-wrap' }}>
                {selectedNotice.content}
              </p>
            </div>

            {/* Attachments */}
            <div>
              <h4 style={{ margin: '0 0 10px 0', fontSize: '0.8rem', fontWeight: '700', color: 'var(--text-primary)', letterSpacing: '0.03em' }}>
                ATTACHMENTS
              </h4>

              {attachmentsList.length === 0 ? (
                <div style={{ padding: '12px', background: 'rgba(255,255,255,0.01)', border: '1px dashed var(--border-color)', borderRadius: '12px', color: 'var(--text-muted)', fontSize: '0.82rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Info size={14} />
                  <span>No attachment files referenced with this circular.</span>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {attachmentsList.map((file, idx) => (
                    <div
                      key={idx}
                      style={{ padding: '10px 14px', borderRadius: '10px', background: 'rgba(255,255,255,0.02)', border: '1px solid var(--border-color)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.82rem' }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <FileText size={16} style={{ color: 'var(--accent-primary)' }} />
                        <div>
                          <span style={{ fontWeight: 'bold', color: 'var(--text-primary)' }}>{file.name}</span>
                          <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', display: 'block' }}>{file.size}</span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => triggerAttachmentDownload(file.name)}
                        className="btn btn-secondary"
                        style={{ padding: '5px 12px', fontSize: '0.76rem', display: 'flex', alignItems: 'center', gap: '6px' }}
                      >
                        <Download size={13} />
                        <span>Get</span>
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Footer Actions */}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', borderTop: '1px solid var(--border-color)', paddingTop: '18px', marginTop: '20px' }}>
              {((selectedNotice.sender && selectedNotice.sender.toLowerCase() === teacherName.toLowerCase()) ||
                (selectedNotice.author && selectedNotice.author.toLowerCase() === teacherName.toLowerCase())) && (
                <button
                  type="button"
                  onClick={() => handleDeleteNotice(selectedNotice.id)}
                  className="btn btn-secondary"
                  style={{ borderColor: 'rgba(239, 68, 68, 0.4)', color: '#EF4444', padding: '7px 14px', borderRadius: '10px', fontSize: '0.82rem', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                >
                  <Trash2 size={14} />
                  <span>Delete Broadcast</span>
                </button>
              )}
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => setIsDetailModalOpen(false)}
                style={{ padding: '7px 18px', borderRadius: '10px', fontSize: '0.82rem' }}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
