// =========================================================================================
// Academics.jsx — 100% Functional Academic Hierarchy Configuration
// -----------------------------------------------------------------------------------------
// Bengali Note:
// Central state management provider with automatic persistence and sync
// =========================================================================================

import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import Card from '../../components/Card';
import { useAdminData } from '../../contexts/AdminDataContext';
import { useDeleteConfirm } from '../../contexts/DeleteConfirmContext';
import { 
  Building2, 
  Layers, 
  BookOpen, 
  GitPullRequest, 
  Plus, 
  Search, 
  Edit3, 
  Trash2, 
  CheckCircle2, 
  UserCheck, 
  Clock, 
  X, 
  Save,
  Archive,
  ArrowRightCircle,
  GraduationCap
} from 'lucide-react';

export default function Academics() {
  const { confirmDelete } = useDeleteConfirm();
  const { 
    departments, addDepartment, editDepartment, deleteDepartment,
    batches, addBatch, editBatch, deleteBatch, archiveSemester,
    courses, addCourse, editCourse, deleteCourse,
    allocations, addAllocation, editAllocation, deleteAllocation,
    faculty,
    students,
    isDbConnected
  } = useAdminData();

  // Tab & Search states with URL query param sync
  const [searchParams, setSearchParams] = useSearchParams();
  const validTabs = ['departments', 'batches', 'courses', 'allocation'];
  const urlTab = searchParams.get('tab');
  const [activeTab, setActiveTab] = useState(validTabs.includes(urlTab) ? urlTab : 'departments');

  useEffect(() => {
    const currentUrlTab = searchParams.get('tab');
    if (currentUrlTab && validTabs.includes(currentUrlTab)) {
      setActiveTab(currentUrlTab);
    }
  }, [searchParams]);

  const handleTabChange = (tab) => {
    setActiveTab(tab);
    setSearchParams({ tab });
  };
  const [searchQuery, setSearchQuery] = useState('');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isSubmittingItem, setIsSubmittingItem] = useState(false);
  const [notification, setNotification] = useState('');
  const [notificationType, setNotificationType] = useState('success');

  // Editing & Archiving Modals State
  const [editingDept, setEditingDept] = useState(null);
  const [editingBatch, setEditingBatch] = useState(null);
  const [editingCourse, setEditingCourse] = useState(null);
  const [editingAlloc, setEditingAlloc] = useState(null);
  const [viewSyllabusCourse, setViewSyllabusCourse] = useState(null);
  const [archivingBatch, setArchivingBatch] = useState(null);
  const [archivingAction, setArchivingAction] = useState('advance'); // 'advance' or 'graduate'
  const [isArchivingSubmitting, setIsArchivingSubmitting] = useState(false);

  // Forms state for adding new items (zero demo counts — always DB-driven)
  const [deptForm, setDeptForm] = useState({ code: '', name: '', hod: '', facultyCount: 0, studentCount: 0 });
  const [courseForm, setCourseForm] = useState({ code: '', title: '', credits: 3.0, dept: 'CSE' });
  const [batchForm, setBatchForm] = useState({ name: '', dept: 'CSE', semester: '1st Semester', sections: 'A, B', studentCount: 0 });
  const [allocForm, setAllocForm] = useState({ courseCode: '', courseName: '', teacher: '', batch: '', section: 'Sec A', weeklyDays: 'Sun, Tue' });

  // Open Add Item modal with freshly synced defaults based on current catalog and faculty
  const handleOpenAddModal = () => {
    if (activeTab === 'allocation') {
      const defaultCourse = courses && courses.length > 0 ? courses[0] : null;
      const defaultFaculty = faculty && faculty.length > 0 ? faculty[0] : null;
      const defaultBatch = batches && batches.length > 0 ? batches[0] : null;

      const courseCode = defaultCourse ? defaultCourse.code : 'CSE-301';
      const courseName = defaultCourse ? defaultCourse.title : 'Database Management Systems';
      const teacherName = defaultFaculty ? (defaultFaculty.name || '').trim() : 'Minhaj';
      const batchName = defaultBatch ? (defaultBatch.name || '').trim() : 'Batch 2022 - 2023';

      setAllocForm({
        courseCode,
        courseName,
        teacher: teacherName,
        batch: batchName,
        section: 'Sec A',
        weeklyDays: 'Sun, Tue'
      });
    }
    setIsAddModalOpen(true);
  };

  // Calculate dynamic real count of enrolled students in a department
  const getDeptStudentCount = (dept) => {
    if (Array.isArray(students) && students.length > 0) {
      const dCode = (dept.code || '').toLowerCase().trim();
      const dName = (dept.name || '').toLowerCase().trim();
      return students.filter(s => {
        const sDept = (s.dept || s.department || '').toLowerCase().trim();
        return sDept === dCode || sDept === dName;
      }).length;
    }
    return dept.studentCount ?? 0;
  };

  // Calculate dynamic real count of faculty staff in a department
  const getDeptFacultyCount = (dept) => {
    if (Array.isArray(faculty) && faculty.length > 0) {
      const dCode = (dept.code || '').toLowerCase().trim();
      const dName = (dept.name || '').toLowerCase().trim();
      return faculty.filter(f => {
        const fDept = (f.dept || f.department || '').toLowerCase().trim();
        return fDept === dCode || fDept === dName;
      }).length;
    }
    return dept.facultyCount ?? 0;
  };

  // Calculate dynamic real count of enrolled students in a batch (department-scoped + exact batch token)
  const getBatchStudentCount = (b) => {
    if (Array.isArray(students) && (isDbConnected || students.length > 0)) {
      const normalizeToken = (val) =>
        (val || '').toLowerCase().trim().replace(/^batch\s+/, '').split('-')[0].trim();

      const bName = (b.name || '').toLowerCase().trim();
      const bToken = normalizeToken(b.name);
      const bDept = (b.dept || b.department || '').toLowerCase().trim();
      const matchedDept = (departments || []).find(
        d => (d.code || '').toLowerCase().trim() === bDept || (d.name || '').toLowerCase().trim() === bDept
      );
      const allowedDepts = new Set(
        [bDept, (matchedDept?.code || '').toLowerCase().trim(), (matchedDept?.name || '').toLowerCase().trim()].filter(Boolean)
      );

      return students.filter(s => {
        const sDept = (s.dept || s.department || '').toLowerCase().trim();
        if (allowedDepts.size > 0 && !allowedDepts.has(sDept)) return false;
        const sBatch = (s.batch || '').toLowerCase().trim();
        const sToken = normalizeToken(s.batch);
        return sBatch === bName || (bToken && sToken && sToken === bToken);
      }).length;
    }
    return b.studentCount ?? 0;
  };

  // Toast feedback helper
  const triggerToast = (msg, type = 'success') => {
    setNotificationType(type);
    setNotification(msg);
    setTimeout(() => setNotification(''), 3500);
  };

  // Dynamic department code options (synced from DB departments)
  const departmentOptions = Array.from(new Set([
    ...(departments || []).map(d => (d.code || d.name || '').trim()).filter(Boolean),
    'CSE', 'EEE', 'BBA', 'CE'
  ]));

  // Submit Add New Item
  const handleAddNewItem = async (e) => {
    e.preventDefault();
    if (isSubmittingItem) return;
    if (activeTab === 'departments') {
      setIsSubmittingItem(true);
      try {
        const res = await addDepartment({ ...deptForm, established: '2026' });
        if (!res?.ok) {
          triggerToast(res?.error || 'Failed to register department in database.', 'error');
          return;
        }
        setSearchQuery('');
        triggerToast(`Registered department: ${res.data?.name || deptForm.name}`);
        setDeptForm({ code: '', name: '', hod: '', facultyCount: 0, studentCount: 0 });
        setIsAddModalOpen(false);
      } finally {
        setIsSubmittingItem(false);
      }
      return;
    } else if (activeTab === 'courses') {
      addCourse({ ...courseForm, credits: parseFloat(courseForm.credits) || 3.0 });
      triggerToast(`Registered course: ${courseForm.code} - ${courseForm.title}`);
      setCourseForm({ code: '', title: '', credits: 3.0, dept: departmentOptions[0] || 'CSE' });
    } else if (activeTab === 'batches') {
      const parsedSections = batchForm.sections
        ? batchForm.sections.split(',').map(s => s.trim().toUpperCase()).filter(Boolean)
        : ['A', 'B'];
      setIsSubmittingItem(true);
      try {
        const res = await addBatch({ ...batchForm, sections: parsedSections, studentCount: 0, status: 'Active' });
        if (!res?.ok) {
          triggerToast(res?.error || 'Failed to create batch in database.', 'error');
          return;
        }
        setSearchQuery('');
        triggerToast(`Created batch cohort: ${res.data?.name || batchForm.name} (${parsedSections.join(', ')})`);
        setBatchForm({ name: '', dept: departmentOptions[0] || 'CSE', semester: '1st Semester', sections: 'A, B', studentCount: 0 });
        setIsAddModalOpen(false);
      } finally {
        setIsSubmittingItem(false);
      }
      return;
    } else if (activeTab === 'allocation') {
      const matchedCourse = courses.find(c => c.code === allocForm.courseCode);
      const cName = matchedCourse ? matchedCourse.title : (allocForm.courseName || allocForm.courseCode);
      const teacherName = (allocForm.teacher || (faculty[0]?.name || '')).trim();
      const days = allocForm.weeklyDays || 'Sun, Tue';
      const targetBatch = allocForm.batch || (batches[0]?.name || 'Batch 2022 - 2023');
      const section = allocForm.section || 'Sec A';

      addAllocation({
        courseCode: allocForm.courseCode || (courses[0]?.code || 'CSE-301'),
        courseName: cName,
        teacher: teacherName,
        batch: targetBatch,
        section,
        weeklyDays: days
      });
      triggerToast(`Allocated ${cName} to ${teacherName} (${days})`);
    }
    setIsAddModalOpen(false);
  };

  return (
    <div className="flex-col gap-6" style={{ display: 'flex', width: '100%' }}>
      
      {/* Toast Alert */}
      {notification && (
        <div 
          className="glass-panel"
          style={{
            position: 'fixed',
            top: '24px',
            right: '24px',
            zIndex: 9999,
            padding: '12px 20px',
            background: notificationType === 'error' ? 'rgba(239, 68, 68, 0.95)' : 'rgba(16, 185, 129, 0.95)',
            color: '#fff',
            borderRadius: '10px',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            fontWeight: 600,
            boxShadow: '0 8px 24px rgba(0,0,0,0.3)'
          }}
        >
          <CheckCircle2 size={18} />
          <span>{notification}</span>
        </div>
      )}

      {/* Header Banner */}
      <div 
        className="glass-panel" 
        style={{
          padding: '24px',
          borderRadius: '16px',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '16px'
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
            <span className="badge badge-primary" style={{ fontSize: '0.75rem' }}>
              Academic Operations
            </span>
          </div>
          <h2 style={{ margin: 0, fontSize: '1.65rem', fontWeight: 800 }}>
            Academic Structure & Course Allocation
          </h2>
          <p style={{ margin: '4px 0 0 0', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
            Fully functional curriculum and faculty allocation controller: add, edit, or reassign courses and departments.
          </p>
        </div>

        {/* Action Button: Trigger Modal */}
        <button 
          className="btn btn-primary"
          onClick={handleOpenAddModal}
          style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
        >
          <Plus size={16} />
          <span>
            {activeTab === 'departments' && 'Add Department'}
            {activeTab === 'batches' && 'Create Batch'}
            {activeTab === 'courses' && 'Register Course'}
            {activeTab === 'allocation' && 'Assign Course to Faculty'}
          </span>
        </button>
      </div>

      {/* Tabs & Search */}
      <div 
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '12px'
        }}
      >
        <div 
          className="glass-panel"
          style={{
            padding: '6px',
            borderRadius: '12px',
            display: 'inline-flex',
            gap: '6px',
            flexWrap: 'wrap'
          }}
        >
          <button
            onClick={() => handleTabChange('departments')}
            className={`btn ${activeTab === 'departments' ? 'btn-primary' : 'btn-secondary'}`}
            style={{ padding: '8px 16px', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '6px' }}
          >
            <Building2 size={16} /> Departments ({departments.length})
          </button>
          <button
            onClick={() => handleTabChange('batches')}
            className={`btn ${activeTab === 'batches' ? 'btn-primary' : 'btn-secondary'}`}
            style={{ padding: '8px 16px', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '6px' }}
          >
            <Layers size={16} /> Programs & Batches ({batches.length})
          </button>
          <button
            onClick={() => handleTabChange('courses')}
            className={`btn ${activeTab === 'courses' ? 'btn-primary' : 'btn-secondary'}`}
            style={{ padding: '8px 16px', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '6px' }}
          >
            <BookOpen size={16} /> Course Catalog ({courses.length})
          </button>
          <button
            onClick={() => handleTabChange('allocation')}
            className={`btn ${activeTab === 'allocation' ? 'btn-primary' : 'btn-secondary'}`}
            style={{ padding: '8px 16px', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '6px' }}
          >
            <GitPullRequest size={16} /> Course Allocation ({allocations.length})
          </button>
        </div>

        {/* Search Input Bar */}
        <div style={{ position: 'relative', width: '280px' }}>
          <Search size={16} style={{ position: 'absolute', left: '12px', top: '12px', color: 'var(--text-muted)' }} />
          <input 
            type="text" 
            className="input-field" 
            placeholder={`Filter ${activeTab}...`}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{ paddingLeft: '38px', width: '100%', fontSize: '0.85rem' }} 
          />
        </div>
      </div>

      {/* ==================== TAB 1: DEPARTMENTS ==================== */}
      {activeTab === 'departments' && (
        <Card title="University Departments & Heads of Department (HoD)">
          <div style={{ overflowX: 'auto', marginTop: '12px' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', minWidth: '680px' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border-color)', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                  <th style={{ padding: '12px' }}>Code</th>
                  <th style={{ padding: '12px' }}>Department Name</th>
                  <th style={{ padding: '12px' }}>Head of Department (HoD)</th>
                  <th style={{ padding: '12px' }}>Faculty Staff</th>
                  <th style={{ padding: '12px' }}>Enrolled Students</th>
                  <th style={{ padding: '12px' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {(departments || [])
                  .filter(d => (d.name || '').toLowerCase().includes(searchQuery.toLowerCase()) || (d.code || '').toLowerCase().includes(searchQuery.toLowerCase()))
                  .map((dept) => (
                    <tr key={dept.id} style={{ borderBottom: '1px solid var(--border-color-light)', fontSize: '0.9rem' }}>
                      <td style={{ padding: '14px 12px' }}>
                        <span className="badge badge-primary" style={{ fontWeight: 700 }}>
                          {dept.code}
                        </span>
                      </td>
                      <td style={{ padding: '14px 12px', fontWeight: 600 }}>{dept.name}</td>
                      <td style={{ padding: '14px 12px', color: 'var(--accent-secondary)' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <UserCheck size={16} />
                          <span>{dept.hod || 'Unassigned'}</span>
                        </div>
                      </td>
                      <td style={{ padding: '14px 12px', fontWeight: 600, color: 'var(--accent-primary)' }}>
                        {getDeptFacultyCount(dept)} Members
                      </td>
                      <td style={{ padding: '14px 12px', fontWeight: 600, color: 'var(--accent-primary)' }}>
                        {getDeptStudentCount(dept)} Students
                      </td>
                      <td style={{ padding: '14px 12px' }}>
                        <div style={{ display: 'flex', gap: '8px' }}>
                          {/* Edit Department Button */}
                          <button 
                            className="btn btn-secondary" 
                            style={{ padding: '6px 10px', fontSize: '0.75rem' }}
                            title="Edit Department Details"
                            onClick={() => setEditingDept({ ...dept })}
                          >
                            <Edit3 size={14} />
                          </button>
                          {/* Delete Department Button */}
                          <button 
                            className="btn btn-secondary" 
                            style={{ padding: '6px 10px', fontSize: '0.75rem', color: 'var(--accent-danger)' }}
                            title="Delete Department"
                            onClick={() => {
                              confirmDelete({
                                title: 'Remove Academic Department',
                                itemName: `${dept.name} (${dept.code})`,
                                itemType: 'Department',
                                warningText: 'This will remove the department record. Associated batches and course programs will lose their department classification.',
                                confirmBtnText: 'Remove Department',
                                onConfirm: async () => {
                                  const res = await deleteDepartment(dept.id);
                                  if (!res?.ok) {
                                    triggerToast(res?.error || `Failed to remove department ${dept.name}`, 'error');
                                    return;
                                  }
                                  triggerToast(`Removed department ${dept.name}`);
                                }
                              });
                            }}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* ==================== TAB 2: BATCHES ==================== */}
      {activeTab === 'batches' && (
        <Card title="Academic Batches, Semesters & Sections">
          <div style={{ 
            display: 'flex', 
            alignItems: 'center', 
            justifyContent: 'space-between', 
            padding: '10px 14px', 
            background: 'rgba(139, 92, 246, 0.08)', 
            border: '1px solid rgba(139, 92, 246, 0.2)', 
            borderRadius: '8px', 
            marginTop: '10px',
            marginBottom: '6px',
            fontSize: '0.82rem'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text-secondary)' }}>
              <Archive size={16} style={{ color: 'var(--accent-primary)', flexShrink: 0 }} />
              <span>Showing <strong>Active Batches</strong> (Current Semester). Completed previous semesters are preserved in the <strong>Archive</strong>. Graduated batches move completely to the Archive page.</span>
            </div>
          </div>

          <div style={{ overflowX: 'auto', marginTop: '12px' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', minWidth: '680px' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border-color)', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                  <th style={{ padding: '12px' }}>Batch Name</th>
                  <th style={{ padding: '12px' }}>Department</th>
                  <th style={{ padding: '12px' }}>Current Semester</th>
                  <th style={{ padding: '12px' }}>Sections</th>
                  <th style={{ padding: '12px' }}>Enrolled Students</th>
                  <th style={{ padding: '12px' }}>Status</th>
                  <th style={{ padding: '12px' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {(batches || [])
                  .filter(b => (b.status || '').toLowerCase() !== 'graduate' && (b.status || '').toLowerCase() !== 'graduated')
                  .filter(b => (b.name || '').toLowerCase().includes(searchQuery.toLowerCase()) || (b.dept || b.department || '').toLowerCase().includes(searchQuery.toLowerCase()))
                  .map((b) => {
                    const sectionsList = Array.isArray(b.sections)
                      ? b.sections
                      : (typeof b.sections === 'string' && b.sections.trim()
                          ? b.sections.split(',').map(s => s.trim().toUpperCase()).filter(Boolean)
                          : ['A', 'B']);
                    return (
                      <tr key={b.id} style={{ borderBottom: '1px solid var(--border-color-light)', fontSize: '0.9rem' }}>
                        <td style={{ padding: '14px 12px', fontWeight: 600 }}>{b.name || 'Unnamed Batch'}</td>
                        <td style={{ padding: '14px 12px' }}><span className="badge badge-secondary">{b.dept || b.department || 'General'}</span></td>
                        <td style={{ padding: '14px 12px' }}>
                          <span style={{ fontWeight: 600, color: 'var(--accent-secondary)' }}>
                            {b.semester || 'N/A'}
                          </span>
                        </td>
                        <td style={{ padding: '14px 12px' }}>
                          <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap', maxWidth: '320px' }}>
                            {sectionsList.map((s, idx) => (
                              <span 
                                key={`${s}-${idx}`} 
                                style={{ 
                                  padding: '3px 9px', 
                                  borderRadius: '6px', 
                                  background: 'rgba(59, 130, 246, 0.12)', 
                                  border: '1px solid rgba(59, 130, 246, 0.25)', 
                                  color: 'var(--accent-secondary)', 
                                  fontSize: '0.78rem', 
                                  fontWeight: 700 
                                }}
                              >
                                Sec {String(s).replace(/^sec\s*/i, '')}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td style={{ padding: '14px 12px', fontWeight: 600, color: 'var(--accent-primary)' }}>
                          {getBatchStudentCount(b)} Students
                        </td>
                        <td style={{ padding: '14px 12px' }}>
                          <span className={`badge ${(b.status || 'Active') === 'Active' ? 'badge-success' : 'badge-warning'}`}>
                            {b.status || 'Active'}
                          </span>
                        </td>
                        <td style={{ padding: '14px 12px' }}>
                          <div style={{ display: 'flex', gap: '6px' }}>
                            <button 
                              className="btn btn-secondary" 
                              style={{ 
                                padding: '6px 10px', 
                                fontSize: '0.75rem',
                                color: 'var(--accent-primary)',
                                background: 'rgba(139, 92, 246, 0.1)',
                                borderColor: 'rgba(139, 92, 246, 0.35)'
                              }}
                              title="Complete Semester & Archive to DB"
                              onClick={() => {
                                setArchivingBatch(b);
                                setArchivingAction(b.semester === '8th Semester' ? 'graduate' : 'advance');
                              }}
                            >
                              <Archive size={14} />
                            </button>
                            <button 
                              className="btn btn-secondary" 
                              style={{ padding: '6px 10px', fontSize: '0.75rem' }}
                              title="Edit Batch Cohort & Sections"
                              onClick={() => setEditingBatch({
                                ...b,
                                sections: Array.isArray(b.sections) ? b.sections.join(', ') : (b.sections || 'A, B')
                              })}
                            >
                              <Edit3 size={14} />
                            </button>
                            <button 
                              className="btn btn-secondary" 
                              style={{ padding: '6px 10px', fontSize: '0.75rem', color: 'var(--accent-danger)' }}
                              title="Delete Batch Cohort"
                              onClick={() => {
                                confirmDelete({
                                  title: 'Delete Batch Cohort',
                                  itemName: `${b.name} (${b.dept})`,
                                  itemType: 'Batch Cohort',
                                  warningText: 'This will remove the cohort group and all associated section assignments.',
                                  confirmBtnText: 'Delete Batch',
                                  onConfirm: () => {
                                    deleteBatch(b.id);
                                    triggerToast(`Deleted batch cohort ${b.name}`);
                                  }
                                });
                              }}
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* ==================== TAB 3: COURSE CATALOG ==================== */}
      {activeTab === 'courses' && (
        <Card title="Global Course Catalog & Curriculum Structure">
          <div style={{ overflowX: 'auto', marginTop: '12px' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', minWidth: '680px' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border-color)', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                  <th style={{ padding: '12px' }}>Course Code</th>
                  <th style={{ padding: '12px' }}>Course Title</th>
                  <th style={{ padding: '12px' }}>Department</th>
                  <th style={{ padding: '12px' }}>Credit Hours</th>
                  <th style={{ padding: '12px' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {(courses || []).length === 0 ? (
                  <tr>
                    <td colSpan={5} style={{ textAlign: 'center', padding: '32px', color: 'var(--text-muted)' }}>
                      No courses found in database. Click "Add Course" above to register new courses.
                    </td>
                  </tr>
                ) : (
                  (courses || [])
                    .filter(c => (c.title || '').toLowerCase().includes(searchQuery.toLowerCase()) || (c.code || '').toLowerCase().includes(searchQuery.toLowerCase()))
                    .map((c) => (
                      <tr key={c.id} style={{ borderBottom: '1px solid var(--border-color-light)', fontSize: '0.9rem' }}>
                        <td style={{ padding: '14px 12px' }}>
                          <span className="badge badge-primary">{c.code}</span>
                        </td>
                        <td style={{ padding: '14px 12px', fontWeight: 600 }}>{c.title}</td>
                        <td style={{ padding: '14px 12px' }}>{c.dept || c.department || 'General'}</td>
                        <td style={{ padding: '14px 12px', fontWeight: 700 }}>{(parseFloat(c.credits) || 3.0).toFixed(1)} Credits</td>
                        <td style={{ padding: '14px 12px' }}>
                          <div style={{ display: 'flex', gap: '6px' }}>
                            <button 
                              className="btn btn-secondary" 
                              style={{ padding: '6px 10px', fontSize: '0.75rem' }}
                              title="Edit Course"
                              onClick={() => setEditingCourse({ ...c })}
                            >
                              <Edit3 size={14} />
                            </button>
                            <button 
                              className="btn btn-secondary" 
                              style={{ padding: '6px 10px', fontSize: '0.75rem', color: 'var(--accent-danger)' }}
                              title="Delete Course"
                              onClick={() => {
                                confirmDelete({
                                  title: 'Delete Curriculum Course',
                                  itemName: `${c.code} - ${c.name}`,
                                  itemType: 'Curriculum Course',
                                  warningText: 'This will permanently remove the course from the syllabus catalog and faculty allocations.',
                                  confirmBtnText: 'Delete Course',
                                  onConfirm: () => {
                                    deleteCourse(c.id);
                                    triggerToast(`Deleted course ${c.code}`);
                                  }
                                });
                              }}
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </td>
                      </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* ==================== TAB 4: COURSE ALLOCATION ==================== */}
      {activeTab === 'allocation' && (
        <Card title="Semester Course Allocation (Teacher-to-Course Mapping)">
          <div style={{ overflowX: 'auto', marginTop: '12px' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', minWidth: '720px' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border-color)', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                  <th style={{ padding: '12px' }}>Course</th>
                  <th style={{ padding: '12px' }}>Assigned Faculty</th>
                  <th style={{ padding: '12px' }}>Target Batch</th>
                  <th style={{ padding: '12px' }}>Assigned Section</th>
                  <th style={{ padding: '12px' }}>Weekly</th>
                  <th style={{ padding: '12px' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {(allocations || []).length === 0 ? (
                  <tr>
                    <td colSpan={6} style={{ textAlign: 'center', padding: '32px', color: 'var(--text-muted)' }}>
                      No course allocations found. Click "Assign Course" above to allocate courses to teachers.
                    </td>
                  </tr>
                ) : (
                  (allocations || [])
                    .filter(a => (a.courseName || '').toLowerCase().includes(searchQuery.toLowerCase()) || (a.teacher || '').toLowerCase().includes(searchQuery.toLowerCase()))
                    .map((a) => (
                      <tr key={a.id} style={{ borderBottom: '1px solid var(--border-color-light)', fontSize: '0.9rem' }}>
                        <td style={{ padding: '14px 12px' }}>
                          <div style={{ fontWeight: 600 }}>{a.courseName}</div>
                          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{a.courseCode}</div>
                        </td>
                        <td style={{ padding: '14px 12px', color: 'var(--accent-secondary)', fontWeight: 600 }}>
                          {a.teacher}
                        </td>
                        <td style={{ padding: '14px 12px' }}>{a.batch}</td>
                        <td style={{ padding: '14px 12px' }}><span className="badge badge-secondary">{a.section}</span></td>
                        <td style={{ padding: '14px 12px' }}>
                          <span className="badge badge-secondary" style={{ fontSize: '0.82rem', padding: '4px 10px', background: 'rgba(59, 130, 246, 0.12)', color: 'var(--accent-secondary)', border: '1px solid rgba(59, 130, 246, 0.25)' }}>
                            {a.weeklyDays || (a.hoursPerWeek ? `${a.hoursPerWeek} Days/Week` : 'Sun, Tue')}
                          </span>
                        </td>
                      <td style={{ padding: '14px 12px' }}>
                        <div style={{ display: 'flex', gap: '6px' }}>
                          {/* Reassign Allocation Modal Trigger */}
                          <button 
                            className="btn btn-secondary" 
                            style={{ padding: '6px 12px', fontSize: '0.8rem' }}
                            title="Reassign or Modify Course Allocation"
                            onClick={() => setEditingAlloc({ ...a })}
                          >
                            Reassign
                          </button>
                          {/* Delete Allocation Button */}
                          <button 
                            className="btn btn-secondary" 
                            style={{ padding: '6px 10px', fontSize: '0.8rem', color: 'var(--accent-danger)' }}
                            title="Cancel Allocation"
                            onClick={() => {
                              confirmDelete({
                                title: 'Revoke Course Allocation',
                                itemName: `${a.courseName} (${a.teacher})`,
                                itemType: 'Course Allocation',
                                warningText: 'This will unassign the faculty teacher from this course section and remove related scheduling slots.',
                                confirmBtnText: 'Revoke Allocation',
                                onConfirm: () => {
                                  deleteAllocation(a.id);
                                  triggerToast(`Allocation revoked for ${a.courseCode}`);
                                }
                              });
                            }}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* ==================== EDIT DEPARTMENT MODAL ==================== */}
      {editingDept && (
        <div 
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.75)',
            backdropFilter: 'blur(6px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 10000,
            padding: '20px'
          }}
          onClick={() => setEditingDept(null)}
        >
          <div 
            className="glass-panel"
            style={{ width: '100%', maxWidth: '520px', padding: '28px', borderRadius: '16px', background: 'var(--bg-primary)' }}
            onClick={e => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <h3 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 700 }}>Edit Department ({editingDept.code})</h3>
              <button onClick={() => setEditingDept(null)} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}><X size={20} /></button>
            </div>
            <form 
              onSubmit={async (e) => {
                e.preventDefault();
                const res = await editDepartment(editingDept.id, {
                  name: editingDept.name,
                  code: editingDept.code,
                  hod: editingDept.hod,
                  facultyCount: parseInt(editingDept.facultyCount) || 0,
                  studentCount: parseInt(editingDept.studentCount) || 0
                });
                if (!res?.ok) {
                  triggerToast(res?.error || `Failed to update department ${editingDept.code}`, 'error');
                  return;
                }
                setEditingDept(null);
                triggerToast(`Updated department ${res.data?.code || editingDept.code}`);
              }} 
              style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}
            >
              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', marginBottom: '6px' }}>Department Name</label>
                <input required type="text" className="input-field" value={editingDept.name} onChange={e => setEditingDept({ ...editingDept, name: e.target.value })} style={{ width: '100%' }} />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', marginBottom: '6px' }}>Department Code</label>
                <input required type="text" maxLength={20} className="input-field" value={editingDept.code} onChange={e => setEditingDept({ ...editingDept, code: e.target.value.toUpperCase() })} style={{ width: '100%' }} />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', marginBottom: '6px' }}>Head of Department (HoD)</label>
                <input required type="text" className="input-field" value={editingDept.hod} onChange={e => setEditingDept({ ...editingDept, hod: e.target.value })} style={{ width: '100%' }} />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '10px' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setEditingDept(null)}>Cancel</button>
                <button type="submit" className="btn btn-primary" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}><Save size={16} /> Save Changes</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== EDIT BATCH MODAL ==================== */}
      {editingBatch && (
        <div 
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.75)',
            backdropFilter: 'blur(6px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 10000,
            padding: '20px'
          }}
          onClick={() => setEditingBatch(null)}
        >
          <div 
            className="glass-panel"
            style={{ width: '100%', maxWidth: '520px', padding: '28px', borderRadius: '16px', background: 'var(--bg-primary)' }}
            onClick={e => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <h3 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 700 }}>Edit Program Batch ({editingBatch.name})</h3>
              <button onClick={() => setEditingBatch(null)} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}><X size={20} /></button>
            </div>
            <form 
              onSubmit={(e) => {
                e.preventDefault();
                const parsed = typeof editingBatch.sections === 'string'
                  ? editingBatch.sections.split(',').map(s => s.trim().toUpperCase()).filter(Boolean)
                  : editingBatch.sections;
                editBatch(editingBatch.id, {
                  name: editingBatch.name,
                  department: editingBatch.dept || editingBatch.department || 'CSE',
                  semester: editingBatch.semester,
                  sections: parsed,
                  status: editingBatch.status || 'Active'
                });
                setEditingBatch(null);
                triggerToast(`Updated batch cohort ${editingBatch.name}`);
              }} 
              style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}
            >
              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', marginBottom: '6px' }}>Batch Name / Identifier</label>
                <input required type="text" className="input-field" value={editingBatch.name} onChange={e => setEditingBatch({ ...editingBatch, name: e.target.value })} style={{ width: '100%' }} />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', marginBottom: '6px' }}>Department</label>
                  <select className="input-field" value={editingBatch.dept || editingBatch.department || 'CSE'} onChange={e => setEditingBatch({ ...editingBatch, dept: e.target.value, department: e.target.value })} style={{ width: '100%' }}>
                    {departments.map(d => (
                      <option key={d.code} value={d.code}>{d.code}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', marginBottom: '6px' }}>Current Semester</label>
                  <select className="input-field" value={editingBatch.semester || '1st Semester'} onChange={e => setEditingBatch({ ...editingBatch, semester: e.target.value })} style={{ width: '100%' }}>
                    {['1st Semester', '2nd Semester', '3rd Semester', '4th Semester', '5th Semester', '6th Semester', '7th Semester', '8th Semester'].map(sem => (
                      <option key={sem} value={sem}>{sem}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', marginBottom: '6px' }}>Sections (comma-separated)</label>
                <input required type="text" className="input-field" placeholder="e.g. A, B, C, D" value={editingBatch.sections} onChange={e => setEditingBatch({ ...editingBatch, sections: e.target.value })} style={{ width: '100%' }} />
                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '4px', display: 'block' }}>
                  Admin can configure any number of sections separated by commas (e.g. A, B, C, D, E)
                </span>
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', marginBottom: '6px' }}>Status</label>
                <select className="input-field" value={editingBatch.status || 'Active'} onChange={e => setEditingBatch({ ...editingBatch, status: e.target.value })} style={{ width: '100%' }}>
                  <option value="Active">Active</option>
                  <option value="Graduating">Graduating</option>
                  <option value="Graduate">Graduate (Auto-moves to Archive)</option>
                  <option value="Archived">Archived</option>
                </select>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '10px' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setEditingBatch(null)}>Cancel</button>
                <button type="submit" className="btn btn-primary" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}><Save size={16} /> Save Changes</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== COMPLETE & ARCHIVE SEMESTER MODAL ==================== */}
      {archivingBatch && (
        <div 
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.75)',
            backdropFilter: 'blur(6px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 10000,
            padding: '20px'
          }}
          onClick={() => setArchivingBatch(null)}
        >
          <div 
            className="glass-panel"
            style={{ width: '100%', maxWidth: '520px', padding: '28px', borderRadius: '16px', background: 'var(--bg-primary)', border: '1px solid rgba(139, 92, 246, 0.3)' }}
            onClick={e => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div style={{ width: '38px', height: '38px', borderRadius: '10px', background: 'rgba(139, 92, 246, 0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--accent-primary)' }}>
                  <Archive size={20} />
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 700 }}>Archive Semester Records</h3>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{archivingBatch.name} ({archivingBatch.dept || archivingBatch.department})</div>
                </div>
              </div>
              <button onClick={() => setArchivingBatch(null)} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}><X size={20} /></button>
            </div>

            <div style={{ padding: '14px', background: 'var(--bg-secondary)', borderRadius: '10px', marginBottom: '16px', fontSize: '0.88rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
                <span style={{ color: 'var(--text-muted)' }}>Semester being Archived:</span>
                <strong style={{ color: 'var(--accent-secondary)' }}>{archivingBatch.semester || '1st Semester'}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--text-muted)' }}>Enrolled Students:</span>
                <strong>{getBatchStudentCount(archivingBatch)} Students</strong>
              </div>
            </div>

            <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', margin: '0 0 16px 0', lineHeight: 1.5 }}>
              Archiving stores an official permanent snapshot of student attendance %, mid marks, final exam score, semester GPA, and cumulative CGPA into the <strong>Archive</strong> database.
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '20px' }}>
              <label 
                style={{ 
                  display: 'flex', 
                  alignItems: 'flex-start', 
                  gap: '10px', 
                  padding: '12px', 
                  borderRadius: '10px', 
                  background: archivingAction === 'advance' ? 'rgba(59, 130, 246, 0.1)' : 'var(--bg-secondary)',
                  border: `1px solid ${archivingAction === 'advance' ? 'var(--accent-secondary)' : 'var(--border-color)'}`,
                  cursor: 'pointer' 
                }}
              >
                <input 
                  type="radio" 
                  name="archiveAction" 
                  checked={archivingAction === 'advance'} 
                  onChange={() => setArchivingAction('advance')} 
                  style={{ marginTop: '3px' }}
                />
                <div>
                  <div style={{ fontWeight: 600, fontSize: '0.9rem', color: 'var(--text-primary)' }}>
                    Archive & Advance to Next Semester
                  </div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                    Saves {archivingBatch.semester} to Archive, and promotes batch to the following semester.
                  </div>
                </div>
              </label>

              <label 
                style={{ 
                  display: 'flex', 
                  alignItems: 'flex-start', 
                  gap: '10px', 
                  padding: '12px', 
                  borderRadius: '10px', 
                  background: archivingAction === 'graduate' ? 'rgba(16, 185, 129, 0.1)' : 'var(--bg-secondary)',
                  border: `1px solid ${archivingAction === 'graduate' ? 'var(--accent-success)' : 'var(--border-color)'}`,
                  cursor: 'pointer' 
                }}
              >
                <input 
                  type="radio" 
                  name="archiveAction" 
                  checked={archivingAction === 'graduate'} 
                  onChange={() => setArchivingAction('graduate')} 
                  style={{ marginTop: '3px' }}
                />
                <div>
                  <div style={{ fontWeight: 600, fontSize: '0.9rem', color: 'var(--accent-success)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <GraduationCap size={16} /> Mark as Graduate (Move to Archive)
                  </div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                    Batch finishes all 8 semesters. All semester records move out of active list into Archive.
                  </div>
                </div>
              </label>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
              <button 
                type="button" 
                className="btn btn-secondary" 
                onClick={() => setArchivingBatch(null)}
                disabled={isArchivingSubmitting}
              >
                Cancel
              </button>
              <button 
                type="button" 
                className="btn btn-primary" 
                style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
                disabled={isArchivingSubmitting}
                onClick={async () => {
                  setIsArchivingSubmitting(true);
                  try {
                    const res = await archiveSemester({
                      batchId: archivingBatch.id,
                      batchName: archivingBatch.name,
                      semester: archivingBatch.semester,
                      advanceToNext: archivingAction === 'advance',
                      isGraduate: archivingAction === 'graduate'
                    });
                    if (archivingAction === 'graduate') {
                      triggerToast(`${archivingBatch.name} marked as Graduate and moved to Archive!`);
                    } else if (res?.next_semester) {
                      triggerToast(`${archivingBatch.name} advanced to ${res.next_semester}! (${archivingBatch.semester} stored in Archive)`);
                    } else {
                      triggerToast(`Archived ${archivingBatch.semester} for ${archivingBatch.name}!`);
                    }
                    setArchivingBatch(null);
                  } catch (err) {
                    triggerToast('Failed to archive semester. Please try again.');
                  } finally {
                    setIsArchivingSubmitting(false);
                  }
                }}
              >
                {isArchivingSubmitting ? 'Archiving...' : (
                  <>
                    <Archive size={16} />
                    Confirm & Store in Archive
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== EDIT COURSE MODAL ==================== */}
      {editingCourse && (
        <div 
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.75)',
            backdropFilter: 'blur(6px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 10000,
            padding: '20px'
          }}
          onClick={() => setEditingCourse(null)}
        >
          <div 
            className="glass-panel"
            style={{ width: '100%', maxWidth: '520px', padding: '28px', borderRadius: '16px', background: 'var(--bg-primary)' }}
            onClick={e => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <h3 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 700 }}>Edit Course ({editingCourse.code})</h3>
              <button onClick={() => setEditingCourse(null)} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}><X size={20} /></button>
            </div>
            <form 
              onSubmit={(e) => {
                e.preventDefault();
                editCourse(editingCourse.id, {
                  title: editingCourse.title,
                  code: editingCourse.code,
                  credits: parseFloat(editingCourse.credits) || 3.0,
                  department: editingCourse.dept || editingCourse.department || 'CSE'
                });
                setEditingCourse(null);
                triggerToast(`Saved course ${editingCourse.code}`);
              }} 
              style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}
            >
              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', marginBottom: '6px' }}>Course Title</label>
                <input required type="text" className="input-field" value={editingCourse.title} onChange={e => setEditingCourse({ ...editingCourse, title: e.target.value })} style={{ width: '100%' }} />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', marginBottom: '6px' }}>Course Code</label>
                  <input required type="text" className="input-field" value={editingCourse.code} onChange={e => setEditingCourse({ ...editingCourse, code: e.target.value })} style={{ width: '100%' }} />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', marginBottom: '6px' }}>Credit Hours</label>
                  <input required type="number" step="0.5" className="input-field" value={editingCourse.credits} onChange={e => setEditingCourse({ ...editingCourse, credits: e.target.value })} style={{ width: '100%' }} />
                </div>
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', marginBottom: '6px' }}>Department</label>
                <select 
                  className="input-field" 
                  value={editingCourse.dept || editingCourse.department || 'CSE'} 
                  onChange={e => setEditingCourse({ ...editingCourse, dept: e.target.value, department: e.target.value })} 
                  style={{ width: '100%' }}
                >
                  {departmentOptions.map(code => (
                    <option key={code} value={code}>{code}</option>
                  ))}
                </select>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '10px' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setEditingCourse(null)}>Cancel</button>
                <button type="submit" className="btn btn-primary" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}><Save size={16} /> Save Course</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== REASSIGN COURSE ALLOCATION MODAL ==================== */}
      {editingAlloc && (
        <div 
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.75)',
            backdropFilter: 'blur(6px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 10000,
            padding: '20px'
          }}
          onClick={() => setEditingAlloc(null)}
        >
          <div 
            className="glass-panel"
            style={{ width: '100%', maxWidth: '520px', padding: '28px', borderRadius: '16px', background: 'var(--bg-primary)' }}
            onClick={e => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <h3 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 700 }}>Reassign Course Allocation</h3>
              <button onClick={() => setEditingAlloc(null)} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}><X size={20} /></button>
            </div>
            <div style={{ padding: '12px', background: 'var(--bg-secondary)', borderRadius: '8px', marginBottom: '16px' }}>
              <div style={{ fontWeight: 600 }}>{editingAlloc.courseName}</div>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Code: {editingAlloc.courseCode} • Batch: {editingAlloc.batch}</div>
            </div>

            <form 
              onSubmit={(e) => {
                e.preventDefault();
                editAllocation(editingAlloc.id, {
                  teacher: editingAlloc.teacher,
                  section: editingAlloc.section,
                  weeklyDays: editingAlloc.weeklyDays || 'Sun, Tue'
                });
                setEditingAlloc(null);
                triggerToast(`Reallocated ${editingAlloc.courseCode} to ${editingAlloc.teacher} (${editingAlloc.weeklyDays || 'Sun, Tue'})`);
              }} 
              style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}
            >
              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', marginBottom: '6px' }}>Assigned Faculty Instructor</label>
                <select 
                  className="input-field" 
                  value={editingAlloc.teacher} 
                  onChange={e => setEditingAlloc({ ...editingAlloc, teacher: e.target.value })} 
                  style={{ width: '100%' }}
                >
                  {faculty.map(f => {
                    const trimmedName = (f.name || '').trim();
                    return (
                      <option key={f.id} value={trimmedName}>
                        {trimmedName} ({f.dept || f.department || 'Faculty'})
                      </option>
                    );
                  })}
                </select>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', marginBottom: '6px' }}>Section</label>
                  <input 
                    type="text" 
                    className="input-field" 
                    value={editingAlloc.section} 
                    onChange={e => setEditingAlloc({ ...editingAlloc, section: e.target.value })} 
                    style={{ width: '100%' }} 
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', marginBottom: '6px' }}>Weekly Days</label>
                  <input 
                    type="text" 
                    className="input-field" 
                    placeholder="e.g. Sun, Tue or Mon, Wed, Fri"
                    value={editingAlloc.weeklyDays || ''} 
                    onChange={e => setEditingAlloc({ ...editingAlloc, weeklyDays: e.target.value })} 
                    style={{ width: '100%' }} 
                    list="reassign-weekly-days-presets"
                  />
                  <datalist id="reassign-weekly-days-presets">
                    <option value="Sun, Tue" />
                    <option value="Mon, Wed" />
                    <option value="Sun, Tue, Thu" />
                    <option value="Mon, Wed, Fri" />
                    <option value="Sat, Thu" />
                    <option value="Sat, Mon, Wed" />
                    <option value="Friday, Saturday" />
                  </datalist>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '10px' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setEditingAlloc(null)}>Cancel</button>
                <button type="submit" className="btn btn-primary" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}><Save size={16} /> Confirm Reassignment</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== SYLLABUS OUTLINE MODAL ==================== */}
      {viewSyllabusCourse && (
        <div 
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.75)',
            backdropFilter: 'blur(6px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 10000,
            padding: '20px'
          }}
          onClick={() => setViewSyllabusCourse(null)}
        >
          <div 
            className="glass-panel"
            style={{ width: '100%', maxWidth: '580px', padding: '28px', borderRadius: '16px', background: 'var(--bg-primary)' }}
            onClick={e => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 700 }}>Curriculum & Syllabus Outline</h3>
                <div style={{ color: 'var(--accent-primary)', fontSize: '0.85rem' }}>{viewSyllabusCourse.code}: {viewSyllabusCourse.title} ({viewSyllabusCourse.credits} Credits)</div>
              </div>
              <button onClick={() => setViewSyllabusCourse(null)} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}><X size={20} /></button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '0.9rem' }}>
              <div style={{ padding: '12px', background: 'var(--bg-secondary)', borderRadius: '8px' }}>
                <strong>Module 1: Fundamental Concepts & Architecture</strong>
                <p style={{ margin: '4px 0 0', color: 'var(--text-secondary)', fontSize: '0.85rem' }}>Overview, relational data models, schema definitions, and ACID transactions.</p>
              </div>
              <div style={{ padding: '12px', background: 'var(--bg-secondary)', borderRadius: '8px' }}>
                <strong>Module 2: Advanced Queries & Indexing</strong>
                <p style={{ margin: '4px 0 0', color: 'var(--text-secondary)', fontSize: '0.85rem' }}>B-Tree indexing, query optimization plans, and normalization (1NF - BCNF).</p>
              </div>
              <div style={{ padding: '12px', background: 'var(--bg-secondary)', borderRadius: '8px' }}>
                <strong>Module 3: Distributed Systems & Security</strong>
                <p style={{ margin: '4px 0 0', color: 'var(--text-secondary)', fontSize: '0.85rem' }}>Concurrency control, deadlocks, 2-phase locking, and role-based permissions.</p>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '20px' }}>
              <button className="btn btn-primary" onClick={() => setViewSyllabusCourse(null)}>Done</button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== CREATE / REGISTER MODAL ==================== */}
      {isAddModalOpen && (
        <div 
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0, 0, 0, 0.75)',
            backdropFilter: 'blur(6px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 10000,
            padding: '20px'
          }}
          onClick={() => setIsAddModalOpen(false)}
        >
          <div 
            className="glass-panel"
            style={{
              width: '100%',
              maxWidth: '540px',
              padding: '28px',
              borderRadius: '16px',
              background: 'var(--bg-primary)',
              border: '1px solid var(--border-color-light)'
            }}
            onClick={e => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
              <h3 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 700 }}>
                {activeTab === 'departments' && 'Register New Department'}
                {activeTab === 'batches' && 'Create New Program Batch'}
                {activeTab === 'courses' && 'Register Course to Catalog'}
                {activeTab === 'allocation' && 'Assign Course to Faculty'}
              </h3>
              <button onClick={() => setIsAddModalOpen(false)} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}><X size={20} /></button>
            </div>

            <form onSubmit={handleAddNewItem} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              {activeTab === 'departments' && (
                <>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.85rem', marginBottom: '6px' }}>Department Code</label>
                    <input required type="text" maxLength={20} className="input-field" placeholder="e.g. MECH" value={deptForm.code} onChange={e => setDeptForm({ ...deptForm, code: e.target.value.toUpperCase() })} style={{ width: '100%' }} />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.85rem', marginBottom: '6px' }}>Department Full Name</label>
                    <input required type="text" className="input-field" placeholder="e.g. Mechanical Engineering" value={deptForm.name} onChange={e => setDeptForm({ ...deptForm, name: e.target.value })} style={{ width: '100%' }} />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.85rem', marginBottom: '6px' }}>Assign Head of Department (HoD)</label>
                    <input required type="text" className="input-field" placeholder="e.g. Dr. Kazi Rafiq" value={deptForm.hod} onChange={e => setDeptForm({ ...deptForm, hod: e.target.value })} style={{ width: '100%' }} />
                  </div>
                </>
              )}

              {activeTab === 'courses' && (
                <>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '12px' }}>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.85rem', marginBottom: '6px' }}>Course Code</label>
                      <input required type="text" className="input-field" placeholder="e.g. CSE-401" value={courseForm.code} onChange={e => setCourseForm({ ...courseForm, code: e.target.value })} style={{ width: '100%' }} />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.85rem', marginBottom: '6px' }}>Course Title</label>
                      <input required type="text" className="input-field" placeholder="e.g. Cloud Computing & DevOps" value={courseForm.title} onChange={e => setCourseForm({ ...courseForm, title: e.target.value })} style={{ width: '100%' }} />
                    </div>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.85rem', marginBottom: '6px' }}>Credit Hours</label>
                      <input required type="number" step="0.5" className="input-field" value={courseForm.credits} onChange={e => setCourseForm({ ...courseForm, credits: e.target.value })} style={{ width: '100%' }} />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.85rem', marginBottom: '6px' }}>Department</label>
                      <select className="input-field" value={courseForm.dept} onChange={e => setCourseForm({ ...courseForm, dept: e.target.value })} style={{ width: '100%' }}>
                        {departmentOptions.map(code => (
                          <option key={code} value={code}>{code}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                </>
              )}

              {activeTab === 'batches' && (
                <>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.85rem', marginBottom: '6px' }}>Batch Identifier</label>
                    <input required type="text" className="input-field" placeholder="e.g. Batch 2024 - 2025" value={batchForm.name} onChange={e => setBatchForm({ ...batchForm, name: e.target.value })} style={{ width: '100%' }} />
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.85rem', marginBottom: '6px' }}>Department</label>
                      <select className="input-field" value={batchForm.dept} onChange={e => setBatchForm({ ...batchForm, dept: e.target.value })} style={{ width: '100%' }}>
                        {departmentOptions.map(code => (
                          <option key={code} value={code}>{code}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.85rem', marginBottom: '6px' }}>Current Semester</label>
                      <select className="input-field" value={batchForm.semester} onChange={e => setBatchForm({ ...batchForm, semester: e.target.value })} style={{ width: '100%' }}>
                        <option>1st Semester</option>
                        <option>2nd Semester</option>
                        <option>3rd Semester</option>
                        <option>4th Semester</option>
                        <option>5th Semester</option>
                        <option>6th Semester</option>
                        <option>7th Semester</option>
                        <option>8th Semester</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.85rem', marginBottom: '6px' }}>Sections (comma-separated)</label>
                    <input required type="text" className="input-field" placeholder="e.g. A, B, C, D" value={batchForm.sections} onChange={e => setBatchForm({ ...batchForm, sections: e.target.value })} style={{ width: '100%' }} />
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '4px', display: 'block' }}>
                      Enter as many sections as needed separated by commas (e.g. A, B, C, D, E)
                    </span>
                  </div>
                </>
              )}

              {activeTab === 'allocation' && (
                <>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.85rem', marginBottom: '6px' }}>Select Course</label>
                    <select 
                      className="input-field" 
                      value={allocForm.courseCode} 
                      onChange={e => {
                        const sel = courses.find(c => c.code === e.target.value);
                        setAllocForm({ ...allocForm, courseCode: e.target.value, courseName: sel ? sel.title : e.target.value });
                      }}
                      style={{ width: '100%' }}
                    >
                      {courses.map(c => (
                        <option key={c.id} value={c.code}>{c.code}: {c.title}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.85rem', marginBottom: '6px' }}>Assign Faculty Instructor</label>
                    <select 
                      className="input-field" 
                      value={allocForm.teacher} 
                      onChange={e => setAllocForm({ ...allocForm, teacher: e.target.value })}
                      style={{ width: '100%' }}
                    >
                      {faculty.map(f => {
                        const trimmedName = (f.name || '').trim();
                        return (
                          <option key={f.id} value={trimmedName}>
                            {trimmedName} ({f.dept || f.department || 'Faculty'})
                          </option>
                        );
                      })}
                    </select>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.85rem', marginBottom: '6px' }}>Target Batch</label>
                      <select 
                        className="input-field" 
                        value={allocForm.batch} 
                        onChange={e => setAllocForm({ ...allocForm, batch: e.target.value })}
                        style={{ width: '100%' }}
                      >
                        {batches.map(b => (
                          <option key={b.id} value={b.name}>{b.name}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.85rem', marginBottom: '6px' }}>Section</label>
                      <input 
                        type="text" 
                        className="input-field" 
                        placeholder="e.g. Sec A, Sec B"
                        value={allocForm.section} 
                        onChange={e => setAllocForm({ ...allocForm, section: e.target.value })} 
                        style={{ width: '100%' }} 
                      />
                    </div>
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.85rem', marginBottom: '6px' }}>Weekly Days</label>
                    <input 
                      type="text" 
                      className="input-field" 
                      placeholder="e.g. Sun, Tue or Mon, Wed, Fri"
                      value={allocForm.weeklyDays || ''} 
                      onChange={e => setAllocForm({ ...allocForm, weeklyDays: e.target.value })} 
                      style={{ width: '100%' }}
                      list="add-alloc-weekly-days-presets"
                    />
                    <datalist id="add-alloc-weekly-days-presets">
                      <option value="Sun, Tue" />
                      <option value="Mon, Wed" />
                      <option value="Sun, Tue, Thu" />
                      <option value="Mon, Wed, Fri" />
                      <option value="Sat, Thu" />
                      <option value="Sat, Mon, Wed" />
                      <option value="Friday, Saturday" />
                    </datalist>
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '4px', display: 'block' }}>
                      Assign weekly lecture days (e.g. Sun, Tue or Mon, Wed, Fri)
                    </span>
                  </div>
                </>
              )}

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '12px' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setIsAddModalOpen(false)} disabled={isSubmittingItem}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={isSubmittingItem}>{isSubmittingItem ? 'Saving...' : 'Save Details'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
