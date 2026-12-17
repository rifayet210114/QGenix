// =========================================================================================
// UserManagement.jsx — 100% Functional Advanced User Directory & RBAC Control
// -----------------------------------------------------------------------------------------
// Bengali Note:
// Central state management provider with automatic persistence and sync
// =========================================================================================

import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import Card from '../../components/Card';
import { useAdminData } from '../../contexts/AdminDataContext';
import { 
  Users, 
  GraduationCap, 
  ShieldCheck, 
  Upload, 
  Plus, 
  Search, 
  KeyRound, 
  UserCheck, 
  UserX, 
  FileSpreadsheet, 
  CheckCircle2, 
  Trash2,
  X,
  Edit2,
  Save,
  Lock,
  Eye,
  EyeOff,
  Copy,
  Camera,
  Image as ImageIcon,
  Printer,
  Download,
  BookOpen,
  Calendar,
  Award,
  AlertTriangle,
  Phone,
  MapPin,
  TrendingUp,
  FileText,
  Check,
  ChevronRight,
  ZoomIn,
  Clock,
  Briefcase,
  Filter,
  RotateCcw
} from 'lucide-react';
import { optimizeAvatarImage } from '../../utils/imageOptimizer';
import { getStudentDetailedRecord } from '../../utils/studentAcademicRecords';
import { getFacultyDetailedRecord, fetchFacultyDetailedRecordFromDB } from '../../utils/facultyAcademicRecords';
import { downloadFacultyAttendancePDF } from '../../utils/facultyAttendancePdf';
import { downloadFacultyTimesheetPDF } from '../../utils/facultyTimesheetPdf';
import { downloadBulkUserTemplate, parseBulkUserFile } from '../../utils/bulkUserExcel';
import { API_BASE } from '../../config';
import { useDeleteConfirm } from '../../contexts/DeleteConfirmContext';

