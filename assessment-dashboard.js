const dbStore = window.VictSupabaseStore;
const $ = (selector) => document.querySelector(selector);
const questionLevels = {
  1: "Level 1",
  2: "Level 2",
  3: "Level 3"
};
let assessments = [];
let registeredStudents = [];
let childRows = [];
const ratingLabels = ["Missing", "Adequate", "Acquired"];

function scoreSummary(entry) {
  const scores = Array.isArray(entry.questionScores) ? entry.questionScores : [];
  const earned = scores.reduce((sum, item) => sum + Number(item.marks || 0), 0);
  const max = scores.reduce((sum, item) => sum + Number(item.maxMarks || 0), 0);
  return {
    earned,
    max,
    percent: max ? Math.round((earned / max) * 100) : 0
  };
}

function renderDashboard() {
  $("#assessment-summary-count").textContent = assessments.length;
  $("#assessment-summary-students").textContent = new Set(assessments.map((entry) => `${entry.state}|${entry.district}|${entry.school}|${entry.studentName}`)).size;
  const percents = assessments.map((entry) => scoreSummary(entry).percent);
  const average = percents.length ? Math.round(percents.reduce((sum, value) => sum + value, 0) / percents.length) : 0;
  $("#assessment-summary-average").textContent = `${average}%`;

  childRows = buildChildRows();
  $("#assessment-dashboard-table").innerHTML = childRows.length
    ? childRows.map((row) => {
      return `
        <tr>
          <td>${escapeHtml(row.state)}</td>
          <td>${escapeHtml(row.district)}</td>
          <td>${escapeHtml(row.school)}</td>
          <td>${escapeHtml(row.studentName)}</td>
          <td>${escapeHtml(row.assessmentCount)}</td>
          <td>${escapeHtml(row.latestDate)}</td>
          <td>${escapeHtml(row.levels)}</td>
          <td class="action-cell">
            <button class="table-button" type="button" data-assessment-detail="${escapeAttr(row.key)}">Show</button>
            <a class="table-button" href="assessment-entry.html?edit=${encodeURIComponent(row.latestAssessmentId)}">Edit</a>
          </td>
        </tr>
      `;
    }).join("")
    : '<tr><td colspan="8" class="muted">No assessment entries have been saved yet.</td></tr>';
}

function buildChildRows() {
  const groups = new Map();
  assessments.forEach((entry) => {
    const key = [entry.state, entry.district, entry.school, entry.studentName].map((value) => String(value || "").trim().toLowerCase()).join("||");
    if (!groups.has(key)) {
      groups.set(key, {
        key,
        state: entry.state,
        district: entry.district,
        school: entry.school,
        studentName: entry.studentName,
        entries: []
      });
    }
    groups.get(key).entries.push(entry);
  });
  return [...groups.values()].map((row) => {
    const sorted = row.entries.slice().sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));
    const levels = [...new Set(sorted.map((entry) => questionLevels[entry.assessmentLevel] || entry.assessmentLevel))].join(", ");
    return {
      ...row,
      entries: sorted,
      assessmentCount: sorted.length,
      latestDate: sorted[0]?.date || "",
      latestAssessmentId: sorted[0]?.id || "",
      levels
    };
  }).sort((a, b) => a.state.localeCompare(b.state) || a.district.localeCompare(b.district) || a.school.localeCompare(b.school) || a.studentName.localeCompare(b.studentName));
}

function openAssessmentDetail(key) {
  const row = childRows.find((item) => item.key === key);
  if (!row) return;
  $("#assessment-detail-title").textContent = `${row.studentName} assessment history`;
  $("#assessment-detail-content").innerHTML = `
    <div class="profile-lines">
      <div><strong>State</strong><span>${escapeHtml(row.state)}</span></div>
      <div><strong>District</strong><span>${escapeHtml(row.district)}</span></div>
      <div><strong>School</strong><span>${escapeHtml(row.school)}</span></div>
      <div><strong>Student Name</strong><span>${escapeHtml(row.studentName)}</span></div>
      <div><strong>Assessments</strong><span>${escapeHtml(row.assessmentCount)}</span></div>
      <div><strong>Latest Assessment</strong><span>${escapeHtml(row.latestDate)}</span></div>
    </div>
    ${row.entries.map(renderAssessmentDetail).join("")}
  `;
  $("#assessment-detail-modal").classList.remove("hidden");
  $("#close-assessment-detail").focus();
}

