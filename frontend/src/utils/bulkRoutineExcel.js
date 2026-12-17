import * as XLSX from 'xlsx';

const VALID_DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const DAY_MAP = {
  sun: 'Sunday', sunday: 'Sunday',
  mon: 'Monday', monday: 'Monday',
  tue: 'Tuesday', tues: 'Tuesday', tuesday: 'Tuesday',
  wed: 'Wednesday', wednesday: 'Wednesday',
  thu: 'Thursday', thur: 'Thursday', thurs: 'Thursday', thursday: 'Thursday',
  fri: 'Friday', friday: 'Friday',
  sat: 'Saturday', saturday: 'Saturday'
};

const STANDARD_TIME_SLOTS = [
  '09:00 AM - 10:30 AM',
  '10:45 AM - 12:15 PM',
  '01:00 PM - 02:30 PM',
  '02:45 PM - 04:15 PM'
];

/**
 * Generates and downloads an official multi-sheet Excel (.xlsx) template
 * for bulk creating Master Class Routine timetable slots, populated with
 * live DB courses, faculty instructors, and active batches in the guide sheet.
 */
export function downloadRoutineTemplate({ courses = [], faculty = [], batches = [] } = {}) {
  const activeBatches = (batches || []).filter(
    b => !['graduate', 'graduated', 'archived'].includes((b.status || '').toLowerCase())
  );

  const course1 = courses[0] ? `${courses[0].code}: ${courses[0].title}` : 'CSE-301: Database Management Systems';
  const course2 = courses[1] ? `${courses[1].code}: ${courses[1].title}` : 'CSE-315: Artificial Intelligence';
  const teacher1 = faculty[0]?.name || 'Dr. Asaduzzaman';
  const teacher2 = faculty[1]?.name || teacher1;
  const batch1 = activeBatches[0]?.name || 'Batch 2022 - 2023';
  const batch2 = activeBatches[1]?.name || batch1;

  const wb = XLSX.utils.book_new();

  const headers = [
    'Day of Week',
    'Time Slot',
    'Course',
    'Faculty Instructor',
    'Classroom / Room',
    'Batch',
    'Section'
  ];

  const sampleRows = [
    ['Sunday', STANDARD_TIME_SLOTS[0], course1, teacher1, 'Lab-402', batch1, 'A'],
    ['Tuesday', STANDARD_TIME_SLOTS[1], course2, teacher2, 'Room-501', batch2, 'B']
  ];

  const ws = XLSX.utils.aoa_to_sheet([headers, ...sampleRows]);
  ws['!cols'] = [
    { wch: 16 }, { wch: 24 }, { wch: 42 }, { wch: 26 }, { wch: 18 }, { wch: 24 }, { wch: 12 }
  ];
  XLSX.utils.book_append_sheet(wb, ws, 'Class_Routine_Template');

  const guideRows = [
    ['QGenix Bulk Class Routine Import Guide'],
    [],
    ['Column Name', 'Required?', 'Notes & Format'],
    ['Day of Week', 'Yes', 'Sunday, Monday, Tuesday, Wednesday, Thursday, Friday, or Saturday'],
    ['Time Slot', 'Yes', 'e.g. 09:00 AM - 10:30 AM (standard slots listed below)'],
    ['Course', 'Yes', 'Course Code: Title (e.g. CSE-301: Database Management Systems) or Course Code alone'],
    ['Faculty Instructor', 'Yes', 'Instructor full name from live Faculty list below'],
    ['Classroom / Room', 'Yes', 'Room or Lab number (e.g. Lab-402, Room-501)'],
    ['Batch', 'Yes', 'Batch name (e.g. Batch 2022 - 2023) — if Section is omitted, defaults cleanly'],
    ['Section', 'Optional', 'Section letter (e.g. A, B) — combined automatically as "Batch ... Sec A"'],
    [],
    ['Standard Time Slots'],
    ...STANDARD_TIME_SLOTS.map(t => [t]),
    [],
    ['Live Courses in DB', 'Course Code', 'Department'],
    ...((courses || []).length > 0
      ? courses.map(c => [`${c.code}: ${c.title}`, c.code, c.dept || c.department || 'CSE'])
      : [['CSE-301: Database Management Systems', 'CSE-301', 'CSE']]),
    [],
    ['Live Faculty Instructors in DB', 'Department', 'Designation'],
    ...((faculty || []).length > 0
      ? faculty.map(f => [f.name, f.dept || f.department || 'CSE', f.designation || 'Faculty'])
      : [['Dr. Asaduzzaman', 'CSE', 'Professor']]),
    [],
    ['Active Batches in DB', 'Department', 'Sections'],
    ...(activeBatches.length > 0
      ? activeBatches.map(b => [
          b.name,
          b.dept || b.department || 'CSE',
          Array.isArray(b.sections) ? b.sections.join(', ') : (b.sections || 'A, B')
        ])
      : [['Batch 2022 - 2023', 'CSE', 'A, B']])
  ];

  const guideWs = XLSX.utils.aoa_to_sheet(guideRows);
  guideWs['!cols'] = [{ wch: 44 }, { wch: 24 }, { wch: 52 }];
  XLSX.utils.book_append_sheet(wb, guideWs, 'Guide_And_Valid_Values');

  XLSX.writeFile(wb, 'QGenix_Routine_Bulk_Template.xlsx');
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
 * Parses an uploaded .xlsx, .xls, or .csv Routine file into validated timetable slots,
 * flagging both hard errors (missing/invalid/duplicate) and room/instructor clash warnings.
 */
export async function parseBulkRoutineFile(file, { existingSlots = [], courses = [] } = {}) {
  const buf = await file.arrayBuffer();
  const workbook = XLSX.read(buf, { type: 'array' });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) {
    throw new Error('The uploaded spreadsheet contains no worksheets.');
  }

  const sheet = workbook.Sheets[firstSheetName];
  const rawObjects = XLSX.utils.sheet_to_json(sheet, { defval: '', raw: false });

  if (!Array.isArray(rawObjects) || rawObjects.length === 0) {
    throw new Error('No routine rows were found in the first worksheet.');
  }

  // Track slots accumulated so far (DB + accepted earlier rows in this spreadsheet)
  const trackedSlots = (existingSlots || []).map(s => ({
    day: (s.day || '').trim(),
    time: (s.time || '').trim(),
    room: (s.room || '').trim(),
    teacher: (s.teacher || '').trim(),
    course: (s.course || '').trim(),
    batch: (s.batch || '').trim()
  }));

  const parsedRows = rawObjects.map((raw, idx) => {
    const norm = {};
    for (const [k, v] of Object.entries(raw)) {
      norm[normalizeHeaderKey(k)] = v;
    }

    const rawDay = pickField(norm, ['dayofweek', 'day', 'weekday']);
    const day = DAY_MAP[rawDay.toLowerCase()] || (VALID_DAYS.includes(rawDay) ? rawDay : '');
    const time = pickField(norm, ['timeslot', 'time', 'classtime', 'schedule']);
    let course = pickField(norm, ['course', 'coursetitlecode', 'coursetitle', 'subject']);
    const courseCodeOnly = pickField(norm, ['coursecode', 'code']);

    if (!course && courseCodeOnly) {
      const matched = (courses || []).find(c => (c.code || '').toUpperCase() === courseCodeOnly.toUpperCase());
      course = matched ? `${matched.code}: ${matched.title}` : courseCodeOnly;
    } else if (course && !course.includes(':')) {
      const matched = (courses || []).find(c => (c.code || '').toUpperCase() === course.toUpperCase());
      if (matched) course = `${matched.code}: ${matched.title}`;
    }

    const teacher = pickField(norm, ['facultyinstructor', 'instructor', 'teacher', 'faculty']);
    const room = pickField(norm, ['classroomroom', 'classroom', 'room', 'venue', 'roomnumber']);
    const rawBatch = pickField(norm, ['batch', 'batchsection', 'cohort']);
    const rawSection = pickField(norm, ['section', 'sec']).replace(/^sec\s*/i, '').trim().toUpperCase();

    let batch = rawBatch;
    if (batch && rawSection && !/\bsec\s+[a-z0-9]+$/i.test(batch)) {
      batch = `${batch} Sec ${rawSection}`;
    }

    const errors = [];
    if (!rawDay) errors.push('Missing Day of Week');
    else if (!day) errors.push(`Invalid Day "${rawDay}"`);
    if (!time) errors.push('Missing Time Slot');
    if (!course) errors.push('Missing Course');
    if (!teacher) errors.push('Missing Faculty Instructor');
    if (!room) errors.push('Missing Classroom / Room');
    if (!batch) errors.push('Missing Batch');

    let clashReason = '';
    if (errors.length === 0) {
      const isDuplicate = trackedSlots.some(
        s =>
          s.day.toLowerCase() === day.toLowerCase() &&
          s.time.toLowerCase() === time.toLowerCase() &&
          s.course.toLowerCase() === course.toLowerCase() &&
          s.batch.toLowerCase() === batch.toLowerCase()
      );
      if (isDuplicate) {
        errors.push('Duplicate routine slot');
      } else {
        for (const s of trackedSlots) {
          if (s.day.toLowerCase() === day.toLowerCase() && s.time.toLowerCase() === time.toLowerCase()) {
            if (s.room.toLowerCase() === room.toLowerCase()) {
              clashReason = `Room Clash (${room} booked for ${s.course})`;
              break;
            }
            if (s.teacher.toLowerCase() === teacher.toLowerCase()) {
              clashReason = `Instructor Clash (${teacher} busy in ${s.room})`;
              break;
            }
          }
        }
        trackedSlots.push({ day, time, room, teacher, course, batch });
      }
    }

    return {
      rowNum: idx + 2,
      day: day || rawDay,
      time,
      course,
      teacher,
      room,
      batch,
      clashReason,
      hasConflict: Boolean(clashReason),
      isValid: errors.length === 0,
      errors
    };
  }).filter(r => r.day || r.time || r.course || r.teacher || r.room || r.batch);

  if (parsedRows.length === 0) {
    throw new Error('Could not find valid Routine columns (Day of Week, Time Slot, Course, Faculty Instructor, Room, Batch). Please use the sample Excel template.');
  }

  return {
    fileName: file.name,
    totalRows: parsedRows.length,
    validRows: parsedRows.filter(r => r.isValid),
    invalidRows: parsedRows.filter(r => !r.isValid),
    conflictRows: parsedRows.filter(r => r.isValid && r.hasConflict),
    parsedRows
  };
}