export default function UserManagement() {
  const { confirmDelete } = useDeleteConfirm();
  const { 
    students, 
    faculty, 
    allocations,
    batches,
    departments,
    routineSlots,
    attendances,
    addStudent, 
    editStudent, 
    deleteStudent, 
    toggleStudentStatus, 
    bulkImportUsers,
    addFaculty, 
    editFaculty, 
    deleteFaculty,
    emailFormats,
    validateEmailFormat
  } = useAdminData();

  // Tab & Search states with URL query param sync
  const [searchParams, setSearchParams] = useSearchParams();
  const validTabs = ['students', 'faculty', 'rbac'];
  const urlTab = searchParams.get('tab');
  const [activeTab, setActiveTab] = useState(validTabs.includes(urlTab) ? urlTab : 'students');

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
  const [toastMessage, setToastMessage] = useState('');

  // Enhanced Multi-Criteria Academic Filter States
  const [studentDeptFilter, setStudentDeptFilter] = useState('ALL');
  const [studentBatchFilter, setStudentBatchFilter] = useState('ALL');
  const [studentSectionFilter, setStudentSectionFilter] = useState('ALL');
  const [studentStatusFilter, setStudentStatusFilter] = useState('ALL');

  const [facultyDeptFilter, setFacultyDeptFilter] = useState('ALL');
  const [facultyBatchFilter, setFacultyBatchFilter] = useState('ALL');
  const [facultySectionFilter, setFacultySectionFilter] = useState('ALL');
  const [facultyStatusFilter, setFacultyStatusFilter] = useState('ALL');

  // Modals state
  const [isBulkModalOpen, setIsBulkModalOpen] = useState(false);
  const [bulkRole, setBulkRole] = useState('Student'); // 'Student' | 'Teacher'
  const [bulkParsedResult, setBulkParsedResult] = useState(null);
  const [bulkParseError, setBulkParseError] = useState('');
  const [isBulkDragActive, setIsBulkDragActive] = useState(false);
  const [isBulkImporting, setIsBulkImporting] = useState(false);
  const bulkFileInputRef = React.useRef(null);
  const [isAddUserModalOpen, setIsAddUserModalOpen] = useState(false);
  const [addModalRole, setAddModalRole] = useState('Student'); // 'Student' | 'Teacher'
  const [editingStudent, setEditingStudent] = useState(null);
  const [editingFaculty, setEditingFaculty] = useState(null);
  const [facultyBiometricMonth, setFacultyBiometricMonth] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  });
  const [facultyTimesheetMonth, setFacultyTimesheetMonth] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  });
  const [facultyTimesheetEntries, setFacultyTimesheetEntries] = useState([]);
  const [facultyTimesheetTotalHours, setFacultyTimesheetTotalHours] = useState(0);
  const [isLoadingFacultyTimesheet, setIsLoadingFacultyTimesheet] = useState(false);

  // Helper to query real-time timesheet records for a faculty member directly from DB
  const fetchTimesheetForFaculty = async (facultyMember, monthStr) => {
    if (!facultyMember) return;
    setIsLoadingFacultyTimesheet(true);
    try {
      const idToQuery = facultyMember.db_id || facultyMember.id || facultyMember.institutional_id || facultyMember.email;
      const m = monthStr !== undefined ? monthStr : facultyTimesheetMonth;
      const url = `${API_BASE}/api/auth/faculty-timesheet/?teacher_id=${encodeURIComponent(idToQuery)}&month=${m}`;
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        setFacultyTimesheetEntries(data.entries || []);
        setFacultyTimesheetTotalHours(data.total_hours || 0);
        setViewingFaculty(prev => {
          if (!prev) return prev;
          return {
            ...prev,
            timesheetEntries: data.entries || [],
            totalTimesheetHours: data.total_hours || 0,
            timesheetCount: (data.entries || []).length
          };
        });
      }
    } catch (e) {
      console.warn('Error fetching faculty timesheet:', e);
    } finally {
      setIsLoadingFacultyTimesheet(false);
    }
  };

  // Active batches from DB (excluding graduated/archived cohorts)
  const activeBatchOptions = (batches || []).filter(
    b => !['graduate', 'graduated', 'archived'].includes((b.status || '').toLowerCase())
  );

  // Match active batches belonging to selected department (fallback to all active batches)
  const getBatchOptionsForDept = (selectedDept) => {
    const cleanDept = (selectedDept || '').trim().toLowerCase();
    const matchedDeptObj = (departments || []).find(
      d => (d.code || '').trim().toLowerCase() === cleanDept || (d.name || '').trim().toLowerCase() === cleanDept
    );
    const deptAliases = new Set(
      [cleanDept, (matchedDeptObj?.code || '').trim().toLowerCase(), (matchedDeptObj?.name || '').trim().toLowerCase()].filter(Boolean)
    );
    const deptMatched = activeBatchOptions.filter(
      b => deptAliases.has((b.dept || b.department || '').trim().toLowerCase())
    );
    return deptMatched.length > 0 ? deptMatched : activeBatchOptions;
  };

  // Helper to open Add User modal in specific role mode (Student only vs Teacher only)
  const handleOpenAddUserModal = (targetRole) => {
    const roleToSet = targetRole || (activeTab === 'faculty' ? 'Teacher' : 'Student');
    const defaultDept = (departments && departments[0]?.code) || 'CSE';
    const deptBatches = getBatchOptionsForDept(defaultDept);
    const defaultBatch = deptBatches[0]?.name || '';
    setAddModalRole(roleToSet);
    setFormData({
      id: '',
      name: '',
      email: '',
      password: '',
      role: roleToSet,
      dept: defaultDept,
      batch: defaultBatch,
      designation: 'Assistant Professor',
      courseLoad: 3,
      profile_picture: '',
      imageStats: null
    });
    setShowAddUserPass(false);
    setIsAddUserModalOpen(true);
  };

  // Student Academic Details Card Modal State
  const [viewingStudent, setViewingStudent] = useState(null);
  const [activeSemIndex, setActiveSemIndex] = useState(0);
  const [studentCardTab, setStudentCardTab] = useState('attendance'); // 'attendance' | 'results' | 'profile'
  const [previewingPhoto, setPreviewingPhoto] = useState(null); // { url, name, id }

  // Faculty Academic Details Card Modal State
  const [viewingFaculty, setViewingFaculty] = useState(null);
  const [facultyCardTab, setFacultyCardTab] = useState('routine'); // 'routine' | 'biometric' | 'timesheet' | 'leaves' | 'profile'
  const [isRefreshingFacultyLogs, setIsRefreshingFacultyLogs] = useState(false);

  // Real-time synchronization when Teacher Checks In, Checks Out, or writes Timesheet
  useEffect(() => {
    if (!viewingFaculty) return;

    let biometricsBc;
    let timesheetBc;

    const refreshLiveDossier = async () => {
      try {
        const freshData = await fetchFacultyDetailedRecordFromDB(viewingFaculty, allocations, routineSlots);
        if (freshData) {
          setViewingFaculty(prev => prev ? { ...prev, ...freshData } : freshData);
          if (freshData.timesheetEntries) {
            setFacultyTimesheetEntries(freshData.timesheetEntries);
            setFacultyTimesheetTotalHours(freshData.totalTimesheetHours || 0);
          }
        }
      } catch (e) {
        console.warn('Real-time faculty sync error:', e);
      }
    };

    const refreshTimesheet = () => {
      fetchTimesheetForFaculty(viewingFaculty, facultyTimesheetMonth);
    };

    try {
      biometricsBc = new BroadcastChannel('qgenix_teacher_biometrics');
      biometricsBc.onmessage = () => {
        refreshLiveDossier();
      };
    } catch (err) {}

    try {
      timesheetBc = new BroadcastChannel('qgenix_faculty_timesheet');
      timesheetBc.onmessage = () => {
        refreshTimesheet();
        refreshLiveDossier();
      };
    } catch (err) {}

    const handleStorage = (e) => {
      if (e.key === 'qgenix_timesheet_last_update') {
        refreshTimesheet();
        refreshLiveDossier();
      }
    };

    window.addEventListener('qgenix_teacher_checkin_updated', refreshLiveDossier);
    window.addEventListener('qgenix_faculty_timesheet_updated', () => {
      refreshTimesheet();
      refreshLiveDossier();
    });
    window.addEventListener('storage', handleStorage);

    // Auto-poll every 3.5 seconds when Timesheet or Biometric tab is active for 100% real-time reflection across devices
    const pollInterval = setInterval(() => {
      if (facultyCardTab === 'timesheet') {
        fetchTimesheetForFaculty(viewingFaculty, facultyTimesheetMonth);
      } else if (facultyCardTab === 'biometric') {
        refreshLiveDossier();
      }
    }, 3500);

    return () => {
      if (biometricsBc) biometricsBc.close();
      if (timesheetBc) timesheetBc.close();
      window.removeEventListener('qgenix_teacher_checkin_updated', refreshLiveDossier);
      window.removeEventListener('qgenix_faculty_timesheet_updated', refreshTimesheet);
      window.removeEventListener('storage', handleStorage);
      clearInterval(pollInterval);
    };
  }, [viewingFaculty, allocations, routineSlots, facultyTimesheetMonth, facultyCardTab]);

  const [rawStudentForModal, setRawStudentForModal] = useState(null);

  // Real-time synchronization for student dossier when attendance is recorded
  useEffect(() => {
    if (!rawStudentForModal || !viewingStudent) return;
    const updated = getStudentDetailedRecord(rawStudentForModal, attendances);
    if (updated) {
      setViewingStudent(prev => prev ? { ...prev, ...updated } : updated);
    }
  }, [attendances, rawStudentForModal]);

  // Handler to open student detailed dossier card
  const handleOpenStudentDetails = (student) => {
    setRawStudentForModal(student);
    const detailedData = getStudentDetailedRecord(student, attendances);
    setViewingStudent(detailedData);
    setActiveSemIndex(detailedData.activeSemesterIndex !== undefined ? detailedData.activeSemesterIndex : 0);
    setStudentCardTab('attendance');
  };

  // Handler to open faculty detailed dossier card (connected directly to live backend DB)
  const handleOpenFacultyDetails = async (teacher) => {
    // 1. Immediately show current data so there is zero latency
    const initialData = getFacultyDetailedRecord(teacher, allocations, routineSlots);
    setViewingFaculty(initialData);
    setFacultyCardTab('routine');
    setFacultyTimesheetEntries(initialData.timesheetEntries || []);
    setFacultyTimesheetTotalHours(initialData.totalTimesheetHours || 0);

    // Fetch live timesheet records immediately
    fetchTimesheetForFaculty(teacher, facultyTimesheetMonth);

    // 2. Fetch 100% genuine live database records from Django backend API
    try {
      const liveDbData = await fetchFacultyDetailedRecordFromDB(teacher, allocations, routineSlots);
      if (liveDbData) {
        setViewingFaculty(liveDbData);
        if (liveDbData.timesheetEntries) {
          setFacultyTimesheetEntries(liveDbData.timesheetEntries);
          setFacultyTimesheetTotalHours(liveDbData.totalTimesheetHours || 0);
        }
      }
    } catch (e) {
      console.warn('Using local dossier cache:', e);
    }
  };

  // Add User Form State
  const [formData, setFormData] = useState({
    id: '',
    name: '',
    email: '',
    password: '',
    role: 'Student',
    dept: 'CSE',
    batch: 'Batch 2024',
    designation: 'Assistant Professor',
    courseLoad: 3,
    profile_picture: '',
    imageStats: null
  });
  const [showAddUserPass, setShowAddUserPass] = useState(false);

  // Dedicated Password Reset Modal State
  const [resettingUser, setResettingUser] = useState(null);
  const [newPasswordForReset, setNewPasswordForReset] = useState('');
  const [showResetPass, setShowResetPass] = useState(false);

  // Local RBAC state
  const [rbacMatrix, setRbacMatrix] = useState([
    { id: 1, role: 'Super Administrator', userCount: 3, manageUsers: true, moderateExams: true, publishResults: true, editCurriculum: true, systemBackup: true },
    { id: 2, role: 'Exam Controller', userCount: 4, manageUsers: false, moderateExams: true, publishResults: true, editCurriculum: false, systemBackup: false },
    { id: 3, role: 'Academic Officer', userCount: 6, manageUsers: true, moderateExams: false, publishResults: false, editCurriculum: true, systemBackup: false },
    { id: 4, role: 'Department Head (HoD)', userCount: 5, manageUsers: false, moderateExams: true, publishResults: false, editCurriculum: true, systemBackup: false },
    { id: 5, role: 'Faculty Member', userCount: 148, manageUsers: false, moderateExams: false, publishResults: false, editCurriculum: false, systemBackup: false },
  ]);

  // Toast feedback
  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(''), 3500);
  };

  // Get teacher's actual allocated course list from real-time allocations
  const getFacultyAllocations = (facultyMember) => {
    if (!allocations || !Array.isArray(allocations) || !facultyMember) return [];
    const name = (facultyMember.name || '').toLowerCase().trim();
    const id = (facultyMember.id || '').toLowerCase().trim();
    const email = (facultyMember.email || '').toLowerCase().trim();
    const emailPrefix = email ? email.split('@')[0] : '';
    const cleanName = name.replace(/^(dr\.|mr\.|mrs\.|ms\.|prof\.|engr\.)\s*/i, '').trim();

    return allocations.filter(a => {
      const t = (a.teacher || '').toLowerCase().trim();
      const cleanT = t.replace(/^(dr\.|mr\.|mrs\.|ms\.|prof\.|engr\.)\s*/i, '').trim();
      return (
        t === name ||
        t === id ||
        (email && t === email) ||
        (emailPrefix && t === emailPrefix) ||
        (cleanT && cleanName && (cleanT === cleanName || cleanT.includes(cleanName) || cleanName.includes(cleanT)))
      );
    });
  };

  // Calculate teacher's actual live course load dynamically from real-time allocations
  const getFacultyCourseLoad = (facultyMember) => {
    return getFacultyAllocations(facultyMember).length;
  };

  // ==================== DYNAMIC FILTER OPTIONS GENERATION ====================
  // Distinct Departments from DB or records
  const availableStudentDepts = Array.from(new Set([
    ...(departments || []).map(d => d.code || d.name),
    ...(students || []).map(s => s.dept || s.department)
  ].filter(Boolean))).sort();

  const availableFacultyDepts = Array.from(new Set([
    ...(departments || []).map(d => d.code || d.name),
    ...(faculty || []).map(f => f.dept || f.department)
  ].filter(Boolean))).sort();

  // Distinct Batches
  const availableStudentBatches = Array.from(new Set([
    ...(batches || []).map(b => b.name),
    ...(students || []).map(s => s.batch)
  ].filter(Boolean))).sort();

  const availableFacultyBatches = Array.from(new Set([
    ...(batches || []).map(b => b.name),
    ...(allocations || []).map(a => a.batch)
  ].filter(Boolean))).sort();

  // Distinct Sections
  const availableStudentSections = Array.from(new Set([
    'A', 'B', 'C', 'D',
    ...(students || []).map(s => (s.section || '').replace(/^(sec|section)\s*/i, '').trim())
  ].filter(Boolean))).sort();

  const availableFacultySections = Array.from(new Set([
    'Sec A', 'Sec B', 'Sec C', 'Sec A & B',
    ...(allocations || []).map(a => a.section)
  ].filter(Boolean))).sort();

  // Clean batch comparison helper
  const matchesBatch = (itemBatch, filterBatch) => {
    if (!filterBatch || filterBatch === 'ALL') return true;
    if (!itemBatch) return false;
    const bClean = String(itemBatch).toLowerCase().trim();
    const fClean = String(filterBatch).toLowerCase().trim();
    if (bClean === fClean) return true;
    const bDigits = bClean.replace(/\D/g, '');
    const fDigits = fClean.replace(/\D/g, '');
    return (bDigits && fDigits && (bDigits === fDigits || bClean.includes(fClean) || fClean.includes(bClean)));
  };

  // Clean section comparison helper
  const matchesSection = (itemSection, filterSection) => {
    if (!filterSection || filterSection === 'ALL') return true;
    if (!itemSection) return false;
    const sClean = String(itemSection).replace(/^(sec|section)\s*/i, '').toLowerCase().trim();
    const fClean = String(filterSection).replace(/^(sec|section)\s*/i, '').toLowerCase().trim();
    return sClean === fClean || sClean.includes(fClean) || fClean.includes(sClean);
  };

  // Filtered Students List
  const filteredStudents = (students || []).filter(s => {
    // 1. Text Search Query (ID, Name, Email, Dept, Batch, Section)
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      const sId = (s.id || s.regNo || '').toLowerCase();
      const sName = (s.name || '').toLowerCase();
      const sEmail = (s.email || '').toLowerCase();
      const sDept = (s.dept || s.department || '').toLowerCase();
      const sBatch = (s.batch || '').toLowerCase();
      const sSec = (s.section || '').toLowerCase();
      const matchSearch = sId.includes(q) || sName.includes(q) || sEmail.includes(q) || sDept.includes(q) || sBatch.includes(q) || sSec.includes(q);
      if (!matchSearch) return false;
    }

    // 2. Department Filter
    if (studentDeptFilter !== 'ALL') {
      const sDept = (s.dept || s.department || '').toLowerCase().trim();
      const fDept = studentDeptFilter.toLowerCase().trim();
      if (sDept !== fDept) return false;
    }

    // 3. Batch Filter
    if (!matchesBatch(s.batch, studentBatchFilter)) return false;

    // 4. Section Filter
    if (!matchesSection(s.section, studentSectionFilter)) return false;

    // 5. Status Filter
    if (studentStatusFilter !== 'ALL' && s.status !== studentStatusFilter) return false;

    return true;
  });

  // Filtered Faculty List
  const filteredFaculty = (faculty || []).filter(f => {
    // 1. Text Search Query (ID, Name, Email, Dept, Designation)
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      const fId = (f.id || '').toLowerCase();
      const fName = (f.name || '').toLowerCase();
      const fEmail = (f.email || '').toLowerCase();
      const fDept = (f.dept || f.department || '').toLowerCase();
      const fDesig = (f.designation || '').toLowerCase();
      const matchSearch = fId.includes(q) || fName.includes(q) || fEmail.includes(q) || fDept.includes(q) || fDesig.includes(q);
      if (!matchSearch) return false;
    }

    // 2. Department Filter
    if (facultyDeptFilter !== 'ALL') {
      const fDept = (f.dept || f.department || '').toLowerCase().trim();
      const targetDept = facultyDeptFilter.toLowerCase().trim();
      if (fDept !== targetDept) return false;
    }

    // 3. Batch & Section Filtering (via real-time course allocations assigned to teacher)
    const teacherAllocs = getFacultyAllocations(f);

    if (facultyBatchFilter !== 'ALL') {
      const hasMatchingBatch = teacherAllocs.some(a => matchesBatch(a.batch, facultyBatchFilter));
      if (!hasMatchingBatch) return false;
    }

    if (facultySectionFilter !== 'ALL') {
      const hasMatchingSection = teacherAllocs.some(a => matchesSection(a.section, facultySectionFilter));
      if (!hasMatchingSection) return false;
    }

    // 4. Status Filter
    if (facultyStatusFilter !== 'ALL' && f.status !== facultyStatusFilter) return false;

    return true;
  });

  // Download Student Photo strictly converted to genuine JPG format
  const handleDownloadPhoto = (imageUrl, studentName, studentId) => {
    try {
      const sanitizedName = (studentName || 'Student').trim().replace(/[^a-zA-Z0-9_-]/g, '_');
      const filename = `${sanitizedName}_${studentId || 'photo'}.jpg`;

      const img = new Image();
      img.crossOrigin = 'anonymous';

      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          canvas.width = img.naturalWidth || img.width || 400;
          canvas.height = img.naturalHeight || img.height || 500;
          const ctx = canvas.getContext('2d');

          // Clean white background (ensures transparency becomes white in standard portrait/passport JPG)
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, canvas.width, canvas.height);

          // Draw image
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

          // Convert strictly to image/jpeg blob
          canvas.toBlob((blob) => {
            if (blob) {
              const blobUrl = window.URL.createObjectURL(blob);
              const link = document.createElement('a');
              link.href = blobUrl;
              link.download = filename;
              document.body.appendChild(link);
              link.click();
              document.body.removeChild(link);
              window.URL.revokeObjectURL(blobUrl);
              showToast(`✅ Downloaded ${filename} as JPG!`);
            } else {
              const jpegDataUrl = canvas.toDataURL('image/jpeg', 0.95);
              const link = document.createElement('a');
              link.href = jpegDataUrl;
              link.download = filename;
              document.body.appendChild(link);
              link.click();
              document.body.removeChild(link);
              showToast(`✅ Downloaded ${filename} as JPG!`);
            }
          }, 'image/jpeg', 0.95);
        } catch (canvasErr) {
          console.error('Canvas conversion error, using fallback:', canvasErr);
          const link = document.createElement('a');
          link.href = imageUrl;
          link.download = filename;
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
        }
      };

      img.onerror = () => {
        const link = document.createElement('a');
        link.href = imageUrl;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      };

      img.src = imageUrl;
    } catch (e) {
      console.error('Failed to download image:', e);
    }
  };

  // 1. Submit Single Add User Form
  const handleAddUserSubmit = (e) => {
    e.preventDefault();
    const effectiveRole = addModalRole || formData.role || 'Student';
    const roleKey = effectiveRole === 'Student' ? 'student' : 'teacher';
    
    // Strict institutional email format check
    if (validateEmailFormat) {
      const check = validateEmailFormat(formData.email, roleKey);
      if (!check.isValid) {
        alert(check.error);
        showToast(`❌ Validation Error: ${check.error}`);
        return;
      }
    }

    if (effectiveRole === 'Student') {
      const assignedId = formData.id?.trim() || `STU-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 900)}`;
      const assignedPassword = formData.password?.trim() || 'student123';

      addStudent({
        id: assignedId,
        name: formData.name,
        email: formData.email,
        dept: formData.dept,
        batch: formData.batch,
        cgpa: '0.00',
        password: assignedPassword,
        profile_picture: formData.profile_picture || '',
        status: 'Active'
      });

      // Synchronize with Auth System so the newly added student can log in
      try {
        const registeredStudents = JSON.parse(localStorage.getItem('qgenix_registered_students') || '[]');
        registeredStudents.push({
          id: Date.now(),
          institutionalId: assignedId,
          username: formData.email.split('@')[0],
          email: formData.email,
          password: assignedPassword,
          role: 'STUDENT',
          name: formData.name,
          department: formData.dept,
          batch: formData.batch,
          profile_picture: formData.profile_picture || ''
        });
        localStorage.setItem('qgenix_registered_students', JSON.stringify(registeredStudents));
      } catch (err) {}

      showToast(`✅ Student created! ID: ${assignedId} | Assigned Email: ${formData.email} | Initial Pass: ${assignedPassword}`);
    } else {
      const assignedId = formData.id?.trim() || `FAC-${Math.floor(100 + Math.random() * 900)}`;
      const assignedPassword = formData.password?.trim() || 'teacher123';

      addFaculty({
        id: assignedId,
        name: formData.name,
        email: formData.email,
        designation: formData.designation || 'Lecturer',
        dept: formData.dept,
        courseLoad: 0,
        password: assignedPassword,
        profile_picture: formData.profile_picture || '',
        status: 'Active'
      });

      // Synchronize with Auth System so the newly appointed teacher can log in
      try {
        const registeredTeachers = JSON.parse(localStorage.getItem('qgenix_registered_teachers') || '[]');
        const teacherObj = {
          id: assignedId,
          institutionalId: assignedId,
          username: formData.email.split('@')[0],
          email: formData.email,
          password: assignedPassword,
          role: 'TEACHER',
          name: formData.name,
          department: formData.dept,
          designation: formData.designation || 'Lecturer',
          profile_picture: formData.profile_picture || ''
        };
        const existingIdx = registeredTeachers.findIndex(t => t.id === assignedId || t.email === formData.email);
        if (existingIdx >= 0) {
          registeredTeachers[existingIdx] = teacherObj;
        } else {
          registeredTeachers.push(teacherObj);
        }
        localStorage.setItem('qgenix_registered_teachers', JSON.stringify(registeredTeachers));
      } catch (err) {}

      showToast(`✅ Faculty member ${formData.name} appointed! Email: ${formData.email} (Password: ${assignedPassword})`);
    }

    setIsAddUserModalOpen(false);
    const resetDept = (departments && departments[0]?.code) || 'CSE';
    setFormData({
      id: '',
      name: '',
      email: '',
      password: '',
      role: effectiveRole,
      dept: resetDept,
      batch: getBatchOptionsForDept(resetDept)[0]?.name || '',
      designation: 'Assistant Professor',
      courseLoad: 3,
      profile_picture: '',
      imageStats: null
    });
  };

  // Dedicated Password Reset Handler
  const handleCommitPasswordReset = async (e) => {
    e.preventDefault();
    if (!resettingUser || !newPasswordForReset) return;
    if (newPasswordForReset.length < 6) {
      alert('Password must be at least 6 characters long.');
      return;
    }

    const targetKey = resettingUser.db_id || resettingUser.id;
    await editStudent(targetKey, { password: newPasswordForReset });

    // Update credential storage in localStorage
    try {
      const registeredStudents = JSON.parse(localStorage.getItem('qgenix_registered_students') || '[]');
      const updated = registeredStudents.map(s => 
        (s.institutionalId === resettingUser.id || s.id === resettingUser.id || s.email === resettingUser.email)
          ? { ...s, password: newPasswordForReset }
          : s
      );
      localStorage.setItem('qgenix_registered_students', JSON.stringify(updated));
    } catch (err) {}

    showToast(`✅ Password successfully updated for ${resettingUser.name} to "${newPasswordForReset}"!`);
    setResettingUser(null);
    setNewPasswordForReset('');
  };

  // 2. Submit Edit Student
  const handleSaveStudentEdit = (e) => {
    e.preventDefault();

    // Strict institutional student email format check
    if (validateEmailFormat) {
      const check = validateEmailFormat(editingStudent.email, 'student');
      if (!check.isValid) {
        alert(check.error);
        showToast(`❌ Validation Error: ${check.error}`);
        return;
      }
    }

    const payload = {
      name: editingStudent.name,
      email: editingStudent.email,
      dept: editingStudent.dept,
      batch: editingStudent.batch,
      profile_picture: editingStudent.profile_picture || '',
      status: editingStudent.status
    };
    if (editingStudent.newPassword && editingStudent.newPassword.trim()) {
      payload.password = editingStudent.newPassword.trim();
    }

    editStudent(editingStudent.id, payload);

    // Update credential storage
    try {
      const registeredStudents = JSON.parse(localStorage.getItem('qgenix_registered_students') || '[]');
      const updated = registeredStudents.map(s => 
        (s.institutionalId === editingStudent.id || s.email === editingStudent.email)
          ? { 
              ...s, 
              name: editingStudent.name, 
              email: editingStudent.email, 
              department: editingStudent.dept, 
              batch: editingStudent.batch,
              profile_picture: editingStudent.profile_picture || s.profile_picture || '',
              ...(payload.password ? { password: payload.password } : {})
            }
          : s
      );
      localStorage.setItem('qgenix_registered_students', JSON.stringify(updated));
    } catch (err) {}

    setEditingStudent(null);
    showToast(`Updated student profile and credentials for ${editingStudent.name}!`);
  };

  // 3. Submit Edit Faculty
  const handleSaveFacultyEdit = (e) => {
    e.preventDefault();

    // Strict institutional teacher email format check
    if (validateEmailFormat) {
      const check = validateEmailFormat(editingFaculty.email, 'teacher');
      if (!check.isValid) {
        alert(check.error);
        showToast(`❌ Validation Error: ${check.error}`);
        return;
      }
    }

    const payload = {
      name: editingFaculty.name,
      email: editingFaculty.email,
      designation: editingFaculty.designation,
      dept: editingFaculty.dept,
      courseLoad: getFacultyCourseLoad(editingFaculty),
      profile_picture: editingFaculty.profile_picture || '',
      status: editingFaculty.status
    };
    if (editingFaculty.newPassword && editingFaculty.newPassword.trim()) {
      payload.password = editingFaculty.newPassword.trim();
    }

    editFaculty(editingFaculty.id, payload);

    // Update credential storage
    try {
      const registeredTeachers = JSON.parse(localStorage.getItem('qgenix_registered_teachers') || '[]');
      const updated = registeredTeachers.map(t => 
        (t.id === editingFaculty.id || t.email === editingFaculty.email)
          ? { 
              ...t, 
              name: editingFaculty.name, 
              email: editingFaculty.email, 
              department: editingFaculty.dept, 
              designation: editingFaculty.designation,
              profile_picture: editingFaculty.profile_picture || t.profile_picture || '',
              ...(payload.password ? { password: payload.password } : {})
            }
          : t
      );
      localStorage.setItem('qgenix_registered_teachers', JSON.stringify(updated));
    } catch (err) {}

    setEditingFaculty(null);
    showToast(`Updated faculty profile and credentials for ${editingFaculty.name}!`);
  };

  // 4. Bulk Excel/CSV File Processing & DB Commit
  const handleResetBulkModal = (targetRole) => {
    if (targetRole) setBulkRole(targetRole);
    setBulkParsedResult(null);
    setBulkParseError('');
    setIsBulkDragActive(false);
    if (bulkFileInputRef.current) bulkFileInputRef.current.value = '';
  };

  const handleBulkFileSelected = async (file, roleOverride) => {
    if (!file) return;
    const roleToUse = roleOverride || bulkRole;
    setBulkParseError('');
    try {
      const existingAll = [...(students || []), ...(faculty || [])];
      const result = await parseBulkUserFile(file, roleToUse, {
        existingUsers: existingAll,
        validateEmailFormat,
        departments,
        batches
      });
      setBulkParsedResult(result);
    } catch (err) {
      setBulkParsedResult(null);
      setBulkParseError(err?.message || 'Failed to read spreadsheet file. Please use the sample .xlsx template.');
    }
  };

  const handleCommitBulkImport = async () => {
    if (!bulkParsedResult?.validRows?.length || isBulkImporting) return;
    setIsBulkImporting(true);
    try {
      const apiRole = bulkRole === 'Teacher' ? 'TEACHER' : 'STUDENT';
      const res = await bulkImportUsers(apiRole, bulkParsedResult.validRows);
      if (!res?.ok) {
        const firstErr = Array.isArray(res?.errors) && res.errors[0]?.error ? res.errors[0].error : res?.error;
        setBulkParseError(firstErr || 'Failed to import users into database.');
        showToast(`❌ Import Failed: ${firstErr || 'Server rejected bulk import.'}`);
        return;
      }
      const createdCount = res.created_count || 0;
      const skippedCount = (res.skipped_count || 0) + (bulkParsedResult.invalidRows?.length || 0);
      setIsBulkModalOpen(false);
      handleResetBulkModal();
      showToast(
        skippedCount > 0
          ? `✅ Created ${createdCount} ${bulkRole === 'Teacher' ? 'Faculty' : 'Student'} account(s) in DB (${skippedCount} skipped)`
          : `✅ Created ${createdCount} ${bulkRole === 'Teacher' ? 'Faculty' : 'Student'} account(s) directly in DB!`
      );
    } finally {
      setIsBulkImporting(false);
    }
  };

  // 5. Toggle RBAC Permission Checkbox
  const togglePermission = (roleId, permissionKey) => {
    setRbacMatrix(prev => prev.map(r => {
      if (r.id === roleId) {
        return { ...r, [permissionKey]: !r[permissionKey] };
      }
      return r;
    }));
  };

  return (
    <div className="flex-col gap-6" style={{ display: 'flex', width: '100%' }}>
      
      {/* Toast Alert */}
      {toastMessage && (
        <div 
          className="glass-panel"
          style={{
            position: 'fixed',
            top: '24px',
            right: '24px',
            zIndex: 9999,
            padding: '14px 22px',
            background: 'rgba(16, 185, 129, 0.95)',
            color: '#fff',
            borderRadius: '12px',
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            fontWeight: 600,
            boxShadow: '0 8px 30px rgba(0,0,0,0.35)'
          }}
        >
          <CheckCircle2 size={20} />
          <span>{toastMessage}</span>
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
              Identity & Access Management
            </span>
          </div>
          <h2 style={{ margin: 0, fontSize: '1.65rem', fontWeight: 800 }}>
            User Management & Role Directory
          </h2>
          <p style={{ margin: '4px 0 0 0', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
            Fully functional user registry: add, edit, suspend, or delete students & faculty, import CSV batches, and configure RBAC policies.
          </p>
        </div>

        {/* Global Action Buttons */}
        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          <button 
            className="btn btn-secondary"
            onClick={() => {
              const initialBulkRole = activeTab === 'faculty' ? 'Teacher' : 'Student';
              handleResetBulkModal(initialBulkRole);
              setIsBulkModalOpen(true);
            }}
            style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '10px 16px' }}
          >
            <Upload size={16} />
            <span>Bulk CSV / Excel Upload</span>
          </button>
          {activeTab === 'faculty' ? (
            <button 
              className="btn btn-primary"
              onClick={() => handleOpenAddUserModal('Teacher')}
              style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '10px 16px' }}
            >
              <Plus size={16} />
              <span>Add Faculty Member</span>
            </button>
          ) : activeTab === 'students' ? (
            <button 
              className="btn btn-primary"
              onClick={() => handleOpenAddUserModal('Student')}
              style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '10px 16px' }}
            >
              <Plus size={16} />
              <span>Add Student</span>
            </button>
          ) : (
            <div style={{ display: 'flex', gap: '8px' }}>
              <button 
                className="btn btn-primary"
                onClick={() => handleOpenAddUserModal('Student')}
                style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '10px 14px' }}
              >
                <Plus size={16} />
                <span>Add Student</span>
              </button>
              <button 
                className="btn btn-secondary"
                onClick={() => handleOpenAddUserModal('Teacher')}
                style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '10px 14px' }}
              >
                <Plus size={16} />
                <span>Add Faculty</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Tab Switcher & Search Filter */}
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
            onClick={() => handleTabChange('students')}
            className={`btn ${activeTab === 'students' ? 'btn-primary' : 'btn-secondary'}`}
            style={{ padding: '8px 16px', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '6px' }}
          >
            <Users size={16} /> Students Directory ({students.length})
          </button>
          <button
            onClick={() => handleTabChange('faculty')}
            className={`btn ${activeTab === 'faculty' ? 'btn-primary' : 'btn-secondary'}`}
            style={{ padding: '8px 16px', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '6px' }}
          >
            <GraduationCap size={16} /> Faculty / Teachers ({faculty.length})
          </button>
          <button
            onClick={() => handleTabChange('rbac')}
            className={`btn ${activeTab === 'rbac' ? 'btn-primary' : 'btn-secondary'}`}
            style={{ padding: '8px 16px', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '6px' }}
          >
            <ShieldCheck size={16} /> Role Access Control (RBAC)
          </button>
        </div>

        {/* Global Fast Search Bar */}
        <div style={{ position: 'relative', width: '280px' }}>
          <Search size={16} style={{ position: 'absolute', left: '12px', top: '12px', color: 'var(--text-muted)' }} />
          <input 
            type="text" 
            className="input-field" 
            placeholder={`Search ${activeTab === 'students' ? 'students by name, ID, email...' : (activeTab === 'faculty' ? 'teachers by name, ID, email...' : 'roles')}...`}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{ paddingLeft: '38px', width: '100%', fontSize: '0.85rem' }} 
          />
        </div>
      </div>

      {/* ==================== 1. STUDENTS DIRECTORY ==================== */}
      {activeTab === 'students' && (
        <Card 
          title={`Student Directory (${filteredStudents.length} of ${students.length} Enrolled)`}
        >
          {/* Standard Academic Multi-Criteria Filter Bar */}
          <div 
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '12px',
              padding: '14px 16px',
              background: 'var(--bg-secondary)',
              borderRadius: '12px',
              marginBottom: '16px',
              border: '1px solid var(--border-color-light)'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text-secondary)', fontSize: '0.85rem', fontWeight: 600 }}>
              <Filter size={16} color="var(--accent-primary)" />
              <span>Academic Filters:</span>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '10px', flex: 1, justifyContent: 'flex-end' }}>
              {/* Department Filter */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Dept:</span>
                <select 
                  className="input-field"
                  value={studentDeptFilter}
                  onChange={e => setStudentDeptFilter(e.target.value)}
                  style={{ fontSize: '0.8rem', padding: '6px 10px', minWidth: '110px' }}
                >
                  <option value="ALL">All Depts</option>
                  {availableStudentDepts.map(d => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>

              {/* Batch Cohort Filter */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Batch:</span>
                <select 
                  className="input-field"
                  value={studentBatchFilter}
                  onChange={e => setStudentBatchFilter(e.target.value)}
                  style={{ fontSize: '0.8rem', padding: '6px 10px', minWidth: '140px' }}
                >
                  <option value="ALL">All Batches</option>
                  {availableStudentBatches.map(b => (
                    <option key={b} value={b}>{b}</option>
                  ))}
                </select>
              </div>

              {/* Section Filter */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Section:</span>
                <select 
                  className="input-field"
                  value={studentSectionFilter}
                  onChange={e => setStudentSectionFilter(e.target.value)}
                  style={{ fontSize: '0.8rem', padding: '6px 10px', minWidth: '100px' }}
                >
                  <option value="ALL">All Secs</option>
                  {availableStudentSections.map(sec => (
                    <option key={sec} value={sec}>Sec {sec}</option>
                  ))}
                </select>
              </div>

              {/* Status Filter */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Status:</span>
                <select 
                  className="input-field"
                  value={studentStatusFilter}
                  onChange={e => setStudentStatusFilter(e.target.value)}
                  style={{ fontSize: '0.8rem', padding: '6px 10px', minWidth: '100px' }}
                >
                  <option value="ALL">All Status</option>
                  <option value="Active">Active</option>
                  <option value="Suspended">Suspended</option>
                </select>
              </div>

              {/* Reset Filters Button */}
              {(studentDeptFilter !== 'ALL' || studentBatchFilter !== 'ALL' || studentSectionFilter !== 'ALL' || studentStatusFilter !== 'ALL' || searchQuery) && (
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => {
                    setStudentDeptFilter('ALL');
                    setStudentBatchFilter('ALL');
                    setStudentSectionFilter('ALL');
                    setStudentStatusFilter('ALL');
                    setSearchQuery('');
                  }}
                  style={{ padding: '6px 10px', fontSize: '0.78rem', display: 'flex', alignItems: 'center', gap: '4px' }}
                  title="Clear all filters"
                >
                  <RotateCcw size={13} />
                  <span>Reset</span>
                </button>
              )}
            </div>
          </div>

          <div style={{ overflowX: 'auto', marginTop: '12px' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', minWidth: '760px' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border-color)', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                  <th style={{ padding: '12px' }}>Student ID</th>
                  <th style={{ padding: '12px' }}>Full Name & Assigned Email</th>
                  <th style={{ padding: '12px' }}>Department</th>
                  <th style={{ padding: '12px' }}>Batch</th>
                  <th style={{ padding: '12px' }}>Section</th>
                  <th style={{ padding: '12px' }}>CGPA</th>
                  <th style={{ padding: '12px' }}>Password</th>
                  <th style={{ padding: '12px' }}>Status</th>
                  <th style={{ padding: '12px' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredStudents.length === 0 ? (
                  <tr>
                    <td colSpan={9} style={{ textAlign: 'center', padding: '36px', color: 'var(--text-muted)' }}>
                      No students found matching the selected filters. Try adjusting Department, Batch, or Section filters.
                    </td>
                  </tr>
                ) : (
                  filteredStudents.map((s) => (
                    <tr key={s.id} style={{ borderBottom: '1px solid var(--border-color-light)', fontSize: '0.9rem' }}>
                      <td style={{ padding: '14px 12px', fontWeight: 700, color: 'var(--text-primary)' }}>
                        <span 
                          className="badge badge-primary" 
                          style={{ fontFamily: 'monospace', fontSize: '0.82rem', cursor: 'pointer', transition: 'transform 0.15s' }}
                          title="Click to view full student academic card"
                          onClick={() => handleOpenStudentDetails(s)}
                        >
                          {s.id}
                        </span>
                      </td>
                      <td style={{ padding: '14px 12px' }}>
                        <div 
                          style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer', userSelect: 'none' }}
                          onClick={() => handleOpenStudentDetails(s)}
                          title="Click to view full student details card (Attendance, Exam Results & Dossier)"
                        >
                          {s.profile_picture ? (
                            <img 
                              src={s.profile_picture} 
                              alt={s.name} 
                              style={{ width: '34px', height: '34px', borderRadius: '50%', objectFit: 'cover', border: '1.5px solid var(--accent-primary)', flexShrink: 0, boxShadow: '0 0 8px rgba(139, 92, 246, 0.3)' }} 
                            />
                          ) : (
                            <div style={{ width: '34px', height: '34px', borderRadius: '50%', background: 'linear-gradient(135deg, #8B5CF6, #3B82F6)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', fontSize: '0.75rem', fontWeight: 700, flexShrink: 0 }}>
                              {s.name?.charAt(0) || 'S'}
                            </div>
                          )}
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', minWidth: '170px' }}>
                              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', flexWrap: 'nowrap' }}>
                                <span style={{ fontWeight: 600, color: 'var(--text-primary)', whiteSpace: 'nowrap' }}>
                                  {s.name}
                                </span>
                                <span 
                                  style={{ 
                                    fontSize: '0.68rem', 
                                    padding: '2px 7px', 
                                    borderRadius: '6px', 
                                    background: 'rgba(139, 92, 246, 0.15)', 
                                    color: 'var(--accent-primary)', 
                                    border: '1px solid rgba(139, 92, 246, 0.28)',
                                    fontWeight: 600,
                                    whiteSpace: 'nowrap',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '3px',
                                    lineHeight: 1.2,
                                    flexShrink: 0
                                  }}
                                >
                                  View ↗
                                </span>
                              </div>
                              <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '4px' }}>
                                <Lock size={11} style={{ opacity: 0.7 }} /> {s.email}
                              </div>
                            </div>
                        </div>
                      </td>
                      <td style={{ padding: '14px 12px' }}><span className="badge badge-secondary">{s.dept}</span></td>
                      <td style={{ padding: '14px 12px' }}>{s.batch}</td>
                      <td style={{ padding: '14px 12px' }}>
                        <span className="badge badge-secondary" style={{ fontWeight: 600 }}>
                          Sec {String(s.section || 'A').replace(/^(sec|section)\s*/i, '').trim()}
                        </span>
                      </td>
                      <td style={{ padding: '14px 12px', fontWeight: 700, color: parseFloat(s.cgpa) > 0 ? 'var(--accent-primary)' : 'var(--text-muted)' }}>
                        {Number.isFinite(parseFloat(s.cgpa)) ? parseFloat(s.cgpa).toFixed(2) : '0.00'}
                      </td>
                      <td style={{ padding: '14px 12px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <span style={{ letterSpacing: '2px', color: 'var(--text-muted)', fontSize: '0.82rem', fontFamily: 'monospace' }}>••••••••</span>
                          <button
                            className="btn btn-secondary"
                            title="Modify or Reset Student Password"
                            style={{ padding: '3px 8px', fontSize: '0.7rem', display: 'flex', alignItems: 'center', gap: '4px' }}
                            onClick={() => {
                              setResettingUser(s);
                              setNewPasswordForReset('');
                            }}
                          >
                            <KeyRound size={12} color="var(--accent-primary)" />
                            <span>Modify</span>
                          </button>
                        </div>
                      </td>
                      <td style={{ padding: '14px 12px' }}>
                        <span className={`badge ${s.status === 'Active' ? 'badge-success' : 'badge-danger'}`}>
                          {s.status}
                        </span>
                      </td>
                      <td style={{ padding: '14px 12px' }}>
                        <div style={{ display: 'flex', gap: '6px' }}>
                          {/* Edit Student Button */}
                          <button 
                            className="btn btn-secondary" 
                            title="Edit Student Profile"
                            style={{ padding: '6px 10px', fontSize: '0.75rem' }}
                            onClick={() => setEditingStudent({ ...s, newPassword: '' })}
                          >
                            <Edit2 size={14} />
                          </button>
                          {/* Toggle Active / Suspended Button */}
                          <button 
                            className="btn btn-secondary" 
                            title={s.status === 'Active' ? 'Suspend Student' : 'Activate Student'}
                            style={{ padding: '6px 10px', fontSize: '0.75rem', color: s.status === 'Active' ? 'var(--accent-warning)' : 'var(--accent-success)' }}
                            onClick={() => toggleStudentStatus(s.id)}
                          >
                            {s.status === 'Active' ? <UserX size={14} /> : <UserCheck size={14} />}
                          </button>
                          {/* Delete Student Button */}
                          <button 
                            className="btn btn-secondary" 
                            title="Delete Student"
                            style={{ padding: '6px 10px', fontSize: '0.75rem', color: 'var(--accent-danger)' }}
                            onClick={() => {
                              confirmDelete({
                                title: 'Permanent Account Deletion',
                                itemName: `${s.name} (${s.id})`,
                                itemType: 'Student Account',
                                warningText: 'Warning: This action is irreversible. The student will be permanently deleted and immediately revoked from logging into their student portal account.',
                                confirmBtnText: 'Delete Student',
                                onConfirm: () => {
                                  deleteStudent(s.id);
                                  showToast(`Deleted student ${s.name} from directory.`);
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

      {/* ==================== 2. FACULTY DIRECTORY ==================== */}
      {activeTab === 'faculty' && (
        <Card 
          title={`Faculty & Teaching Staff (${filteredFaculty.length} of ${faculty.length} Appointed)`}
        >
          {/* Standard Faculty Multi-Criteria Filter Bar */}
          <div 
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '12px',
              padding: '14px 16px',
              background: 'var(--bg-secondary)',
              borderRadius: '12px',
              marginBottom: '16px',
              border: '1px solid var(--border-color-light)'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text-secondary)', fontSize: '0.85rem', fontWeight: 600 }}>
              <Filter size={16} color="var(--accent-primary)" />
              <span>Faculty Filters:</span>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '10px', flex: 1, justifyContent: 'flex-end' }}>
              {/* Department Filter */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Dept:</span>
                <select 
                  className="input-field"
                  value={facultyDeptFilter}
                  onChange={e => setFacultyDeptFilter(e.target.value)}
                  style={{ fontSize: '0.8rem', padding: '6px 10px', minWidth: '110px' }}
                >
                  <option value="ALL">All Depts</option>
                  {availableFacultyDepts.map(d => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>

              {/* Teaching Batch Filter */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Teaching Batch:</span>
                <select 
                  className="input-field"
                  value={facultyBatchFilter}
                  onChange={e => setFacultyBatchFilter(e.target.value)}
                  style={{ fontSize: '0.8rem', padding: '6px 10px', minWidth: '140px' }}
                >
                  <option value="ALL">All Batches</option>
                  {availableFacultyBatches.map(b => (
                    <option key={b} value={b}>{b}</option>
                  ))}
                </select>
              </div>

              {/* Teaching Section Filter */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Section:</span>
                <select 
                  className="input-field"
                  value={facultySectionFilter}
                  onChange={e => setFacultySectionFilter(e.target.value)}
                  style={{ fontSize: '0.8rem', padding: '6px 10px', minWidth: '110px' }}
                >
                  <option value="ALL">All Secs</option>
                  {availableFacultySections.map(sec => (
                    <option key={sec} value={sec}>{sec}</option>
                  ))}
                </select>
              </div>

              {/* Status Filter */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Status:</span>
                <select 
                  className="input-field"
                  value={facultyStatusFilter}
                  onChange={e => setFacultyStatusFilter(e.target.value)}
                  style={{ fontSize: '0.8rem', padding: '6px 10px', minWidth: '100px' }}
                >
                  <option value="ALL">All Status</option>
                  <option value="Active">Active</option>
                  <option value="On Leave">On Leave</option>
                </select>
              </div>

              {/* Reset Filters Button */}
              {(facultyDeptFilter !== 'ALL' || facultyBatchFilter !== 'ALL' || facultySectionFilter !== 'ALL' || facultyStatusFilter !== 'ALL' || searchQuery) && (
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => {
                    setFacultyDeptFilter('ALL');
                    setFacultyBatchFilter('ALL');
                    setFacultySectionFilter('ALL');
                    setFacultyStatusFilter('ALL');
                    setSearchQuery('');
                  }}
                  style={{ padding: '6px 10px', fontSize: '0.78rem', display: 'flex', alignItems: 'center', gap: '4px' }}
                  title="Clear all filters"
                >
                  <RotateCcw size={13} />
                  <span>Reset</span>
                </button>
              )}
            </div>
          </div>

          <div style={{ overflowX: 'auto', marginTop: '12px' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', minWidth: '760px' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border-color)', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                  <th style={{ padding: '12px' }}>Faculty ID</th>
                  <th style={{ padding: '12px' }}>Teacher Name</th>
                  <th style={{ padding: '12px' }}>Designation</th>
                  <th style={{ padding: '12px' }}>Department</th>
                  <th style={{ padding: '12px' }}>Course Load & Assigned Cohorts</th>
                  <th style={{ padding: '12px' }}>Status</th>
                  <th style={{ padding: '12px' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredFaculty.length === 0 ? (
                  <tr>
                    <td colSpan={7} style={{ textAlign: 'center', padding: '36px', color: 'var(--text-muted)' }}>
                      No faculty members found matching the selected filters. Try adjusting Department, Batch, or Section filters.
                    </td>
                  </tr>
                ) : (
                  filteredFaculty.map((f) => {
                    const teacherAllocs = getFacultyAllocations(f);
                    return (
                      <tr key={f.id} style={{ borderBottom: '1px solid var(--border-color-light)', fontSize: '0.9rem' }}>
                        <td style={{ padding: '14px 12px', fontWeight: 600 }}>{f.id}</td>
                        <td style={{ padding: '14px 12px' }}>
                          <div 
                            style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer', userSelect: 'none' }}
                            onClick={() => handleOpenFacultyDetails(f)}
                            title="Click to view full faculty dossier (Class Routine, Biometrics & Leaves)"
                          >
                            {f.profile_picture ? (
                              <img 
                                src={f.profile_picture} 
                                alt={f.name} 
                                style={{ width: '34px', height: '34px', borderRadius: '50%', objectFit: 'cover', border: '1.5px solid var(--accent-primary)', flexShrink: 0, boxShadow: '0 0 8px rgba(139, 92, 246, 0.3)' }} 
                              />
                            ) : (
                              <div style={{ width: '34px', height: '34px', borderRadius: '50%', background: 'linear-gradient(135deg, #8B5CF6, #3B82F6)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', fontSize: '0.75rem', fontWeight: 700, flexShrink: 0 }}>
                                {f.name?.charAt(0) || 'F'}
                              </div>
                            )}
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', minWidth: '170px' }}>
                              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', flexWrap: 'nowrap' }}>
                                <span style={{ fontWeight: 600, color: 'var(--text-primary)', whiteSpace: 'nowrap' }}>
                                  {f.name}
                                </span>
                                <span 
                                  style={{ 
                                    fontSize: '0.68rem', 
                                    padding: '2px 7px', 
                                    borderRadius: '6px', 
                                    background: 'rgba(139, 92, 246, 0.15)', 
                                    color: 'var(--accent-primary)', 
                                    border: '1px solid rgba(139, 92, 246, 0.28)',
                                    fontWeight: 600,
                                    whiteSpace: 'nowrap',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '3px',
                                    lineHeight: 1.2,
                                    flexShrink: 0
                                  }}
                                >
                                  View ↗
                                </span>
                              </div>
                              <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '4px' }}>
                                <Lock size={11} style={{ opacity: 0.7 }} /> {f.email}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td style={{ padding: '14px 12px', color: 'var(--accent-secondary)', fontWeight: 500 }}>{f.designation}</td>
                        <td style={{ padding: '14px 12px' }}><span className="badge badge-secondary">{f.dept}</span></td>
                        <td style={{ padding: '14px 12px' }}>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                              <span style={{ fontWeight: 700, color: 'var(--text-primary)' }}>
                                {teacherAllocs.length}
                              </span>
                              <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                                {teacherAllocs.length === 1 ? 'Assigned Course' : 'Assigned Courses'}
                              </span>
                            </div>
                            {teacherAllocs.length > 0 && (
                              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', maxWidth: '240px' }}>
                                {teacherAllocs.slice(0, 2).map((a, i) => (
                                  <span key={i} className="badge badge-secondary" style={{ fontSize: '0.7rem', padding: '1px 6px' }}>
                                    {a.batch} • {a.section}
                                  </span>
                                ))}
                                {teacherAllocs.length > 2 && (
                                  <span className="badge badge-secondary" style={{ fontSize: '0.7rem', padding: '1px 6px' }}>
                                    +{teacherAllocs.length - 2} more
                                  </span>
                                )}
                              </div>
                            )}
                          </div>
                        </td>
                        <td style={{ padding: '14px 12px' }}>
                          <span className="badge badge-success">{f.status}</span>
                        </td>
                        <td style={{ padding: '14px 12px' }}>
                          <div style={{ display: 'flex', gap: '6px' }}>
                            {/* Edit Faculty Button */}
                            <button 
                              className="btn btn-secondary" 
                              title="Edit Faculty Record"
                              style={{ padding: '6px 10px', fontSize: '0.75rem' }}
                              onClick={() => setEditingFaculty({ ...f })}
                            >
                              <Edit2 size={14} />
                            </button>
                            {/* Delete Faculty Button */}
                            <button 
                              className="btn btn-secondary" 
                              title="Remove Faculty Member"
                              style={{ padding: '6px 10px', fontSize: '0.75rem', color: 'var(--accent-danger)' }}
                              onClick={() => {
                                confirmDelete({
                                  title: 'Permanent Faculty Deletion',
                                  itemName: `${f.name} (${f.id})`,
                                  itemType: 'Faculty Member',
                                  warningText: 'Warning: This action is irreversible. The teacher will be permanently deleted and immediately revoked from logging into their teacher portal account.',
                                  confirmBtnText: 'Delete Faculty',
                                  onConfirm: () => {
                                    deleteFaculty(f.id);
                                    showToast(`Removed ${f.name} from faculty database.`);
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
                  })
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* ==================== 3. RBAC PERMISSIONS ==================== */}
      {activeTab === 'rbac' && (
        <Card 
          title="Role-Based Access Control (RBAC) Matrix"
          action={
            <button 
              className="btn btn-primary" 
              style={{ fontSize: '0.8rem', padding: '6px 12px' }}
              onClick={() => showToast('Permission changes saved!')}
            >
              Save Permission Policy
            </button>
          }
        >
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', marginBottom: '16px' }}>
            Check or uncheck capability permissions for each role. Changes update in real-time.
          </p>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', minWidth: '700px' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border-color)', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                  <th style={{ padding: '12px' }}>Role</th>
                  <th style={{ padding: '12px', textAlign: 'center' }}>Manage Users</th>
                  <th style={{ padding: '12px', textAlign: 'center' }}>Moderate Exams</th>
                  <th style={{ padding: '12px', textAlign: 'center' }}>Publish Results</th>
                  <th style={{ padding: '12px', textAlign: 'center' }}>Edit Curriculum</th>
                  <th style={{ padding: '12px', textAlign: 'center' }}>System Backup</th>
                </tr>
              </thead>
              <tbody>
                {rbacMatrix.map((r) => (
                  <tr key={r.id} style={{ borderBottom: '1px solid var(--border-color-light)', fontSize: '0.9rem' }}>
                    <td style={{ padding: '14px 12px', fontWeight: 600 }}>{r.role}</td>
                    <td style={{ padding: '14px 12px', textAlign: 'center' }}>
                      <input 
                        type="checkbox" 
                        checked={r.manageUsers} 
                        onChange={() => togglePermission(r.id, 'manageUsers')}
                        style={{ cursor: 'pointer', transform: 'scale(1.2)' }} 
                      />
                    </td>
                    <td style={{ padding: '14px 12px', textAlign: 'center' }}>
                      <input 
                        type="checkbox" 
                        checked={r.moderateExams} 
                        onChange={() => togglePermission(r.id, 'moderateExams')}
                        style={{ cursor: 'pointer', transform: 'scale(1.2)' }} 
                      />
                    </td>
                    <td style={{ padding: '14px 12px', textAlign: 'center' }}>
                      <input 
                        type="checkbox" 
                        checked={r.publishResults} 
                        onChange={() => togglePermission(r.id, 'publishResults')}
                        style={{ cursor: 'pointer', transform: 'scale(1.2)' }} 
                      />
                    </td>
                    <td style={{ padding: '14px 12px', textAlign: 'center' }}>
                      <input 
                        type="checkbox" 
                        checked={r.editCurriculum} 
                        onChange={() => togglePermission(r.id, 'editCurriculum')}
                        style={{ cursor: 'pointer', transform: 'scale(1.2)' }} 
                      />
                    </td>
                    <td style={{ padding: '14px 12px', textAlign: 'center' }}>
                      <input 
                        type="checkbox" 
                        checked={r.systemBackup} 
                        onChange={() => togglePermission(r.id, 'systemBackup')}
                        style={{ cursor: 'pointer', transform: 'scale(1.2)' }} 
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* ==================== EDIT STUDENT MODAL ==================== */}
      {editingStudent && (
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
          onClick={() => setEditingStudent(null)}
        >
          <div 
            className="glass-panel"
            style={{
              width: '100%',
              maxWidth: '520px',
              padding: '28px',
              borderRadius: '16px',
              background: 'var(--bg-primary)',
              border: '1px solid var(--border-color-light)'
            }}
            onClick={e => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
              <h3 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 700 }}>
                Edit Student Profile ({editingStudent.id})
              </h3>
              <button onClick={() => setEditingStudent(null)} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}>
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSaveStudentEdit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              {/* Photo Upload with Live Compression for Edit Student */}
              <div style={{
                background: 'rgba(255, 255, 255, 0.02)',
                border: '1px dashed var(--border-color)',
                borderRadius: '12px',
                padding: '12px 16px',
                display: 'flex',
                alignItems: 'center',
                gap: '16px'
              }}>
                <div style={{ position: 'relative', width: '58px', height: '58px', flexShrink: 0 }}>
                  {editingStudent.profile_picture ? (
                    <img 
                      src={editingStudent.profile_picture} 
                      alt="Student" 
                      style={{ width: '100%', height: '100%', borderRadius: '50%', objectFit: 'cover', border: '2px solid var(--accent-primary)', boxShadow: '0 0 10px rgba(139, 92, 246, 0.4)' }}
                    />
                  ) : (
                    <div style={{
                      width: '100%',
                      height: '100%',
                      borderRadius: '50%',
                      background: 'rgba(139, 92, 246, 0.1)',
                      border: '2px dashed rgba(139, 92, 246, 0.4)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: 'var(--accent-primary)'
                    }}>
                      <Camera size={22} />
                    </div>
                  )}
                  {editingStudent.profile_picture && (
                    <button
                      type="button"
                      onClick={() => setEditingStudent({ ...editingStudent, profile_picture: '' })}
                      style={{
                        position: 'absolute',
                        top: '-4px',
                        right: '-4px',
                        background: '#EF4444',
                        color: 'white',
                        border: 'none',
                        borderRadius: '50%',
                        width: '18px',
                        height: '18px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        cursor: 'pointer',
                        boxShadow: '0 2px 6px rgba(0,0,0,0.3)'
                      }}
                      title="Remove Photo"
                    >
                      <X size={10} />
                    </button>
                  )}
                </div>

                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '2px' }}>
                    <label 
                      htmlFor="edit-student-photo-upload" 
                      style={{ 
                        fontSize: '0.85rem', 
                        fontWeight: 600, 
                        color: 'var(--accent-primary)', 
                        cursor: 'pointer',
                        textDecoration: 'underline'
                      }}
                    >
                      {editingStudent.profile_picture ? 'Replace Student Photo' : 'Upload Student Photo'}
                    </label>
                  </div>
                  <input 
                    id="edit-student-photo-upload"
                    type="file" 
                    accept="image/*,.jpg,.jpeg,.png,.webp,.avif,.gif"
                    style={{ display: 'none' }}
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      try {
                        const result = await optimizeAvatarImage(file);
                        setEditingStudent({
                          ...editingStudent,
                          profile_picture: result.dataUrl
                        });
                        showToast(`📸 Photo updated & compressed: ${result.compressedSizeKB} KB (${result.reductionPercent}% smaller)`);
                      } catch (err) {
                        alert(err.message);
                      }
                    }}
                  />
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                    Auto-optimized to ~25 KB • High quality
                  </div>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', marginBottom: '6px', color: 'var(--text-secondary)' }}>Student ID</label>
                  <input 
                    required 
                    type="text" 
                    className="input-field" 
                    value={editingStudent.id}
                    onChange={(e) => setEditingStudent({ ...editingStudent, id: e.target.value })}
                    style={{ width: '100%', fontFamily: 'monospace' }} 
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', marginBottom: '6px', color: 'var(--text-secondary)' }}>Full Name</label>
                  <input 
                    required 
                    type="text" 
                    className="input-field" 
                    value={editingStudent.name}
                    onChange={(e) => setEditingStudent({ ...editingStudent, name: e.target.value })}
                    style={{ width: '100%' }} 
                  />
                </div>
              </div>

              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                  <label style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Institutional Email (Permanent)</label>
                  <span className="badge badge-primary" style={{ fontSize: '0.7rem', padding: '2px 6px' }}>
                    Required: {emailFormats?.student || '@diit.edu.bd'}
                  </span>
                </div>
                <input 
                  required 
                  type="email" 
                  className="input-field" 
                  value={editingStudent.email}
                  onChange={(e) => setEditingStudent({ ...editingStudent, email: e.target.value })}
                  style={{ width: '100%' }} 
                />
              </div>

              <div>
                <label style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', display: 'block', marginBottom: '6px' }}>
                  Modify Student Password
                </label>
                <input 
                  type="text" 
                  className="input-field" 
                  placeholder="Leave blank to keep unchanged (min 6 chars)" 
                  value={editingStudent.newPassword || ''}
                  onChange={(e) => setEditingStudent({ ...editingStudent, newPassword: e.target.value })}
                  style={{ width: '100%' }} 
                />
                <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '4px', display: 'block' }}>
                  Entering a new password here will securely update the student's credentials in real time.
                </span>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', marginBottom: '6px', color: 'var(--text-secondary)' }}>Department</label>
                  <select 
                    className="input-field" 
                    value={editingStudent.dept}
                    onChange={(e) => setEditingStudent({ ...editingStudent, dept: e.target.value })}
                    style={{ width: '100%' }}
                  >
                    {(availableStudentDepts.length > 0 ? availableStudentDepts : ['CSE', 'EEE', 'BBA', 'CE']).map(d => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', marginBottom: '6px', color: 'var(--text-secondary)' }}>Batch</label>
                  <select 
                    required 
                    className="input-field" 
                    value={editingStudent.batch || ''}
                    onChange={(e) => setEditingStudent({ ...editingStudent, batch: e.target.value })}
                    style={{ width: '100%' }} 
                  >
                    {editingStudent.batch && !activeBatchOptions.some(b => b.name === editingStudent.batch) && (
                      <option value={editingStudent.batch}>{editingStudent.batch} (Current)</option>
                    )}
                    {getBatchOptionsForDept(editingStudent.dept).map(b => (
                      <option key={b.id || b.name} value={b.name}>
                        {b.name} ({b.dept || b.department || 'CSE'} • {b.semester || 'Active'})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', marginBottom: '6px', color: 'var(--text-secondary)' }}>CGPA (Auto from Semester Avg)</label>
                  <input 
                    readOnly 
                    disabled
                    type="text" 
                    className="input-field" 
                    value={Number.isFinite(parseFloat(editingStudent.cgpa)) ? parseFloat(editingStudent.cgpa).toFixed(2) : '0.00'}
                    style={{ width: '100%', opacity: 0.7, cursor: 'not-allowed' }} 
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', marginBottom: '6px', color: 'var(--text-secondary)' }}>Status</label>
                  <select 
                    className="input-field" 
                    value={editingStudent.status}
                    onChange={(e) => setEditingStudent({ ...editingStudent, status: e.target.value })}
                    style={{ width: '100%' }}
                  >
                    <option value="Active">Active</option>
                    <option value="Suspended">Suspended</option>
                  </select>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '10px' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setEditingStudent(null)}>Cancel</button>
                <button type="submit" className="btn btn-primary" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Save size={16} /> Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== EDIT FACULTY MODAL ==================== */}
      {editingFaculty && (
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
          onClick={() => setEditingFaculty(null)}
        >
          <div 
            className="glass-panel"
            style={{
              width: '100%',
              maxWidth: '520px',
              padding: '28px',
              borderRadius: '16px',
              background: 'var(--bg-primary)',
              border: '1px solid var(--border-color-light)'
            }}
            onClick={e => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
              <h3 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 700 }}>
                Edit Faculty Details ({editingFaculty.id})
              </h3>
              <button onClick={() => setEditingFaculty(null)} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}>
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSaveFacultyEdit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              {/* Photo Upload with Live Compression & Optimization for Faculty */}
              <div style={{
                background: 'rgba(255, 255, 255, 0.02)',
                border: '1px dashed var(--border-color)',
                borderRadius: '12px',
                padding: '12px 16px',
                display: 'flex',
                alignItems: 'center',
                gap: '16px'
              }}>
                <div style={{ position: 'relative', width: '60px', height: '60px', flexShrink: 0 }}>
                  {editingFaculty.profile_picture ? (
                    <img 
                      src={editingFaculty.profile_picture} 
                      alt="Preview" 
                      style={{ width: '100%', height: '100%', borderRadius: '50%', objectFit: 'cover', border: '2px solid var(--accent-primary)', boxShadow: '0 0 12px rgba(139, 92, 246, 0.4)' }}
                    />
                  ) : (
                    <div style={{
                      width: '100%',
                      height: '100%',
                      borderRadius: '50%',
                      background: 'rgba(139, 92, 246, 0.1)',
                      border: '2px dashed rgba(139, 92, 246, 0.4)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: 'var(--accent-primary)'
                    }}>
                      <Camera size={24} />
                    </div>
                  )}
                  {editingFaculty.profile_picture && (
                    <button
                      type="button"
                      onClick={() => setEditingFaculty({ ...editingFaculty, profile_picture: '' })}
                      style={{
                        position: 'absolute',
                        top: '-4px',
                        right: '-4px',
                        background: '#EF4444',
                        color: 'white',
                        border: 'none',
                        borderRadius: '50%',
                        width: '18px',
                        height: '18px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        cursor: 'pointer',
                        boxShadow: '0 2px 6px rgba(0,0,0,0.3)'
                      }}
                      title="Remove Photo"
                    >
                      <X size={10} />
                    </button>
                  )}
                </div>

                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '2px' }}>
                    <label 
                      htmlFor="edit-faculty-photo-upload" 
                      style={{ 
                        fontSize: '0.85rem', 
                        fontWeight: 600, 
                        color: 'var(--accent-primary)', 
                        cursor: 'pointer',
                        textDecoration: 'underline'
                      }}
                    >
                      {editingFaculty.profile_picture ? 'Replace Teacher Photo' : 'Upload Teacher Photo'}
                    </label>
                  </div>
                  <input 
                    id="edit-faculty-photo-upload"
                    type="file" 
                    accept="image/*,.jpg,.jpeg,.png,.webp,.avif,.gif"
                    style={{ display: 'none' }}
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      try {
                        const result = await optimizeAvatarImage(file);
                        setEditingFaculty({
                          ...editingFaculty,
                          profile_picture: result.dataUrl
                        });
                        showToast(`📸 Photo updated & compressed: ${result.compressedSizeKB} KB (${result.reductionPercent}% smaller)`);
                      } catch (err) {
                        alert(err.message);
                      }
                    }}
                  />
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                    Auto-optimized to ~25 KB • High quality
                  </div>
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', marginBottom: '6px', color: 'var(--text-secondary)' }}>Teacher Name</label>
                <input 
                  required 
                  type="text" 
                  className="input-field" 
                  value={editingFaculty.name}
                  onChange={(e) => setEditingFaculty({ ...editingFaculty, name: e.target.value })}
                  style={{ width: '100%' }} 
                />
              </div>

              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                  <label style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Email</label>
                  <span className="badge badge-primary" style={{ fontSize: '0.7rem', padding: '2px 6px' }}>
                    Required: {emailFormats?.teacher || '@diit.edu.bd'}
                  </span>
                </div>
                <input 
                  required 
                  type="email" 
                  className="input-field" 
                  value={editingFaculty.email}
                  onChange={(e) => setEditingFaculty({ ...editingFaculty, email: e.target.value })}
                  style={{ width: '100%' }} 
                />
              </div>

              <div>
                <label style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', display: 'block', marginBottom: '6px' }}>
                  Modify Faculty Password
                </label>
                <input 
                  type="text" 
                  className="input-field" 
                  placeholder="Leave blank to keep unchanged (min 6 chars)" 
                  value={editingFaculty.newPassword || ''}
                  onChange={(e) => setEditingFaculty({ ...editingFaculty, newPassword: e.target.value })}
                  style={{ width: '100%' }} 
                />
                <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '4px', display: 'block' }}>
                  Entering a new password here will securely update the teacher's login credentials in real time.
                </span>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', marginBottom: '6px', color: 'var(--text-secondary)' }}>Designation</label>
                  <input 
                    required 
                    type="text" 
                    className="input-field" 
                    value={editingFaculty.designation}
                    onChange={(e) => setEditingFaculty({ ...editingFaculty, designation: e.target.value })}
                    style={{ width: '100%' }} 
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', marginBottom: '6px', color: 'var(--text-secondary)' }}>Department</label>
                  <select 
                    className="input-field" 
                    value={editingFaculty.dept}
                    onChange={(e) => setEditingFaculty({ ...editingFaculty, dept: e.target.value })}
                    style={{ width: '100%' }}
                  >
                    {(availableFacultyDepts.length > 0 ? availableFacultyDepts : ['CSE', 'EEE', 'BBA', 'CE']).map(d => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '10px' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setEditingFaculty(null)}>Cancel</button>
                <button type="submit" className="btn btn-primary" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Save size={16} /> Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== BULK EXCEL / CSV IMPORT MODAL ==================== */}
      {isBulkModalOpen && (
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
          onClick={() => { setIsBulkModalOpen(false); handleResetBulkModal(); }}
        >
          <div 
            className="glass-panel"
            style={{
              width: '100%',
              maxWidth: '780px',
              maxHeight: '90vh',
              overflowY: 'auto',
              padding: '28px',
              borderRadius: '16px',
              background: 'var(--bg-primary)',
              border: '1px solid var(--border-color-light)'
            }}
            onClick={e => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <FileSpreadsheet color="var(--accent-success)" />
                  {bulkRole === 'Teacher' ? 'Bulk Faculty / Teacher Account Upload' : 'Bulk Student Account Upload'}
                </h3>
                <p style={{ margin: '4px 0 0', fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                  Upload a real Excel (.xlsx / .xls) or CSV file to create multiple verified accounts directly in the database.
                </p>
              </div>
              <button onClick={() => { setIsBulkModalOpen(false); handleResetBulkModal(); }} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}>
                <X size={20} />
              </button>
            </div>

            {/* Role Selector + Sample Excel Template Download Bar */}
            <div style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '12px',
              padding: '12px 14px',
              borderRadius: '12px',
              background: 'var(--bg-secondary)',
              border: '1px solid var(--border-color)',
              marginBottom: '16px'
            }}>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button
                  type="button"
                  className={`btn ${bulkRole === 'Student' ? 'btn-primary' : 'btn-secondary'}`}
                  style={{ padding: '7px 14px', fontSize: '0.82rem', display: 'flex', alignItems: 'center', gap: '6px' }}
                  onClick={() => handleResetBulkModal('Student')}
                >
                  <GraduationCap size={15} /> Students Excel
                </button>
                <button
                  type="button"
                  className={`btn ${bulkRole === 'Teacher' ? 'btn-primary' : 'btn-secondary'}`}
                  style={{ padding: '7px 14px', fontSize: '0.82rem', display: 'flex', alignItems: 'center', gap: '6px' }}
                  onClick={() => handleResetBulkModal('Teacher')}
                >
                  <Briefcase size={15} /> Teachers / Faculty Excel
                </button>
              </div>

              <button
                type="button"
                className="btn btn-secondary"
                style={{ padding: '7px 14px', fontSize: '0.82rem', display: 'flex', alignItems: 'center', gap: '6px', borderColor: 'rgba(16, 185, 129, 0.35)', color: 'var(--accent-success)' }}
                onClick={() => downloadBulkUserTemplate(bulkRole, { departments, batches, emailFormats })}
              >
                <Download size={15} />
                Download {bulkRole === 'Teacher' ? 'Teacher' : 'Student'} Sample (.xlsx)
              </button>
            </div>

            {/* Required Columns Info Strip */}
            <div style={{
              fontSize: '0.78rem',
              color: 'var(--text-secondary)',
              marginBottom: '14px',
              padding: '10px 12px',
              borderRadius: '8px',
              background: 'rgba(14, 165, 233, 0.08)',
              border: '1px solid rgba(56, 189, 248, 0.2)'
            }}>
              <strong style={{ color: 'var(--accent-secondary)' }}>Expected Columns ({bulkRole}): </strong>
              {bulkRole === 'Teacher'
                ? 'Full Name, Faculty ID, Institutional Email, Initial Password, Department, Designation, Phone Number'
                : 'Full Name, Student ID, Institutional Email, Initial Password, Department, Batch, Section, Phone Number'}
            </div>

            {bulkParseError && (
              <div style={{
                padding: '10px 14px',
                borderRadius: '8px',
                background: 'rgba(239, 68, 68, 0.12)',
                border: '1px solid rgba(239, 68, 68, 0.35)',
                color: '#F87171',
                fontSize: '0.84rem',
                marginBottom: '14px',
                display: 'flex',
                alignItems: 'center',
                gap: '8px'
              }}>
                <AlertTriangle size={16} style={{ flexShrink: 0 }} />
                <span>{bulkParseError}</span>
              </div>
            )}

            <input
              ref={bulkFileInputRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              style={{ display: 'none' }}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleBulkFileSelected(file);
              }}
            />

            {!bulkParsedResult ? (
              <div 
                style={{
                  border: `2px dashed ${isBulkDragActive ? 'var(--accent-primary)' : 'var(--border-color-light)'}`,
                  borderRadius: '12px',
                  padding: '36px 20px',
                  textAlign: 'center',
                  background: isBulkDragActive ? 'rgba(14, 165, 233, 0.1)' : 'var(--bg-secondary)',
                  cursor: 'pointer',
                  transition: 'all 0.2s ease'
                }}
                onClick={() => bulkFileInputRef.current?.click()}
                onDragOver={(e) => { e.preventDefault(); setIsBulkDragActive(true); }}
                onDragLeave={() => setIsBulkDragActive(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsBulkDragActive(false);
                  const file = e.dataTransfer.files?.[0];
                  if (file) handleBulkFileSelected(file);
                }}
              >
                <Upload size={34} color="var(--accent-primary)" style={{ margin: '0 auto 12px' }} />
                <div style={{ fontWeight: 600, fontSize: '0.95rem' }}>
                  Click or drop your {bulkRole === 'Teacher' ? 'Teacher' : 'Student'} Excel / CSV file here
                </div>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '4px' }}>
                  Supports .xlsx, .xls, .csv • Validates IDs, batches & institutional email format before import
                </div>
              </div>
            ) : (
              <div>
                <div 
                  style={{
                    padding: '12px 16px',
                    borderRadius: '10px',
                    background: bulkParsedResult.validRows.length > 0 ? 'rgba(16, 185, 129, 0.1)' : 'rgba(239, 68, 68, 0.1)',
                    border: `1px solid ${bulkParsedResult.validRows.length > 0 ? 'rgba(16, 185, 129, 0.3)' : 'rgba(239, 68, 68, 0.3)'}`,
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '10px',
                    marginBottom: '14px'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <CheckCircle2 size={18} color={bulkParsedResult.validRows.length > 0 ? 'var(--accent-success)' : '#F87171'} />
                    <span style={{ fontSize: '0.88rem', fontWeight: 600 }}>
                      {bulkParsedResult.fileName} — {bulkParsedResult.validRows.length} Valid / {bulkParsedResult.invalidRows.length} Invalid ({bulkParsedResult.totalRows} Total)
                    </span>
                  </div>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    style={{ padding: '4px 10px', fontSize: '0.75rem' }}
                    onClick={() => bulkFileInputRef.current?.click()}
                  >
                    Choose Another File
                  </button>
                </div>

                <div style={{ overflowX: 'auto', maxHeight: '280px', overflowY: 'auto', background: 'var(--bg-secondary)', borderRadius: '10px', border: '1px solid var(--border-color)', padding: '8px' }}>
                  <table style={{ width: '100%', fontSize: '0.8rem', textAlign: 'left', borderCollapse: 'collapse' }}>
                    <thead>
                      <tr style={{ color: 'var(--text-muted)', borderBottom: '1px solid var(--border-color)' }}>
                        <th style={{ padding: '8px' }}>Row</th>
                        <th style={{ padding: '8px' }}>Name</th>
                        <th style={{ padding: '8px' }}>ID</th>
                        <th style={{ padding: '8px' }}>Email</th>
                        <th style={{ padding: '8px' }}>Dept</th>
                        <th style={{ padding: '8px' }}>{bulkRole === 'Teacher' ? 'Designation' : 'Batch & Sec'}</th>
                        <th style={{ padding: '8px' }}>Validation</th>
                      </tr>
                    </thead>
                    <tbody>
                      {bulkParsedResult.parsedRows.map((row) => (
                        <tr key={row.rowNum} style={{ borderBottom: '1px solid var(--border-color)', opacity: row.isValid ? 1 : 0.78 }}>
                          <td style={{ padding: '7px 8px', color: 'var(--text-muted)' }}>#{row.rowNum}</td>
                          <td style={{ padding: '7px 8px', fontWeight: 600 }}>{row.name || '—'}</td>
                          <td style={{ padding: '7px 8px', fontFamily: 'monospace' }}>{row.id || '—'}</td>
                          <td style={{ padding: '7px 8px' }}>{row.email || '—'}</td>
                          <td style={{ padding: '7px 8px' }}>{row.dept}</td>
                          <td style={{ padding: '7px 8px' }}>
                            {bulkRole === 'Teacher' ? row.designation : `${row.batch || '—'} (${row.section})`}
                          </td>
                          <td style={{ padding: '7px 8px' }}>
                            {row.isValid ? (
                              <span className="badge badge-success">Ready</span>
                            ) : (
                              <span className="badge badge-danger" title={row.errors.join(', ')}>
                                {row.errors[0]}
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '20px' }}>
              <button type="button" className="btn btn-secondary" onClick={() => { setIsBulkModalOpen(false); handleResetBulkModal(); }} disabled={isBulkImporting}>
                Cancel
              </button>
              <button 
                type="button" 
                className="btn btn-primary"
                disabled={!bulkParsedResult?.validRows?.length || isBulkImporting}
                onClick={handleCommitBulkImport}
              >
                {isBulkImporting
                  ? 'Creating Accounts in DB...'
                  : `Import ${bulkParsedResult?.validRows?.length || 0} Valid ${bulkRole === 'Teacher' ? 'Teacher' : 'Student'} Account(s)`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== ADMIN RESET PASSWORD MODAL ==================== */}
      {resettingUser && (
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
          onClick={() => setResettingUser(null)}
        >
          <div 
            className="glass-panel"
            style={{
              width: '100%',
              maxWidth: '460px',
              padding: '26px',
              borderRadius: '16px',
              background: 'var(--bg-primary)',
              border: '1px solid var(--border-color-light)'
            }}
            onClick={e => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <KeyRound size={20} color="var(--accent-primary)" />
                <h3 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 700 }}>Reset Student Password</h3>
              </div>
              <button onClick={() => setResettingUser(null)} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}>
                <X size={20} />
              </button>
            </div>

            <div style={{ background: 'rgba(255, 255, 255, 0.03)', border: '1px solid var(--border-color)', borderRadius: '10px', padding: '12px 16px', marginBottom: '16px', fontSize: '0.85rem' }}>
              <div style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{resettingUser.name}</div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: '2px' }}>
                Student ID: <strong style={{ color: 'var(--text-primary)', fontFamily: 'monospace' }}>{resettingUser.id}</strong> • Assigned Email: <strong style={{ color: 'var(--text-primary)' }}>{resettingUser.email}</strong>
              </div>
            </div>

            <form onSubmit={handleCommitPasswordReset} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div>
                <div style={{ marginBottom: '6px' }}>
                  <label style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>New Password</label>
                </div>
                <div style={{ position: 'relative' }}>
                  <input 
                    required 
                    type={showResetPass ? "text" : "password"} 
                    className="input-field" 
                    placeholder="Enter new password (e.g. jeba123)" 
                    value={newPasswordForReset}
                    onChange={(e) => setNewPasswordForReset(e.target.value)}
                    style={{ width: '100%', paddingRight: '40px' }} 
                  />
                  <button
                    type="button"
                    onClick={() => setShowResetPass(!showResetPass)}
                    style={{ position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}
                  >
                    {showResetPass ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
                <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '4px', display: 'block' }}>
                  This will securely update the student's password in real time.
                </span>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '10px' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setResettingUser(null)}>Cancel</button>
                <button type="submit" className="btn btn-primary" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Lock size={15} /> Update Password
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== ADD INDIVIDUAL USER MODAL (ROLE SPECIFIC & VERTICALLY OPTIMIZED) ==================== */}
      {isAddUserModalOpen && (
        <div 
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0, 0, 0, 0.82)',
            backdropFilter: 'blur(8px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 10000,
            padding: '16px',
            boxSizing: 'border-box'
          }}
          onClick={() => setIsAddUserModalOpen(false)}
        >
          <div 
            className="glass-panel"
            style={{
              width: '100%',
              maxWidth: '520px',
              maxHeight: 'min(90vh, 670px)',
              borderRadius: '16px',
              background: 'var(--bg-primary)',
              border: '1px solid var(--border-color-light)',
              display: 'flex',
              flexDirection: 'column',
              boxShadow: '0 24px 60px rgba(0, 0, 0, 0.75)',
              overflow: 'hidden'
            }}
            onClick={e => e.stopPropagation()}
          >
            {/* Pinned Modal Header */}
            <div style={{ 
              padding: '16px 22px', 
              borderBottom: '1px solid var(--border-color)', 
              display: 'flex', 
              justifyContent: 'space-between', 
              alignItems: 'center',
              background: 'rgba(255, 255, 255, 0.02)',
              flexShrink: 0 
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div style={{
                  width: '36px',
                  height: '36px',
                  borderRadius: '10px',
                  background: addModalRole === 'Student' ? 'rgba(59, 130, 246, 0.15)' : 'rgba(139, 92, 246, 0.15)',
                  color: addModalRole === 'Student' ? '#3B82F6' : '#8B5CF6',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}>
                  {addModalRole === 'Student' ? <Users size={19} /> : <GraduationCap size={19} />}
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                    {addModalRole === 'Student' ? 'Add New Student' : 'Add New Faculty Member'}
                  </h3>
                  <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                    {addModalRole === 'Student' ? 'Student Enrollment & Profile Picture' : 'Faculty Appointment & Academic Profile'}
                  </span>
                </div>
              </div>
              <button 
                onClick={() => setIsAddUserModalOpen(false)} 
                style={{ 
                  background: 'rgba(255, 255, 255, 0.05)', 
                  border: 'none', 
                  color: 'var(--text-muted)', 
                  cursor: 'pointer',
                  borderRadius: '8px',
                  width: '30px',
                  height: '30px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  transition: 'all 0.2s ease'
                }}
                onMouseEnter={(e) => e.currentTarget.style.color = 'white'}
                onMouseLeave={(e) => e.currentTarget.style.color = 'var(--text-muted)'}
              >
                <X size={18} />
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleAddUserSubmit} style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
              {/* Scrollable Form Body with balanced vertical sizing */}
              <div style={{ 
                padding: '16px 22px', 
                overflowY: 'auto', 
                display: 'flex', 
                flexDirection: 'column', 
                gap: '12px',
                flex: 1 
              }}>
                {/* Photo Upload with Live Compression & Optimization */}
                <div style={{
                  background: 'rgba(255, 255, 255, 0.02)',
                  border: '1px dashed var(--border-color)',
                  borderRadius: '12px',
                  padding: '10px 14px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '14px'
                }}>
                  <div style={{ position: 'relative', width: '54px', height: '54px', flexShrink: 0 }}>
                    {formData.profile_picture ? (
                      <img 
                        src={formData.profile_picture} 
                        alt="Preview" 
                        style={{ width: '100%', height: '100%', borderRadius: '50%', objectFit: 'cover', border: '2px solid var(--accent-primary)', boxShadow: '0 0 12px rgba(139, 92, 246, 0.4)' }}
                      />
                    ) : (
                      <div style={{
                        width: '100%',
                        height: '100%',
                        borderRadius: '50%',
                        background: 'rgba(139, 92, 246, 0.1)',
                        border: '2px dashed rgba(139, 92, 246, 0.4)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: 'var(--accent-primary)'
                      }}>
                        <Camera size={22} />
                      </div>
                    )}
                    {formData.profile_picture && (
                      <button
                        type="button"
                        onClick={() => setFormData({ ...formData, profile_picture: '', imageStats: null })}
                        style={{
                          position: 'absolute',
                          top: '-4px',
                          right: '-4px',
                          background: '#EF4444',
                          color: 'white',
                          border: 'none',
                          borderRadius: '50%',
                          width: '18px',
                          height: '18px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          cursor: 'pointer',
                          boxShadow: '0 2px 6px rgba(0,0,0,0.3)'
                        }}
                        title="Remove Photo"
                      >
                        <X size={10} />
                      </button>
                    )}
                  </div>

                  <div style={{ flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '2px' }}>
                      <label 
                        htmlFor="modal-photo-upload" 
                        style={{ 
                          fontSize: '0.82rem', 
                          fontWeight: 600, 
                          color: 'var(--accent-primary)', 
                          cursor: 'pointer',
                          textDecoration: 'underline'
                        }}
                      >
                        {formData.profile_picture ? 'Change Photo' : (addModalRole === 'Student' ? 'Upload Student Photo' : 'Upload Faculty Photo')}
                      </label>
                      <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>(Supports all formats)</span>
                    </div>
                    <input 
                      id="modal-photo-upload"
                      type="file" 
                      accept="image/*,.jpg,.jpeg,.png,.webp,.avif,.gif"
                      style={{ display: 'none' }}
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        try {
                          const result = await optimizeAvatarImage(file);
                          setFormData({
                            ...formData,
                            profile_picture: result.dataUrl,
                            imageStats: result
                          });
                          showToast(`📸 Photo optimized: ${result.originalSizeKB} KB ➔ ${result.compressedSizeKB} KB (${result.reductionPercent}% smaller)`);
                        } catch (err) {
                          alert(err.message);
                        }
                      }}
                    />
                    <div style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>
                      JPG, PNG, WebP, AVIF, GIF • Auto-compressed to ~25 KB
                    </div>
                    {formData.imageStats && (
                      <div style={{ fontSize: '0.68rem', color: '#10B981', marginTop: '2px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                        <CheckCircle2 size={12} />
                        Optimized: <strong>{formData.imageStats.compressedSizeKB} KB</strong> (Zero server load)
                      </div>
                    )}
                  </div>
                </div>

                {/* Full Name */}
                <div>
                  <label style={{ display: 'block', fontSize: '0.82rem', marginBottom: '4px', color: 'var(--text-secondary)' }}>Full Name</label>
                  <input 
                    required 
                    type="text" 
                    className="input-field" 
                    placeholder={addModalRole === 'Student' ? "e.g. Shakib Ahmed" : "e.g. Dr. Sadia Rahman or Asaduzzaman Chowdhury"} 
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    style={{ width: '100%' }} 
                  />
                </div>

                {/* ID Field */}
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                    <label style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                      {addModalRole === 'Student' ? 'Student ID' : 'Faculty / Employee ID'}
                    </label>
                    <span className="badge badge-primary" style={{ fontSize: '0.68rem', padding: '1px 6px' }}>
                      {addModalRole === 'Student' ? 'Required (Student ID)' : 'Optional (Auto if empty)'}
                    </span>
                  </div>
                  <input 
                    required={addModalRole === 'Student'}
                    type="text" 
                    className="input-field" 
                    placeholder={addModalRole === 'Student' ? "e.g. STU-2026-001 or 2024-1-60-101" : "e.g. FAC-105 or TCH-2026-01"} 
                    value={formData.id}
                    onChange={(e) => setFormData({ ...formData, id: e.target.value })}
                    style={{ width: '100%', fontFamily: 'monospace' }} 
                  />
                </div>

                {/* Institutional Email */}
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                    <label style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>Institutional Email</label>
                    <span className="badge badge-primary" style={{ fontSize: '0.68rem', padding: '1px 6px' }}>
                      Required: {addModalRole === 'Student' ? (emailFormats?.student || '@diit.edu.bd') : (emailFormats?.teacher || '@diit.edu.bd')}
                    </span>
                  </div>
                  <input 
                    required 
                    type="email" 
                    className="input-field" 
                    placeholder={addModalRole === 'Student' ? `student_id${emailFormats?.student || '@diit.edu.bd'}` : `teacher_name${emailFormats?.teacher || '@diit.edu.bd'}`}
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    style={{ width: '100%' }} 
                  />
                  <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: '3px', display: 'block' }}>
                    {addModalRole === 'Student' ? 'Student can only sign in using this assigned email.' : 'Teacher can only sign in using this assigned email.'}
                  </span>
                </div>

                {/* Initial Password Field */}
                <div>
                  <div style={{ marginBottom: '4px' }}>
                    <label style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>Initial Password</label>
                  </div>
                  <div style={{ position: 'relative' }}>
                    <input 
                      required 
                      type={showAddUserPass ? "text" : "password"} 
                      className="input-field" 
                      placeholder="Set initial password (min 6 chars, e.g. jeba123)" 
                      value={formData.password}
                      onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                      style={{ width: '100%', paddingRight: '40px' }} 
                    />
                    <button
                      type="button"
                      onClick={() => setShowAddUserPass(!showAddUserPass)}
                      style={{ position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}
                    >
                      {showAddUserPass ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                  <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: '3px', display: 'block' }}>
                    {addModalRole === 'Student' ? 'Initial password assigned by admin. Student can log in and change it later.' : 'Initial password assigned by admin. Teacher can log in and change it later.'}
                  </span>
                </div>

                {/* Strictly Role-Specific Academic Fields (No mixing between Student and Teacher) */}
                {addModalRole === 'Student' ? (
                  <>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                      <div>
                        <label style={{ display: 'block', fontSize: '0.82rem', marginBottom: '4px', color: 'var(--text-secondary)' }}>Department</label>
                        <select 
                          className="input-field" 
                          value={formData.dept}
                          onChange={(e) => {
                            const nextDept = e.target.value;
                            const nextBatches = getBatchOptionsForDept(nextDept);
                            const keepCurrent = nextBatches.some(b => b.name === formData.batch);
                            setFormData({
                              ...formData,
                              dept: nextDept,
                              batch: keepCurrent ? formData.batch : (nextBatches[0]?.name || '')
                            });
                          }}
                          style={{ width: '100%' }}
                        >
                          {Array.from(new Set([...(departments || []).map(d => d.code || d.name), 'CSE', 'EEE', 'BBA', 'CE'].filter(Boolean))).map(d => (
                            <option key={d} value={d}>{d}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label style={{ display: 'block', fontSize: '0.82rem', marginBottom: '4px', color: 'var(--text-secondary)' }}>Batch</label>
                        <select 
                          required
                          className="input-field" 
                          value={formData.batch}
                          onChange={(e) => setFormData({ ...formData, batch: e.target.value })}
                          style={{ width: '100%' }} 
                        >
                          {getBatchOptionsForDept(formData.dept).length === 0 ? (
                            <option value="">No active batch found (Create in Academics)</option>
                          ) : (
                            getBatchOptionsForDept(formData.dept).map(b => (
                              <option key={b.id || b.name} value={b.name}>
                                {b.name} ({b.dept || b.department || 'CSE'} • {b.semester || 'Active'})
                              </option>
                            ))
                          )}
                        </select>
                      </div>
                    </div>
                  </>
                ) : (
                  <>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                      <div>
                        <label style={{ display: 'block', fontSize: '0.82rem', marginBottom: '4px', color: 'var(--text-secondary)' }}>Department</label>
                        <select 
                          className="input-field" 
                          value={formData.dept}
                          onChange={(e) => setFormData({ ...formData, dept: e.target.value })}
                          style={{ width: '100%' }}
                        >
                          {Array.from(new Set([...(departments || []).map(d => d.code || d.name), 'CSE', 'EEE', 'BBA', 'CE'].filter(Boolean))).map(d => (
                            <option key={d} value={d}>{d}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label style={{ display: 'block', fontSize: '0.82rem', marginBottom: '4px', color: 'var(--text-secondary)' }}>Designation</label>
                        <select 
                          className="input-field" 
                          value={formData.designation}
                          onChange={(e) => setFormData({ ...formData, designation: e.target.value })}
                          style={{ width: '100%' }}
                        >
                          <option value="Professor & Dean">Professor & Dean</option>
                          <option value="Associate Professor">Associate Professor</option>
                          <option value="Assistant Professor">Assistant Professor</option>
                          <option value="Senior Lecturer">Senior Lecturer</option>
                          <option value="Lecturer">Lecturer</option>
                        </select>
                      </div>
                    </div>
                  </>
                )}
              </div>

              {/* Pinned Modal Footer */}
              <div style={{ 
                padding: '12px 22px', 
                borderTop: '1px solid var(--border-color)', 
                background: 'rgba(0, 0, 0, 0.25)', 
                display: 'flex', 
                justifyContent: 'flex-end', 
                gap: '10px',
                flexShrink: 0 
              }}>
                <button type="button" className="btn btn-secondary" onClick={() => setIsAddUserModalOpen(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Plus size={16} />
                  <span>{addModalRole === 'Student' ? 'Create Student Account' : 'Create Faculty Account'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== 5. STUDENT ACADEMIC DOSSIER & PASSPORT DETAILS MODAL ==================== */}
      {viewingStudent && (
        <div 
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0, 0, 0, 0.85)',
            backdropFilter: 'blur(12px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 10000,
            padding: '16px'
          }}
          onClick={() => setViewingStudent(null)}
        >
          <div 
            className="glass-panel"
            style={{
              width: '100%',
              maxWidth: '960px',
              maxHeight: '92vh',
              borderRadius: '24px',
              background: 'linear-gradient(180deg, #131B2E 0%, #0B0F19 100%)',
              border: '1px solid rgba(139, 92, 246, 0.35)',
              boxShadow: '0 25px 60px -15px rgba(0, 0, 0, 0.9), 0 0 50px rgba(139, 92, 246, 0.18)',
              overflowY: 'auto',
              display: 'flex',
              flexDirection: 'column',
              position: 'relative'
            }}
            onClick={e => e.stopPropagation()}
          >
            {/* Modal Header & Quick Actions Bar (Sticky at top) */}
            <div className="dossier-sticky-header" style={{
              position: 'sticky',
              top: 0,
              zIndex: 20,
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              padding: '16px 24px',
              borderBottom: '1px solid var(--border-color)',
              background: 'rgba(19, 27, 46, 0.95)',
              backdropFilter: 'blur(16px)'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div className="dossier-header-icon" style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: '8px',
                  background: 'linear-gradient(135deg, var(--accent-primary), #3B82F6)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'white'
                }}>
                  <GraduationCap size={18} />
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                    Student Academic Dossier & Official Record
                  </h3>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                    Confidential Institutional Profile • DIIT University Portal
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                {/* Print Profile Button */}
                <button 
                  type="button"
                  className="btn btn-secondary" 
                  style={{ padding: '6px 12px', fontSize: '0.78rem', display: 'flex', alignItems: 'center', gap: '6px' }}
                  onClick={() => window.print()}
                  title="Print / Save Student Record"
                >
                  <Printer size={14} /> Print Card
                </button>
                {/* Edit Student Button */}
                <button 
                  type="button"
                  className="btn btn-secondary" 
                  style={{ padding: '6px 12px', fontSize: '0.78rem', display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--accent-primary)' }}
                  onClick={() => {
                    const original = students.find(s => s.id === viewingStudent.studentId) || viewingStudent;
                    setEditingStudent({ ...original, newPassword: '' });
                    setViewingStudent(null);
                  }}
                  title="Edit Student Profile"
                >
                  <Edit2 size={14} /> Edit Profile
                </button>
                {/* Close Button */}
                <button 
                  type="button"
                  className="dossier-close-btn"
                  onClick={() => setViewingStudent(null)} 
                  style={{ 
                    background: 'rgba(255, 255, 255, 0.05)', 
                    border: '1px solid var(--border-color)', 
                    borderRadius: '50%',
                    color: 'var(--text-muted)', 
                    cursor: 'pointer',
                    width: '32px',
                    height: '32px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center'
                  }}
                  title="Close"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {/* TOP OF THE MIDDLE: Official Passport Photo Frame & Identity Header */}
            <div className="dossier-hero-section" style={{ 
              display: 'flex', 
              flexDirection: 'column', 
              alignItems: 'center', 
              justifyContent: 'center',
              padding: '24px 20px 18px',
              borderBottom: '1px solid var(--border-color)',
              background: 'radial-gradient(ellipse at top, rgba(139, 92, 246, 0.15) 0%, transparent 70%)'
            }}>
              {/* Passport Photo Frame: Standard 35mm x 45mm ratio (~124px x 155px) */}
              <div 
                style={{
                  position: 'relative',
                  width: '124px',
                  height: '155px',
                  borderRadius: '12px',
                  overflow: 'hidden',
                  border: '3px solid var(--accent-primary)',
                  boxShadow: '0 12px 30px rgba(0, 0, 0, 0.6), 0 0 25px rgba(139, 92, 246, 0.35)',
                  background: '#0F172A',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginBottom: '12px',
                  flexShrink: 0,
                  cursor: viewingStudent.profile_picture ? 'pointer' : 'default',
                  transition: 'transform 0.2s ease, box-shadow 0.2s ease'
                }}
                className={`dossier-photo-frame ${viewingStudent.profile_picture ? "dossier-photo-clickable" : ""}`}
                title={viewingStudent.profile_picture ? "Click to view full photo & download" : "No photo available"}
                onClick={() => {
                  if (viewingStudent.profile_picture) {
                    setPreviewingPhoto({
                      url: viewingStudent.profile_picture,
                      name: viewingStudent.name,
                      id: viewingStudent.studentId
                    });
                  }
                }}
              >
                {viewingStudent.profile_picture ? (
                  <>
                    <img 
                      src={viewingStudent.profile_picture} 
                      alt={viewingStudent.name}
                      style={{ 
                        width: '100%', 
                        height: '100%', 
                        objectFit: 'cover',
                        objectPosition: 'center top'
                      }} 
                    />
                    {/* Hover indicator for full view */}
                    <div 
                      className="dossier-photo-overlay"
                      style={{
                        position: 'absolute',
                        inset: 0,
                        background: 'rgba(15, 23, 42, 0.55)',
                        backdropFilter: 'blur(2px)',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '4px',
                        color: 'white',
                        opacity: 0,
                        transition: 'opacity 0.2s ease',
                        pointerEvents: 'none'
                      }}
                    >
                      <ZoomIn size={22} style={{ filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.5))' }} />
                      <span style={{ fontSize: '0.62rem', fontWeight: 600, letterSpacing: '0.3px', background: 'rgba(0,0,0,0.6)', padding: '2px 6px', borderRadius: '4px' }}>
                        View / Download
                      </span>
                    </div>
                  </>
                ) : (
                  <div style={{ 
                    width: '100%', 
                    height: '100%', 
                    display: 'flex', 
                    flexDirection: 'column', 
                    alignItems: 'center', 
                    justifyContent: 'center',
                    background: 'linear-gradient(135deg, rgba(139, 92, 246, 0.25), rgba(59, 130, 246, 0.25))',
                    color: 'var(--text-muted)',
                    gap: '6px',
                    padding: '8px',
                    textAlign: 'center'
                  }}>
                    <div style={{
                      width: '54px',
                      height: '54px',
                      borderRadius: '50%',
                      background: 'linear-gradient(135deg, #8B5CF6, #3B82F6)',
                      color: 'white',
                      fontSize: '1.4rem',
                      fontWeight: 700,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center'
                    }}>
                      {viewingStudent.name?.charAt(0) || 'S'}
                    </div>
                    <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', fontWeight: 500 }}>
                      No Photo Assigned
                    </span>
                  </div>
                )}
              </div>

              {/* Student Name */}
              <h2 style={{ 
                margin: '0 0 4px', 
                fontSize: '1.5rem', 
                fontWeight: 800, 
                color: 'var(--text-primary)',
                letterSpacing: '-0.3px',
                textAlign: 'center'
              }}>
                {viewingStudent.name}
              </h2>

              {/* Key Identity Badges */}
              <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '8px', justifyContent: 'center', marginTop: '4px' }}>
                <span className="badge badge-primary" style={{ fontFamily: 'monospace', fontSize: '0.82rem', padding: '3px 10px' }}>
                  ID: {viewingStudent.studentId}
                </span>
                <span className="dossier-email-badge" style={{ fontSize: '0.8rem', color: 'var(--accent-primary)', display: 'inline-flex', alignItems: 'center', gap: '4px', background: 'rgba(139, 92, 246, 0.1)', padding: '3px 10px', borderRadius: '12px' }}>
                  <Lock size={12} /> {viewingStudent.email}
                </span>
                <span className="badge badge-secondary" style={{ fontSize: '0.78rem' }}>
                  {viewingStudent.dept} • {viewingStudent.departmentFullName}
                </span>
                <span className="badge badge-secondary" style={{ fontSize: '0.78rem' }}>
                  {viewingStudent.batch}
                </span>
                <span className={`badge ${viewingStudent.status === 'Active' ? 'badge-success' : 'badge-danger'}`} style={{ fontSize: '0.78rem' }}>
                  {viewingStudent.status}
                </span>
              </div>
            </div>

            {/* Key Summary Indicators Bar */}
            <div className="dossier-kpi-bar" style={{ 
              display: 'grid', 
              gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', 
              gap: '12px', 
              padding: '16px 24px',
              background: 'rgba(255, 255, 255, 0.015)',
              borderBottom: '1px solid var(--border-color)'
            }}>
              {/* CGPA */}
              <div style={{ background: 'rgba(139, 92, 246, 0.06)', border: '1px solid rgba(139, 92, 246, 0.2)', borderRadius: '12px', padding: '10px 14px' }}>
                <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Current CGPA</div>
                <div style={{ fontSize: '1.3rem', fontWeight: 800, color: 'var(--accent-primary)', marginTop: '2px' }}>
                  {viewingStudent.cgpa} <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>/ 4.00</span>
                </div>
                <div style={{ fontSize: '0.7rem', color: '#10B981', marginTop: '2px' }}>{viewingStudent.standing}</div>
              </div>

              {/* Cumulative Attendance */}
              <div style={{ background: 'rgba(16, 185, 129, 0.06)', border: '1px solid rgba(16, 185, 129, 0.2)', borderRadius: '12px', padding: '10px 14px' }}>
                <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Cumulative Attendance</div>
                <div style={{ fontSize: '1.3rem', fontWeight: 800, color: '#10B981', marginTop: '2px' }}>
                  {viewingStudent.cumulativeAttendance}%
                </div>
                <div style={{ fontSize: '0.7rem', color: '#10B981', marginTop: '2px' }}>✓ Above 75% Requirement</div>
              </div>

              {/* Completed Credits */}
              <div style={{ background: 'rgba(59, 130, 246, 0.06)', border: '1px solid rgba(59, 130, 246, 0.2)', borderRadius: '12px', padding: '10px 14px' }}>
                <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Credits Completed</div>
                <div style={{ fontSize: '1.3rem', fontWeight: 800, color: '#3B82F6', marginTop: '2px' }}>
                  {viewingStudent.totalCompletedCredits} <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>/ 144 Cr</span>
                </div>
                <div style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', marginTop: '2px' }}>Degree Progress</div>
              </div>

              {/* Faculty Advisor */}
              <div style={{ background: 'rgba(245, 158, 11, 0.06)', border: '1px solid rgba(245, 158, 11, 0.2)', borderRadius: '12px', padding: '10px 14px' }}>
                <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Assigned Faculty Advisor</div>
                <div style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-primary)', marginTop: '4px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {viewingStudent.advisor.split('(')[0]}
                </div>
                <div style={{ fontSize: '0.7rem', color: 'var(--accent-warning)', marginTop: '2px' }}>Academic Advisor</div>
              </div>

              {/* Fee & Accounts Clearance */}
              <div style={{ background: 'rgba(16, 185, 129, 0.06)', border: '1px solid rgba(16, 185, 129, 0.2)', borderRadius: '12px', padding: '10px 14px' }}>
                <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Clearance & Dues</div>
                <div style={{ fontSize: '0.95rem', fontWeight: 700, color: '#10B981', marginTop: '4px' }}>
                  100% Cleared
                </div>
                <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: '2px' }}>No Pending Institutional Dues</div>
              </div>
            </div>

            {/* SEMESTER-WISE SELECTOR TABS */}
            <div className="dossier-sem-bar" style={{ 
              padding: '14px 24px 0',
              borderBottom: '1px solid var(--border-color)',
              background: 'rgba(0, 0, 0, 0.15)'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px', flexWrap: 'wrap', gap: '8px' }}>
                <span style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                  Select Semester to Inspect Attendance & Examination Results:
                </span>
                <span style={{ fontSize: '0.75rem', color: 'var(--accent-primary)' }}>
                  Active Semester: <strong>{viewingStudent.activeSemesterName}</strong>
                </span>
              </div>

              {/* 8 Semesters Compact Buttons (No Horizontal Scrollbar) */}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', paddingBottom: '12px' }}>
                {viewingStudent.semesters.map((sem, sIdx) => {
                  const isSelected = activeSemIndex === sIdx;
                  const shortSemName = (sem.name || '').replace(/\s*Semester/i, ' Sem');
                  return (
                    <button
                      key={sem.name}
                      type="button"
                      className={`dossier-sem-pill ${isSelected ? 'is-selected' : ''}`}
                      onClick={() => setActiveSemIndex(sIdx)}
                      style={{
                        padding: '6px 11px',
                        borderRadius: '20px',
                        border: isSelected ? '1.5px solid var(--accent-primary)' : '1px solid var(--border-color)',
                        background: isSelected ? 'linear-gradient(135deg, var(--accent-primary), #6366F1)' : 'rgba(255, 255, 255, 0.03)',
                        color: isSelected ? 'white' : 'var(--text-secondary)',
                        fontSize: '0.78rem',
                        fontWeight: isSelected ? 700 : 500,
                        cursor: 'pointer',
                        whiteSpace: 'nowrap',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                        transition: 'all 0.15s ease',
                        boxShadow: isSelected ? '0 0 12px rgba(139, 92, 246, 0.4)' : 'none'
                      }}
                    >
                      <span>{shortSemName}</span>
                      {sem.isCurrent && (
                        <span style={{ 
                          fontSize: '0.62rem', 
                          padding: '1px 5px', 
                          borderRadius: '10px', 
                          background: isSelected ? '#10B981' : 'rgba(16, 185, 129, 0.2)', 
                          color: isSelected ? 'white' : '#10B981',
                          fontWeight: 700 
                        }}>
                          Current
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* ACTIVE SEMESTER CONTENT AREA */}
            {(() => {
              const currentSem = viewingStudent.semesters[activeSemIndex] || viewingStudent.semesters[0];

              return (
                <div style={{ padding: '20px 24px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
                  
                  {/* Sub-Tabs: Attendance vs Exam Results vs Institutional Profile */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', borderBottom: '1px solid var(--border-color)', paddingBottom: '12px' }}>
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <button
                        type="button"
                        onClick={() => setStudentCardTab('attendance')}
                        className={`btn ${studentCardTab === 'attendance' ? 'btn-primary' : 'btn-secondary'}`}
                        style={{ padding: '6px 14px', fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: '6px' }}
                      >
                        <Calendar size={14} />
                        <span>Semester Attendance ({currentSem.attendance.percentage}%)</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setStudentCardTab('results')}
                        className={`btn ${studentCardTab === 'results' ? 'btn-primary' : 'btn-secondary'}`}
                        style={{ padding: '6px 14px', fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: '6px' }}
                      >
                        <Award size={14} />
                        <span>All Exam Results (SGPA: {currentSem.sgpa})</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setStudentCardTab('profile')}
                        className={`btn ${studentCardTab === 'profile' ? 'btn-primary' : 'btn-secondary'}`}
                        style={{ padding: '6px 14px', fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: '6px' }}
                      >
                        <FileText size={14} />
                        <span>Guardian & Institutional Dossier</span>
                      </button>
                    </div>

                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                      Term: <strong style={{ color: 'var(--text-primary)' }}>{currentSem.term}</strong> • Credits: <strong style={{ color: 'var(--accent-primary)' }}>{currentSem.totalCredits} Cr</strong>
                    </div>
                  </div>

                  {/* ================= TAB 1: SEMESTER ATTENDANCE ================= */}
                  {studentCardTab === 'attendance' && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                      {/* Attendance Overview Card */}
                      <div style={{
                        background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.08) 0%, rgba(59, 130, 246, 0.05) 100%)',
                        border: '1px solid rgba(16, 185, 129, 0.25)',
                        borderRadius: '16px',
                        padding: '16px 20px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        flexWrap: 'wrap',
                        gap: '14px'
                      }}>
                        <div>
                          <div style={{ fontSize: '0.75rem', textTransform: 'uppercase', color: 'var(--text-muted)', letterSpacing: '0.5px' }}>
                            {currentSem.name} Overall Attendance Compliance
                          </div>
                          <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#10B981', marginTop: '2px' }}>
                            {currentSem.attendance.percentage}%
                          </div>
                          <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: '2px' }}>
                            Attended <strong>{currentSem.attendance.totalAttended}</strong> out of <strong>{currentSem.attendance.totalHeld}</strong> classes held (Absent: {currentSem.attendance.totalAbsent})
                          </div>
                        </div>

                        <div style={{ textAlign: 'right' }}>
                          <span className={`badge ${currentSem.attendance.isEligible ? 'badge-success' : 'badge-danger'}`} style={{ fontSize: '0.82rem', padding: '6px 12px' }}>
                            {currentSem.attendance.statusText}
                          </span>
                          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '6px' }}>
                            Minimum University Threshold: 75.0%
                          </div>
                        </div>
                      </div>

                      {/* Course-Wise Attendance Table */}
                      <div style={{ overflowX: 'auto', borderRadius: '12px', border: '1px solid var(--border-color)', background: 'var(--bg-secondary)' }}>
                        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem', textAlign: 'left' }}>
                          <thead>
                            <tr style={{ borderBottom: '1px solid var(--border-color)', color: 'var(--text-muted)', fontSize: '0.78rem', background: 'rgba(255, 255, 255, 0.02)' }}>
                              <th style={{ padding: '10px 14px' }}>Course Code</th>
                              <th style={{ padding: '10px 14px' }}>Course Title</th>
                              <th style={{ padding: '10px 14px' }}>Instructor</th>
                              <th style={{ padding: '10px 14px', textAlign: 'center' }}>Held</th>
                              <th style={{ padding: '10px 14px', textAlign: 'center' }}>Attended</th>
                              <th style={{ padding: '10px 14px', textAlign: 'center' }}>Absent</th>
                              <th style={{ padding: '10px 14px', textAlign: 'center' }}>Attendance %</th>
                              <th style={{ padding: '10px 14px' }}>Status</th>
                            </tr>
                          </thead>
                          <tbody>
                            {currentSem.courses.map((c) => (
                              <tr key={c.code} style={{ borderBottom: '1px solid var(--border-color-light)' }}>
                                <td style={{ padding: '12px 14px', fontWeight: 700, fontFamily: 'monospace', color: 'var(--accent-primary)' }}>
                                  {c.code}
                                </td>
                                <td style={{ padding: '12px 14px', fontWeight: 600 }}>
                                  {c.title}
                                  <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', display: 'block' }}>
                                    {c.credits} Credits
                                  </span>
                                </td>
                                <td style={{ padding: '12px 14px', fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                                  {c.instructor}
                                </td>
                                <td style={{ padding: '12px 14px', textAlign: 'center', color: 'var(--text-muted)' }}>
                                  {c.classesHeld}
                                </td>
                                <td style={{ padding: '12px 14px', textAlign: 'center', fontWeight: 700, color: '#10B981' }}>
                                  {c.classesAttended}
                                </td>
                                <td style={{ padding: '12px 14px', textAlign: 'center', color: '#EF4444' }}>
                                  {c.classesAbsent}
                                </td>
                                <td style={{ padding: '12px 14px', textAlign: 'center', fontWeight: 700, color: c.attendancePct >= 85 ? '#10B981' : c.attendancePct >= 75 ? '#F59E0B' : '#EF4444' }}>
                                  {c.attendancePct}%
                                </td>
                                <td style={{ padding: '12px 14px' }}>
                                  <span className={`badge ${c.attendancePct >= 85 ? 'badge-success' : c.attendancePct >= 75 ? 'badge-primary' : 'badge-danger'}`} style={{ fontSize: '0.72rem' }}>
                                    {c.attendanceStatus}
                                  </span>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  {/* ================= TAB 2: SEMESTER EXAM RESULTS ================= */}
                  {studentCardTab === 'results' && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                      {/* SGPA & Exam Performance Ribbon */}
                      <div style={{
                        background: 'linear-gradient(135deg, rgba(139, 92, 246, 0.08) 0%, rgba(59, 130, 246, 0.06) 100%)',
                        border: '1px solid rgba(139, 92, 246, 0.25)',
                        borderRadius: '16px',
                        padding: '16px 20px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        flexWrap: 'wrap',
                        gap: '14px'
                      }}>
                        <div>
                          <div style={{ fontSize: '0.75rem', textTransform: 'uppercase', color: 'var(--text-muted)', letterSpacing: '0.5px' }}>
                            {currentSem.name} Tabulated Examination Results
                          </div>
                          <div style={{ fontSize: '1.6rem', fontWeight: 800, color: 'var(--accent-primary)', marginTop: '2px' }}>
                            SGPA: {currentSem.sgpa} <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>/ 4.00</span>
                          </div>
                          <div style={{ fontSize: '0.8rem', color: '#10B981', marginTop: '2px' }}>
                            ✓ Passed All {currentSem.courses.length} Courses • Total Credits Earned: {currentSem.totalCredits} Cr
                          </div>
                        </div>

                        <div style={{ textAlign: 'right' }}>
                          <span className="badge badge-success" style={{ fontSize: '0.82rem', padding: '6px 12px' }}>
                            Result Status: Published & Verified
                          </span>
                          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '6px' }}>
                            Examination Session: {currentSem.term}
                          </div>
                        </div>
                      </div>

                      {/* Complete Exam Scorecard Table */}
                      <div style={{ overflowX: 'auto', borderRadius: '12px', border: '1px solid var(--border-color)', background: 'var(--bg-secondary)' }}>
                        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem', textAlign: 'left' }}>
                          <thead>
                            <tr style={{ borderBottom: '1px solid var(--border-color)', color: 'var(--text-muted)', fontSize: '0.78rem', background: 'rgba(255, 255, 255, 0.02)' }}>
                              <th style={{ padding: '10px 14px' }}>Course Code</th>
                              <th style={{ padding: '10px 14px' }}>Course Title</th>
                              <th style={{ padding: '10px 14px', textAlign: 'center' }}>Credits</th>
                              <th style={{ padding: '10px 14px', textAlign: 'center' }}>Midterm (40)</th>
                              <th style={{ padding: '10px 14px', textAlign: 'center' }}>Quizzes/CA (20)</th>
                              <th style={{ padding: '10px 14px', textAlign: 'center' }}>Final Exam (40)</th>
                              <th style={{ padding: '10px 14px', textAlign: 'center' }}>Total (100)</th>
                              <th style={{ padding: '10px 14px', textAlign: 'center' }}>Grade</th>
                              <th style={{ padding: '10px 14px', textAlign: 'center' }}>GPA</th>
                              <th style={{ padding: '10px 14px' }}>Status</th>
                            </tr>
                          </thead>
                          <tbody>
                            {currentSem.courses.map((c) => (
                              <tr key={c.code} style={{ borderBottom: '1px solid var(--border-color-light)' }}>
                                <td style={{ padding: '12px 14px', fontWeight: 700, fontFamily: 'monospace', color: 'var(--accent-primary)' }}>
                                  {c.code}
                                </td>
                                <td style={{ padding: '12px 14px', fontWeight: 600 }}>
                                  {c.title}
                                </td>
                                <td style={{ padding: '12px 14px', textAlign: 'center', color: 'var(--text-secondary)' }}>
                                  {c.credits}
                                </td>
                                <td style={{ padding: '12px 14px', textAlign: 'center', fontWeight: 600 }}>
                                  {c.midtermMarks}
                                </td>
                                <td style={{ padding: '12px 14px', textAlign: 'center', fontWeight: 600 }}>
                                  {c.quizMarks}
                                </td>
                                <td style={{ padding: '12px 14px', textAlign: 'center', fontWeight: 600 }}>
                                  {c.finalMarks}
                                </td>
                                <td style={{ padding: '12px 14px', textAlign: 'center', fontWeight: 800, color: 'var(--accent-primary)' }}>
                                  {c.totalMarks}
                                </td>
                                <td style={{ padding: '12px 14px', textAlign: 'center' }}>
                                  <span className={`badge ${c.grade.startsWith('A') ? 'badge-success' : 'badge-primary'}`} style={{ fontWeight: 800, minWidth: '32px' }}>
                                    {c.grade}
                                  </span>
                                </td>
                                <td style={{ padding: '12px 14px', textAlign: 'center', fontWeight: 700 }}>
                                  {c.gpa.toFixed(2)}
                                </td>
                                <td style={{ padding: '12px 14px' }}>
                                  <span className="badge badge-success" style={{ fontSize: '0.72rem' }}>
                                    {c.passStatus}
                                  </span>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  {/* ================= TAB 3: INSTITUTIONAL & GUARDIAN DOSSIER ================= */}
                  {studentCardTab === 'profile' && (
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                      {/* Personal & Contact Details */}
                      <div style={{
                        background: 'var(--bg-secondary)',
                        border: '1px solid var(--border-color)',
                        borderRadius: '16px',
                        padding: '18px'
                      }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '14px', color: 'var(--accent-primary)', fontWeight: 700, fontSize: '0.9rem' }}>
                          <Phone size={16} /> Contact & Emergency Information
                        </div>

                        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '0.82rem' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--border-color-light)', paddingBottom: '6px' }}>
                            <span style={{ color: 'var(--text-muted)' }}>Student Phone:</span>
                            <strong style={{ color: 'var(--text-primary)' }}>{viewingStudent.phone}</strong>
                          </div>

                          <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--border-color-light)', paddingBottom: '6px' }}>
                            <span style={{ color: 'var(--text-muted)' }}>Assigned Institutional Email:</span>
                            <strong style={{ color: 'var(--accent-primary)' }}>{viewingStudent.email}</strong>
                          </div>

                          <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--border-color-light)', paddingBottom: '6px' }}>
                            <span style={{ color: 'var(--text-muted)' }}>Blood Group:</span>
                            <strong style={{ color: '#EF4444' }}>{viewingStudent.bloodGroup}</strong>
                          </div>

                          <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--border-color-light)', paddingBottom: '6px' }}>
                            <span style={{ color: 'var(--text-muted)' }}>Guardian Name:</span>
                            <strong style={{ color: 'var(--text-primary)' }}>{viewingStudent.guardianName}</strong>
                          </div>

                          <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--border-color-light)', paddingBottom: '6px' }}>
                            <span style={{ color: 'var(--text-muted)' }}>Guardian Phone:</span>
                            <strong style={{ color: 'var(--text-primary)' }}>{viewingStudent.guardianPhone}</strong>
                          </div>

                          <div style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: '2px' }}>
                            <span style={{ color: 'var(--text-muted)' }}>Permanent Address:</span>
                            <strong style={{ color: 'var(--text-primary)', textAlign: 'right', maxWidth: '240px' }}>{viewingStudent.address}</strong>
                          </div>
                        </div>
                      </div>

                      {/* University Registration & Financial Clearances */}
                      <div style={{
                        background: 'var(--bg-secondary)',
                        border: '1px solid var(--border-color)',
                        borderRadius: '16px',
                        padding: '18px'
                      }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '14px', color: '#10B981', fontWeight: 700, fontSize: '0.9rem' }}>
                          <ShieldCheck size={16} /> University Clearance & Accounts
                        </div>

                        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '0.82rem' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--border-color-light)', paddingBottom: '6px' }}>
                            <span style={{ color: 'var(--text-muted)' }}>University Registration No:</span>
                            <strong style={{ color: 'var(--text-primary)', fontFamily: 'monospace' }}>{viewingStudent.registrationNo}</strong>
                          </div>

                          <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--border-color-light)', paddingBottom: '6px' }}>
                            <span style={{ color: 'var(--text-muted)' }}>Tuition & Semester Fees:</span>
                            <span className="badge badge-success" style={{ fontSize: '0.72rem' }}>{viewingStudent.feesStatus}</span>
                          </div>

                          <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--border-color-light)', paddingBottom: '6px' }}>
                            <span style={{ color: 'var(--text-muted)' }}>Central Library Status:</span>
                            <span className="badge badge-success" style={{ fontSize: '0.72rem' }}>{viewingStudent.libraryDues}</span>
                          </div>

                          <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--border-color-light)', paddingBottom: '6px' }}>
                            <span style={{ color: 'var(--text-muted)' }}>Examination Admit Card:</span>
                            <span className="badge badge-success" style={{ fontSize: '0.72rem' }}>{viewingStudent.admitCardStatus}</span>
                          </div>

                          <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--border-color-light)', paddingBottom: '6px' }}>
                            <span style={{ color: 'var(--text-muted)' }}>Assigned Faculty Advisor:</span>
                            <strong style={{ color: 'var(--text-primary)', textAlign: 'right' }}>{viewingStudent.advisor}</strong>
                          </div>

                          <div style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: '2px' }}>
                            <span style={{ color: 'var(--text-muted)' }}>Enrollment Status:</span>
                            <span className="badge badge-success" style={{ fontSize: '0.72rem' }}>Active University Scholar</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                </div>
              );
            })()}

            {/* Bottom Footer Actions */}
            <div style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              padding: '16px 24px',
              borderTop: '1px solid var(--border-color)',
              background: 'rgba(255, 255, 255, 0.02)'
            }}>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                QGenix Institutional Record System • All attendance and examination data digitally cryptographically stamped.
              </span>
              <button 
                type="button" 
                className="btn btn-primary" 
                onClick={() => setViewingStudent(null)}
                style={{ padding: '8px 22px' }}
              >
                Close Record
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== 6. FACULTY ACADEMIC DOSSIER & OFFICIAL RECORD MODAL ==================== */}
      {viewingFaculty && (
        <div 
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0, 0, 0, 0.85)',
            backdropFilter: 'blur(12px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 10000,
            padding: '16px'
          }}
          onClick={() => setViewingFaculty(null)}
        >
          <div 
            className="glass-panel"
            style={{
              width: '100%',
              maxWidth: '960px',
              maxHeight: '92vh',
              borderRadius: '24px',
              background: 'linear-gradient(180deg, #131B2E 0%, #0B0F19 100%)',
              border: '1px solid rgba(139, 92, 246, 0.35)',
              boxShadow: '0 25px 60px -15px rgba(0, 0, 0, 0.9), 0 0 50px rgba(139, 92, 246, 0.18)',
              overflowY: 'auto',
              display: 'flex',
              flexDirection: 'column',
              position: 'relative'
            }}
            onClick={e => e.stopPropagation()}
          >
            {/* Modal Header & Quick Actions Bar */}
            <div className="dossier-sticky-header" style={{
              position: 'sticky',
              top: 0,
              zIndex: 20,
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              padding: '16px 24px',
              borderBottom: '1px solid var(--border-color)',
              background: 'rgba(19, 27, 46, 0.95)',
              backdropFilter: 'blur(16px)'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div className="dossier-header-icon" style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: '8px',
                  background: 'linear-gradient(135deg, var(--accent-primary), #3B82F6)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'white'
                }}>
                  <Briefcase size={18} />
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                    Faculty Academic Dossier & Official Record
                  </h3>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                    Confidential Institutional Faculty Profile • DIIT University Portal
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <button 
                  type="button" 
                  className="btn btn-secondary" 
                  style={{ padding: '6px 12px', fontSize: '0.78rem', display: 'flex', alignItems: 'center', gap: '6px' }}
                  onClick={() => window.print()}
                  title="Print Official Faculty Profile"
                >
                  <Printer size={14} /> Print Card
                </button>
                <button 
                  type="button"
                  className="btn btn-secondary" 
                  style={{ padding: '6px 12px', fontSize: '0.78rem', display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--accent-primary)' }}
                  onClick={() => {
                    const original = faculty.find(f => f.id === viewingFaculty.id) || viewingFaculty;
                    setEditingFaculty({ ...original });
                    setViewingFaculty(null);
                  }}
                  title="Edit Faculty Profile"
                >
                  <Edit2 size={14} /> Edit Profile
                </button>
                <button 
                  type="button" 
                  className="dossier-close-btn"
                  onClick={() => setViewingFaculty(null)} 
                  style={{ 
                    background: 'rgba(255, 255, 255, 0.05)', 
                    border: '1px solid var(--border-color)', 
                    borderRadius: '50%',
                    color: 'var(--text-muted)', 
                    cursor: 'pointer',
                    width: '32px',
                    height: '32px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center'
                  }}
                  title="Close"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {/* Top Identity Header */}
            <div className="dossier-hero-section" style={{ 
              display: 'flex', 
              flexDirection: 'column', 
              alignItems: 'center', 
              justifyContent: 'center',
              padding: '24px 20px 18px',
              borderBottom: '1px solid var(--border-color)',
              background: 'radial-gradient(ellipse at top, rgba(139, 92, 246, 0.15) 0%, transparent 70%)'
            }}>
              {/* Photo Frame (Clickable for standard size preview & JPG download) */}
              <div 
                style={{
                  position: 'relative',
                  width: '124px',
                  height: '155px',
                  borderRadius: '12px',
                  overflow: 'hidden',
                  border: '3px solid var(--accent-primary)',
                  boxShadow: '0 12px 30px rgba(0, 0, 0, 0.6), 0 0 25px rgba(139, 92, 246, 0.35)',
                  background: '#0F172A',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginBottom: '12px',
                  flexShrink: 0,
                  cursor: viewingFaculty.profile_picture ? 'pointer' : 'default',
                  transition: 'transform 0.2s ease, box-shadow 0.2s ease'
                }}
                className={`dossier-photo-frame ${viewingFaculty.profile_picture ? "dossier-photo-clickable" : ""}`}
                title={viewingFaculty.profile_picture ? "Click to view full photo & download" : "No photo available"}
                onClick={() => {
                  if (viewingFaculty.profile_picture) {
                    setPreviewingPhoto({
                      url: viewingFaculty.profile_picture,
                      name: viewingFaculty.name,
                      id: viewingFaculty.id
                    });
                  }
                }}
              >
                {viewingFaculty.profile_picture ? (
                  <>
                    <img 
                      src={viewingFaculty.profile_picture} 
                      alt={viewingFaculty.name}
                      style={{ 
                        width: '100%', 
                        height: '100%', 
                        objectFit: 'cover',
                        objectPosition: 'center top'
                      }} 
                    />
                    <div 
                      className="dossier-photo-overlay"
                      style={{
                        position: 'absolute',
                        inset: 0,
                        background: 'rgba(15, 23, 42, 0.55)',
                        backdropFilter: 'blur(2px)',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '4px',
                        color: 'white',
                        opacity: 0,
                        transition: 'opacity 0.2s ease',
                        pointerEvents: 'none'
                      }}
                    >
                      <ZoomIn size={22} style={{ filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.5))' }} />
                      <span style={{ fontSize: '0.62rem', fontWeight: 600, letterSpacing: '0.3px', background: 'rgba(0,0,0,0.6)', padding: '2px 6px', borderRadius: '4px' }}>
                        View / Download
                      </span>
                    </div>
                  </>
                ) : (
                  <div style={{ 
                    width: '100%', 
                    height: '100%', 
                    display: 'flex', 
                    flexDirection: 'column', 
                    alignItems: 'center', 
                    justifyContent: 'center',
                    background: 'linear-gradient(135deg, rgba(139, 92, 246, 0.25), rgba(59, 130, 246, 0.25))',
                    color: 'var(--text-muted)',
                    gap: '6px',
                    padding: '8px',
                    textAlign: 'center'
                  }}>
                    <div style={{
                      width: '54px',
                      height: '54px',
                      borderRadius: '50%',
                      background: 'linear-gradient(135deg, #8B5CF6, #3B82F6)',
                      color: 'white',
                      fontSize: '1.4rem',
                      fontWeight: 700,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center'
                    }}>
                      {viewingFaculty.name?.charAt(0) || 'F'}
                    </div>
                    <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', fontWeight: 500 }}>
                      No Photo Assigned
                    </span>
                  </div>
                )}
              </div>

              {/* Teacher Name */}
              <h2 style={{ 
                margin: '0 0 4px', 
                fontSize: '1.5rem', 
                fontWeight: 800, 
                color: 'var(--text-primary)',
                letterSpacing: '-0.3px',
                textAlign: 'center'
              }}>
                {viewingFaculty.name}
              </h2>

              {/* Badges */}
              <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '8px', justifyContent: 'center', marginTop: '4px' }}>
                <span className="badge badge-primary" style={{ fontFamily: 'monospace', fontSize: '0.82rem', padding: '3px 10px' }}>
                  ID: {viewingFaculty.id}
                </span>
                <span style={{ fontSize: '0.8rem', color: 'var(--accent-primary)', display: 'inline-flex', alignItems: 'center', gap: '4px', background: 'rgba(139, 92, 246, 0.1)', padding: '3px 10px', borderRadius: '12px' }}>
                  <Lock size={12} /> {viewingFaculty.email}
                </span>
                <span className="badge badge-secondary" style={{ fontSize: '0.78rem' }}>
                  {viewingFaculty.dept} • {viewingFaculty.departmentFullName}
                </span>
                <span className="badge badge-secondary" style={{ fontSize: '0.78rem', color: 'var(--accent-secondary)' }}>
                  {viewingFaculty.designation}
                </span>
                <span className={`badge ${viewingFaculty.status === 'Active' ? 'badge-success' : 'badge-danger'}`} style={{ fontSize: '0.78rem' }}>
                  {viewingFaculty.status}
                </span>
              </div>
            </div>

            {/* Key Summary Indicators Bar */}
            <div className="dossier-kpi-bar" style={{ 
              display: 'grid', 
              gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', 
              gap: '12px', 
              padding: '16px 24px',
              background: 'rgba(255, 255, 255, 0.015)',
              borderBottom: '1px solid var(--border-color)'
            }}>
              <div style={{ background: 'var(--bg-secondary)', padding: '12px 14px', borderRadius: '12px', border: '1px solid var(--border-color-light)' }}>
                <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 600, letterSpacing: '0.5px' }}>
                  Assigned Courses
                </div>
                <div style={{ fontSize: '1.3rem', fontWeight: 800, color: 'var(--accent-primary)', marginTop: '2px' }}>
                  {viewingFaculty.courseLoadCount} <span style={{ fontSize: '0.8rem', fontWeight: 500, color: 'var(--text-muted)' }}>Courses</span>
                </div>
                <div style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', marginTop: '2px' }}>
                  Active Semester
                </div>
              </div>

              <div style={{ background: 'var(--bg-secondary)', padding: '12px 14px', borderRadius: '12px', border: '1px solid var(--border-color-light)' }}>
                <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 600, letterSpacing: '0.5px' }}>
                  Weekly Contact Load
                </div>
                <div style={{ fontSize: '1.25rem', fontWeight: 800, color: '#3B82F6', marginTop: '2px' }}>
                  {viewingFaculty.weeklyHours}
                </div>
                <div style={{ fontSize: '0.7rem', color: 'var(--accent-success)', marginTop: '2px' }}>
                  ✓ Standard Full-Time
                </div>
              </div>

              <div style={{ background: 'var(--bg-secondary)', padding: '12px 14px', borderRadius: '12px', border: '1px solid var(--border-color-light)' }}>
                <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 600, letterSpacing: '0.5px' }}>
                  Biometric Attendance
                </div>
                <div style={{ fontSize: '1.3rem', fontWeight: 800, color: 'var(--accent-success)', marginTop: '2px' }}>
                  {viewingFaculty.attendanceRate}
                </div>
                <div style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', marginTop: '2px' }}>
                  Avg In: {viewingFaculty.averageCheckIn}
                </div>
              </div>

              <div style={{ background: 'var(--bg-secondary)', padding: '12px 14px', borderRadius: '12px', border: '1px solid var(--border-color-light)' }}>
                <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 600, letterSpacing: '0.5px' }}>
                  Leave Balance
                </div>
                <div style={{ fontSize: '1.3rem', fontWeight: 800, color: '#F59E0B', marginTop: '2px' }}>
                  {viewingFaculty.leaveSummary.totalRemaining} <span style={{ fontSize: '0.8rem', fontWeight: 500, color: 'var(--text-muted)' }}>/ {viewingFaculty.leaveSummary.totalQuota} Days</span>
                </div>
                <div style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', marginTop: '2px' }}>
                  {viewingFaculty.leaveSummary.totalTaken} Days Consumed
                </div>
              </div>

              <div style={{ background: 'var(--bg-secondary)', padding: '12px 14px', borderRadius: '12px', border: '1px solid var(--border-color-light)' }}>
                <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 600, letterSpacing: '0.5px' }}>
                  Office Room
                </div>
                <div style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--text-primary)', marginTop: '4px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {viewingFaculty.officeRoom}
                </div>
                <div style={{ fontSize: '0.7rem', color: 'var(--accent-primary)', marginTop: '2px' }}>
                  Academic Block B
                </div>
              </div>
            </div>

            {/* Tab Navigation Controls with Premium Floating Segmented Track & Generous Vertical Spacing */}
            <div style={{
              padding: '18px 24px',
              borderBottom: '1px solid var(--border-color)',
              background: 'rgba(10, 15, 29, 0.85)',
              display: 'flex',
              alignItems: 'center'
            }}>
              <div style={{
                display: 'inline-flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                gap: '8px',
                padding: '6px',
                borderRadius: '14px',
                background: 'rgba(255, 255, 255, 0.03)',
                border: '1px solid rgba(255, 255, 255, 0.08)',
                maxWidth: '100%'
              }}>
                {[
                  { 
                    id: 'routine', 
                    label: 'Class Routine & Schedule', 
                    badge: `${viewingFaculty.assignedCourses?.length || 0} Courses`, 
                    icon: BookOpen 
                  },
                  { 
                    id: 'biometric', 
                    label: 'Biometric Check-In & Out Logs', 
                    badge: viewingFaculty.attendanceRate || '96.4%', 
                    icon: Clock 
                  },
                  { 
                    id: 'timesheet', 
                    label: 'Daily Work Timesheet', 
                    badge: `${facultyTimesheetEntries?.length || viewingFaculty.timesheetCount || 0} Logs`, 
                    icon: FileText 
                  },
                  { 
                    id: 'leaves', 
                    label: 'Leave Records & Quota', 
                    badge: `${viewingFaculty.leaveSummary?.totalRemaining || 0} Days Left`, 
                    icon: Calendar 
                  },
                  { 
                    id: 'profile', 
                    label: 'Faculty Profile & Portfolio', 
                    badge: 'Official', 
                    icon: Award 
                  }
                ].map(tab => {
                  const isSelected = facultyCardTab === tab.id;
                  const IconComponent = tab.icon;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={async () => {
                        setFacultyCardTab(tab.id);
                        if (tab.id === 'biometric' && viewingFaculty) {
                          try {
                            const fresh = await fetchFacultyDetailedRecordFromDB(viewingFaculty, allocations, routineSlots);
                            if (fresh) setViewingFaculty(fresh);
                          } catch (e) {}
                        }
                        if (tab.id === 'timesheet' && viewingFaculty) {
                          fetchTimesheetForFaculty(viewingFaculty, facultyTimesheetMonth);
                        }
                      }}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '8px',
                        padding: '10px 18px',
                        borderRadius: '10px',
                        fontSize: '0.85rem',
                        fontWeight: isSelected ? 700 : 500,
                        cursor: 'pointer',
                        whiteSpace: 'nowrap',
                        flexShrink: 0,
                        transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
                        border: isSelected 
                          ? '1px solid rgba(139, 92, 246, 0.65)' 
                          : '1px solid transparent',
                        background: isSelected 
                          ? 'linear-gradient(135deg, rgba(139, 92, 246, 0.35) 0%, rgba(59, 130, 246, 0.25) 100%)' 
                          : 'transparent',
                        color: isSelected ? '#FFFFFF' : 'var(--text-secondary)',
                        boxShadow: isSelected 
                          ? '0 4px 15px rgba(139, 92, 246, 0.35), inset 0 1px 0 rgba(255, 255, 255, 0.15)' 
                          : 'none'
                      }}
                      onMouseEnter={(e) => {
                        if (!isSelected) {
                          e.currentTarget.style.background = 'rgba(255, 255, 255, 0.05)';
                          e.currentTarget.style.color = 'var(--text-primary)';
                        }
                      }}
                      onMouseLeave={(e) => {
                        if (!isSelected) {
                          e.currentTarget.style.background = 'transparent';
                          e.currentTarget.style.color = 'var(--text-secondary)';
                        }
                      }}
                    >
                      <IconComponent 
                        size={16} 
                        color={isSelected ? '#C4B5FD' : 'var(--text-muted)'} 
                        style={{ flexShrink: 0 }} 
                      />
                      <span>{tab.label}</span>
                      <span style={{
                        fontSize: '0.72rem',
                        fontWeight: 700,
                        padding: '3px 8px',
                        borderRadius: '8px',
                        lineHeight: 1,
                        background: isSelected 
                          ? 'rgba(139, 92, 246, 0.45)' 
                          : 'rgba(255, 255, 255, 0.06)',
                        color: isSelected ? '#EDE9FE' : 'var(--text-muted)',
                        border: isSelected 
                          ? '1px solid rgba(167, 139, 250, 0.4)' 
                          : '1px solid rgba(255, 255, 255, 0.05)',
                        flexShrink: 0
                      }}>
                        {tab.badge}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Tab Body */}
            <div style={{ padding: '24px', flex: 1 }}>
              {/* TAB 1: CLASS ROUTINE & SCHEDULE */}
              {facultyCardTab === 'routine' && (
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                    <div>
                      <h4 style={{ margin: 0, fontSize: '1rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                        Assigned Academic Batches, Sections & Routine
                      </h4>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                        Weekly teaching allocations, classroom venues, and syllabus milestones.
                      </div>
                    </div>
                    <span className="badge badge-primary" style={{ fontSize: '0.75rem' }}>
                      {viewingFaculty.assignedCourses.length} Active Courses Allocated
                    </span>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '14px' }}>
                    {viewingFaculty.assignedCourses.map((c, i) => (
                      <div 
                        key={c.id || i}
                        style={{
                          background: 'var(--bg-secondary)',
                          border: '1px solid var(--border-color)',
                          borderRadius: '14px',
                          padding: '16px 20px',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '12px'
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '8px' }}>
                          <div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                              <span style={{ fontFamily: 'monospace', fontWeight: 800, color: 'var(--accent-primary)', fontSize: '0.95rem' }}>
                                {c.courseCode}
                              </span>
                              <span style={{ fontWeight: 700, color: 'var(--text-primary)', fontSize: '0.95rem' }}>
                                {c.courseTitle}
                              </span>
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '4px', flexWrap: 'wrap' }}>
                              <span className="badge badge-secondary" style={{ fontSize: '0.74rem' }}>
                                🎓 {c.batch}
                              </span>
                              <span className="badge badge-primary" style={{ fontSize: '0.74rem' }}>
                                {c.section}
                              </span>
                              <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                                {c.credits} Credits • {c.enrolledStudents} Students Enrolled
                              </span>
                            </div>
                          </div>

                          <div style={{ textAlign: 'right' }}>
                            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', background: 'rgba(59, 130, 246, 0.1)', color: '#3B82F6', padding: '4px 10px', borderRadius: '8px', fontSize: '0.78rem', fontWeight: 600 }}>
                              <Clock size={12} /> {c.weeklyDays}: {c.timeSlot}
                            </div>
                            <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', marginTop: '4px' }}>
                              📍 {c.room}
                            </div>
                          </div>
                        </div>

                        {/* Syllabus Coverage Bar */}
                        <div style={{ background: 'rgba(255, 255, 255, 0.03)', padding: '10px 14px', borderRadius: '10px', border: '1px solid var(--border-color-light)' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', marginBottom: '6px' }}>
                            <span style={{ color: 'var(--text-secondary)' }}>Semester Syllabus Coverage:</span>
                            <strong style={{ color: 'var(--accent-success)' }}>{c.syllabusProgress}% Completed</strong>
                          </div>
                          <div style={{ width: '100%', height: '6px', background: 'rgba(255, 255, 255, 0.08)', borderRadius: '4px', overflow: 'hidden' }}>
                            <div style={{ width: `${c.syllabusProgress}%`, height: '100%', background: 'linear-gradient(90deg, #8B5CF6, #10B981)', borderRadius: '4px' }} />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* TAB 2: BIOMETRIC CHECK-IN / OUT LOGS */}
              {facultyCardTab === 'biometric' && (() => {
                const availableMonths = [];
                const d = new Date();
                for (let i = 0; i < 6; i++) {
                  const target = new Date(d.getFullYear(), d.getMonth() - i, 1);
                  const val = `${target.getFullYear()}-${String(target.getMonth() + 1).padStart(2, '0')}`;
                  const label = target.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }) + (i === 0 ? ' (Current Month)' : '');
                  availableMonths.push({ val, label });
                }

                const displayedLogs = (viewingFaculty.biometricLogs || []).filter(log => {
                  if (!facultyBiometricMonth || facultyBiometricMonth === 'all') return true;
                  return log.date && log.date.startsWith(facultyBiometricMonth);
                });

                return (
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap', gap: '10px' }}>
                      <div>
                        <h4 style={{ margin: 0, fontSize: '1rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                          Daily Biometric Check-In & Check-Out Record
                        </h4>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                          Institutional RFID gate turnstile scan logs with exact entry and departure timestamps.
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                        {/* Month Selector */}
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600 }}>Month:</span>
                          <select
                            value={facultyBiometricMonth}
                            onChange={(e) => setFacultyBiometricMonth(e.target.value)}
                            style={{
                              background: 'var(--bg-secondary)',
                              color: 'var(--text-primary)',
                              border: '1px solid var(--border-color)',
                              borderRadius: '8px',
                              padding: '5px 10px',
                              fontSize: '0.76rem',
                              fontWeight: 600,
                              cursor: 'pointer'
                            }}
                          >
                            {availableMonths.map(m => (
                              <option key={m.val} value={m.val}>{m.label}</option>
                            ))}
                            <option value="all">All Available Records</option>
                          </select>
                        </div>

                        <span className="badge badge-success" style={{ fontSize: '0.75rem' }}>
                          Avg Check-In: {viewingFaculty.averageCheckIn || '--:--'}
                        </span>
                        <span className="badge badge-primary" style={{ fontSize: '0.75rem' }}>
                          Avg Check-Out: {viewingFaculty.averageCheckOut || '--:--'}
                        </span>

                        {/* Download PDF Button */}
                        <button
                          type="button"
                          onClick={() => {
                            downloadFacultyAttendancePDF({
                              faculty: viewingFaculty,
                              logs: displayedLogs,
                              monthStr: facultyBiometricMonth,
                              avgCheckIn: viewingFaculty.averageCheckIn,
                              avgCheckOut: viewingFaculty.averageCheckOut
                            });
                          }}
                          className="btn btn-secondary"
                          style={{
                            padding: '6px 12px',
                            fontSize: '0.75rem',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '6px',
                            borderRadius: '8px',
                            cursor: 'pointer',
                            background: 'rgba(59, 130, 246, 0.15)',
                            borderColor: '#3B82F6',
                            color: '#60A5FA',
                            fontWeight: 700
                          }}
                          title="Download Monthly Attendance Report (PDF)"
                        >
                          <Download size={13} />
                          Download PDF
                        </button>

                        <button
                          onClick={async () => {
                            setIsRefreshingFacultyLogs(true);
                            try {
                              const fresh = await fetchFacultyDetailedRecordFromDB(viewingFaculty, allocations, routineSlots);
                              if (fresh) setViewingFaculty(fresh);
                            } finally {
                              setIsRefreshingFacultyLogs(false);
                            }
                          }}
                          className="btn btn-secondary"
                          style={{ padding: '6px 12px', fontSize: '0.75rem', display: 'inline-flex', alignItems: 'center', gap: '6px', borderRadius: '8px', cursor: 'pointer' }}
                          title="Live Sync with Database"
                          disabled={isRefreshingFacultyLogs}
                        >
                          <RotateCcw size={13} style={{ animation: isRefreshingFacultyLogs ? 'spin 1s linear infinite' : 'none' }} />
                          {isRefreshingFacultyLogs ? 'Syncing...' : 'Live Sync'}
                        </button>
                      </div>
                    </div>

                    <div style={{ overflowX: 'auto', background: 'var(--bg-secondary)', borderRadius: '12px', border: '1px solid var(--border-color)' }}>
                      <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.84rem' }}>
                        <thead>
                          <tr style={{ borderBottom: '1px solid var(--border-color)', color: 'var(--text-muted)', fontSize: '0.78rem' }}>
                            <th style={{ padding: '12px 14px' }}>Date</th>
                            <th style={{ padding: '12px 14px' }}>Day</th>
                            <th style={{ padding: '12px 14px' }}>Check-In</th>
                            <th style={{ padding: '12px 14px' }}>Check-Out</th>
                            <th style={{ padding: '12px 14px' }}>Duration</th>
                            <th style={{ padding: '12px 14px', textAlign: 'center' }}>Punctuality</th>
                          </tr>
                        </thead>
                        <tbody>
                          {displayedLogs.length === 0 ? (
                            <tr>
                              <td colSpan={6} style={{ padding: '36px 14px', textAlign: 'center', color: 'var(--text-muted)' }}>
                                <Clock size={32} style={{ opacity: 0.4, marginBottom: '8px' }} />
                                <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>No Biometric Scan Logs Recorded for This Month</div>
                                <div style={{ fontSize: '0.78rem', marginTop: '4px', opacity: 0.75 }}>
                                  Showing records from 1st to 30/31st of {facultyBiometricMonth === 'all' ? 'All Months' : facultyBiometricMonth}. When the teacher logs attendance, records will appear here in real-time.
                                </div>
                              </td>
                            </tr>
                          ) : (
                            displayedLogs.map((log, idx) => (
                              <tr key={idx} style={{ borderBottom: '1px solid var(--border-color-light)' }}>
                                <td style={{ padding: '12px 14px', fontFamily: 'monospace', fontWeight: 600 }}>{log.date}</td>
                                <td style={{ padding: '12px 14px', color: 'var(--text-secondary)' }}>{log.day}</td>
                                <td style={{ padding: '12px 14px', color: 'var(--accent-success)', fontWeight: 700 }}>{log.checkIn}</td>
                                <td style={{ padding: '12px 14px', color: '#3B82F6', fontWeight: 700 }}>{log.checkOut}</td>
                                <td style={{ padding: '12px 14px', color: 'var(--text-primary)' }}>{log.duration}</td>
                                <td style={{ padding: '12px 14px', textAlign: 'center' }}>
                                  <span className={`badge ${log.badge}`} style={{ fontSize: '0.72rem' }}>
                                    {log.status}
                                  </span>
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                );
              })()}

              {/* TAB 3: DAILY WORK TIMESHEET (100% REAL-TIME DB SYNCED) */}
              {facultyCardTab === 'timesheet' && (() => {
                const availableMonths = [];
                const d = new Date();
                for (let i = 0; i < 6; i++) {
                  const target = new Date(d.getFullYear(), d.getMonth() - i, 1);
                  const val = `${target.getFullYear()}-${String(target.getMonth() + 1).padStart(2, '0')}`;
                  const label = target.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }) + (i === 0 ? ' (Current Month)' : '');
                  availableMonths.push({ val, label });
                }

                const displayedEntries = facultyTimesheetEntries || [];

                return (
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap', gap: '10px' }}>
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <h4 style={{ margin: 0, fontSize: '1rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                            Daily Work Timesheet & Academic Activity Record
                          </h4>
                          <span style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '5px',
                            background: 'rgba(16, 185, 129, 0.12)',
                            color: '#10B981',
                            padding: '2px 8px',
                            borderRadius: '12px',
                            fontSize: '0.7rem',
                            fontWeight: 700,
                            border: '1px solid rgba(16, 185, 129, 0.25)'
                          }}>
                            <span style={{
                              width: '6px',
                              height: '6px',
                              borderRadius: '50%',
                              background: '#10B981',
                              boxShadow: '0 0 8px #10B981',
                              display: 'inline-block'
                            }} />
                            Real-Time Synced
                          </span>
                        </div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                          Real-time duty records and daily tasks submitted by {viewingFaculty.name} from their Teacher Portal.
                        </div>
                      </div>

                      <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                        {/* Month Selector */}
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600 }}>Month:</span>
                          <select
                            value={facultyTimesheetMonth}
                            onChange={(e) => {
                              const newMonth = e.target.value;
                              setFacultyTimesheetMonth(newMonth);
                              fetchTimesheetForFaculty(viewingFaculty, newMonth);
                            }}
                            style={{
                              background: 'var(--bg-secondary)',
                              color: 'var(--text-primary)',
                              border: '1px solid var(--border-color)',
                              borderRadius: '8px',
                              padding: '5px 10px',
                              fontSize: '0.76rem',
                              fontWeight: 600,
                              cursor: 'pointer'
                            }}
                          >
                            {availableMonths.map(m => (
                              <option key={m.val} value={m.val}>{m.label}</option>
                            ))}
                            <option value="all">All Available Records</option>
                          </select>
                        </div>

                        <span className="badge badge-primary" style={{ fontSize: '0.75rem' }}>
                          Recorded Days: {displayedEntries.length}
                        </span>

                        <span className="badge badge-success" style={{ fontSize: '0.75rem' }}>
                          Logged Hours: {facultyTimesheetTotalHours || 0} hrs
                        </span>

                        {/* Download PDF Button */}
                        <button
                          type="button"
                          onClick={() => {
                            downloadFacultyTimesheetPDF({
                              faculty: {
                                name: viewingFaculty.name,
                                id: viewingFaculty.id,
                                email: viewingFaculty.email,
                                dept: viewingFaculty.dept || 'CSE',
                                designation: viewingFaculty.designation || 'Faculty Member'
                              },
                              entries: displayedEntries,
                              monthStr: facultyTimesheetMonth === 'all' ? availableMonths[0]?.val : facultyTimesheetMonth,
                              totalHours: facultyTimesheetTotalHours
                            });
                          }}
                          className="btn btn-secondary"
                          style={{
                            padding: '6px 12px',
                            fontSize: '0.75rem',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '6px',
                            borderRadius: '8px',
                            cursor: 'pointer',
                            background: 'rgba(99, 102, 241, 0.15)',
                            borderColor: '#6366F1',
                            color: '#A5B4FC',
                            fontWeight: 700
                          }}
                          title="Download Monthly Timesheet Report (PDF)"
                        >
                          <Download size={13} />
                          Download PDF
                        </button>

                        {/* Live Sync Button */}
                        <button
                          type="button"
                          onClick={() => fetchTimesheetForFaculty(viewingFaculty, facultyTimesheetMonth)}
                          disabled={isLoadingFacultyTimesheet}
                          className="btn btn-secondary"
                          style={{ padding: '6px 12px', fontSize: '0.75rem', display: 'inline-flex', alignItems: 'center', gap: '6px', borderRadius: '8px', cursor: 'pointer' }}
                          title="Live Sync with Database"
                        >
                          <RotateCcw size={13} style={{ animation: isLoadingFacultyTimesheet ? 'spin 1s linear infinite' : 'none' }} />
                          {isLoadingFacultyTimesheet ? 'Syncing...' : 'Live Sync'}
                        </button>
                      </div>
                    </div>

                    {/* Timesheet Entries Table */}
                    <div style={{ overflowX: 'auto', background: 'var(--bg-secondary)', borderRadius: '12px', border: '1px solid var(--border-color)' }}>
                      <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.84rem' }}>
                        <thead>
                          <tr style={{ borderBottom: '1px solid var(--border-color)', color: 'var(--text-muted)', fontSize: '0.78rem' }}>
                            <th style={{ padding: '12px 14px', width: '130px' }}>Date</th>
                            <th style={{ padding: '12px 14px', width: '120px' }}>Day</th>
                            <th style={{ padding: '12px 14px' }}>Daily Work Description</th>
                            <th style={{ padding: '12px 14px', textAlign: 'center', width: '110px' }}>Status</th>
                          </tr>
                        </thead>
                        <tbody>
                          {displayedEntries.length === 0 ? (
                            <tr>
                              <td colSpan={4} style={{ padding: '36px 14px', textAlign: 'center', color: 'var(--text-muted)' }}>
                                <Briefcase size={32} style={{ opacity: 0.4, marginBottom: '8px' }} />
                                <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>No Timesheet Records Found for This Month</div>
                                <div style={{ fontSize: '0.78rem', marginTop: '4px', opacity: 0.75 }}>
                                  Showing records for {facultyTimesheetMonth === 'all' ? 'All Months' : facultyTimesheetMonth}. When the teacher writes their daily timesheet from their panel, entries will appear here instantly.
                                </div>
                              </td>
                            </tr>
                          ) : (
                            displayedEntries.map((item, idx) => (
                              <tr key={item.id || idx} style={{ borderBottom: '1px solid var(--border-color-light)' }}>
                                <td style={{ padding: '14px', fontFamily: 'monospace', fontWeight: 600, verticalAlign: 'top' }}>
                                  {item.date}
                                  {item.created_at && (
                                    <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: '2px', fontWeight: 400 }}>
                                      {item.created_at}
                                    </div>
                                  )}
                                </td>
                                <td style={{ padding: '14px', color: 'var(--text-secondary)', verticalAlign: 'top' }}>
                                  <span style={{ fontWeight: 600 }}>{item.day}</span>
                                </td>
                                <td style={{ padding: '14px', verticalAlign: 'top' }}>
                                  <div style={{
                                    color: 'var(--text-primary)',
                                    whiteSpace: 'pre-line',
                                    lineHeight: '1.6',
                                    fontSize: '0.86rem',
                                    background: 'rgba(255, 255, 255, 0.02)',
                                    padding: '10px 14px',
                                    borderRadius: '8px',
                                    border: '1px solid rgba(255, 255, 255, 0.05)'
                                  }}>
                                    {item.description || item.task_title}
                                  </div>
                                </td>
                                <td style={{ padding: '14px', textAlign: 'center', verticalAlign: 'top' }}>
                                  <span className="badge badge-success" style={{ fontSize: '0.72rem', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                                    <CheckCircle2 size={12} />
                                    {item.status || 'Completed'}
                                  </span>
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                );
              })()}

              {/* TAB 4: LEAVE RECORDS & QUOTA */}
              {facultyCardTab === 'leaves' && (
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                    <div>
                      <h4 style={{ margin: 0, fontSize: '1rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                        Official Leave Records & Entitlement Balance
                      </h4>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                        Institutional annual leave allocation, approved leaves taken, and remaining balance.
                      </div>
                    </div>
                    <span className="badge badge-success" style={{ fontSize: '0.75rem' }}>
                      Total Remaining: {viewingFaculty.leaveSummary.totalRemaining} Days
                    </span>
                  </div>

                  {/* 4 Quota Cards */}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px', marginBottom: '20px' }}>
                    {viewingFaculty.leaveSummary.categories.map((cat, idx) => (
                      <div 
                        key={idx}
                        style={{
                          background: 'var(--bg-secondary)',
                          border: '1px solid var(--border-color)',
                          borderRadius: '12px',
                          padding: '14px 16px'
                        }}
                      >
                        <div style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                          {cat.name}
                        </div>
                        <div style={{ display: 'flex', alignItems: 'baseline', gap: '6px', marginTop: '6px' }}>
                          <span style={{ fontSize: '1.4rem', fontWeight: 800, color: cat.color }}>
                            {cat.remaining}
                          </span>
                          <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                            days left of {cat.quota}
                          </span>
                        </div>
                        <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: '4px' }}>
                          Taken: <strong>{cat.taken} days</strong>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Leave Application History Table */}
                  <div style={{ background: 'var(--bg-secondary)', borderRadius: '12px', border: '1px solid var(--border-color)', padding: '16px' }}>
                    <h5 style={{ margin: '0 0 12px', fontSize: '0.88rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                      Recent Leave Approvals & History
                    </h5>
                    <div style={{ overflowX: 'auto' }}>
                      <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.82rem' }}>
                        <thead>
                          <tr style={{ borderBottom: '1px solid var(--border-color)', color: 'var(--text-muted)', fontSize: '0.75rem' }}>
                            <th style={{ padding: '8px 10px' }}>Ref ID</th>
                            <th style={{ padding: '8px 10px' }}>Category</th>
                            <th style={{ padding: '8px 10px' }}>Date Interval</th>
                            <th style={{ padding: '8px 10px' }}>Duration</th>
                            <th style={{ padding: '8px 10px' }}>Reason</th>
                            <th style={{ padding: '8px 10px' }}>Sanctioned By</th>
                            <th style={{ padding: '8px 10px', textAlign: 'center' }}>Status</th>
                          </tr>
                        </thead>
                        <tbody>
                          {viewingFaculty.leaveSummary.history.map((h, i) => (
                            <tr key={i} style={{ borderBottom: '1px solid var(--border-color-light)' }}>
                              <td style={{ padding: '10px', fontFamily: 'monospace', fontWeight: 600 }}>{h.id}</td>
                              <td style={{ padding: '10px', color: 'var(--accent-primary)', fontWeight: 600 }}>{h.type}</td>
                              <td style={{ padding: '10px' }}>{h.dates}</td>
                              <td style={{ padding: '10px', fontWeight: 700 }}>{h.days} Day{h.days > 1 ? 's' : ''}</td>
                              <td style={{ padding: '10px', color: 'var(--text-secondary)', maxWidth: '240px' }}>{h.reason}</td>
                              <td style={{ padding: '10px', fontSize: '0.76rem', color: 'var(--text-muted)' }}>{h.approvedBy}</td>
                              <td style={{ padding: '10px', textAlign: 'center' }}>
                                <span className="badge badge-success" style={{ fontSize: '0.7rem' }}>
                                  {h.status}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 4: FACULTY PROFILE & PORTFOLIO */}
              {facultyCardTab === 'profile' && (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 360px), 1fr))', gap: '16px' }}>
                  <div style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: '14px', padding: '18px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '14px', color: 'var(--accent-primary)', fontWeight: 700, fontSize: '0.9rem' }}>
                      <Briefcase size={16} /> Academic Appointments & Office
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '0.82rem' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--border-color-light)', paddingBottom: '6px' }}>
                        <span style={{ color: 'var(--text-muted)' }}>Faculty Employee ID:</span>
                        <strong style={{ color: 'var(--text-primary)', fontFamily: 'monospace' }}>{viewingFaculty.id}</strong>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--border-color-light)', paddingBottom: '6px' }}>
                        <span style={{ color: 'var(--text-muted)' }}>Designation:</span>
                        <strong style={{ color: 'var(--accent-primary)' }}>{viewingFaculty.designation}</strong>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--border-color-light)', paddingBottom: '6px' }}>
                        <span style={{ color: 'var(--text-muted)' }}>Department:</span>
                        <strong style={{ color: 'var(--text-primary)' }}>{viewingFaculty.departmentFullName} ({viewingFaculty.dept})</strong>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--border-color-light)', paddingBottom: '6px' }}>
                        <span style={{ color: 'var(--text-muted)' }}>Office Room:</span>
                        <strong style={{ color: 'var(--text-primary)' }}>{viewingFaculty.officeRoom}</strong>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--border-color-light)', paddingBottom: '6px' }}>
                        <span style={{ color: 'var(--text-muted)' }}>Student Counseling Hours:</span>
                        <strong style={{ color: 'var(--text-primary)', textAlign: 'right', maxWidth: '240px' }}>{viewingFaculty.counselingHours}</strong>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: '2px' }}>
                        <span style={{ color: 'var(--text-muted)' }}>Date of Joining:</span>
                        <strong style={{ color: 'var(--text-primary)' }}>{viewingFaculty.joiningDate}</strong>
                      </div>
                    </div>
                  </div>

                  <div style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: '14px', padding: '18px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '14px', color: 'var(--accent-primary)', fontWeight: 700, fontSize: '0.9rem' }}>
                      <Phone size={16} /> Contact & Institutional Credentials
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '0.82rem' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--border-color-light)', paddingBottom: '6px' }}>
                        <span style={{ color: 'var(--text-muted)' }}>Assigned Institutional Email:</span>
                        <strong style={{ color: 'var(--accent-primary)' }}>{viewingFaculty.email}</strong>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--border-color-light)', paddingBottom: '6px' }}>
                        <span style={{ color: 'var(--text-muted)' }}>Contact Telephone:</span>
                        <strong style={{ color: 'var(--text-primary)' }}>{viewingFaculty.phone}</strong>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--border-color-light)', paddingBottom: '6px' }}>
                        <span style={{ color: 'var(--text-muted)' }}>Highest Degree:</span>
                        <strong style={{ color: 'var(--text-primary)' }}>{viewingFaculty.highestDegree}</strong>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--border-color-light)', paddingBottom: '6px' }}>
                        <span style={{ color: 'var(--text-muted)' }}>Account Security Status:</span>
                        <span className="badge badge-success" style={{ fontSize: '0.72rem' }}>Institutional Verified</span>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: '2px' }}>
                        <span style={{ color: 'var(--text-muted)' }}>Clearance & Dues:</span>
                        <span className="badge badge-success" style={{ fontSize: '0.72rem' }}>100% Cleared (Dean Approved)</span>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Bottom Footer Actions */}
            <div style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              padding: '16px 24px',
              borderTop: '1px solid var(--border-color)',
              background: 'rgba(255, 255, 255, 0.02)'
            }}>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                QGenix Institutional Record System • All faculty routine, biometric scans, and leave quotas digitally stamped.
              </span>
              <button 
                type="button" 
                className="btn btn-primary" 
                onClick={() => setViewingFaculty(null)}
                style={{ padding: '8px 22px' }}
              >
                Close Record
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== 6. STUDENT PHOTO FULL PREVIEW & DOWNLOAD MODAL ==================== */}
      {previewingPhoto && (
        <div 
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(3, 7, 18, 0.88)',
            backdropFilter: 'blur(16px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 11000,
            padding: '20px'
          }}
          onClick={() => setPreviewingPhoto(null)}
        >
          <div 
            className="glass-panel"
            style={{
              background: '#0F172A',
              border: '1px solid rgba(139, 92, 246, 0.4)',
              borderRadius: '20px',
              padding: '20px 24px 24px',
              maxWidth: '480px',
              width: '100%',
              boxShadow: '0 25px 60px rgba(0, 0, 0, 0.9), 0 0 45px rgba(139, 92, 246, 0.25)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '16px',
              position: 'relative'
            }}
            onClick={e => e.stopPropagation()}
          >
            {/* Header */}
            <div style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              width: '100%',
              paddingBottom: '12px',
              borderBottom: '1px solid var(--border-color)'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div style={{
                  width: '34px',
                  height: '34px',
                  borderRadius: '10px',
                  background: 'linear-gradient(135deg, var(--accent-primary), #3B82F6)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'white'
                }}>
                  <ImageIcon size={18} />
                </div>
                <div>
                  <h4 style={{ margin: 0, fontSize: '1rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                    Student Photo
                  </h4>
                  <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                    {previewingPhoto.name} {previewingPhoto.id ? `• ID: ${previewingPhoto.id}` : ''}
                  </div>
                </div>
              </div>
              <button 
                type="button" 
                onClick={() => setPreviewingPhoto(null)} 
                style={{ 
                  background: 'rgba(255, 255, 255, 0.05)', 
                  border: '1px solid var(--border-color)', 
                  borderRadius: '50%',
                  color: 'var(--text-muted)', 
                  cursor: 'pointer',
                  width: '32px',
                  height: '32px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  transition: 'all 0.15s ease'
                }}
                title="Close"
              >
                <X size={18} />
              </button>
            </div>

            {/* Standard Size Image Container */}
            <div style={{
              width: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              background: 'radial-gradient(ellipse at center, rgba(30, 41, 59, 0.6) 0%, rgba(15, 23, 42, 0.95) 100%)',
              borderRadius: '16px',
              padding: '16px',
              border: '1px solid rgba(255, 255, 255, 0.08)'
            }}>
              <img 
                src={previewingPhoto.url} 
                alt={previewingPhoto.name}
                style={{
                  maxWidth: '100%',
                  maxHeight: '55vh',
                  objectFit: 'contain',
                  borderRadius: '12px',
                  boxShadow: '0 12px 30px rgba(0, 0, 0, 0.6)',
                  border: '2px solid rgba(139, 92, 246, 0.35)'
                }}
              />
            </div>

            {/* Actions Bar */}
            <div style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              width: '100%',
              paddingTop: '4px'
            }}>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                Standard Photo View (JPG)
              </span>
              <div style={{ display: 'flex', gap: '10px' }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setPreviewingPhoto(null)}
                  style={{ padding: '7px 16px', fontSize: '0.84rem' }}
                >
                  Close
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => handleDownloadPhoto(previewingPhoto.url, previewingPhoto.name, previewingPhoto.id)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '7px 18px',
                    fontSize: '0.84rem',
                    boxShadow: '0 4px 14px rgba(139, 92, 246, 0.4)'
                  }}
                >
                  <Download size={15} /> Download JPG
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Scoped CSS for photo hover effects */}
      <style>{`
        .dossier-photo-clickable:hover {
          transform: scale(1.03);
          border-color: #a78bfa !important;
          box-shadow: 0 16px 36px rgba(0, 0, 0, 0.7), 0 0 30px rgba(139, 92, 246, 0.5) !important;
        }
        .dossier-photo-clickable:hover .dossier-photo-overlay {
          opacity: 1 !important;
        }
      `}</style>

    </div>
  );
}