function renderAssessmentDetail(entry) {
  const score = scoreSummary(entry);
  const student = studentRegistrationForAssessment(entry);
  const grade = gradeForAssessment(entry);
  return `
    <section class="assessment-detail-block">
      <div class="section-heading compact">
        <h2>${escapeHtml(entry.date)} - ${escapeHtml(questionLevels[entry.assessmentLevel] || entry.assessmentLevel)}</h2>
        <div class="table-actions">
          <span class="muted">${escapeHtml(`${score.earned}/${score.max} (${score.percent}%)`)}</span>
          <a class="table-button" href="assessment-entry.html?edit=${encodeURIComponent(entry.id)}">Edit</a>
        </div>
      </div>
      <div class="profile-lines">
        <div><strong>Assessment date</strong><span>${escapeHtml(entry.date || "Not recorded")}</span></div>
        <div><strong>State</strong><span>${escapeHtml(entry.state || "Not recorded")}</span></div>
        <div><strong>District</strong><span>${escapeHtml(entry.district || "Not recorded")}</span></div>
        <div><strong>School</strong><span>${escapeHtml(entry.school || "Not recorded")}</span></div>
        <div><strong>Student name</strong><span>${escapeHtml(entry.studentName || "Not recorded")}</span></div>
        <div><strong>Student ID</strong><span>${escapeHtml(student?.studentIdentifier || "Not recorded")}</span></div>
        <div><strong>Grade</strong><span>${escapeHtml(grade)}</span></div>
        <div><strong>Facilitator</strong><span>${escapeHtml(entry.facilitator)}</span></div>
        <div><strong>Assessment level</strong><span>${escapeHtml(questionLevels[entry.assessmentLevel] || entry.assessmentLevel || "Not recorded")}</span></div>
        <div><strong>Other physical disabilities</strong><span>${escapeHtml(entry.otherPhysicalDisabilities || "Not known")}</span></div>
        <div><strong>Cognitive disabilities</strong><span>${escapeHtml(entry.cognitiveDisabilities || "Not known")}</span></div>
        <div><strong>Years in VICT program</strong><span>${entry.yearsInVictProgram === "" ? "Not recorded" : escapeHtml(entry.yearsInVictProgram)}</span></div>
        <div><strong>Reason for level selection</strong><span>${escapeHtml(entry.levelSelectionReason || "Not recorded")}</span></div>
        <div><strong>Free-play prompt</strong><span>${escapeHtml(entry.freePlayAssessment?.prompt || "Not recorded")}</span></div>
        <div><strong>Free-play assessment</strong><span>${escapeHtml(entry.freePlayAssessment?.rating || "Not recorded")}</span></div>
        <div><strong>Accuracy</strong><span>${escapeHtml(entry.accuracyScore)}</span></div>
        <div><strong>Assessment duration</strong><span>${entry.durationMinutes ? `${escapeHtml(entry.durationMinutes)} minutes` : "Not recorded"}</span></div>
      </div>
      <div class="table-wrap">
        <table class="data-table assessment-entry-table">
          <thead><tr><th>Level</th><th>Order</th><th>Outcome</th><th>Question</th><th>Picture</th><th>Subskills Tested</th><th>Marks</th><th>Max Marks</th></tr></thead>
          <tbody>${renderQuestionScores(entry.questionScores)}</tbody>
        </table>
      </div>
      <section class="section-heading compact"><h2>Qualitative Assessment Inputs</h2></section>
      <div class="table-wrap">
        <table class="data-table assessment-entry-table">
          <thead><tr><th>Outcome</th><th>Rating</th><th>Marks</th><th>Maximum Marks</th><th>Score</th><th>Suboutcomes</th></tr></thead>
          <tbody>${renderQualitativeOutcomes(entry.qualitativeOutcomes)}</tbody>
        </table>
      </div>
      <section class="section-heading compact"><h2>Assessment Observations</h2></section>
      ${renderObservationDetails(entry)}
      <section class="section-heading compact"><h2>Question Alterations</h2></section>
      ${renderQuestionAlterations(entry.questionAlterations)}
    </section>
  `;
}

function renderObservationDetails(entry) {
  const details = entry.observationDetails || {};
  const scales = [
    ["Comprehension", details.comprehension],
    ["Creativity", details.creativity],
    ["Concentration", details.concentration],
    ["Speed", details.speed],
    ["Confidence", details.confidence]
  ];
  return `
    <div class="profile-lines">
      ${scales.map(([label, value]) => `<div><strong>${label}</strong><span>${escapeHtml(value || "Not recorded")}</span></div>`).join("")}
    </div>
    <div class="profile-lines">
      <div><strong>Noticeable gaps</strong><span>${escapeHtml(details.noticeableGaps || "None recorded")}</span></div>
      <div><strong>What may help the student</strong><span>${escapeHtml(details.suggestedSupport || "None recorded")}</span></div>
      <div><strong>Any other observations</strong><span>${escapeHtml(entry.otherObservations || "None recorded")}</span></div>
    </div>
  `;
}

function renderQuestionAlterations(items) {
  const rows = Array.isArray(items) ? items : [];
  if (!rows.length) return '<p class="muted">No question alterations recorded.</p>';
  return `
    <div class="table-wrap">
      <table class="data-table assessment-entry-table">
        <thead><tr><th>Outcome</th><th>Question</th><th>Details of alteration</th><th>Reason</th></tr></thead>
        <tbody>${rows.map((item) => `
          <tr>
            <td>${escapeHtml([item.outcomeCode, item.outcomeName].filter(Boolean).join(" - ") || "Not recorded")}</td>
            <td>${escapeHtml([item.questionNumber ? `Question ${item.questionNumber}` : "", item.questionText].filter(Boolean).join(" - ") || "Not recorded")}</td>
            <td>${escapeHtml(item.alterationDetails || "")}</td>
            <td>${escapeHtml(item.reason || "")}</td>
          </tr>
        `).join("")}</tbody>
      </table>
    </div>
  `;
}

function renderQuestionScores(scores) {
  const rows = Array.isArray(scores) ? scores : [];
  return rows.length ? rows.map((item) => `
    <tr>
      <td>${escapeHtml(questionLevels[item.questionLevel] || item.questionLevel || "")}</td>
      <td>${escapeHtml(item.questionOrder || "")}</td>
      <td>${escapeHtml([item.outcomeCode, item.outcomeName].filter(Boolean).join(" - "))}</td>
      <td>${escapeHtml(item.questionText || "")}</td>
      <td>${escapeHtml(item.imageName || "No picture")}</td>
      <td>${escapeHtml(formatQuestionSuboutcomes(item))}</td>
      <td>${escapeHtml(item.marks)}</td>
      <td>${escapeHtml(item.maxMarks)}</td>
    </tr>
  `).join("") : '<tr><td colspan="8" class="muted">No question scores recorded.</td></tr>';
}

