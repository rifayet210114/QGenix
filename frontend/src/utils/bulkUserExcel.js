import * as XLSX from 'xlsx';

const FACULTY_DESIGNATIONS = [
  'Professor & Dean',
  'Professor',
  'Associate Professor',
  'Assistant Professor',
  'Senior Lecturer',
  'Lecturer'
];

const normalizeEmailSuffix = (rawFormat) => {
  const clean = String(rawFormat || '@diit.edu.bd').trim();
  if (!clean) return '@diit.edu.bd';
  return clean.startsWith('@') ? clean : `@${clean}`;
};

/**
 * Generates and downloads an official multi-sheet Excel (.xlsx) template
 * containing exact required columns, sample rows using live DB departments/batches,
 * and a reference guide sheet.
 */
export function downloadBulkUserTemplate(role = 'Student', { departments = [], batches = [], emailFormats = {} } = {}) {
  const isTeacher = String(role).toLowerCase() === 'teacher' || String(role).toLowerCase() === 'faculty';
  const activeBatches = (batches || []).filter(
    b => !['graduate', 'graduated', 'archived'].includes((b.status || '').toLowerCase())
  );

  const defaultDept = departments[0]?.code || 'CSE';
  const secondDept = departments[1]?.code || defaultDept;
  const defaultBatch = activeBatches[0]?.name || 'Batch 2024 - 2025';
  const secondBatch = activeBatches[1]?.name || defaultBatch;
  const emailSuffix = normalizeEmailSuffix(isTeacher ? emailFormats?.teacher : emailFormats?.student);

  const wb = XLSX.utils.book_new();

  if (isTeacher) {
    const headers = [
      'Full Name',
      'Faculty ID',
      'Institutional Email',
      'Initial Password',
      'Department',
      'Designation',
      'Phone Number'
    ];
    const rows = [
      ['Dr. Kamrul Hasan', 'FAC-2026-101', `kamrul_101${emailSuffix}`, 'teacher123', defaultDept, 'Assistant Professor', '01711000101'],
      ['Nusrat Jahan', 'FAC-2026-102', `nusrat_102${emailSuffix}`, 'teacher123', secondDept, 'Lecturer', '01711000102']
    ];
    const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);
    ws['!cols'] = [
      { wch: 24 }, { wch: 16 }, { wch: 28 }, { wch: 18 }, { wch: 14 }, { wch: 22 }, { wch: 16 }
    ];
    XLSX.utils.book_append_sheet(wb, ws, 'Faculty_Template');

    const guideRows = [
      ['QGenix Bulk Faculty / Teacher Import Guide'],
      [],
      ['Column Name', 'Required?', 'Notes & Format'],
      ['Full Name', 'Yes', 'Teacher full display name (e.g. Dr. Kamrul Hasan)'],
      ['Faculty ID', 'Yes', 'Unique institutional ID (e.g. FAC-2026-101)'],
      ['Institutional Email', 'Yes', `Must be unique and follow institutional format (${emailSuffix})`],
      ['Initial Password', 'Optional', 'Min 6 characters (defaults to "teacher123" if left blank)'],
      ['Department', 'Yes', 'Use Department Code from Valid Departments below'],
      ['Designation', 'Optional', 'Defaults to "Assistant Professor" if left blank'],
      ['Phone Number', 'Optional', 'Contact mobile number'],
      [],
      ['Valid Departments (From Live DB)', 'Full Department Name'],
      ...((departments || []).length > 0
        ? departments.map(d => [d.code, d.name])
        : [['CSE', 'Computer Science & Engineering'], ['EEE', 'Electrical & Electronic Engineering'], ['BBA', 'Business Administration'], ['CE', 'Civil Engineering']]),
      [],
      ['Supported Designations'],
      ...FACULTY_DESIGNATIONS.map(d => [d])
    ];
    const guideWs = XLSX.utils.aoa_to_sheet(guideRows);
    guideWs['!cols'] = [{ wch: 32 }, { wch: 36 }, { wch: 52 }];
    XLSX.utils.book_append_sheet(wb, guideWs, 'Guide_And_Valid_Values');

    XLSX.writeFile(wb, 'QGenix_Teacher_Bulk_Template.xlsx');
    return;
  }

  const headers = [
    'Full Name',
    'Student ID',
    'Institutional Email',
    'Initial Password',
    'Department',
    'Batch',
    'Section',
    'Phone Number'
  ];
  const rows = [
    ['Shakib Ahmed', 'STU-2026-101', `shakib_101${emailSuffix}`, 'student123', defaultDept, defaultBatch, 'A', '01712000101'],
    ['Tasnim Akter', 'STU-2026-102', `tasnim_102${emailSuffix}`, 'student123', secondDept, secondBatch, 'B', '01712000102']
  ];
  const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);
  ws['!cols'] = [
    { wch: 24 }, { wch: 16 }, { wch: 28 }, { wch: 18 }, { wch: 14 }, { wch: 22 }, { wch: 10 }, { wch: 16 }
  ];
  XLSX.utils.book_append_sheet(wb, ws, 'Students_Template');

  const guideRows = [
    ['QGenix Bulk Student Import Guide'],
    [],
    ['Column Name', 'Required?', 'Notes & Format'],
    ['Full Name', 'Yes', 'Student full name (e.g. Shakib Ahmed)'],
    ['Student ID', 'Yes', 'Unique Student ID (e.g. STU-2026-101 or 2024-1-60-101)'],
    ['Institutional Email', 'Yes', `Must be unique and follow institutional format (${emailSuffix})`],
    ['Initial Password', 'Optional', 'Min 6 characters (defaults to "student123" if left blank)'],
    ['Department', 'Yes', 'Use Department Code from Valid Departments below'],
    ['Batch', 'Yes', 'Use an existing Active Batch Name listed below'],
    ['Section', 'Optional', 'Single section letter e.g. A, B, C (defaults to A)'],
    ['Phone Number', 'Optional', 'Contact mobile number'],
    [],
    ['Valid Departments (From Live DB)', 'Full Department Name'],
    ...((departments || []).length > 0
      ? departments.map(d => [d.code, d.name])
      : [['CSE', 'Computer Science & Engineering'], ['EEE', 'Electrical & Electronic Engineering'], ['BBA', 'Business Administration'], ['CE', 'Civil Engineering']]),
    [],
    ['Active Batches (From Live DB)', 'Department', 'Current Semester'],
    ...(activeBatches.length > 0
      ? activeBatches.map(b => [b.name, b.dept || b.department || 'CSE', b.semester || '1st Semester'])
      : [['No active batches found in DB — create in Academics first', '', '']])
  ];
  const guideWs = XLSX.utils.aoa_to_sheet(guideRows);
  guideWs['!cols'] = [{ wch: 36 }, { wch: 28 }, { wch: 52 }];
  XLSX.utils.book_append_sheet(wb, guideWs, 'Guide_And_Valid_Values');

  XLSX.writeFile(wb, 'QGenix_Student_Bulk_Template.xlsx');
}

