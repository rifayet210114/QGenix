import React, { useState, useEffect, useMemo } from 'react';
import Card from '../../components/Card';
import { useAuth } from '../../contexts/AuthContext';
import { useAdminData } from '../../contexts/AdminDataContext';
import { API_BASE } from '../../config';
import {
  FileCheck, Search, RefreshCw, Eye, CheckCircle2, Clock, Award,
  AlertCircle, X, Check, BookOpen, Users, Sparkles, Save
} from 'lucide-react';

export default function EvaluationCenter() {
  const { user } = useAuth();
  const { courses = [], batches = [], refreshFromDB } = useAdminData() || {};
  const teacherName = user?.first_name
    ? `${user.first_name} ${user.last_name || ''}`.trim()
    : (user?.name || user?.username || 'Course Instructor');

  const [submissions, setSubmissions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [courseFilter, setCourseFilter] = useState('All');
  const [batchFilter, setBatchFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All'); // 'All' | 'Pending' | 'Evaluated'

  // Active submission modal state
  const [activeSubmission, setActiveSubmission] = useState(null);
  const [questionScores, setQuestionScores] = useState({});
  const [overallFeedback, setOverallFeedback] = useState('');
  const [manualTotal, setManualTotal] = useState('');
  const [saving, setSaving] = useState(false);
  const [toastMessage, setToastMessage] = useState('');

  const triggerToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(''), 4000);
  };

  const fetchSubmissions = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/auth/evaluate-submission/`);
      if (res.ok) {
        const data = await res.json();
        setSubmissions(data.submissions || []);
      }
    } catch (err) {
      console.warn('Error fetching exam submissions:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSubmissions();
  }, []);

  const filteredSubmissions = useMemo(() => {
    return submissions.filter(sub => {
      const q = searchQuery.toLowerCase().trim();
      const matchSearch = !q ||
        (sub.student_name || '').toLowerCase().includes(q) ||
        (sub.student_uid || '').toLowerCase().includes(q) ||
        (sub.exam_name || '').toLowerCase().includes(q) ||
        (sub.course_code || '').toLowerCase().includes(q);
      const matchCourse = courseFilter === 'All' || sub.course_code === courseFilter;
      const matchBatch = batchFilter === 'All' || (sub.batch || '').includes(batchFilter);
      const isPending = sub.needs_manual_grading || !sub.is_published || sub.grade === 'Pending';
      const matchStatus = statusFilter === 'All' ||
        (statusFilter === 'Pending' && isPending) ||
        (statusFilter === 'Evaluated' && !isPending);

      return matchSearch && matchCourse && matchBatch && matchStatus;
    });
  }, [submissions, searchQuery, courseFilter, batchFilter, statusFilter]);

  const stats = useMemo(() => {
    const total = submissions.length;
    const pending = submissions.filter(s => s.needs_manual_grading || !s.is_published || s.grade === 'Pending').length;
    const evaluated = total - pending;
    const gradedItems = submissions.filter(s => s.grade !== 'Pending');
    const avgPct = gradedItems.length > 0
      ? (gradedItems.reduce((acc, s) => acc + (Number(s.percentage) || 0), 0) / gradedItems.length).toFixed(1)
      : '0.0';
    return { total, pending, evaluated, avgPct };
  }, [submissions]);

  const openEvaluationModal = (sub) => {
    setActiveSubmission(sub);
    setOverallFeedback(sub.overall_feedback || '');
    setManualTotal(sub.obtained_marks ?? 0);
    const initialScores = {};
    (sub.questions || []).forEach(q => {
      const qId = String(q.id);
      initialScores[qId] = {
        awarded_marks: q.awarded_marks ?? 0,
        feedback: q.teacher_feedback || ''
      };
    });
    setQuestionScores(initialScores);
  };

  const liveTotalFromQuestions = useMemo(() => {
    if (!activeSubmission || !activeSubmission.questions || activeSubmission.questions.length === 0) {
      return Number(manualTotal) || 0;
    }
    return Object.values(questionScores).reduce((sum, item) => sum + (Number(item.awarded_marks) || 0), 0);
  }, [activeSubmission, questionScores, manualTotal]);

  const handleSaveEvaluation = async (publish = true) => {
    if (!activeSubmission) return;
    setSaving(true);
    try {
      const payload = {
        result_id: activeSubmission.id,
        question_scores: questionScores,
        overall_feedback: overallFeedback,
        publish,
        evaluator: teacherName
      };
      if (!activeSubmission.questions || activeSubmission.questions.length === 0) {
        payload.obtained_marks = Number(manualTotal) || 0;
      }

      const res = await fetch(`${API_BASE}/api/auth/evaluate-submission/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || `HTTP ${res.status}`);
      }

      await fetchSubmissions();
      if (refreshFromDB) refreshFromDB();
      setActiveSubmission(null);
      triggerToast(publish ? 'Evaluation saved and published to student portal!' : 'Evaluation draft saved.');
    } catch (err) {
      triggerToast(`Failed to save evaluation: ${err.message}`);
    } finally {
      setSaving(false);
    }
  };

  const availableCourseCodes = useMemo(() => {
    return Array.from(new Set([
      ...(courses || []).map(c => c.code),
      ...submissions.map(s => s.course_code)
    ].filter(Boolean))).sort();
  }, [courses, submissions]);

  const availableBatches = useMemo(() => {
    return Array.from(new Set([
      ...(batches || []).map(b => b.name),
      ...submissions.map(s => s.batch)
    ].filter(Boolean))).sort();
  }, [batches, submissions]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', position: 'relative' }}>
      {toastMessage && (
        <div style={{
          position: 'fixed', bottom: '24px', right: '24px', zIndex: 9999,
          background: 'rgba(15, 23, 42, 0.95)', color: '#fff', padding: '12px 20px',
          borderRadius: '12px', border: '1px solid rgba(139, 92, 246, 0.4)',
          boxShadow: '0 10px 25px rgba(0,0,0,0.4)', fontWeight: 600, fontSize: '0.86rem'
        }}>
          {toastMessage}
        </div>
      )}

      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '1.9rem', fontWeight: 800, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '10px' }}>
            <FileCheck className="text-violet-500" size={30} />
            Evaluation Center
          </h1>
          <p style={{ margin: '4px 0 0 0', color: 'var(--text-secondary)', fontSize: '0.92rem' }}>
            Review submitted digital MCQ & descriptive scripts, adjust question-level scores, and release feedback.
          </p>
        </div>
        <button
          onClick={fetchSubmissions}
          className="btn btn-secondary"
          style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '8px 16px', fontSize: '0.84rem' }}
        >
          <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
          <span>Refresh Submissions</span>
        </button>
      </div>

      {/* KPI Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '16px' }}>
        <Card className="premium-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', fontWeight: 600 }}>Total Scripts</span>
            <FileCheck size={18} style={{ color: 'var(--accent-primary)' }} />
          </div>
          <div style={{ fontSize: '1.75rem', fontWeight: 800, marginTop: '8px' }}>{stats.total}</div>
        </Card>

        <Card className="premium-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', fontWeight: 600 }}>Pending Review</span>
            <Clock size={18} style={{ color: '#F59E0B' }} />
          </div>
          <div style={{ fontSize: '1.75rem', fontWeight: 800, marginTop: '8px', color: stats.pending > 0 ? '#F59E0B' : 'var(--text-primary)' }}>
            {stats.pending}
          </div>
        </Card>

        <Card className="premium-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', fontWeight: 600 }}>Evaluated & Published</span>
            <CheckCircle2 size={18} style={{ color: '#10B981' }} />
          </div>
          <div style={{ fontSize: '1.75rem', fontWeight: 800, marginTop: '8px', color: '#10B981' }}>{stats.evaluated}</div>
        </Card>

        <Card className="premium-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', fontWeight: 600 }}>Average Score</span>
            <Award size={18} style={{ color: '#3B82F6' }} />
          </div>
          <div style={{ fontSize: '1.75rem', fontWeight: 800, marginTop: '8px', color: '#3B82F6' }}>{stats.avgPct}%</div>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
            <select
              className="input-field"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              style={{ fontSize: '0.82rem', padding: '7px 12px', minWidth: '150px' }}
            >
              <option value="All">All Statuses</option>
              <option value="Pending">Pending Review</option>
              <option value="Evaluated">Evaluated</option>
            </select>

            <select
              className="input-field"
              value={courseFilter}
              onChange={(e) => setCourseFilter(e.target.value)}
              style={{ fontSize: '0.82rem', padding: '7px 12px', minWidth: '140px' }}
            >
              <option value="All">All Courses</option>
              {availableCourseCodes.map(c => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>

            <select
              className="input-field"
              value={batchFilter}
              onChange={(e) => setBatchFilter(e.target.value)}
              style={{ fontSize: '0.82rem', padding: '7px 12px', minWidth: '150px' }}
            >
              <option value="All">All Batches</option>
              {availableBatches.map(b => (
                <option key={b} value={b}>{b}</option>
              ))}
            </select>
          </div>

          <div style={{ position: 'relative', minWidth: '240px', flex: 1, maxWidth: '340px' }}>
            <Search size={15} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
            <input
              type="text"
              placeholder="Search student, ID, exam..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="input-field"
              style={{ paddingLeft: '32px', fontSize: '0.82rem', width: '100%' }}
            />
          </div>
        </div>
      </Card>

      {/* Submissions Table */}
      <Card title={`Exam Submissions Queue (${filteredSubmissions.length})`}>
        {loading ? (
          <div style={{ padding: '40px', textAlign: 'center', color: 'var(--text-muted)' }}>
            Loading exam submissions from database...
          </div>
        ) : filteredSubmissions.length === 0 ? (
          <div style={{ padding: '48px 20px', textAlign: 'center', color: 'var(--text-muted)' }}>
            <FileCheck size={36} style={{ margin: '0 auto 10px', opacity: 0.4 }} />
            <div style={{ fontWeight: 700, color: 'var(--text-primary)' }}>No Exam Submissions Found</div>
            <div style={{ fontSize: '0.82rem', marginTop: '4px' }}>
              Submitted digital exams from the Student Exam Center will appear here for evaluation and score review.
            </div>
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', minWidth: '820px', fontSize: '0.85rem' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border-color)', color: 'var(--text-secondary)', fontSize: '0.78rem' }}>
                  <th style={{ padding: '12px' }}>Student</th>
                  <th style={{ padding: '12px' }}>Course & Exam</th>
                  <th style={{ padding: '12px' }}>Type / Set</th>
                  <th style={{ padding: '12px' }}>Score</th>
                  <th style={{ padding: '12px' }}>Grade</th>
                  <th style={{ padding: '12px' }}>Status</th>
                  <th style={{ padding: '12px', textAlign: 'right' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredSubmissions.map(sub => {
                  const isPending = sub.needs_manual_grading || !sub.is_published || sub.grade === 'Pending';
                  return (
                    <tr key={sub.id} style={{ borderBottom: '1px solid var(--border-color-light)' }}>
                      <td style={{ padding: '12px' }}>
                        <div style={{ fontWeight: 700 }}>{sub.student_name}</div>
                        <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', fontFamily: 'monospace' }}>
                          {sub.student_uid} • {sub.batch}
                        </div>
                      </td>
                      <td style={{ padding: '12px' }}>
                        <div style={{ fontWeight: 600, color: 'var(--accent-primary)' }}>{sub.course_code}</div>
                        <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>{sub.exam_name}</div>
                      </td>
                      <td style={{ padding: '12px' }}>
                        <span className="badge badge-secondary" style={{ fontSize: '0.72rem', textTransform: 'uppercase' }}>
                          {sub.generation_type} • {sub.assigned_set_name}
                        </span>
                      </td>
                      <td style={{ padding: '12px', fontWeight: 700 }}>
                        {sub.obtained_marks} / {sub.max_marks} ({sub.percentage}%)
                      </td>
                      <td style={{ padding: '12px', fontWeight: 800, color: sub.grade === 'F' ? '#EF4444' : sub.grade === 'Pending' ? '#F59E0B' : '#10B981' }}>
                        {sub.grade}
                      </td>
                      <td style={{ padding: '12px' }}>
                        <span className={`badge ${isPending ? 'badge-warning' : 'badge-success'}`} style={{ fontSize: '0.72rem' }}>
                          {isPending ? 'Needs Review' : 'Published'}
                        </span>
                      </td>
                      <td style={{ padding: '12px', textAlign: 'right' }}>
                        <button
                          onClick={() => openEvaluationModal(sub)}
                          className="btn btn-primary"
                          style={{ padding: '6px 14px', fontSize: '0.76rem', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                        >
                          <Eye size={14} />
                          <span>{isPending ? 'Evaluate Script' : 'Review / Edit'}</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Evaluation Modal */}
      {activeSubmission && (
        <div
          style={{
            position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.75)', backdropFilter: 'blur(8px)',
            display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 10000, padding: '16px'
          }}
          onClick={() => setActiveSubmission(null)}
        >
          <div
            className="glass-panel"
            style={{
              width: '100%', maxWidth: '860px', maxHeight: '90vh', overflowY: 'auto',
              borderRadius: '20px', background: 'var(--bg-primary)', border: '1px solid var(--border-color)',
              padding: '24px', display: 'flex', flexDirection: 'column', gap: '18px'
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '1px solid var(--border-color)', paddingBottom: '14px' }}>
              <div>
                <h2 style={{ margin: 0, fontSize: '1.3rem', fontWeight: 800 }}>
                  Script Evaluation — {activeSubmission.student_name} ({activeSubmission.student_uid})
                </h2>
                <p style={{ margin: '4px 0 0 0', fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                  {activeSubmission.course_code}: {activeSubmission.exam_name} • {activeSubmission.assigned_set_name} • Max Marks: {activeSubmission.max_marks}
                </p>
              </div>
              <button
                onClick={() => setActiveSubmission(null)}
                style={{ background: 'transparent', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}
              >
                <X size={20} />
              </button>
            </div>

            {activeSubmission.questions && activeSubmission.questions.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                {activeSubmission.questions.map((q, idx) => {
                  const qId = String(q.id || idx + 1);
                  const currentEntry = questionScores[qId] || { awarded_marks: q.awarded_marks ?? 0, feedback: '' };
                  return (
                    <div
                      key={qId}
                      style={{
                        padding: '16px', borderRadius: '12px', background: 'var(--bg-secondary)',
                        border: '1px solid var(--border-color)', display: 'flex', flexDirection: 'column', gap: '10px'
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', alignItems: 'flex-start' }}>
                        <div style={{ fontWeight: 700, fontSize: '0.92rem' }}>
                          Q{idx + 1}. {q.question}
                        </div>
                        <span className="badge badge-primary" style={{ whiteSpace: 'nowrap' }}>
                          Max: {q.marks} pts
                        </span>
                      </div>

                      <div style={{ padding: '10px 12px', borderRadius: '8px', background: 'rgba(59, 130, 246, 0.08)', border: '1px solid rgba(59, 130, 246, 0.2)', fontSize: '0.84rem' }}>
                        <strong style={{ color: '#60A5FA' }}>Student Answer: </strong>
                        <span>{q.student_answer || <em style={{ color: 'var(--text-muted)' }}>No answer submitted</em>}</span>
                      </div>

                      {(q.correct_answer || q.model_answer || q.explanation) && (
                        <div style={{ padding: '10px 12px', borderRadius: '8px', background: 'rgba(16, 185, 129, 0.08)', border: '1px solid rgba(16, 185, 129, 0.2)', fontSize: '0.82rem' }}>
                          <strong style={{ color: '#34D399' }}>Reference / Model Key: </strong>
                          <span>{q.model_answer || q.correct_answer || q.explanation}</span>
                        </div>
                      )}

                      <div style={{ display: 'flex', gap: '12px', alignItems: 'center', flexWrap: 'wrap' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <label style={{ fontSize: '0.78rem', fontWeight: 700 }}>Awarded Marks:</label>
                          <input
                            type="number"
                            min={0}
                            max={q.marks}
                            step="0.5"
                            value={currentEntry.awarded_marks}
                            onChange={(e) => setQuestionScores(prev => ({
                              ...prev,
                              [qId]: { ...currentEntry, awarded_marks: e.target.value }
                            }))}
                            className="input-field"
                            style={{ width: '80px', textAlign: 'center', padding: '5px 8px', fontSize: '0.84rem' }}
                          />
                          <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>/ {q.marks}</span>
                        </div>

                        <input
                          type="text"
                          placeholder="Question feedback (optional)..."
                          value={currentEntry.feedback || ''}
                          onChange={(e) => setQuestionScores(prev => ({
                            ...prev,
                            [qId]: { ...currentEntry, feedback: e.target.value }
                          }))}
                          className="input-field"
                          style={{ flex: 1, minWidth: '200px', padding: '6px 10px', fontSize: '0.8rem' }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div style={{ padding: '16px', borderRadius: '12px', background: 'var(--bg-secondary)', border: '1px solid var(--border-color)' }}>
                <label style={{ display: 'block', fontSize: '0.84rem', fontWeight: 700, marginBottom: '8px' }}>
                  Total Obtained Marks (out of {activeSubmission.max_marks})
                </label>
                <input
                  type="number"
                  min={0}
                  max={activeSubmission.max_marks}
                  value={manualTotal}
                  onChange={(e) => setManualTotal(e.target.value)}
                  className="input-field"
                  style={{ width: '140px' }}
                />
              </div>
            )}

            <div>
              <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, marginBottom: '6px' }}>
                Overall Examiner Feedback
              </label>
              <textarea
                rows={2}
                placeholder="Write constructive feedback for the student..."
                value={overallFeedback}
                onChange={(e) => setOverallFeedback(e.target.value)}
                className="input-field"
                style={{ width: '100%', padding: '10px', fontSize: '0.84rem' }}
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid var(--border-color)', paddingTop: '14px', flexWrap: 'wrap', gap: '12px' }}>
              <div style={{ fontSize: '0.95rem', fontWeight: 800 }}>
                Total Evaluated Score: <span style={{ color: 'var(--accent-primary)' }}>{liveTotalFromQuestions.toFixed(1)}</span> / {activeSubmission.max_marks}
              </div>
              <div style={{ display: 'flex', gap: '10px' }}>
                <button
                  onClick={() => setActiveSubmission(null)}
                  className="btn btn-secondary"
                  style={{ padding: '8px 16px', fontSize: '0.84rem' }}
                >
                  Cancel
                </button>
                <button
                  onClick={() => handleSaveEvaluation(true)}
                  disabled={saving}
                  className="btn btn-primary"
                  style={{ padding: '8px 20px', fontSize: '0.84rem', display: 'flex', alignItems: 'center', gap: '6px' }}
                >
                  <Save size={15} />
                  <span>{saving ? 'Saving...' : 'Save & Publish Grade'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
