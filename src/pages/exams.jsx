import { useEffect, useState } from "react";
import {
  collection,
  getDocs,
  setDoc,
  doc,
  deleteDoc,
} from "firebase/firestore";
import { db } from "../firebase";
import "./exams.css";

const defaultSubjects = [
  "اللغة العربية",
  "اللغة الإنجليزية",
  "فرنساوي",
  "رياضة",
  "فيزياء",
  "كيمياء",
  "أحياء",
  "تاريخ",
  "جغرافيا",
  "فلسفة",
  "علم نفس",
];

const defaultGrades = [
  "الصف الأول الثانوي",
  "الصف الثاني الثانوي",
  "الصف الثالث الثانوي",
];

function getTodayDate() {
  return new Date().toISOString().slice(0, 10);
}

function cleanPhone(phone) {
  return String(phone || "").replace(/\D/g, "");
}

function openWhatsApp(phone, message = "") {
  const cleaned = cleanPhone(phone);

  if (!cleaned) {
    alert("لا يوجد رقم هاتف");
    return;
  }

  const egyptNumber = cleaned.startsWith("20")
    ? cleaned
    : cleaned.startsWith("0")
    ? `2${cleaned}`
    : `20${cleaned}`;

  window.open(
    `https://wa.me/${egyptNumber}?text=${encodeURIComponent(message || "")}`,
    "_blank"
  );
}