function renderQualitativeOutcomes(items) {
  const rows = Array.isArray(items) ? items : [];
  return rows.length ? rows.map((item) => `
    <tr>
      <td>${escapeHtml([item.outcomeCode, item.outcomeName].filter(Boolean).join(" - "))}</td>
      <td>${escapeHtml(item.rating || "")}</td>
      <td>${escapeHtml(item.earnedMarks ?? "")}</td>
      <td>${escapeHtml(item.maxMarks ?? "")}</td>
      <td>${item.scorePercent === undefined || item.scorePercent === null ? "" : `${escapeHtml(item.scorePercent)}%`}</td>
      <td>${escapeHtml((item.suboutcomes || []).map(formatSuboutcomeStatus).join("; "))}</td>
    </tr>
  `).join("") : '<tr><td colspan="6" class="muted">No qualitative inputs recorded.</td></tr>';
}

function uniqueSorted(values) {
  return [...new Set(values.filter(Boolean))].sort((a, b) => a.localeCompare(b));
}

function studentKey(entry) {
  return [entry.state, entry.district, entry.school, entry.studentId || entry.studentName]
    .map((value) => String(value || "").trim().toLowerCase())
    .join("||");
}

function optionList(values, selected = "") {
  return values.map((value) => `<option value="${escapeAttr(value)}"${value === selected ? " selected" : ""}>${escapeHtml(value)}</option>`).join("");
}

function renderAnalysisFilters() {
  const level = $("#assessment-analysis-level").value;
  const current = currentAnalysisFilters();
  const states = uniqueSorted([...registeredStudents.map((student) => student.state), ...assessments.map((entry) => entry.state)]);
  const selectedState = states.includes(current.state) ? current.state : states[0] || "";
  const districts = uniqueSorted([
    ...registeredStudents.filter((student) => student.state === selectedState).map((student) => student.district),
    ...assessments.filter((entry) => entry.state === selectedState).map((entry) => entry.district)
  ]);
  const selectedDistrict = districts.includes(current.district) ? current.district : districts[0] || "";
  const schools = uniqueSorted([
    ...registeredStudents.filter((student) => student.state === selectedState && student.district === selectedDistrict).map((student) => student.school),
    ...assessments.filter((entry) => entry.state === selectedState && entry.district === selectedDistrict).map((entry) => entry.school)
  ]);
  const selectedSchool = schools.includes(current.school) ? current.school : schools[0] || "";
  const students = uniqueSorted(assessments
    .filter((entry) => entry.state === selectedState && entry.district === selectedDistrict && entry.school === selectedSchool)
    .map((entry) => entry.studentName));
  const selectedStudent = students.includes(current.student) ? current.student : students[0] || "";
  const filters = [];
  if (["student", "school", "state"].includes(level)) {
    filters.push(`<div><label for="analysis-state">State</label><select id="analysis-state">${optionList(states, selectedState)}</select></div>`);
  }
  if (["student", "school"].includes(level)) {
    filters.push(`<div><label for="analysis-district">District</label><select id="analysis-district">${optionList(districts, selectedDistrict)}</select></div>`);
    filters.push(`<div><label for="analysis-school">School</label><select id="analysis-school">${optionList(schools, selectedSchool)}</select></div>`);
  }
  if (level === "student") {
    filters.push(`<div><label for="analysis-student">Student</label><select id="analysis-student">${optionList(students, selectedStudent)}</select></div>`);
  }
  if (["student", "school", "state"].includes(level)) {
    const gradeLabel = level === "state" ? "School analysis grade grouping" : "Grade grouping";
    filters.push(`<div><label for="analysis-grade-mode">${gradeLabel}</label><select id="analysis-grade-mode"><option value="with-grade"${current.gradeMode !== "without-grade" ? " selected" : ""}>Include Grade</option><option value="without-grade"${current.gradeMode === "without-grade" ? " selected" : ""}>Without Grade</option></select></div>`);
  }
  $("#assessment-analysis-filters").innerHTML = filters.join("");
}

function currentAnalysisFilters() {
  return {
    state: $("#analysis-state")?.value || "",
    district: $("#analysis-district")?.value || "",
    school: $("#analysis-school")?.value || "",
    student: $("#analysis-student")?.value || "",
    gradeMode: $("#analysis-grade-mode")?.value || "with-grade"
  };
}

function filteredAnalysisEntries() {
  const level = $("#assessment-analysis-level").value;
  const filters = currentAnalysisFilters();
  return assessments.filter((entry) => {
    if ((level === "student" || level === "school" || level === "state") && entry.state !== filters.state) return false;
    if ((level === "student" || level === "school") && entry.district !== filters.district) return false;
    if ((level === "student" || level === "school") && entry.school !== filters.school) return false;
    if (level === "student" && entry.studentName !== filters.student) return false;
    return true;
  });
}

function latestAssessmentEntries(entries) {
  const latest = new Map();
  entries.forEach((entry) => {
    const key = `${studentKey(entry)}||${String(entry.assessmentLevel ?? "")}`;
    const current = latest.get(key);
    if (!current || compareAssessmentDateDesc(entry, current) < 0) latest.set(key, entry);
  });
  return [...latest.values()].sort(compareAssessmentDateDesc);
}

function compareAssessmentDateDesc(a, b) {
  return String(b.date || "").localeCompare(String(a.date || "")) ||
    String(b.id || "").localeCompare(String(a.id || ""));
}