const normalizeHeaderKey = (key) =>
  String(key || '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');

const pickField = (normalizedObj, candidates) => {
  for (const key of candidates) {
    if (normalizedObj[key] !== undefined && String(normalizedObj[key]).trim() !== '') {
      return String(normalizedObj[key]).trim();
    }
  }
  return '';
};

/**
 * Parses an uploaded .xlsx, .xls, or .csv file into validated Student or Teacher rows.
 */
export async function parseBulkUserFile(file, role = 'Student', { existingUsers = [], validateEmailFormat, departments = [], batches = [] } = {}) {
  const isTeacher = String(role).toLowerCase() === 'teacher' || String(role).toLowerCase() === 'faculty';
  const roleKey = isTeacher ? 'teacher' : 'student';

  const buf = await file.arrayBuffer();
  const workbook = XLSX.read(buf, { type: 'array' });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) {
    throw new Error('The uploaded spreadsheet contains no worksheets.');
  }

  const sheet = workbook.Sheets[firstSheetName];
  const rawObjects = XLSX.utils.sheet_to_json(sheet, { defval: '', raw: false });

  if (!Array.isArray(rawObjects) || rawObjects.length === 0) {
    throw new Error('No data rows were found in the first worksheet.');
  }

  const existingEmails = new Set((existingUsers || []).map(u => String(u.email || '').trim().toLowerCase()).filter(Boolean));
  const existingIds = new Set((existingUsers || []).map(u => String(u.id || u.institutional_id || '').trim().toLowerCase()).filter(Boolean));
  const seenFileEmails = new Set();
  const seenFileIds = new Set();

  const defaultDept = departments[0]?.code || 'CSE';
  const activeBatches = (batches || []).filter(
    b => !['graduate', 'graduated', 'archived'].includes((b.status || '').toLowerCase())
  );
  const defaultBatch = activeBatches[0]?.name || '';

  const parsedRows = rawObjects.map((raw, idx) => {
    const norm = {};
    for (const [k, v] of Object.entries(raw)) {
      norm[normalizeHeaderKey(k)] = v;
    }

    const name = pickField(norm, ['fullname', 'name', 'studentname', 'facultyname', 'teachername']);
    const id = pickField(norm, ['studentid', 'facultyid', 'teacherid', 'institutionalid', 'id', 'userid']);
    const email = pickField(norm, ['institutionalemail', 'email', 'emailaddress']).toLowerCase();
    const password = pickField(norm, ['initialpassword', 'password', 'pass']);
    const dept = pickField(norm, ['department', 'dept']) || defaultDept;
    const batch = pickField(norm, ['batch', 'cohort', 'batchname']) || (isTeacher ? '' : defaultBatch);
    const section = (pickField(norm, ['section', 'sec']) || 'A').replace(/^sec\s*/i, '').toUpperCase();
    const designation = pickField(norm, ['designation', 'title', 'position']) || 'Assistant Professor';
    const phone = pickField(norm, ['phonenumber', 'phone', 'mobile', 'contact']);

    const errors = [];
    if (!name) errors.push('Missing Full Name');
    if (!id) errors.push(isTeacher ? 'Missing Faculty ID' : 'Missing Student ID');
    if (!email) {
      errors.push('Missing Email');
    } else if (validateEmailFormat) {
      const check = validateEmailFormat(email, roleKey);
      if (!check.isValid) errors.push(check.error);
    }

    if (password && password.length < 6) {
      errors.push('Password must be at least 6 characters');
    }

    if (email) {
      if (existingEmails.has(email)) errors.push('Email already registered in DB');
      else if (seenFileEmails.has(email)) errors.push('Duplicate email in spreadsheet');
      seenFileEmails.add(email);
    }

    if (id) {
      const idLow = id.toLowerCase();
      if (existingIds.has(idLow)) errors.push('ID already registered in DB');
      else if (seenFileIds.has(idLow)) errors.push('Duplicate ID in spreadsheet');
      seenFileIds.add(idLow);
    }

    if (!isTeacher && !batch) {
      errors.push('Missing Batch');
    }

    return {
      rowNum: idx + 2, // 1-based Excel row (header = row 1)
      name,
      id,
      institutional_id: id,
      email,
      password: password || (isTeacher ? 'teacher123' : 'student123'),
      dept,
      batch,
      section: section || 'A',
      designation,
      phone_number: phone,
      isValid: errors.length === 0,
      errors
    };
  }).filter(r => r.name || r.id || r.email);

  if (parsedRows.length === 0) {
    throw new Error('Could not find valid columns (Full Name, Student/Faculty ID, Institutional Email). Please use the sample Excel template.');
  }

  return {
    fileName: file.name,
    totalRows: parsedRows.length,
    validRows: parsedRows.filter(r => r.isValid),
    invalidRows: parsedRows.filter(r => !r.isValid),
    parsedRows
  };
}