function Exams({ setCurrentPage, centerId }) {
  const role = localStorage.getItem("userRole");
  const currentCenterId = centerId || localStorage.getItem("centerId") || "center1";

  function handleLogout() {
    const confirmLogout = window.confirm("هل تريدين تسجيل الخروج؟");
    if (!confirmLogout) return;

    localStorage.removeItem("isLoggedIn");
    localStorage.removeItem("userRole");
    localStorage.removeItem("username");
    localStorage.removeItem("userPermissions");
    localStorage.removeItem("centerId");
    localStorage.removeItem("centerName");

    window.location.reload();
  }

  const [activeExamTab, setActiveExamTab] = useState("add");

  const [examWhatsappMessage, setExamWhatsappMessage] = useState(() => {
    return localStorage.getItem(`examWhatsappMessage_${currentCenterId}`) || "";
  });

  const [appSubjects] = useState(() => {
    const savedSubjects = localStorage.getItem("appSubjects");
    return savedSubjects ? JSON.parse(savedSubjects) : defaultSubjects;
  });

  const [appGrades] = useState(() => {
    const savedGrades = localStorage.getItem("appGrades");
    return savedGrades ? JSON.parse(savedGrades) : defaultGrades;
  });

  const [groups, setGroups] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [allStudents, setAllStudents] = useState([]);
  const [exams, setExams] = useState([]);

  const [examSearch, setExamSearch] = useState("");
  const [studentsSearch, setStudentsSearch] = useState("");
  const [selectedExamId, setSelectedExamId] = useState(null);
  const [showAddDegree, setShowAddDegree] = useState(false);
  const [studentNameSearch, setStudentNameSearch] = useState("");

  const [degreeData, setDegreeData] = useState({
    code: "",
    studentCode: "",
    degree: "",
    notes: "",
  });

  const emptyExamData = {
    subject: "",
    grade: "",
    groupId: "",
    examName: "",
    examType: "",
    sessionId: "",
    finalDegree: "",
    examDate: getTodayDate(),
    studentsType: "all",
  };

  const [examData, setExamData] = useState(emptyExamData);

  function getExamDocId(id) {
    return `${currentCenterId}_${id}`;
  }

  useEffect(() => {
    async function loadData() {
      try {
        const groupsSnapshot = await getDocs(collection(db, "groups"));
        const groupsData = groupsSnapshot.docs
          .map((document) => document.data())
          .filter((group) => !group.centerId || group.centerId === currentCenterId);

        const sessionsSnapshot = await getDocs(collection(db, "sessions"));
        const sessionsData = sessionsSnapshot.docs
          .map((document) => document.data())
          .filter(
            (session) => !session.centerId || session.centerId === currentCenterId
          );

        const studentsSnapshot = await getDocs(collection(db, "students"));
        const studentsData = studentsSnapshot.docs
          .map((document) => document.data())
          .filter(
            (student) => !student.centerId || student.centerId === currentCenterId
          );

        const examsSnapshot = await getDocs(collection(db, "exams"));
        const examsData = examsSnapshot.docs
          .map((document) => document.data())
          .filter((exam) => !exam.centerId || exam.centerId === currentCenterId);

        setGroups(groupsData);
        setSessions(sessionsData);
        setAllStudents(studentsData);
        setExams(examsData);

        localStorage.setItem("groups", JSON.stringify(groupsData));
        localStorage.setItem("sessions", JSON.stringify(sessionsData));
        localStorage.setItem("exams", JSON.stringify(examsData));
      } catch (error) {
        console.error("Error loading exams data:", error);
        alert("حصل خطأ أثناء تحميل بيانات الامتحانات من قاعدة البيانات");
      }
    }

    loadData();
  }, [currentCenterId]);

  const filteredGroups = groups.filter(
    (group) =>
      group.subject === examData.subject &&
      group.grade === examData.grade &&
      (!group.centerId || group.centerId === currentCenterId)
  );

  const selectedGroup = groups.find(
    (group) =>
      String(group.id) === String(examData.groupId) &&
      (!group.centerId || group.centerId === currentCenterId)
  );

  const filteredSessions = sessions
    .filter(
      (session) =>
        session.subject === examData.subject &&
        String(session.groupId) === String(examData.groupId) &&
        (!session.centerId || session.centerId === currentCenterId)
    )
    .sort((a, b) => Number(b.id) - Number(a.id));

  const selectedSession = sessions.find(
    (session) =>
      String(session.id) === String(examData.sessionId) &&
      (!session.centerId || session.centerId === currentCenterId)
  );

  const shownStudents =
    examData.studentsType === "attendanceOnly" && selectedSession
      ? (selectedSession.students || []).filter(
          (student) => student.status === "حاضر"
        )
      : selectedGroup?.students || [];

  const selectedExam = exams.find(
    (exam) =>
      String(exam.id) === String(selectedExamId) &&
      (!exam.centerId || exam.centerId === currentCenterId)
  );

  function getStudentFullInfo(student) {
    const originalStudent = allStudents.find(
      (item) =>
        String(item.code) === String(student.code) &&
        (!item.centerId || item.centerId === currentCenterId)
    );

    return {
      ...student,
      phone: student.phone || originalStudent?.phone || "",
      parentPhone: student.parentPhone || originalStudent?.parentPhone || "",
    };
  }

  function buildExamMessage(student, phoneType) {
    const finalDegree = selectedExam?.finalDegree || "";
    const degreeText =
      student.degree === ""
        ? "لم يتم تسجيل الدرجة بعد"
        : `${student.degree} / ${finalDegree}`;

    let message = examWhatsappMessage || "";

    message = message
      .replaceAll("{اسم_الطالب}", student.name || "")
      .replaceAll("{كود_الطالب}", student.code || "")
      .replaceAll("{درجة_الطالب}", degreeText)
      .replaceAll("{الدرجة_النهائية}", finalDegree)
      .replaceAll("{اسم_الامتحان}", selectedExam?.examName || "")
      .replaceAll("{المادة}", selectedExam?.subject || "")
      .replaceAll("{المجموعة}", selectedExam?.groupName || "")
      .replaceAll("{التاريخ}", selectedExam?.examDate || "")
      .replaceAll("{الملاحظات}", student.notes || "");

    if (!message.trim()) {
      message =
        `نتيجة امتحان ${selectedExam?.examName || ""}\n` +
        `الطالب: ${student.name}\n` +
        `الكود: ${student.code}\n` +
        `الدرجة: ${degreeText}\n` +
        `المادة: ${selectedExam?.subject || ""}\n` +
        `الملاحظات: ${student.notes || "-"}`;
    }

    if (phoneType === "parent") {
      message = `ولي الأمر الكريم،\n${message}`;
    }

    return message;
  }

  function saveWhatsappMessage() {
    if (!examWhatsappMessage.trim()) {
      alert("اكتبي الرسالة الأول");
      return;
    }

    localStorage.setItem(`examWhatsappMessage_${currentCenterId}`, examWhatsappMessage);
    alert("تم حفظ رسالة الواتساب");
  }

  function deleteWhatsappMessage() {
    const confirmDelete = window.confirm("هل تريدين حذف رسالة الواتساب؟");
    if (!confirmDelete) return;

    setExamWhatsappMessage("");
    localStorage.removeItem(`examWhatsappMessage_${currentCenterId}`);
    alert("تم حذف الرسالة");
  }

  const filteredExams = exams.filter(
    (exam) =>
      (!exam.centerId || exam.centerId === currentCenterId) &&
      `${exam.examName} ${exam.examDate} ${exam.subject} ${exam.groupName}`
        .toLowerCase()
        .includes(examSearch.toLowerCase())
  );

  const filteredExamStudents = (selectedExam?.students || []).filter(
    (student) => {
      const fullStudent = getStudentFullInfo(student);

      return `${fullStudent.code} ${fullStudent.name} ${fullStudent.phone} ${fullStudent.parentPhone}`
        .toLowerCase()
        .includes(studentsSearch.toLowerCase());
    }
  );

  const studentsForAddDegree = (selectedExam?.students || []).filter((student) =>
    `${student.code} ${student.name}`
      .toLowerCase()
      .includes(studentNameSearch.toLowerCase())
  );

  const selectedDegreeStudent = (selectedExam?.students || []).find(
    (student) =>
      String(student.code) === String(degreeData.studentCode) ||
      String(student.code) === String(degreeData.code)
  );

  function changeExamData(field, value) {
    setExamData({
      ...examData,
      [field]: value,
      ...(field === "subject" ? { groupId: "", sessionId: "" } : {}),
      ...(field === "grade" ? { groupId: "", sessionId: "" } : {}),
      ...(field === "groupId" ? { sessionId: "" } : {}),
    });
  }

  async function saveExam() {
    if (
      !examData.subject ||
      !examData.grade ||
      !examData.groupId ||
      !examData.examName ||
      !examData.examType ||
      !examData.finalDegree
    ) {
      alert("كملي بيانات الامتحان الأول");
      return;
    }

    if (shownStudents.length === 0) {
      alert("لا يوجد طلاب لحفظ الامتحان");
      return;
    }

    const examId = String(Date.now());

    const newExam = {
      centerId: currentCenterId,
      id: examId,
      ...examData,
      groupName: selectedGroup?.name || "",
      groupTeacher: selectedGroup?.teacher || "",
      students: shownStudents.map((student) => {
        const fullStudent = getStudentFullInfo(student);

        return {
          centerId: currentCenterId,
          code: fullStudent.code || "",
          name: fullStudent.name || "",
          phone: fullStudent.phone || "",
          parentPhone: fullStudent.parentPhone || "",
          grade: fullStudent.grade || "",
          degree: "",
          notes: "",
        };
      }),
    };

    try {
      await setDoc(doc(db, "exams", getExamDocId(examId)), newExam);

      const updatedExams = [newExam, ...exams];
      setExams(updatedExams);
      localStorage.setItem("exams", JSON.stringify(updatedExams));

      alert("تم حفظ الامتحان بنجاح");
      setActiveExamTab("report");
    } catch (error) {
      console.error("Error saving exam:", error);
      alert("حصل خطأ أثناء حفظ الامتحان في قاعدة البيانات");
    }
  }

  function deleteExam() {
    if (role !== "admin") {
      alert("ليس لديك صلاحية حذف الامتحان");
      return;
    }

    setExamData(emptyExamData);
  }

  async function deleteSavedExam(examId) {
    if (role !== "admin") {
      alert("ليس لديك صلاحية حذف الامتحان");
      return;
    }

    const confirmDelete = window.confirm("هل تريدين حذف الامتحان بالكامل؟");
    if (!confirmDelete) return;

    try {
      await deleteDoc(doc(db, "exams", getExamDocId(examId)));

      const updatedExams = exams.filter(
        (exam) =>
          !(
            exam.centerId === currentCenterId &&
            String(exam.id) === String(examId)
          )
      );

      setExams(updatedExams);
      localStorage.setItem("exams", JSON.stringify(updatedExams));

      if (String(selectedExamId) === String(examId)) {
        setSelectedExamId(null);
      }

      alert("تم حذف الامتحان بنجاح");
    } catch (error) {
      console.error("Error deleting exam:", error);
      alert("حصل خطأ أثناء حذف الامتحان من قاعدة البيانات");
    }
  }

  function showExamDegrees(examId) {
    setSelectedExamId(examId);
    setStudentsSearch("");
    setShowAddDegree(false);
  }

  function backToExamsList() {
    setSelectedExamId(null);
    setStudentsSearch("");
    setShowAddDegree(false);
  }

  async function updateStudentInExam(examId, studentCode, updates) {
    const updatedExams = exams.map((exam) => {
      if (
        exam.centerId !== currentCenterId ||
        String(exam.id) !== String(examId)
      ) {
        return exam;
      }

      return {
        ...exam,
        students: (exam.students || []).map((student) =>
          String(student.code) === String(studentCode)
            ? { ...student, ...updates, centerId: currentCenterId }
            : student
        ),
      };
    });

    const updatedExam = updatedExams.find(
      (exam) =>
        exam.centerId === currentCenterId && String(exam.id) === String(examId)
    );

    try {
      await setDoc(doc(db, "exams", getExamDocId(examId)), updatedExam);

      setExams(updatedExams);
      localStorage.setItem("exams", JSON.stringify(updatedExams));
    } catch (error) {
      console.error("Error updating exam:", error);
      alert("حصل خطأ أثناء تعديل بيانات الامتحان");
    }
  }

  function editDegree(student) {
    const newDegree = window.prompt("اكتبي الدرجة الجديدة", student.degree || "");
    if (newDegree === null) return;

    updateStudentInExam(selectedExam.id, student.code, {
      degree: newDegree,
    });
  }

  function editNotes(student) {
    const newNotes = window.prompt("اكتبي الملاحظات", student.notes || "");
    if (newNotes === null) return;

    updateStudentInExam(selectedExam.id, student.code, {
      notes: newNotes,
    });
  }

  function deleteStudentDegree(student) {
    if (role !== "admin") {
      alert("ليس لديك صلاحية حذف درجة الطالب");
      return;
    }

    const confirmDelete = window.confirm("هل تريدين حذف درجة هذا الطالب؟");
    if (!confirmDelete) return;

    updateStudentInExam(selectedExam.id, student.code, {
      degree: "",
      notes: "",
    });
  }

  function changeDegreeCode(value) {
    const student = (selectedExam?.students || []).find(
      (item) => String(item.code) === String(value)
    );

    setDegreeData({
      ...degreeData,
      code: value,
      studentCode: student ? student.code : "",
    });
  }

  function saveStudentDegree() {
    const codeToSave = degreeData.studentCode || degreeData.code;

    if (!codeToSave) {
      alert("اختاري الطالب أو اكتبي الكود");
      return;
    }

    if (degreeData.degree === "") {
      alert("اكتبي درجة الطالب");
      return;
    }

    const studentExists = (selectedExam?.students || []).some(
      (student) => String(student.code) === String(codeToSave)
    );

    if (!studentExists) {
      alert("الطالب غير موجود في هذا الامتحان");
      return;
    }

    const fullStudent = getStudentFullInfo({ code: codeToSave });

    updateStudentInExam(selectedExam.id, codeToSave, {
      degree: degreeData.degree,
      notes: degreeData.notes,
      phone: fullStudent.phone,
      parentPhone: fullStudent.parentPhone,
    });

    setDegreeData({
      code: "",
      studentCode: "",
      degree: "",
      notes: "",
    });

    setStudentNameSearch("");
    setShowAddDegree(false);
    alert("تم حفظ درجة الطالب");
  }

  return (
    <div className="student-page">
      <aside className="sidebar">
        <h2>🎓 إدارة السنتر</h2>

        <div className="menu-item" onClick={() => setCurrentPage("students")}>
          👨‍🎓 تعريفات الطالب
        </div>

        <div className="menu-item" onClick={() => setCurrentPage("groups")}>
          📚 المجموعات
        </div>

        <div className="menu-item" onClick={() => setCurrentPage("openSession")}>
          📝 فتح الحصة
        </div>

        <div className="menu-item active">📋 الامتحانات</div>

        <div className="menu-item" onClick={() => setCurrentPage("attendance")}>
          ✅ الحضور والغياب
        </div>

        <div
          className="menu-item"
          onClick={() => setCurrentPage("generalDefinitions")}
        >
          🧩 تعريفات عامة
        </div>

        <div className="menu-item" onClick={() => setCurrentPage("whatsapp")}>
          📱 واتساب
        </div>

        <div className="menu-item" onClick={() => setCurrentPage("reports")}>
          📊 التقارير
        </div>

        <div className="menu-item" onClick={() => setCurrentPage("settings")}>
          ⚙️ الإعدادات
        </div>

        <div className="menu-item logout-item" onClick={handleLogout}>
           تسجيل الخروج
        </div>
      </aside>

      <main className="content">
        <div className="header">
          <div>
            <h1>📋 الامتحانات</h1>
            <p>إدارة الامتحانات ودرجات الطلاب</p>
          </div>
        </div>

        <div className="exam-tabs">
          <button
            className={activeExamTab === "add" ? "exam-tab active" : "exam-tab"}
            onClick={() => setActiveExamTab("add")}
          >
            إضافة امتحان جديد
          </button>

          <button
            className={
              activeExamTab === "report" ? "exam-tab active" : "exam-tab"
            }
            onClick={() => setActiveExamTab("report")}
          >
            تقرير درجات الامتحان
          </button>
        </div>

        {activeExamTab === "add" && (
          <section className="form-card">
            <h2>إضافة امتحان جديد</h2>

            <div className="form-grid">
              <div className="field">
                <label>المادة</label>
                <select
                  value={examData.subject}
                  onChange={(e) => changeExamData("subject", e.target.value)}
                >
                  <option value="">اختاري المادة</option>
                  {appSubjects.map((subject) => (
                    <option key={subject} value={subject}>
                      {subject}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field">
                <label>السنة الدراسية</label>
                <select
                  value={examData.grade}
                  onChange={(e) => changeExamData("grade", e.target.value)}
                >
                  <option value="">اختاري السنة الدراسية</option>
                  {appGrades.map((grade) => (
                    <option key={grade} value={grade}>
                      {grade}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field">
                <label>المجموعة</label>
                <select
                  value={examData.groupId}
                  onChange={(e) => changeExamData("groupId", e.target.value)}
                >
                  <option value="">اختاري المجموعة</option>
                  {filteredGroups.map((group) => (
                    <option key={group.id} value={group.id}>
                      {group.name} - {group.teacher} - {group.day} - {group.time}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field">
                <label>اسم الامتحان</label>
                <input
                  value={examData.examName}
                  onChange={(e) => changeExamData("examName", e.target.value)}
                />
              </div>

              <div className="field">
                <label>نوع الامتحان</label>
                <select
                  value={examData.examType}
                  onChange={(e) => changeExamData("examType", e.target.value)}
                >
                  <option value="">اختاري نوع الامتحان</option>
                  <option value="امتحان حصة">امتحان حصة</option>
                  <option value="امتحان شهر">امتحان شهر</option>
                </select>
              </div>

              <div className="field">
                <label>تاريخ الحصة</label>
                <select
                  value={examData.sessionId}
                  onChange={(e) => changeExamData("sessionId", e.target.value)}
                >
                  <option value="">اختاري تاريخ الحصة</option>
                  {filteredSessions.map((session) => (
                    <option key={session.id} value={session.id}>
                      {session.date}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field">
                <label>الدرجة النهائية</label>
                <input
                  type="number"
                  value={examData.finalDegree}
                  onChange={(e) =>
                    changeExamData("finalDegree", e.target.value)
                  }
                />
              </div>

              <div className="field">
                <label>تاريخ الامتحان</label>
                <input
                  type="date"
                  value={examData.examDate}
                  onChange={(e) => changeExamData("examDate", e.target.value)}
                />
              </div>
            </div>

            <div className="subjects-box">
              <h3>الطلاب</h3>

              <div className="subjects-grid">
                <label className="subject-item">
                  <input
                    type="radio"
                    name="studentsType"
                    checked={examData.studentsType === "all"}
                    onChange={() => changeExamData("studentsType", "all")}
                  />
                  <span>جميع طلاب المجموعة</span>
                </label>

                <label className="subject-item">
                  <input
                    type="radio"
                    name="studentsType"
                    checked={examData.studentsType === "attendanceOnly"}
                    onChange={() =>
                      changeExamData("studentsType", "attendanceOnly")
                    }
                  />
                  <span>طلاب الحصة فقط</span>
                </label>
              </div>

              {selectedGroup && (
                <p style={{ marginTop: "12px" }}>
                  عدد الطلاب الظاهرين: {shownStudents.length}
                </p>
              )}

              {examData.studentsType === "attendanceOnly" &&
                !examData.sessionId && (
                  <p style={{ marginTop: "12px", color: "#b00020" }}>
                    اختاري تاريخ الحصة علشان يظهر طلاب الحصة فقط
                  </p>
                )}
            </div>

            <div className="actions">
              <button onClick={saveExam}>حفظ الامتحان</button>

              {role === "admin" && (
                <button className="delete" onClick={deleteExam}>
                  حذف الامتحان
                </button>
              )}
            </div>
          </section>
        )}

        {activeExamTab === "report" && (
          <section className="form-card exam-report-card">
            {!selectedExam && (
              <>
                <div className="exam-report-header">
                  <h2>تقرير درجات الامتحان</h2>

                  <div className="exam-message-box">
                    <label>رسالة واتساب ثابتة</label>
                    <textarea
                      placeholder="اكتبي رسالة تظهر تلقائيًا عند الضغط على واتساب..."
                      value={examWhatsappMessage}
                      onChange={(e) => setExamWhatsappMessage(e.target.value)}
                    />

                    <p className="message-help">
                      تقدري تستخدمي: {"{اسم_الطالب}"} - {"{درجة_الطالب}"} -{" "}
                      {"{اسم_الامتحان}"} - {"{المادة}"} - {"{الملاحظات}"}
                    </p>

                    <div className="message-actions">
                      <button onClick={saveWhatsappMessage}>حفظ / تعديل</button>

                      <button className="delete" onClick={deleteWhatsappMessage}>
                        حذف
                      </button>
                    </div>
                  </div>
                </div>

                <div className="report-top">
                  <input
                    className="report-search"
                    placeholder="بحث عن امتحان..."
                    value={examSearch}
                    onChange={(e) => setExamSearch(e.target.value)}
                  />
                </div>

                <div className="exam-table-wrap">
                  <table className="exam-table">
                    <thead>
                      <tr>
                        <th>#</th>
                        <th>الاسم</th>
                        <th>التاريخ</th>
                        <th>عرض درجات الامتحان</th>
                        <th>حذف الامتحان</th>
                      </tr>
                    </thead>

                    <tbody>
                      {filteredExams.map((exam, index) => (
                        <tr key={exam.id}>
                          <td>{index + 1}</td>
                          <td>
                            {exam.examName}
                            <div className="small-info">
                              {exam.subject} - {exam.groupName}
                            </div>
                          </td>
                          <td>{exam.examDate}</td>
                          <td>
                            <button
                              className="small-btn"
                              onClick={() => showExamDegrees(exam.id)}
                            >
                              عرض درجات الامتحان
                            </button>
                          </td>
                          <td>
                            {role === "admin" ? (
                              <button
                                className="small-btn delete-btn"
                                onClick={() => deleteSavedExam(exam.id)}
                              >
                                حذف
                              </button>
                            ) : (
                              "—"
                            )}
                          </td>
                        </tr>
                      ))}

                      {filteredExams.length === 0 && (
                        <tr>
                          <td colSpan="5">لا يوجد امتحانات حتى الآن</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </>
            )}

            {selectedExam && (
              <>
                <div className="details-header">
                  <div>
                    <h2>درجات: {selectedExam.examName}</h2>
                    <p>
                      {selectedExam.subject} - {selectedExam.groupName} -{" "}
                      {selectedExam.examDate}
                    </p>
                  </div>

                  <button className="small-btn" onClick={backToExamsList}>
                    رجوع لقائمة الامتحانات
                  </button>
                </div>

                <div className="report-top">
                  <input
                    className="report-search"
                    placeholder="بحث عن طالب..."
                    value={studentsSearch}
                    onChange={(e) => setStudentsSearch(e.target.value)}
                  />

                  <button
                    className="small-btn"
                    onClick={() => setShowAddDegree(!showAddDegree)}
                  >
                    تسجيل درجة طالب
                  </button>
                </div>

                {showAddDegree && (
                  <div className="add-degree-box">
                    <h3>تسجيل درجة طالب</h3>

                    <div className="form-grid">
                      <div className="field">
                        <label>كود الطالب</label>
                        <input
                          value={degreeData.code}
                          onChange={(e) => changeDegreeCode(e.target.value)}
                          placeholder="اكتبي كود الطالب"
                        />
                      </div>

                      <div className="field">
                        <label>بحث عن اسم الطالب</label>
                        <input
                          value={studentNameSearch}
                          onChange={(e) => setStudentNameSearch(e.target.value)}
                          placeholder="اكتبي اسم الطالب"
                        />
                      </div>

                      <div className="field">
                        <label>اسم الطالب</label>
                        <select
                          value={degreeData.studentCode}
                          onChange={(e) =>
                            setDegreeData({
                              ...degreeData,
                              studentCode: e.target.value,
                              code: e.target.value,
                            })
                          }
                        >
                          <option value="">اختاري الطالب</option>
                          {studentsForAddDegree.map((student) => (
                            <option key={student.code} value={student.code}>
                              {student.name} - {student.code}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="field">
                        <label>الدرجة</label>
                        <input
                          type="number"
                          value={degreeData.degree}
                          onChange={(e) =>
                            setDegreeData({
                              ...degreeData,
                              degree: e.target.value,
                            })
                          }
                          placeholder={`من ${selectedExam.finalDegree}`}
                        />
                      </div>

                      <div className="field">
                        <label>الملاحظات</label>
                        <input
                          value={degreeData.notes}
                          onChange={(e) =>
                            setDegreeData({
                              ...degreeData,
                              notes: e.target.value,
                            })
                          }
                          placeholder="اكتبي ملاحظات"
                        />
                      </div>

                      <div className="field">
                        <label>الطالب المختار</label>
                        <input
                          value={selectedDegreeStudent?.name || ""}
                          readOnly
                          placeholder="سيظهر اسم الطالب هنا"
                        />
                      </div>
                    </div>

                    <div className="actions">
                      <button onClick={saveStudentDegree}>حفظ الدرجة</button>
                    </div>
                  </div>
                )}

                <div className="exam-table-wrap">
                  <table className="exam-table students-degree-table">
                    <thead>
                      <tr>
                        <th>#</th>
                        <th>كود الطالب</th>
                        <th>اسم الطالب</th>
                        <th>درجة الطالب</th>
                        <th>هاتف الطالب</th>
                        <th>هاتف ولي الأمر</th>
                        <th>ملاحظات</th>
                        <th>واتساب الطالب</th>
                        <th>واتساب ولي الأمر</th>
                        <th>تعديل الدرجة</th>
                        <th>تعديل الملاحظات</th>
                        <th>حذف</th>
                      </tr>
                    </thead>

                    <tbody>
                      {filteredExamStudents.map((student, index) => {
                        const fullStudent = getStudentFullInfo(student);

                        return (
                          <tr key={fullStudent.code}>
                            <td>{index + 1}</td>
                            <td>{fullStudent.code}</td>
                            <td>{fullStudent.name}</td>
                            <td>
                              {fullStudent.degree === ""
                                ? "-"
                                : `${fullStudent.degree} / ${selectedExam.finalDegree}`}
                            </td>
                            <td>{fullStudent.phone || "—"}</td>
                            <td>{fullStudent.parentPhone || "—"}</td>
                            <td>{fullStudent.notes || "-"}</td>
                            <td>
                              <button
                                className="whatsapp-btn"
                                onClick={() =>
                                  openWhatsApp(
                                    fullStudent.phone,
                                    buildExamMessage(fullStudent, "student")
                                  )
                                }
                              >
                                واتساب
                              </button>
                            </td>
                            <td>
                              <button
                                className="whatsapp-btn"
                                onClick={() =>
                                  openWhatsApp(
                                    fullStudent.parentPhone,
                                    buildExamMessage(fullStudent, "parent")
                                  )
                                }
                              >
                                واتساب
                              </button>
                            </td>
                            <td>
                              <button
                                className="small-btn"
                                onClick={() => editDegree(fullStudent)}
                              >
                                تعديل
                              </button>
                            </td>
                            <td>
                              <button
                                className="small-btn"
                                onClick={() => editNotes(fullStudent)}
                              >
                                تعديل
                              </button>
                            </td>
                            <td>
                              {role === "admin" ? (
                                <button
                                  className="small-btn delete-btn"
                                  onClick={() =>
                                    deleteStudentDegree(fullStudent)
                                  }
                                >
                                  حذف
                                </button>
                              ) : (
                                "—"
                              )}
                            </td>
                          </tr>
                        );
                      })}

                      {filteredExamStudents.length === 0 && (
                        <tr>
                          <td colSpan="12">لا يوجد طلاب</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </section>
        )}
      </main>
    </div>
  );
}

export default Exams;