function studentRegistrationForAssessment(entry) {
  return registeredStudents.find((item) => item.id === entry.studentId)
    || registeredStudents.find((item) => item.name === entry.studentName && item.state === entry.state && item.school === entry.school);
}

function gradeForAssessment(entry) {
  const student = studentRegistrationForAssessment(entry);
  return student?.grade === "" || student?.grade === undefined || student?.grade === null
    ? "Not recorded"
    : `Grade ${student.grade}`;
}

function renderAssessmentAnalysis() {
  const level = $("#assessment-analysis-level").value;
  const entries = filteredAnalysisEntries();
  const latestEntries = latestAssessmentEntries(entries);
  const selectedCount = level === "student" ? entries.length : latestEntries.length;
  const selectedLabel = level === "student" ? "assessment" : "latest assessment";
  $("#assessment-analysis-status").textContent = `${selectedCount} ${selectedLabel}${selectedCount === 1 ? "" : "s"} selected`;
  if (!assessments.length) {
    $("#assessment-analysis-output").innerHTML = '<p class="muted">No assessment entries have been saved yet.</p>';
    return;
  }
  if (!entries.length) {
    $("#assessment-analysis-output").innerHTML = '<p class="muted">No assessments match the selected filters.</p>';
    return;
  }
  const renderers = {
    student: renderStudentAnalysis,
    school: renderSchoolAnalysis,
    state: renderStateAnalysis,
    ve: renderVeAnalysis
  };
  $("#assessment-analysis-output").innerHTML = renderers[level](level === "student" ? entries : latestEntries);
}

function renderStudentAnalysis(entries) {
  const sorted = entries.slice().sort(compareAssessmentDateDesc);
  const includeGrade = currentAnalysisFilters().gradeMode !== "without-grade";
  return `
    <h2>Student-level analysis</h2>
    <div class="table-wrap">
      <table class="data-table assessment-dashboard-table">
        <thead><tr><th>Assessment Date</th>${includeGrade ? "<th>Grade</th>" : ""}<th>Level</th><th>Score</th><th>Qualitative Rankings</th><th>Details</th></tr></thead>
        <tbody>${sorted.map((entry) => {
          const score = scoreSummary(entry);
          return `
            <tr>
              <td>${escapeHtml(entry.date)}</td>
              ${includeGrade ? `<td>${escapeHtml(gradeForAssessment(entry))}</td>` : ""}
              <td>${escapeHtml(questionLevels[entry.assessmentLevel] || entry.assessmentLevel)}</td>
              <td>${escapeHtml(`${score.earned}/${score.max} (${score.percent}%)`)}</td>
              <td>${renderQualitativeRankingLists(entry.qualitativeOutcomes)}</td>
              <td class="action-cell">
                <button class="table-button" type="button" data-analysis-assessment="${escapeAttr(entry.id)}">Show</button>
                <a class="table-button" href="assessment-entry.html?edit=${encodeURIComponent(entry.id)}">Edit</a>
              </td>
            </tr>
          `;
        }).join("")}</tbody>
      </table>
    </div>
    ${renderAnalysisSummary("Student Level", entries)}
    ${renderStudentProgressVisualization(entries)}
  `;
}

function renderSchoolAnalysis(entries) {
  const includeGrade = currentAnalysisFilters().gradeMode !== "without-grade";
  const rows = aggregateOutcomeRatings(entries, false, includeGrade);
  return `
    <h2>School-level analysis</h2>
    <div class="table-wrap">
      <table class="data-table assessment-dashboard-table">
        <thead><tr>${includeGrade ? "<th>Grade</th>" : ""}<th>Level</th><th>CT Skill</th><th>Assessments</th><th>Students</th><th>Missing</th><th>Adequate</th><th>Acquired</th></tr></thead>
        <tbody>${rows.length ? rows.map((row) => renderOutcomeAggregateRow(row, includeGrade)).join("") : `<tr><td colspan="${includeGrade ? 8 : 7}" class="muted">No qualitative CT outcome ratings recorded for this filter.</td></tr>`}</tbody>
      </table>
    </div>
    <p class="muted">Analysis uses each student's latest completed assessment at each assessment level. Repeated assessments at the same level are counted once.</p>
    ${renderAnalysisSummary("School Level", entries)}
    ${renderSchoolStudents(entries, includeGrade)}
  `;
}

function renderSchoolStudents(entries, includeGrade) {
  const sorted = entries.slice().sort((a, b) =>
    String(a.studentName || "").localeCompare(String(b.studentName || "")) || compareAssessmentDateDesc(a, b));
  return `
    <h2>Students assessed in this school</h2>
    <div class="table-wrap">
      <table class="data-table assessment-dashboard-table">
        <thead><tr><th>Student</th>${includeGrade ? "<th>Grade</th>" : ""}<th>Assessment Date</th><th>Level</th><th>Score</th><th>Qualitative Rankings</th><th>Details</th></tr></thead>
        <tbody>${sorted.map((entry) => {
          const score = scoreSummary(entry);
          return `<tr>
            <td>${escapeHtml(entry.studentName)}</td>
            ${includeGrade ? `<td>${escapeHtml(gradeForAssessment(entry))}</td>` : ""}
            <td>${escapeHtml(entry.date)}</td>
            <td>${escapeHtml(questionLevels[entry.assessmentLevel] || entry.assessmentLevel)}</td>
            <td>${escapeHtml(`${score.earned}/${score.max} (${score.percent}%)`)}</td>
            <td>${renderQualitativeRankingLists(entry.qualitativeOutcomes)}</td>
            <td><button class="table-button" type="button" data-analysis-assessment="${escapeAttr(entry.id)}">Show</button></td>
          </tr>`;
        }).join("")}</tbody>
      </table>
    </div>
  `;
}

