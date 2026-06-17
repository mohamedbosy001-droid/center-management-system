import { useEffect, useState } from "react";
import { collection, getDocs } from "firebase/firestore";
import { db } from "../firebase";
import "./attendance.css";

const defaultGrades = [
  "الصف الأول الثانوي",
  "الصف الثاني الثانوي",
  "الصف الثالث الثانوي",
];

function cleanPhone(phone) {
  return String(phone || "").replace(/\D/g, "");
}

function openWhatsApp(phone) {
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

  window.open(`https://wa.me/${egyptNumber}`, "_blank");
}

function Attendance({ setCurrentPage, centerId }) {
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

  const [activeTab, setActiveTab] = useState("sessionPresent");

  const [grades] = useState(() => {
    const savedGrades = localStorage.getItem("appGrades");
    return savedGrades ? JSON.parse(savedGrades) : defaultGrades;
  });

  const [groups, setGroups] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [students, setStudents] = useState([]);

  const [selectedGrade, setSelectedGrade] = useState("");
  const [selectedSubject, setSelectedSubject] = useState("");
  const [selectedGroupId, setSelectedGroupId] = useState("");
  const [selectedSessionId, setSelectedSessionId] = useState("");
  const [selectedMonth, setSelectedMonth] = useState(
    new Date().toISOString().slice(0, 7)
  );
  const [searchText, setSearchText] = useState("");
  const [detailsStudent, setDetailsStudent] = useState(null);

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

        setGroups(groupsData);
        setSessions(sessionsData);
        setStudents(studentsData);

        localStorage.setItem("groups", JSON.stringify(groupsData));
        localStorage.setItem("sessions", JSON.stringify(sessionsData));
      } catch (error) {
        console.error("Error loading attendance data:", error);
        alert("حصل خطأ أثناء تحميل بيانات الحضور والغياب من قاعدة البيانات");
      }
    }

    loadData();
  }, [currentCenterId]);

  const isSessionTab =
    activeTab === "sessionPresent" || activeTab === "sessionAbsent";

  const isMonthlyTab =
    activeTab === "monthlyPresent" || activeTab === "monthlyAbsent";

  const currentStatus =
    activeTab === "sessionPresent" || activeTab === "monthlyPresent"
      ? "حاضر"
      : "غائب";

  const pageTitle =
    activeTab === "sessionPresent"
      ? "حضور الحصة"
      : activeTab === "sessionAbsent"
      ? "غياب الحصة"
      : activeTab === "monthlyPresent"
      ? "تقرير حضور شهري"
      : "تقرير غياب شهري";

  const subjects = [
    ...new Set(
      groups
        .filter(
          (group) =>
            group.grade === selectedGrade &&
            (!group.centerId || group.centerId === currentCenterId)
        )
        .map((group) => group.subject)
    ),
  ];

  const filteredGroups = groups.filter(
    (group) =>
      group.grade === selectedGrade &&
      group.subject === selectedSubject &&
      (!group.centerId || group.centerId === currentCenterId)
  );

  const selectedGroup = groups.find(
    (group) =>
      String(group.id) === String(selectedGroupId) &&
      (!group.centerId || group.centerId === currentCenterId)
  );

  const filteredSessions = sessions
    .filter(
      (session) =>
        String(session.groupId) === String(selectedGroupId) &&
        (!session.centerId || session.centerId === currentCenterId)
    )
    .sort((a, b) => Number(b.id) - Number(a.id));

  const selectedSession = sessions.find(
    (session) =>
      String(session.id) === String(selectedSessionId) &&
      (!session.centerId || session.centerId === currentCenterId)
  );

  const monthlySessions = filteredSessions.filter(
    (session) => session.date && session.date.startsWith(selectedMonth)
  );

  const shownGroupStudents = (selectedGroup?.students || []).filter(
    (student) =>
      (!student.centerId || student.centerId === currentCenterId) &&
      `${student.code} ${student.name}`
        .toLowerCase()
        .includes(searchText.toLowerCase())
  );

  const shownSessionStudents = (selectedSession?.students || [])
    .filter(
      (student) =>
        (!student.centerId || student.centerId === currentCenterId) &&
        student.status === currentStatus
    )
    .filter((student) =>
      `${student.code} ${student.name}`
        .toLowerCase()
        .includes(searchText.toLowerCase())
    );

  function getStudentFullInfo(student) {
    const originalStudent = students.find(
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

  function getStatusClass(status) {
    if (status === "حاضر") return "status present";
    if (status === "غائب") return "status absent";
    return "plain-status";
  }

  function getPercentClass(percent) {
    if (percent >= 75) return "percent-good";
    if (percent >= 50) return "percent-warning";
    return "percent-bad";
  }

  function getStudentMonthlyReport(studentCode) {
    let presentCount = 0;
    let absentCount = 0;
    const studentSessions = [];

    monthlySessions.forEach((session) => {
      if (session.centerId !== currentCenterId) return;

      const found = session.students?.find(
        (student) =>
          String(student.code) === String(studentCode) &&
          (!student.centerId || student.centerId === currentCenterId)
      );

      if (!found) return;

      if (found.status === "حاضر") presentCount++;
      if (found.status === "غائب") absentCount++;

      if (found.status === currentStatus) {
        studentSessions.push({
          date: session.date,
          status: found.status,
          time: found.time || "—",
          note: found.note || "—",
        });
      }
    });

    const total = presentCount + absentCount;

    return {
      presentCount,
      absentCount,
      percent: total === 0 ? 0 : Math.round((presentCount / total) * 100),
      sessions: studentSessions,
    };
  }

  function resetSelections() {
    setSelectedSubject("");
    setSelectedGroupId("");
    setSelectedSessionId("");
    setSearchText("");
    setDetailsStudent(null);
  }

  function changeTab(tab) {
    setActiveTab(tab);
    setSearchText("");
    setDetailsStudent(null);

    if (tab === "monthlyPresent" || tab === "monthlyAbsent") {
      setSelectedSessionId("");
    }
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

        <div className="menu-item" onClick={() => setCurrentPage("exams")}>
          📋 الامتحانات
        </div>

        <div className="menu-item active">✅ الحضور والغياب</div>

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
            <h1>الحضور والغياب</h1>
            <p>تقرير تلقائي من الحصص المحفوظة</p>
          </div>
        </div>

        <div className="attendance-tabs">
          <button
            className={
              activeTab === "sessionPresent"
                ? "attendance-tab active"
                : "attendance-tab"
            }
            onClick={() => changeTab("sessionPresent")}
          >
            حضور الحصة
          </button>

          <button
            className={
              activeTab === "sessionAbsent"
                ? "attendance-tab active"
                : "attendance-tab"
            }
            onClick={() => changeTab("sessionAbsent")}
          >
            غياب الحصة
          </button>

          <button
            className={
              activeTab === "monthlyPresent"
                ? "attendance-tab active"
                : "attendance-tab"
            }
            onClick={() => changeTab("monthlyPresent")}
          >
            تقرير حضور شهري
          </button>

          <button
            className={
              activeTab === "monthlyAbsent"
                ? "attendance-tab active"
                : "attendance-tab"
            }
            onClick={() => changeTab("monthlyAbsent")}
          >
            تقرير غياب شهري
          </button>
        </div>

        <section className="form-card">
          <h2>{pageTitle}</h2>

          <div className="form-grid">
            <div className="field">
              <label>السنة الدراسية</label>
              <select
                value={selectedGrade}
                onChange={(e) => {
                  setSelectedGrade(e.target.value);
                  resetSelections();
                }}
              >
                <option value="">اختاري السنة الدراسية</option>
                {grades.map((grade) => (
                  <option key={grade} value={grade}>
                    {grade}
                  </option>
                ))}
              </select>
            </div>

            <div className="field">
              <label>المادة</label>
              <select
                value={selectedSubject}
                onChange={(e) => {
                  setSelectedSubject(e.target.value);
                  setSelectedGroupId("");
                  setSelectedSessionId("");
                  setSearchText("");
                  setDetailsStudent(null);
                }}
              >
                <option value="">اختاري المادة</option>
                {subjects.map((subject) => (
                  <option key={subject} value={subject}>
                    {subject}
                  </option>
                ))}
              </select>
            </div>

            <div className="field">
              <label>المجموعة</label>
              <select
                value={selectedGroupId}
                onChange={(e) => {
                  setSelectedGroupId(e.target.value);
                  setSelectedSessionId("");
                  setSearchText("");
                  setDetailsStudent(null);
                }}
              >
                <option value="">اختاري المجموعة</option>
                {filteredGroups.map((group) => (
                  <option key={group.id} value={group.id}>
                    {group.name} - {group.teacher} - {group.day} - {group.time}
                  </option>
                ))}
              </select>
            </div>

            {isSessionTab && (
              <div className="field">
                <label>تاريخ الحصة</label>
                <select
                  value={selectedSessionId}
                  onChange={(e) => {
                    setSelectedSessionId(e.target.value);
                    setSearchText("");
                    setDetailsStudent(null);
                  }}
                >
                  <option value="">اختاري تاريخ الحصة</option>
                  {filteredSessions.map((session) => (
                    <option key={session.id} value={session.id}>
                      {session.date}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {isMonthlyTab && (
              <div className="field">
                <label>الشهر</label>
                <input
                  type="month"
                  value={selectedMonth}
                  onChange={(e) => {
                    setSelectedMonth(e.target.value);
                    setDetailsStudent(null);
                  }}
                />
              </div>
            )}

            <div className="field">
              <label>بحث بالاسم أو الكود</label>
              <input
                placeholder="ابحث بالاسم او الكود"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
              />
            </div>
          </div>
        </section>

        {isSessionTab && selectedSession && (
          <section className="table-card">
            <h2>
              {pageTitle}: {selectedSession.groupName} -{" "}
              {selectedSession.subject} - {selectedSession.date}
            </h2>

            <table>
              <thead>
                <tr>
                  <th>#</th>
                  <th>كود الطالب</th>
                  <th>اسم الطالب</th>
                  <th>رقم الطالب</th>
                  <th>رقم ولي الأمر</th>
                  <th>الحالة</th>
                  <th>وقت الحضور</th>
                  <th>الملاحظات</th>
                </tr>
              </thead>

              <tbody>
                {shownSessionStudents.length === 0 ? (
                  <tr>
                    <td colSpan="8">لا يوجد طلاب لعرضهم</td>
                  </tr>
                ) : (
                  shownSessionStudents.map((student, index) => {
                    const fullStudent = getStudentFullInfo(student);

                    return (
                      <tr key={`${currentCenterId}-${student.code}`}>
                        <td>{index + 1}</td>
                        <td>{fullStudent.code}</td>
                        <td>{fullStudent.name}</td>
                        <td>{fullStudent.phone || "—"}</td>
                        <td>{fullStudent.parentPhone || "—"}</td>
                        <td>
                          <span className={getStatusClass(student.status)}>
                            {student.status}
                          </span>
                        </td>
                        <td>{student.time || "—"}</td>
                        <td>{student.note || "—"}</td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </section>
        )}

        {isMonthlyTab && selectedGroup && (
          <section className="table-card">
            <h2>
              {pageTitle}: {selectedGroup.name} - {selectedGroup.subject} -{" "}
              {selectedMonth}
            </h2>

            <p className="monthly-summary">
              إجمالي عدد حصص هذا الشهر: {monthlySessions.length}
            </p>

            <table>
              <thead>
                <tr>
                  <th>#</th>
                  <th>كود الطالب</th>
                  <th>اسم الطالب</th>
                  <th>
                    {activeTab === "monthlyPresent"
                      ? "عدد الحضور"
                      : "عدد الغياب"}
                  </th>
                  <th>نسبة الالتزام</th>
                  <th>واتساب الطالب</th>
                  <th>واتساب ولي الأمر</th>
                  <th>التفاصيل</th>
                </tr>
              </thead>

              <tbody>
                {shownGroupStudents.length === 0 ? (
                  <tr>
                    <td colSpan="8">لا يوجد طلاب لعرضهم</td>
                  </tr>
                ) : (
                  shownGroupStudents.map((student, index) => {
                    const report = getStudentMonthlyReport(student.code);
                    const fullStudent = getStudentFullInfo(student);
                    const count =
                      activeTab === "monthlyPresent"
                        ? report.presentCount
                        : report.absentCount;

                    return (
                      <tr key={`${currentCenterId}-${student.code}`}>
                        <td>{index + 1}</td>
                        <td>{student.code}</td>
                        <td>{student.name}</td>
                        <td>
                          <span className={getStatusClass(currentStatus)}>
                            {count}
                          </span>
                        </td>
                        <td>
                          <span className={getPercentClass(report.percent)}>
                            {report.percent}%
                          </span>
                        </td>
                        <td>
                          <button
                            className="whatsapp-btn"
                            onClick={() => openWhatsApp(fullStudent.phone)}
                          >
                            واتساب
                          </button>
                        </td>
                        <td>
                          <button
                            className="whatsapp-btn"
                            onClick={() => openWhatsApp(fullStudent.parentPhone)}
                          >
                            واتساب
                          </button>
                        </td>
                        <td>
                          <button
                            className="small-btn"
                            onClick={() => setDetailsStudent(student)}
                          >
                            عرض
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </section>
        )}

        {isMonthlyTab && detailsStudent && (
          <section className="table-card">
            <h2>
              تفاصيل {currentStatus === "حاضر" ? "حضور" : "غياب"} الطالب:{" "}
              {detailsStudent.name} - شهر {selectedMonth}
            </h2>

            <table>
              <thead>
                <tr>
                  <th>#</th>
                  <th>تاريخ الحصة</th>
                  <th>الحالة</th>
                  <th>وقت الحضور</th>
                  <th>الملاحظات</th>
                </tr>
              </thead>

              <tbody>
                {getStudentMonthlyReport(detailsStudent.code).sessions.length ===
                0 ? (
                  <tr>
                    <td colSpan="5">لا توجد بيانات لهذا الطالب في هذا الشهر</td>
                  </tr>
                ) : (
                  getStudentMonthlyReport(detailsStudent.code).sessions.map(
                    (session, index) => (
                      <tr key={index}>
                        <td>{index + 1}</td>
                        <td>{session.date}</td>
                        <td>
                          <span className={getStatusClass(session.status)}>
                            {session.status}
                          </span>
                        </td>
                        <td>{session.time}</td>
                        <td>{session.note}</td>
                      </tr>
                    )
                  )
                )}
              </tbody>
            </table>
          </section>
        )}
      </main>
    </div>
  );
}

export default Attendance;