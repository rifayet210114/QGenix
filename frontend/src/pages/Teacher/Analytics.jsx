import React, { useState, useMemo } from 'react';
import Card from '../../components/Card';
import { useAdminData } from '../../contexts/AdminDataContext';
import { useAuth } from '../../contexts/AuthContext';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, Legend,
  PieChart, Pie, Cell
} from 'recharts';
import {
  TrendingUp, Users, Award, AlertTriangle, Download, BookOpen, CheckCircle2, Filter
} from 'lucide-react';

export default function TeacherAnalytics() {
  const { user } = useAuth();
  const {
    submittedExamResults = [],
    attendances = [],
    students = [],
    courses = [],
    batches = []
  } = useAdminData() || {};

  const [courseFilter, setCourseFilter] = useState('All');
  const [batchFilter, setBatchFilter] = useState('All');

  const filteredResults = useMemo(() => {
    return (submittedExamResults || []).filter(r => {
      const mCourse = courseFilter === 'All' || r.course_code === courseFilter;
      const mBatch = batchFilter === 'All' || (r.batch || '').includes(batchFilter);
      return mCourse && mBatch;
    });
  }, [submittedExamResults, courseFilter, batchFilter]);

  const filteredAttendances = useMemo(() => {
    return (attendances || []).filter(a => {
      const code = a.course_code || a.courseCode || '';
      const mCourse = courseFilter === 'All' || code === courseFilter;
      const mBatch = batchFilter === 'All' || (a.batch || '').includes(batchFilter);
      return mCourse && mBatch;
    });
  }, [attendances, courseFilter, batchFilter]);

  // Course-wise Score vs Attendance Comparison
  const courseMetrics = useMemo(() => {
    const map = {};
    filteredResults.forEach(r => {
      const code = r.course_code || 'COURSE';
      if (!map[code]) map[code] = { subject: code, scoreSum: 0, scoreCount: 0, pass: 0, fail: 0, attSum: 0, attCount: 0 };
      const pct = Number(r.percentage) || 0;
      map[code].scoreSum += pct;
      map[code].scoreCount += 1;
      if ((r.grade || 'F') === 'F') map[code].fail += 1;
      else map[code].pass += 1;
    });

    filteredAttendances.forEach(a => {
      const code = a.course_code || a.courseCode || 'COURSE';
      if (!map[code]) map[code] = { subject: code, scoreSum: 0, scoreCount: 0, pass: 0, fail: 0, attSum: 0, attCount: 0 };
      const avg = parseFloat(a.average_attendance !== undefined ? a.average_attendance : a.averageAttendance);
      if (!isNaN(avg)) {
        map[code].attSum += avg;
        map[code].attCount += 1;
      }
    });

    return Object.values(map).map(m => ({
      subject: m.subject,
      avgScore: m.scoreCount > 0 ? Math.round(m.scoreSum / m.scoreCount) : 0,
      avgAttendance: m.attCount > 0 ? Math.round(m.attSum / m.attCount) : 0,
      passRate: (m.pass + m.fail) > 0 ? Math.round((m.pass / (m.pass + m.fail)) * 100) : 0,
      submissions: m.scoreCount
    }));
  }, [filteredResults, filteredAttendances]);

  // Grade Distribution
  const gradeDistribution = useMemo(() => {
    const order = ['A+', 'A', 'A-', 'B+', 'B', 'B-', 'C+', 'C', 'D', 'F'];
    const counts = {};
    order.forEach(g => { counts[g] = 0; });
    filteredResults.forEach(r => {
      const g = r.grade || 'F';
      if (counts[g] !== undefined) counts[g] += 1;
    });
    return order.map(g => ({ grade: g, count: counts[g] }));
  }, [filteredResults]);

  // Pass vs Fail Pie
  const passFailData = useMemo(() => {
    const pass = filteredResults.filter(r => r.grade && r.grade !== 'F' && r.grade !== 'Pending').length;
    const fail = filteredResults.filter(r => r.grade === 'F').length;
    return [
      { name: 'Passed', value: pass, color: '#10B981' },
      { name: 'Failed', value: fail, color: '#EF4444' }
    ].filter(x => x.value > 0);
  }, [filteredResults]);

  // At-Risk Students (Attendance < 75% OR Exam Average < 50%)
  const atRiskStudents = useMemo(() => {
    const stMap = new Map();
    const keyMap = new Map();

    (students || []).forEach(s => {
      const sId = s.institutional_id || s.institutionalId || s.id;
      if (batchFilter !== 'All' && !(s.batch || '').includes(batchFilter)) return;
      const obj = {
        id: sId,
        name: s.name || s.username,
        batch: s.batch || '',
        attTotal: 0,
        attPresent: 0,
        scoreSum: 0,
        scoreCount: 0
      };
      stMap.set(sId, obj);
      keyMap.set(String(sId).toLowerCase(), sId);
      if (s.db_id !== undefined) keyMap.set(String(s.db_id), sId);
    });

    filteredAttendances.forEach(att => {
      const list = att.student_records || att.studentRecords || [];
      if (!Array.isArray(list)) return;
      list.forEach(r => {
        const raw = r.student_id || r.roll || r.id;
        const canon = raw !== undefined ? keyMap.get(String(raw).toLowerCase()) : null;
        const entry = canon ? stMap.get(canon) : null;
        if (entry) {
          entry.attTotal += 1;
          const st = String(r.status || '').toLowerCase();
          if (st === 'present' || st === 'late') entry.attPresent += 1;
        }
      });
    });

    filteredResults.forEach(r => {
      const canon = keyMap.get(String(r.student_uid || '').toLowerCase());
      const entry = canon ? stMap.get(canon) : null;
      if (entry) {
        entry.scoreSum += Number(r.percentage) || 0;
        entry.scoreCount += 1;
      }
    });

    const alerts = [];
    stMap.forEach(st => {
      const attPct = st.attTotal > 0 ? Math.round((st.attPresent / st.attTotal) * 100) : null;
      const avgScore = st.scoreCount > 0 ? Math.round(st.scoreSum / st.scoreCount) : null;
      if ((attPct !== null && attPct < 75) || (avgScore !== null && avgScore < 50)) {
        alerts.push({
          id: st.id,
          name: st.name,
          batch: st.batch,
          attendancePct: attPct !== null ? `${attPct}%` : 'N/A',
          avgScore: avgScore !== null ? `${avgScore}%` : 'N/A',
          reason: attPct !== null && attPct < 75 && avgScore !== null && avgScore < 50
            ? 'Low Attendance & Low Score'
            : (attPct !== null && attPct < 75 ? 'Attendance Shortfall (<75%)' : 'Low Exam Score (<50%)')
        });
      }
    });
    return alerts;
  }, [students, filteredAttendances, filteredResults, batchFilter]);

  // Overall KPIs
  const summary = useMemo(() => {
    const evaluated = filteredResults.filter(r => r.grade && r.grade !== 'Pending');
    const avgScore = evaluated.length > 0
      ? (evaluated.reduce((a, b) => a + (Number(b.percentage) || 0), 0) / evaluated.length).toFixed(1)
      : '0.0';
    const passCount = evaluated.filter(r => r.grade !== 'F').length;
    const passRate = evaluated.length > 0 ? ((passCount / evaluated.length) * 100).toFixed(1) : '0.0';
    const avgAtt = filteredAttendances.length > 0
      ? (filteredAttendances.reduce((a, b) => a + (parseFloat(b.average_attendance ?? b.averageAttendance) || 0), 0) / filteredAttendances.length).toFixed(1)
      : '0.0';

    return {
      records: evaluated.length,
      avgScore,
      passRate,
      avgAtt,
      atRiskCount: atRiskStudents.length
    };
  }, [filteredResults, filteredAttendances, atRiskStudents]);

  const handleExportPDF = () => {
    const doc = new jsPDF('portrait', 'pt', 'a4');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    doc.text('QGENIX — CLASS PERFORMANCE ANALYTICS REPORT', 40, 40);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    const instructor = user?.first_name ? `${user.first_name} ${user.last_name || ''}`.trim() : (user?.name || 'Faculty');
    doc.text(`Instructor: ${instructor}  |  Course: ${courseFilter}  |  Batch: ${batchFilter}`, 40, 58);
    doc.text(`Avg Score: ${summary.avgScore}%  |  Pass Rate: ${summary.passRate}%  |  Avg Attendance: ${summary.avgAtt}%`, 40, 74);

    autoTable(doc, {
      startY: 95,
      head: [['Course', 'Avg Score (%)', 'Avg Attendance (%)', 'Pass Rate (%)', 'Submissions']],
      body: courseMetrics.length > 0
        ? courseMetrics.map(m => [m.subject, `${m.avgScore}%`, `${m.avgAttendance}%`, `${m.passRate}%`, m.submissions])
        : [['-', 'No course data', '-', '-', '0']],
      headStyles: { fillColor: [139, 92, 246] }
    });

    doc.save('Teacher_Class_Analytics_Report.pdf');
  };

  const courseOptions = useMemo(() => {
    return Array.from(new Set([
      ...(courses || []).map(c => c.code),
      ...(submittedExamResults || []).map(r => r.course_code)
    ].filter(Boolean))).sort();
  }, [courses, submittedExamResults]);

  const batchOptions = useMemo(() => {
    return Array.from(new Set([
      ...(batches || []).map(b => b.name),
      ...(submittedExamResults || []).map(r => r.batch)
    ].filter(Boolean))).sort();
  }, [batches, submittedExamResults]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '1.9rem', fontWeight: 800, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '10px' }}>
            <TrendingUp className="text-violet-500" size={30} />
            Class Performance Analytics
          </h1>
          <p style={{ margin: '4px 0 0 0', color: 'var(--text-secondary)', fontSize: '0.92rem' }}>
            Real-time insights across course exam scores, grade distributions, attendance correlation, and at-risk students.
          </p>
        </div>

        <button
          onClick={handleExportPDF}
          className="btn btn-primary"
          style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '9px 18px', fontSize: '0.84rem' }}
        >
          <Download size={15} />
          <span>Export Report PDF</span>
        </button>
      </div>

      {/* Filters */}
      <Card>
        <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--text-secondary)', fontSize: '0.84rem', fontWeight: 600 }}>
            <Filter size={15} />
            <span>Cohort Filters:</span>
          </div>
          <select
            className="input-field"
            value={courseFilter}
            onChange={(e) => setCourseFilter(e.target.value)}
            style={{ fontSize: '0.82rem', padding: '7px 12px', minWidth: '150px' }}
          >
            <option value="All">All Courses</option>
            {courseOptions.map(c => <option key={c} value={c}>{c}</option>)}
          </select>

          <select
            className="input-field"
            value={batchFilter}
            onChange={(e) => setBatchFilter(e.target.value)}
            style={{ fontSize: '0.82rem', padding: '7px 12px', minWidth: '160px' }}
          >
            <option value="All">All Batches</option>
            {batchOptions.map(b => <option key={b} value={b}>{b}</option>)}
          </select>
        </div>
      </Card>

      {/* KPIs */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '16px' }}>
        <Card className="premium-card">
          <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', fontWeight: 600 }}>Evaluated Records</div>
          <div style={{ fontSize: '1.7rem', fontWeight: 800, marginTop: '6px' }}>{summary.records}</div>
        </Card>
        <Card className="premium-card">
          <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', fontWeight: 600 }}>Average Exam Score</div>
          <div style={{ fontSize: '1.7rem', fontWeight: 800, marginTop: '6px', color: '#8B5CF6' }}>{summary.avgScore}%</div>
        </Card>
        <Card className="premium-card">
          <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', fontWeight: 600 }}>Pass Rate</div>
          <div style={{ fontSize: '1.7rem', fontWeight: 800, marginTop: '6px', color: '#10B981' }}>{summary.passRate}%</div>
        </Card>
        <Card className="premium-card">
          <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', fontWeight: 600 }}>Avg Class Attendance</div>
          <div style={{ fontSize: '1.7rem', fontWeight: 800, marginTop: '6px', color: '#3B82F6' }}>{summary.avgAtt}%</div>
        </Card>
        <Card className="premium-card">
          <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', fontWeight: 600 }}>At-Risk Students</div>
          <div style={{ fontSize: '1.7rem', fontWeight: 800, marginTop: '6px', color: summary.atRiskCount > 0 ? '#EF4444' : '#10B981' }}>
            {summary.atRiskCount}
          </div>
        </Card>
      </div>

      {/* Charts */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 360px), 1fr))', gap: '20px' }}>
        <Card title="Course Score vs Attendance (%)">
          {courseMetrics.length === 0 ? (
            <div style={{ height: '260px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)' }}>
              No course metrics recorded yet.
            </div>
          ) : (
            <div style={{ height: '280px', width: '100%' }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={courseMetrics}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(255,255,255,0.06)" />
                  <XAxis dataKey="subject" stroke="var(--text-muted)" fontSize={11} />
                  <YAxis domain={[0, 100]} stroke="var(--text-muted)" fontSize={11} />
                  <Tooltip contentStyle={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: '8px' }} />
                  <Legend />
                  <Bar name="Avg Score (%)" dataKey="avgScore" fill="#8B5CF6" radius={[6, 6, 0, 0]} />
                  <Bar name="Avg Attendance (%)" dataKey="avgAttendance" fill="#3B82F6" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        <Card title="Grade Distribution">
          <div style={{ height: '280px', width: '100%' }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={gradeDistribution}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(255,255,255,0.06)" />
                <XAxis dataKey="grade" stroke="var(--text-muted)" fontSize={11} />
                <YAxis allowDecimals={false} stroke="var(--text-muted)" fontSize={11} />
                <Tooltip contentStyle={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: '8px' }} />
                <Bar name="Students" dataKey="count" fill="#10B981" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Pass/Fail & At-Risk Students */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 340px), 1fr))', gap: '20px' }}>
        <Card title="Pass / Fail Breakdown">
          {passFailData.length === 0 ? (
            <div style={{ height: '220px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)' }}>
              No graded exam results yet.
            </div>
          ) : (
            <div style={{ height: '240px', width: '100%' }}>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={passFailData} cx="50%" cy="50%" innerRadius={55} outerRadius={85} paddingAngle={4} dataKey="value">
                    {passFailData.map((entry, idx) => <Cell key={idx} fill={entry.color} />)}
                  </Pie>
                  <Tooltip contentStyle={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: '8px' }} />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        <Card title={`At-Risk Students Requiring Attention (${atRiskStudents.length})`}>
          {atRiskStudents.length === 0 ? (
            <div style={{ padding: '36px 16px', textAlign: 'center', color: 'var(--text-muted)' }}>
              <CheckCircle2 size={30} style={{ color: '#10B981', margin: '0 auto 8px' }} />
              <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>All Students Performing Well</div>
              <div style={{ fontSize: '0.8rem', marginTop: '4px' }}>No attendance shortfall or failing averages detected.</div>
            </div>
          ) : (
            <div style={{ maxHeight: '240px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {atRiskStudents.map(st => (
                <div
                  key={st.id}
                  style={{
                    display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                    padding: '10px 14px', borderRadius: '10px', background: 'rgba(239, 68, 68, 0.06)',
                    border: '1px solid rgba(239, 68, 68, 0.2)', fontSize: '0.82rem'
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 700 }}>{st.name} <span style={{ fontFamily: 'monospace', color: 'var(--text-muted)' }}>({st.id})</span></div>
                    <div style={{ fontSize: '0.74rem', color: '#FCA5A5' }}>{st.reason}</div>
                  </div>
                  <div style={{ textAlign: 'right', fontSize: '0.76rem' }}>
                    <div>Att: <strong>{st.attendancePct}</strong></div>
                    <div>Score: <strong>{st.avgScore}</strong></div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