function renderStateAnalysis(entries) {
  const includeGrade = currentAnalysisFilters().gradeMode !== "without-grade";
  const rows = aggregateOutcomeRatings(entries, false, includeGrade);
  const schoolRows = aggregateOutcomeRatings(entries, true, includeGrade);
  const schoolCount = new Set(entries.map((entry) => `${entry.district || ""}|${entry.school || ""}`).filter((key) => key !== "|")).size;
  const studentCount = new Set(entries.map(studentKey)).size;
  return `
    <div class="metrics-grid dashboard-summary" aria-label="State assessment analysis summary">
      <div class="metric"><span>${escapeHtml(schoolCount)}</span><p>Schools</p></div>
      <div class="metric"><span>${escapeHtml(studentCount)}</span><p>Students assessed</p></div>
      <div class="metric"><span>${escapeHtml(entries.length)}</span><p>Latest assessments</p></div>
    </div>
    <h2>State-level analysis</h2>
    <div class="table-wrap">
      <table class="data-table assessment-dashboard-table" data-state-summary-analysis>
        <thead><tr>${includeGrade ? "<th>Grade</th>" : ""}<th>Level</th><th>CT Skill</th><th>Assessments</th><th>Students</th><th>Missing</th><th>Adequate</th><th>Acquired</th></tr></thead>
        <tbody>${rows.length ? rows.map((row) => renderOutcomeAggregateRow(row, includeGrade)).join("") : `<tr><td colspan="${includeGrade ? 8 : 7}" class="muted">No qualitative CT outcome ratings recorded for this filter.</td></tr>`}</tbody>
      </table>
    </div>
    <p class="muted">Analysis uses each student's latest completed assessment at each assessment level. Repeated assessments at the same level are counted once.</p>
    ${renderAnalysisSummary("State Level", entries)}
    <h2>School-level analysis for all schools in this state</h2>
    <div class="table-wrap">
      <table class="data-table assessment-dashboard-table" data-state-school-analysis>
        <thead><tr><th>School</th>${includeGrade ? "<th>Grade</th>" : ""}<th>Level</th><th>CT Skill</th><th>Assessments</th><th>Students</th><th>Missing</th><th>Adequate</th><th>Acquired</th></tr></thead>
        <tbody>${schoolRows.length ? schoolRows.map((row) => renderOutcomeAggregateRow(row, includeGrade)).join("") : `<tr><td colspan="${includeGrade ? 9 : 8}" class="muted">No school-level outcome ratings recorded for this state.</td></tr>`}</tbody>
      </table>
    </div>
  `;
}

function renderVeAnalysis(entries) {
  const rows = aggregateOutcomeRatings(entries, false);
  return `
    <div class="metrics-grid dashboard-summary" aria-label="VE assessment analysis">
      <div class="metric"><span>${escapeHtml(new Set(entries.map(studentKey)).size)}</span><p>Students assessed</p></div>
      <div class="metric"><span>${escapeHtml(new Set(entries.map((entry) => `${entry.state}|${entry.district}|${entry.school}`)).size)}</span><p>Schools</p></div>
      <div class="metric"><span>${escapeHtml(new Set(entries.map((entry) => entry.state).filter(Boolean)).size)}</span><p>States</p></div>
      <div class="metric"><span>${escapeHtml(entries.length)}</span><p>Assessments</p></div>
    </div>
    <div class="table-wrap">
      <table class="data-table assessment-dashboard-table">
        <thead><tr><th>Grade</th><th>Level</th><th>CT Skill</th><th>Assessments</th><th>Students</th><th>Missing</th><th>Adequate</th><th>Acquired</th></tr></thead>
        <tbody>${rows.length ? rows.map((row) => renderOutcomeAggregateRow(row, true)).join("") : '<tr><td colspan="8" class="muted">No qualitative CT outcome ratings recorded yet.</td></tr>'}</tbody>
      </table>
    </div>
    <p class="muted">Analysis uses each student's latest completed assessment at each assessment level. Repeated assessments at the same level are counted once.</p>
  `;
}

function aggregateOutcomeRatings(entries, includeSchool, includeGrade = true) {
  const groups = new Map();
  entries.forEach((entry) => {
    (entry.qualitativeOutcomes || []).forEach((outcome) => {
      const level = questionLevels[entry.assessmentLevel] || entry.assessmentLevel || "";
      const grade = includeGrade ? gradeForAssessment(entry) : "All grades";
      const skill = [outcome.outcomeCode, outcome.outcomeName].filter(Boolean).join(" - ") || "Unmapped CT Outcome";
      const key = [includeSchool ? entry.school : "", grade, level, skill].join("||");
      if (!groups.has(key)) {
        groups.set(key, {
          school: includeSchool ? entry.school : "",
          grade,
          level,
          skill,
          assessments: 0,
          students: new Set(),
          Missing: new Set(),
          Adequate: new Set(),
          Acquired: new Set()
        });
      }
      const group = groups.get(key);
      const rating = normalizeRating(outcome.rating);
      const keyStudent = studentKey(entry);
      group.assessments += 1;
      group.students.add(keyStudent);
      if (group[rating]) group[rating].add(keyStudent);
    });
  });
  return [...groups.values()].sort((a, b) =>
    a.school.localeCompare(b.school) ||
    gradeSortValue(a.grade) - gradeSortValue(b.grade) ||
    String(a.level).localeCompare(String(b.level)) ||
    a.skill.localeCompare(b.skill)
  );
}

