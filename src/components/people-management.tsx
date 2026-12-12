"use client";

import { useMemo, useState, type FormEvent } from "react";

type Grade = { id: string; grade: number; label: string };
type Year = { id: string; name: string; isCurrent: boolean };
type SchoolClass = { id: string; name: string; stream: string | null; gradeLevelId: string; academicYearId: string };
type Guardian = { fullName: string; phone: string; relationship: string; isPrimary: boolean };
type Student = {
  id: string; admissionNumber: string; username: string | null; fullName: string; email: string | null; dateOfBirth: string | null; status: string;
  gradeLevelId: string | null; grade: string | null; academicYearId: string | null; academicYear: string | null;
  classId: string | null; className: string | null; stream: string | null; guardians: Guardian[];
};
type Staff = {
  id: string; staffNumber: string; fullName: string; category: "teaching" | "non_teaching";
  email: string | null; phone: string | null; jobTitle: string | null; department: string | null; status: string;
};

export default function PeopleManagement({ initialStudents, initialStaff, grades, years, classes }: {
  initialStudents: Student[]; initialStaff: Staff[]; grades: Grade[]; years: Year[]; classes: SchoolClass[];
}) {
  const [students, setStudents] = useState(initialStudents);
  const [staff, setStaff] = useState(initialStaff);
  const [tab, setTab] = useState<"students" | "staff">("students");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [generatedLink, setGeneratedLink] = useState("");
  const currentYear = years.find((year) => year.isCurrent) ?? years[0];
  const [academicYearId, setAcademicYearId] = useState(currentYear?.id ?? "");
  const [gradeLevelId, setGradeLevelId] = useState(grades[0]?.id ?? "");
  const [classId, setClassId] = useState("");
  const availableClasses = useMemo(
    () => classes.filter((item) => item.academicYearId === academicYearId && item.gradeLevelId === gradeLevelId),
    [classes, academicYearId, gradeLevelId],
  );
  const [studentName, setStudentName] = useState("");
  const [admissionNumber, setAdmissionNumber] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [studentUsername, setStudentUsername] = useState("");
  const [studentEmail, setStudentEmail] = useState("");
  const [guardianName, setGuardianName] = useState("");
  const [guardianPhone, setGuardianPhone] = useState("");
  const [guardianEmail, setGuardianEmail] = useState("");
  const [relationship, setRelationship] = useState("Parent");
  const [staffNumber, setStaffNumber] = useState("");
  const [staffName, setStaffName] = useState("");
  const [category, setCategory] = useState<"teaching" | "non_teaching">("teaching");
  const [staffEmail, setStaffEmail] = useState("");
  const [staffPhone, setStaffPhone] = useState("");
  const [jobTitle, setJobTitle] = useState("");
  const [department, setDepartment] = useState("");

  async function save(payload: Record<string, unknown>) {
    let response: Response;
    try {
      response = await fetch("/api/people", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(30000),
      });
    } catch (error) {
      if (error instanceof DOMException && error.name === "TimeoutError") {
        throw new Error("The server took too long to respond. Please try again; the form is ready.");
      }
      throw new Error("Could not reach the server. Check your connection and try again.");
    }
    let data: { error?: string; student: Student; staff: Staff };
    try { data = await response.json(); }
    catch { throw new Error("The server returned an unexpected response. Please try again."); }
    if (!response.ok) throw new Error(data.error || "The record could not be saved.");
    return data;
  }

  async function createStudent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(""); setNotice(""); setGeneratedLink("");
    if (!academicYearId || !gradeLevelId || !availableClasses.length) {
      setError("Learner registration needs an academic year, an enabled grade and at least one class for that grade. Open Academic administration to complete the setup, then return here.");
      return;
    }
    if (!classId || !availableClasses.some((item) => item.id === classId)) {
      setError("Choose a class for the selected academic year and grade before registering this learner.");
      return;
    }
    setBusy(true);
    try {
      const data = await save({
        action: "create_student", fullName: studentName, admissionNumber, username: studentUsername, dateOfBirth, email: studentEmail,
        academicYearId, gradeLevelId, classId, guardianName, guardianPhone, guardianEmail, relationship,
      });
      const grade = grades.find((item) => item.id === gradeLevelId);
      const year = years.find((item) => item.id === academicYearId);
      const schoolClass = classes.find((item) => item.id === classId);
      setStudents((items) => [...items, {
        ...data.student, username: studentUsername.toLowerCase(), email: studentEmail || null, gradeLevelId, grade: grade?.label ?? null, academicYearId,
        academicYear: year?.name ?? null, classId, className: schoolClass?.name ?? null,
        stream: schoolClass?.stream ?? null,
        guardians: guardianName && guardianPhone ? [{ fullName: guardianName, phone: guardianPhone, relationship, isPrimary: true }] : [],
      }]);
      setStudentName(""); setAdmissionNumber(""); setStudentUsername(""); setDateOfBirth(""); setStudentEmail("");
      setGuardianName(""); setGuardianPhone(""); setGuardianEmail("");
      if (studentUsername) {
        try {
          const inviteResponse = await fetch("/api/school-invitations", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ personType: "student", personId: data.student.id }), signal: AbortSignal.timeout(30000) });
          const inviteData = await inviteResponse.json();
          if (!inviteResponse.ok) throw new Error(inviteData.error || "Invitation could not be generated.");
          setGeneratedLink(inviteData.invitationUrl);
          setNotice("Learner registered. Share the username and copy the generated invitation link to the learner.");
        } catch (inviteError) { setNotice("Learner registered, but invitation generation failed: " + (inviteError instanceof Error ? inviteError.message : "Please retry from invitations.")); }
      } else setNotice("Learner record created. A username is required to generate the student sign-in link.");
    } catch (e) { setError(e instanceof Error ? e.message : "Could not create learner."); }
    finally { setBusy(false); }
  }

  async function createStaff(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(""); setNotice(""); setGeneratedLink("");
    try {
      const data = await save({
        action: "create_staff", staffNumber, fullName: staffName, category,
        email: staffEmail, phone: staffPhone, jobTitle, department,
      });
      setStaff((items) => [...items, data.staff]);
      setStaffNumber(""); setStaffName(""); setStaffEmail(""); setStaffPhone(""); setJobTitle(""); setDepartment("");
      if (staffEmail && category === "teaching") {
        try {
          const inviteResponse = await fetch("/api/school-invitations", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ personType: "staff", personId: data.staff.id }), signal: AbortSignal.timeout(30000) });
          const inviteData = await inviteResponse.json();
          if (!inviteResponse.ok) throw new Error(inviteData.error || "Invitation could not be generated.");
          setGeneratedLink(inviteData.invitationUrl);
          setNotice("Staff record created. Copy the generated invitation link and share it with the teacher.");
        } catch (inviteError) { setNotice("Staff record created, but invitation generation failed: " + (inviteError instanceof Error ? inviteError.message : "Please retry from invitations.")); }
      } else setNotice("Staff record created. Teaching staff with an email address can receive a portal invitation.");
    } catch (e) { setError(e instanceof Error ? e.message : "Could not add staff member."); }
    finally { setBusy(false); }
  }

  return (
    <div className="people-layout">
      <div className="people-summary">
        <div><span>Registered learners</span><strong>{students.length}</strong></div>
        <div><span>Staff records</span><strong>{staff.length}</strong></div>
        <div><span>Grades configured</span><strong>{grades.length}</strong></div>
      </div>
      <div className="people-tabs">
        <button type="button" className={tab === "students" ? "active" : ""} onClick={() => { setTab("students"); setError(""); setNotice(""); }}>Students & guardians</button>
        <button type="button" className={tab === "staff" ? "active" : ""} onClick={() => { setTab("staff"); setError(""); setNotice(""); }}>Teachers & staff</button>
      </div>
      {error && <p className="form-error" role="alert">{error}</p>}
      {notice && <p className="form-success" role="status">{notice}</p>}
      {generatedLink && <div className="workspace-notice"><strong>Generated invitation link</strong><p>Valid for seven days and can be used once. Share it privately.</p><input readOnly value={generatedLink} aria-label="Generated invitation link" /><button type="button" className="primary-button" onClick={() => navigator.clipboard.writeText(generatedLink).then(() => setNotice("Invitation link copied. Share it privately."))}>Copy invitation link</button></div>}
      {tab === "students" ? (
        <div className="people-columns">
          <form className="admin-form-panel" onSubmit={createStudent}>
            <div className="panel-heading"><span className="eyebrow">Student information system</span><h2>Register a learner</h2><p>Create the learner profile, current class enrolment and optional primary guardian record.</p></div>
            <label>Full name<input required minLength={2} maxLength={160} value={studentName} onChange={(e) => setStudentName(e.target.value)} placeholder="Learner's full name" /></label>
            <div className="form-two">
              <label>Admission number<input required maxLength={80} value={admissionNumber} onChange={(e) => setAdmissionNumber(e.target.value)} placeholder="e.g. GVA-2027-001" /></label>
              <label>Date of birth (optional)<input type="date" value={dateOfBirth} onChange={(e) => setDateOfBirth(e.target.value)} /></label>
            </div>
            <label>Student username<input required minLength={3} maxLength={32} pattern="[A-Za-z0-9][A-Za-z0-9._-]{2,31}" value={studentUsername} onChange={(e) => setStudentUsername(e.target.value)} placeholder="e.g. kennedy.asili" /><small>Give this username to the learner. They will use it with their password.</small></label>
            <label>Email (optional; not used for student sign-in)<input type="email" maxLength={320} value={studentEmail} onChange={(e) => setStudentEmail(e.target.value)} placeholder="Optional contact email" /></label>
            <label>Academic year<select required value={academicYearId} onChange={(e) => { setAcademicYearId(e.target.value); setClassId(""); }}>{years.map((year) => <option key={year.id} value={year.id}>{year.name}{year.isCurrent ? " (Current)" : ""}</option>)}</select></label>
            <label>Grade<select required value={gradeLevelId} onChange={(e) => { setGradeLevelId(e.target.value); setClassId(""); }}>{grades.map((grade) => <option key={grade.id} value={grade.id}>{grade.label}</option>)}</select></label>
            <label>Class / stream<select required value={classId} onChange={(e) => setClassId(e.target.value)}><option value="">Choose class</option>{availableClasses.map((item) => <option key={item.id} value={item.id}>{item.name}{item.stream ? " · " + item.stream : ""}</option>)}</select></label>
            {years.length === 0 && <p className="form-hint">Create an academic year before enrolling learners.</p>}
            {grades.length === 0 && <p className="form-hint">Configure the grades offered by your school first.</p>}
            {availableClasses.length === 0 && years.length > 0 && grades.length > 0 && <p className="form-hint">No class exists for this grade and year. <a href="/dashboard/academics">Open Academic administration to add a class</a>.</p>}
            <div className="people-form-divider" />
            <div className="panel-heading"><h2>Primary guardian (optional)</h2><p>One guardian can be linked now; additional guardians can be added in a later workflow.</p></div>
            <label>Guardian full name<input maxLength={160} value={guardianName} onChange={(e) => setGuardianName(e.target.value)} placeholder="Parent or guardian name" /></label>
            <div className="form-two">
              <label>Guardian phone<input maxLength={32} value={guardianPhone} onChange={(e) => setGuardianPhone(e.target.value)} placeholder="+254…" /></label>
              <label>Relationship<select value={relationship} onChange={(e) => setRelationship(e.target.value)}><option>Parent</option><option>Mother</option><option>Father</option><option>Guardian</option><option>Other</option></select></label>
            </div>
            <label>Guardian email (optional)<input type="email" maxLength={320} value={guardianEmail} onChange={(e) => setGuardianEmail(e.target.value)} placeholder="guardian@example.com" /></label>
            <button className="primary-button" disabled={busy}>{busy ? "Saving learner…" : "Register learner"}</button>
          </form>
          <section className="admin-list-panel">
            <div className="panel-heading"><span className="eyebrow">Learner register</span><h2>Students</h2><p>School records and their current class placement.</p></div>
            {students.length ? students.map((student) => <article className="people-list-item" key={student.id}>
              <div><strong>{student.fullName}</strong><span>{student.admissionNumber} · Username: {student.username ?? "Not assigned"} · {student.grade ?? "Not enrolled"} {student.className ?? ""}{student.stream ? " · " + student.stream : ""}</span>
                {student.guardians[0] && <small>Guardian: {student.guardians[0].fullName} · {student.guardians[0].phone}</small>}</div>
              <span className="status-pill">{student.status}</span>
            </article>) : <div className="empty-state">No learners registered yet.</div>}
          </section>
        </div>
      ) : (
        <div className="people-columns">
          <form className="admin-form-panel" onSubmit={createStaff}>
            <div className="panel-heading"><span className="eyebrow">Staff directory</span><h2>Add teacher or staff member</h2><p>Maintain staff records separately from portal login accounts.</p></div>
            <label>Staff / TSC number<input required maxLength={80} value={staffNumber} onChange={(e) => setStaffNumber(e.target.value)} placeholder="Staff reference number" /></label>
            <label>Full name<input required minLength={2} maxLength={160} value={staffName} onChange={(e) => setStaffName(e.target.value)} placeholder="Staff member's full name" /></label>
            <label>Staff category<select value={category} onChange={(e) => setCategory(e.target.value as "teaching" | "non_teaching")}><option value="teaching">Teaching staff</option><option value="non_teaching">Non-teaching staff</option></select></label>
            <div className="form-two">
              <label>Email (optional)<input type="email" maxLength={320} value={staffEmail} onChange={(e) => setStaffEmail(e.target.value)} placeholder="staff@school.ac.ke" /></label>
              <label>Phone (optional)<input maxLength={32} value={staffPhone} onChange={(e) => setStaffPhone(e.target.value)} placeholder="+254…" /></label>
            </div>
            <label>Job title<input maxLength={120} value={jobTitle} onChange={(e) => setJobTitle(e.target.value)} placeholder="e.g. Mathematics Teacher" /></label>
            <label>Department (optional)<input maxLength={120} value={department} onChange={(e) => setDepartment(e.target.value)} placeholder="e.g. Mathematics" /></label>
            <button className="primary-button" disabled={busy}>{busy ? "Saving staff…" : "Add staff member"}</button>
            <p className="form-hint">This creates a school staff record only. It does not send an invitation or create a login.</p>
          </form>
          <section className="admin-list-panel">
            <div className="panel-heading"><span className="eyebrow">Staff register</span><h2>Teachers & staff</h2><p>Teaching and non-teaching personnel.</p></div>
            {staff.length ? staff.map((person) => <article className="people-list-item" key={person.id}>
              <div><strong>{person.fullName}</strong><span>{person.staffNumber} · {person.category === "teaching" ? "Teaching" : "Non-teaching"}</span>
                <small>{[person.jobTitle, person.department, person.phone].filter(Boolean).join(" · ") || "No additional details"}</small></div>
              <span className="status-pill">{person.status}</span>
            </article>) : <div className="empty-state">No staff records added yet.</div>}
          </section>
        </div>
      )}
    </div>
  );
}