function gradeSortValue(grade) {
  const match = String(grade).match(/\d+/);
  return match ? Number(match[0]) : Number.MAX_SAFE_INTEGER;
}

function renderOutcomeAggregateRow(row, includeGrade = true) {
  const schoolCell = row.school ? `<td>${escapeHtml(row.school)}</td>` : "";
  return `
    <tr>
      ${schoolCell}
      ${includeGrade ? `<td>${escapeHtml(row.grade)}</td>` : ""}
      <td>${escapeHtml(row.level)}</td>
      <td>${escapeHtml(row.skill)}</td>
      <td>${escapeHtml(row.assessments)}</td>
      <td>${escapeHtml(row.students.size)}</td>
      <td>${escapeHtml(row.Missing.size)}</td>
      <td>${escapeHtml(row.Adequate.size)}</td>
      <td>${escapeHtml(row.Acquired.size)}</td>
    </tr>
  `;
}

function ratingSummary(items) {
  const counts = { Missing: 0, Adequate: 0, Acquired: 0 };
  (items || []).forEach((item) => {
    const rating = normalizeRating(item.rating);
    counts[rating] += 1;
  });
  return ratingLabels.map((rating) => `${rating}: ${counts[rating]}`).join(", ");
}

function renderQualitativeRankingLists(items) {
  const grouped = { Missing: [], Adequate: [], Acquired: [] };
  (items || []).forEach((item) => {
    const rating = normalizeRating(item.rating);
    const label = [item.outcomeCode, item.outcomeName].filter(Boolean).join(" - ") || "Unmapped CT Outcome";
    grouped[rating].push(label);
  });
  return `
    <div class="rating-list-stack">
      ${ratingLabels.map((rating) => `
        <div><strong>${escapeHtml(rating)}:</strong> <span>${escapeHtml(grouped[rating].length ? grouped[rating].join("; ") : "None")}</span></div>
      `).join("")}
    </div>
  `;
}

function renderAnalysisSummary(label, entries) {
  const latestByStudentOutcome = new Map();
  entries.slice().sort((a, b) => String(a.date || "").localeCompare(String(b.date || ""))).forEach((entry) => {
    (entry.qualitativeOutcomes || []).forEach((outcome) => {
      const key = `${studentKey(entry)}||${outcome.outcomeCode || outcome.outcomeName}`;
      latestByStudentOutcome.set(key, { entry, outcome, rating: normalizeRating(outcome.rating) });
    });
  });
  const totals = { Missing: 0, Adequate: 0, Acquired: 0 };
  latestByStudentOutcome.forEach((item) => {
    totals[item.rating] += 1;
  });
  const strongest = strongestOutcome(entries);
  const parts = [
    `${label} analysis is based on ${entries.length} assessment${entries.length === 1 ? "" : "s"} across ${new Set(entries.map(studentKey)).size} student${new Set(entries.map(studentKey)).size === 1 ? "" : "s"}.`,
    `Latest observed CT outcome ratings show ${totals.Acquired} acquired, ${totals.Adequate} adequate, and ${totals.Missing} missing observations.`,
    strongest ? `The strongest visible area is ${strongest.skill}, with ${strongest.acquired} student${strongest.acquired === 1 ? "" : "s"} at acquired level.` : "More qualitative outcome data is needed before a reliable growth pattern can be summarized."
  ];
  if (label === "Student Level" && entries.length > 1) {
    const growth = strongestStudentGrowth(entries);
    parts.push(growth
      ? `Across the assessment history, the clearest marks growth is in ${growth.skill}, moving from ${growth.start}% to ${growth.end}%.`
      : "The progress chart below compares marks and qualitative outcome levels over time for each CT outcome with recorded data.");
  }
  return `<section class="analysis-summary"><h2>AI analysis summary</h2><p>${escapeHtml(parts.join(" "))}</p></section>`;
}

function strongestStudentGrowth(entries) {
  return buildStudentSkillProgress(entries)
    .map((series) => {
      const scoredPoints = series.points.filter((point) => Number(point.max || 0) > 0);
      if (scoredPoints.length < 2) return null;
      const start = scoredPoints[0].percent;
      const end = scoredPoints[scoredPoints.length - 1].percent;
      return { skill: series.label, start, end, growth: end - start };
    })
    .filter(Boolean)
    .sort((a, b) => b.growth - a.growth)[0];
}

function renderStudentProgressVisualization(entries) {
  const sorted = entries.slice().sort((a, b) => String(a.date || "").localeCompare(String(b.date || "")) || String(a.id || "").localeCompare(String(b.id || "")));
  if (sorted.length <= 1) return "";
  const series = buildStudentSkillProgress(sorted);
  if (!series.length) {
    return '<section class="analysis-summary"><h2>Progress over time</h2><p class="muted">More question scores or qualitative CT outcome ratings are needed to draw skill progress.</p></section>';
  }
  return `
    <section class="analysis-summary">
      <h2>Progress over time</h2>
      <div class="table-wrap">
        <table class="data-table assessment-dashboard-table">
          <thead><tr><th>CT Outcome</th><th>Marks Progress</th><th>Outcome Levels</th><th>Latest Score</th></tr></thead>
          <tbody>${series.map(renderStudentSkillProgressRow).join("")}</tbody>
        </table>
      </div>
    </section>
  `;
}

function buildStudentSkillProgress(entries) {
  const skillMap = new Map();
  entries.forEach((entry) => {
    const questionScores = Array.isArray(entry.questionScores) ? entry.questionScores : [];
    const qualitativeOutcomes = Array.isArray(entry.qualitativeOutcomes) ? entry.qualitativeOutcomes : [];
    const codes = new Set([
      ...questionScores.map((item) => item.outcomeCode).filter(Boolean),
      ...qualitativeOutcomes.map((item) => item.outcomeCode).filter(Boolean)
    ]);
    codes.forEach((code) => {
      const questionItems = questionScores.filter((item) => item.outcomeCode === code);
      const qualitative = qualitativeOutcomes.find((item) => item.outcomeCode === code);
      const earned = questionItems.reduce((sum, item) => sum + Number(item.marks || 0), 0);
      const max = questionItems.reduce((sum, item) => sum + Number(item.maxMarks || 0), 0);
      const outcomeName = qualitative?.outcomeName || questionItems.find((item) => item.outcomeName)?.outcomeName || "";
      const key = code || outcomeName;
      if (!skillMap.has(key)) {
        skillMap.set(key, {
          label: [code, outcomeName].filter(Boolean).join(" - ") || "Unmapped CT Outcome",
          points: []
        });
      }
      skillMap.get(key).points.push({
        date: entry.date || "",
        percent: max ? Math.round((earned / max) * 100) : 0,
        earned,
        max,
        rating: qualitative ? normalizeRating(qualitative.rating) : "Missing"
      });
    });
  });
  return [...skillMap.values()]
    .filter((item) => item.points.length)
    .sort((a, b) => a.label.localeCompare(b.label));
}

function renderStudentSkillProgressRow(series) {
  const latest = series.points[series.points.length - 1];
  return `
    <tr>
      <td>${escapeHtml(series.label)}</td>
      <td>${renderSparkline(series.points)}</td>
      <td>${escapeHtml(series.points.map((point) => `${point.date}: ${point.rating}`).join("; "))}</td>
      <td>${escapeHtml(`${latest.earned}/${latest.max} (${latest.percent}%)`)}</td>
    </tr>
  `;
}

function renderSparkline(points) {
  const width = 220;
  const height = 64;
  const pad = 10;
  const xStep = points.length > 1 ? (width - pad * 2) / (points.length - 1) : 0;
  const coords = points.map((point, index) => {
    const x = pad + index * xStep;
    const y = height - pad - (Math.max(0, Math.min(100, point.percent)) / 100) * (height - pad * 2);
    return { ...point, x, y };
  });
  const polyline = coords.map((point) => `${point.x},${point.y}`).join(" ");
  return `
    <svg class="progress-sparkline" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escapeAttr(points.map((point) => `${point.date}: ${point.percent} percent, ${point.rating}`).join("; "))}">
      <line x1="${pad}" y1="${height - pad}" x2="${width - pad}" y2="${height - pad}" />
      <line x1="${pad}" y1="${pad}" x2="${pad}" y2="${height - pad}" />
      <polyline points="${escapeAttr(polyline)}" />
      ${coords.map((point) => `<circle cx="${point.x}" cy="${point.y}" r="4"><title>${escapeHtml(`${point.date}: ${point.earned}/${point.max} (${point.percent}%), ${point.rating}`)}</title></circle>`).join("")}
    </svg>
  `;
}

function strongestOutcome(entries) {
  const rows = aggregateOutcomeRatings(entries, false);
  return rows.reduce((best, row) => {
    const acquired = row.Acquired.size;
    if (!best || acquired > best.acquired) return { skill: row.skill, acquired };
    return best;
  }, null);
}

function normalizeRating(value) {
  const text = String(value || "").trim().toLowerCase();
  if (text === "acquired") return "Acquired";
  if (text === "adequate") return "Adequate";
  return "Missing";
}

function openSingleAssessmentDetail(id) {
  const entry = assessments.find((item) => item.id === id);
  if (!entry) return;
  $("#assessment-detail-title").textContent = `${entry.studentName} - ${entry.date}`;
  $("#assessment-detail-content").innerHTML = renderAssessmentDetail(entry);
  $("#assessment-detail-modal").classList.remove("hidden");
  $("#close-assessment-detail").focus();
}

function downloadCsv() {
  if (!assessments.length) {
    alert("No assessment data is available to download.");
    return;
  }
  const outcomeColumns = assessmentOutcomeColumns();
  const rows = assessments
    .slice()
    .sort((a, b) =>
      String(a.state || "").localeCompare(String(b.state || "")) ||
      String(a.district || "").localeCompare(String(b.district || "")) ||
      String(a.school || "").localeCompare(String(b.school || "")) ||
      String(a.studentName || "").localeCompare(String(b.studentName || "")) ||
      String(b.date || "").localeCompare(String(a.date || ""))
    )
    .map((entry) => {
      const score = scoreSummary(entry);
      const student = studentRegistrationForAssessment(entry);
      const qualitativeByCode = new Map((entry.qualitativeOutcomes || []).map((item) => [outcomeExportCode(item), item]));
      const row = {
        assessment_id: entry.id,
        assessment_date: entry.date,
        state: entry.state,
        district: entry.district,
        school: entry.school,
        student_registration_id: entry.studentId,
        student_id: student?.studentIdentifier || "",
        student_name: entry.studentName,
        grade: student?.grade ?? "",
        facilitator: entry.facilitator,
        other_physical_disabilities: entry.otherPhysicalDisabilities || "Not known",
        cognitive_disabilities: entry.cognitiveDisabilities || "Not known",
        years_in_vict_program: entry.yearsInVictProgram ?? "",
        level: questionLevels[entry.assessmentLevel] || entry.assessmentLevel,
        level_selection_reason: entry.levelSelectionReason || "",
        total_marks_scored: score.earned,
        total_marks_available: score.max,
        total_score_percent: score.percent,
        questions_and_scoring_json: JSON.stringify((entry.questionScores || []).map((question) => ({
          questionId: question.questionId || "",
          level: questionLevels[question.questionLevel] || question.questionLevel || "",
          order: question.questionOrder || "",
          outcomeCode: question.outcomeCode || "",
          outcomeName: question.outcomeName || "",
          question: question.questionText || "",
          pictureFileName: question.imageName || "",
          marksScored: question.marks ?? "",
          maximumMarks: question.maxMarks ?? "",
          testedSuboutcomes: question.testedSuboutcomes || []
        }))),
        free_play_prompt: entry.freePlayAssessment?.prompt || "",
        free_play_rating: entry.freePlayAssessment?.rating || "",
        qualitative_outcomes_json: JSON.stringify(entry.qualitativeOutcomes || []),
        observation_comprehension: entry.observationDetails?.comprehension || "",
        observation_creativity: entry.observationDetails?.creativity || "",
        observation_concentration: entry.observationDetails?.concentration || "",
        observation_speed: entry.observationDetails?.speed || "",
        observation_confidence: entry.observationDetails?.confidence || "",
        noticeable_gaps: entry.observationDetails?.noticeableGaps || "",
        suggested_support: entry.observationDetails?.suggestedSupport || "",
        other_observations: entry.otherObservations || "",
        accuracy_score: entry.accuracyScore,
        assessment_duration_minutes: entry.durationMinutes || "",
        question_alterations: JSON.stringify(entry.questionAlterations || [])
      };
      outcomeColumns.forEach(({ code, header }) => {
        row[header] = qualitativeByCode.get(code)?.rating || "";
      });
      return row;
    });
  const headers = Object.keys(rows[0]);
  const csv = [
    headers.join(","),
    ...rows.map((row) => headers.map((header) => csvCell(row[header])).join(","))
  ].join("\r\n");
  const blob = new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `vict-assessments-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function outcomeExportCode(outcome) {
  return String(outcome?.outcomeCode || outcome?.outcomeName || "unmapped").trim();
}

function assessmentOutcomeColumns() {
  const outcomesByCode = new Map();
  assessments.forEach((entry) => {
    (entry.qualitativeOutcomes || []).forEach((outcome) => {
      const code = outcomeExportCode(outcome);
      if (!outcomesByCode.has(code)) outcomesByCode.set(code, outcome.outcomeName || "");
    });
  });
  return [...outcomesByCode.entries()]
    .sort(([codeA], [codeB]) => codeA.localeCompare(codeB))
    .map(([code]) => ({
      code,
      header: `ct_outcome_${code.replace(/[^a-z0-9]+/gi, "_").replace(/^_+|_+$/g, "").toLowerCase()}_level`
    }));
}

function csvCell(value) {
  const text = String(value ?? "");
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function formatSuboutcomeStatus(suboutcome) {
  return `${suboutcome.suboutcomeCode} - ${suboutcome.suboutcomeName}${suboutcome.observationStatus ? ` (${suboutcome.observationStatus})` : ""}`;
}

function formatQuestionSuboutcomes(question) {
  return (question?.testedSuboutcomes || [])
    .map((suboutcome) => [suboutcome.suboutcomeCode, suboutcome.suboutcomeName].filter(Boolean).join(" - "))
    .filter(Boolean)
    .join("; ");
}

async function refreshDashboard() {
  const status = $("#assessment-dashboard-status") || $("#assessment-analysis-status");
  if (!dbStore?.isEnabled()) {
    status.textContent = "Supabase not configured";
    return;
  }
  status.textContent = "Loading...";
  try {
    [assessments, registeredStudents] = await Promise.all([
      dbStore.loadAssessmentDashboardData(),
      dbStore.loadRegisteredStudents()
    ]);
    if ($("#assessment-dashboard-table")) renderDashboard();
    if ($("#assessment-analysis-level")) {
      renderAnalysisFilters();
      renderAssessmentAnalysis();
    }
    status.textContent = "Ready";
  } catch (error) {
    status.textContent = "Load failed";
    alert(`Could not load assessment dashboard: ${error.message}`);
  }
}

function closeDetail() {
  $("#assessment-detail-modal").classList.add("hidden");
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function escapeAttr(value) {
  return escapeHtml(value).replace(/\n/g, " ");
}

$("#download-assessment-csv")?.addEventListener("click", downloadCsv);
$("#assessment-dashboard-table")?.addEventListener("click", (event) => {
  const detail = event.target.closest("[data-assessment-detail]");
  if (detail) openAssessmentDetail(detail.dataset.assessmentDetail);
});
$("#assessment-analysis-level")?.addEventListener("change", () => {
  renderAnalysisFilters();
  renderAssessmentAnalysis();
});
$("#assessment-analysis-filters")?.addEventListener("change", () => {
  renderAnalysisFilters();
  renderAssessmentAnalysis();
});
$("#assessment-analysis-output")?.addEventListener("click", (event) => {
  const detail = event.target.closest("[data-analysis-assessment]");
  if (detail) openSingleAssessmentDetail(detail.dataset.analysisAssessment);
});
$("#close-assessment-detail")?.addEventListener("click", closeDetail);
$("#assessment-detail-modal")?.addEventListener("click", (event) => {
  if (event.target.id === "assessment-detail-modal") closeDetail();
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && $("#assessment-detail-modal") && !$("#assessment-detail-modal").classList.contains("hidden")) closeDetail();
});
refreshDashboard();
