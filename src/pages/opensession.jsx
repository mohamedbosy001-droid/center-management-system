import { useEffect, useState } from "react";
import {
  collection,
  getDocs,
  setDoc,
  doc,
  deleteDoc,
} from "firebase/firestore";
import { db } from "../firebase";
import "./student.css";
import "./groups.css";
import "./opensession.css";

const defaultGrades = [
  "الصف الأول الثانوي",
  "الصف الثاني الثانوي",
  "الصف الثالث الثانوي",
];

function OpenSession({ setCurrentPage, centerId }) {
  const role = localStorage.getItem("userRole");
  const currentCenterId = centerId || localStorage.getItem("centerId") || "center1";
  const activeSessionKey = `activeSession_${currentCenterId}`;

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

  const savedActiveSession = localStorage.getItem(activeSessionKey);
  const activeSession = savedActiveSession ? JSON.parse(savedActiveSession) : null;

  const [groups, setGroups] = useState([]);
  const [students, setStudents] = useState([]);
  const [sessions, setSessions] = useState([]);

  const [currentSessionId, setCurrentSessionId] = useState(
    activeSession?.sessionId || null
  );

  const [selectedGrade, setSelectedGrade] = useState(activeSession?.grade || "");
  const [selectedSubject, setSelectedSubject] = useState(activeSession?.subject || "");
  const [selectedGroupId, setSelectedGroupId] = useState(activeSession?.groupId || "");

  const [openedGroup, setOpenedGroup] = useState(null);
  const [sessionStudents, setSessionStudents] = useState(
    activeSession?.visibleStudents || []
  );

  const [attendance, setAttendance] = useState(activeSession?.attendance || {});
  const [barcodeCode, setBarcodeCode] = useState("");
  const [lastMessage, setLastMessage] = useState("");

  const [grades] = useState(() => {
    const savedGrades = localStorage.getItem("appGrades");
    return savedGrades ? JSON.parse(savedGrades) : defaultGrades;
  });

  function getSessionDocId(id) {
    return `${currentCenterId}_${id}`;
  }

  useEffect(() => {
    async function loadData() {
      try {
        const groupsSnapshot = await getDocs(collection(db, "groups"));
        const groupsData = groupsSnapshot.docs
          .map((document) => document.data())
          .filter((group) => !group.centerId || group.centerId === currentCenterId);

        const studentsSnapshot = await getDocs(collection(db, "students"));
        const studentsData = studentsSnapshot.docs
          .map((document) => document.data())
          .filter(
            (student) => !student.centerId || student.centerId === currentCenterId
          );

        const sessionsSnapshot = await getDocs(collection(db, "sessions"));
        const sessionsData = sessionsSnapshot.docs
          .map((document) => document.data())
          .filter(
            (session) => !session.centerId || session.centerId === currentCenterId
          );

        setGroups(groupsData);
        setStudents(studentsData);
        setSessions(sessionsData);

        localStorage.setItem("groups", JSON.stringify(groupsData));
        localStorage.setItem("sessions", JSON.stringify(sessionsData));

        if (activeSession) {
          const activeGroup = groupsData.find(
            (group) =>
              String(group.id) === String(activeSession.groupId) &&
              (!group.centerId || group.centerId === currentCenterId)
          );

          if (activeGroup) {
            setOpenedGroup(activeGroup);
          }
        }
      } catch (error) {
        console.error("Error loading open session data:", error);
        alert("حصل خطأ أثناء تحميل بيانات فتح الحصة من قاعدة البيانات");
      }
    }

    loadData();
  }, [currentCenterId]);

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

  const totalGroupStudents = openedGroup ? (openedGroup.students || []).length : 0;

  const presentGroupStudents = openedGroup
    ? (openedGroup.students || []).filter(
        (student) => attendance[student.code]?.status === "حاضر"
      ).length
    : 0;

  const absentGroupStudents = totalGroupStudents - presentGroupStudents;

  function getCurrentTime() {
    const now = new Date();
    return now.toLocaleTimeString("ar-EG", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  }

  function getTodayDate() {
    return new Date().toISOString().slice(0, 10);
  }

  function getStudentOriginalGroupName(studentCode) {
    const foundGroup = groups.find(
      (group) =>
        (!group.centerId || group.centerId === currentCenterId) &&
        (group.students || []).some((student) => student.code === studentCode)
    );

    return foundGroup ? foundGroup.name : "خارج المجموعة الحالية";
  }

  function saveActiveSession(group, visibleStudents, attendanceData, sessionId) {
    const activeData = {
      centerId: currentCenterId,
      sessionId,
      date: getTodayDate(),
      grade: group.grade || selectedGrade,
      groupId: group.id,
      groupName: group.name,
      subject: group.subject,
      visibleStudents,
      attendance: attendanceData,
    };

    localStorage.setItem(activeSessionKey, JSON.stringify(activeData));
  }

  function clearCurrentSession() {
    localStorage.removeItem(activeSessionKey);
    localStorage.removeItem("activeSession");
    setCurrentSessionId(null);
    setOpenedGroup(null);
    setSessionStudents([]);
    setAttendance({});
    setBarcodeCode("");
    setLastMessage("");
    setSelectedGrade("");
    setSelectedSubject("");
    setSelectedGroupId("");
  }

  function openSession() {
    if (!selectedGrade) {
      alert("اختاري السنة الدراسية الأول");
      return;
    }

    if (!selectedSubject) {
      alert("اختاري المادة الأول");
      return;
    }

    if (!selectedGroupId) {
      alert("اختاري المجموعة الأول");
      return;
    }

    const group = groups.find(
      (group) =>
        String(group.id) === String(selectedGroupId) &&
        (!group.centerId || group.centerId === currentCenterId)
    );

    if (!group) {
      alert("المجموعة غير موجودة");
      return;
    }

    const newSessionId = String(Date.now());

    setCurrentSessionId(newSessionId);
    setOpenedGroup(group);
    setSessionStudents([]);
    setAttendance({});
    setBarcodeCode("");
    setLastMessage("");

    saveActiveSession(group, [], {}, newSessionId);
  }

  function registerAttendance(value) {
    if (!openedGroup) {
      alert("افتحي الحصة الأول");
      return;
    }

    const searchValue = String(value || "").trim();

    if (!searchValue) {
      alert("اكتبي كود الطالب أو اسم الطالب أو امسحي الباركود");
      return;
    }

    let foundStudent = (openedGroup.students || []).find(
      (student) =>
        String(student.code) === searchValue || student.name.includes(searchValue)
    );

    let studentGroupName = openedGroup.name;

    if (!foundStudent) {
      const foundInAllStudents = students.find(
        (student) =>
          student.centerId === currentCenterId &&
          (String(student.code) === searchValue ||
            student.name.includes(searchValue))
      );

      if (!foundInAllStudents) {
        setLastMessage("❌ الطالب غير موجود في تعريفات الطالب");
        setBarcodeCode("");
        return;
      }

      const confirmAdd = window.confirm(
        `الطالب ${foundInAllStudents.name} غير موجود في هذه المجموعة. هل تريدين إضافته لهذه الحصة فقط؟`
      );

      if (!confirmAdd) {
        setLastMessage("تم إلغاء إضافة الطالب للحصة");
        setBarcodeCode("");
        return;
      }

      studentGroupName = getStudentOriginalGroupName(foundInAllStudents.code);

      foundStudent = {
        centerId: currentCenterId,
        code: foundInAllStudents.code,
        name: foundInAllStudents.name,
        phone: foundInAllStudents.phone,
        parentPhone: foundInAllStudents.parentPhone,
        grade: foundInAllStudents.grade,
        sessionGroupName: studentGroupName,
      };
    } else {
      foundStudent = {
        ...foundStudent,
        centerId: currentCenterId,
        sessionGroupName: openedGroup.name,
      };
    }

    const currentTime = getCurrentTime();

    const updatedAttendance = {
      ...attendance,
      [foundStudent.code]: {
        ...attendance[foundStudent.code],
        status: "حاضر",
        time: currentTime,
      },
    };

    const alreadyShown = sessionStudents.some(
      (student) => student.code === foundStudent.code
    );

    const updatedVisibleStudents = alreadyShown
      ? sessionStudents
      : [...sessionStudents, foundStudent];

    setAttendance(updatedAttendance);
    setSessionStudents(updatedVisibleStudents);

    saveActiveSession(
      openedGroup,
      updatedVisibleStudents,
      updatedAttendance,
      currentSessionId
    );

    setLastMessage(`✅ تم تسجيل حضور ${foundStudent.name} الساعة ${currentTime}`);
    setBarcodeCode("");
  }

  function handleBarcodeKeyDown(e) {
    if (e.key === "Enter") {
      registerAttendance(barcodeCode);
    }
  }

  function changeNote(studentCode, value) {
    const updatedAttendance = {
      ...attendance,
      [studentCode]: {
        ...attendance[studentCode],
        note: value,
      },
    };

    setAttendance(updatedAttendance);

    if (openedGroup) {
      saveActiveSession(
        openedGroup,
        sessionStudents,
        updatedAttendance,
        currentSessionId
      );
    }
  }

  function deleteStudentFromSession(studentCode) {
    const confirmDelete = window.confirm("هل تريدين حذف الطالب من هذه الحصة؟");
    if (!confirmDelete) return;

    const updatedStudents = sessionStudents.filter(
      (student) => student.code !== studentCode
    );

    const updatedAttendance = { ...attendance };
    delete updatedAttendance[studentCode];

    setSessionStudents(updatedStudents);
    setAttendance(updatedAttendance);

    if (openedGroup) {
      saveActiveSession(
        openedGroup,
        updatedStudents,
        updatedAttendance,
        currentSessionId
      );
    }
  }

  function buildSessionData() {
    const sessionData = {
      centerId: currentCenterId,
      id: currentSessionId || String(Date.now()),
      date: getTodayDate(),
      grade: openedGroup.grade || selectedGrade,
      groupId: openedGroup.id,
      groupName: openedGroup.name,
      subject: openedGroup.subject,
      students: (openedGroup.students || []).map((student) => ({
        centerId: currentCenterId,
        code: student.code,
        name: student.name,
        group: openedGroup.name,
        status: attendance[student.code]?.status || "غائب",
        time: attendance[student.code]?.time || "—",
        note: attendance[student.code]?.note || "",
      })),
    };

    sessionStudents.forEach((student) => {
      const exists = sessionData.students.some(
        (item) => item.code === student.code
      );

      if (!exists) {
        sessionData.students.push({
          centerId: currentCenterId,
          code: student.code,
          name: student.name,
          group: student.sessionGroupName || "خارج المجموعة الحالية",
          status: attendance[student.code]?.status || "حاضر",
          time: attendance[student.code]?.time || "—",
          note: attendance[student.code]?.note || "",
        });
      }
    });

    return sessionData;
  }

  async function saveSession() {
    if (!openedGroup) return;

    const sessionData = buildSessionData();

    try {
      await setDoc(
        doc(db, "sessions", getSessionDocId(sessionData.id)),
        sessionData
      );

      const exists = sessions.some(
        (session) =>
          session.centerId === currentCenterId &&
          String(session.id) === String(sessionData.id)
      );

      const updatedSessions = exists
        ? sessions.map((session) =>
            session.centerId === currentCenterId &&
            String(session.id) === String(sessionData.id)
              ? sessionData
              : session
          )
        : [...sessions, sessionData];

      setSessions(updatedSessions);
      localStorage.setItem("sessions", JSON.stringify(updatedSessions));

      alert("تم حفظ الحصة بنجاح");
      clearCurrentSession();
    } catch (error) {
      console.error("Error saving session:", error);
      alert("حصل خطأ أثناء حفظ الحصة في قاعدة البيانات");
    }
  }

  async function updateSession() {
    if (!openedGroup) return;

    const sessionData = buildSessionData();

    try {
      await setDoc(
        doc(db, "sessions", getSessionDocId(sessionData.id)),
        sessionData
      );

      const exists = sessions.some(
        (session) =>
          session.centerId === currentCenterId &&
          String(session.id) === String(sessionData.id)
      );

      const updatedSessions = exists
        ? sessions.map((session) =>
            session.centerId === currentCenterId &&
            String(session.id) === String(sessionData.id)
              ? sessionData
              : session
          )
        : [...sessions, sessionData];

      setSessions(updatedSessions);
      localStorage.setItem("sessions", JSON.stringify(updatedSessions));

      saveActiveSession(openedGroup, sessionStudents, attendance, sessionData.id);

      alert("تم تعديل الحصة بنجاح");
    } catch (error) {
      console.error("Error updating session:", error);
      alert("حصل خطأ أثناء تعديل الحصة في قاعدة البيانات");
    }
  }

  async function deleteSession() {
    if (role !== "owner" && role !== "admin") {
      alert("ليس لديك صلاحية حذف الحصة");
      return;
    }

    if (!openedGroup) return;

    const confirmDelete = window.confirm("هل تريدين حذف الحصة الحالية؟");
    if (!confirmDelete) return;

    try {
      if (currentSessionId) {
        await deleteDoc(doc(db, "sessions", getSessionDocId(currentSessionId)));
      }

      const updatedSessions = sessions.filter(
        (session) =>
          !(
            session.centerId === currentCenterId &&
            String(session.id) === String(currentSessionId)
          )
      );

      setSessions(updatedSessions);
      localStorage.setItem("sessions", JSON.stringify(updatedSessions));

      alert("تم حذف الحصة");
      clearCurrentSession();
    } catch (error) {
      console.error("Error deleting session:", error);
      alert("حصل خطأ أثناء حذف الحصة من قاعدة البيانات");
    }
  }

  function getMonthAbsences(studentCode) {
    if (!openedGroup) return "0";

    const currentMonth = new Date().toISOString().slice(0, 7);
    const absenceDates = [];

    sessions.forEach((session) => {
      if (session.centerId !== currentCenterId) return;
      if (!session.date || !session.date.startsWith(currentMonth)) return;
      if (String(session.groupId) !== String(openedGroup.id)) return;

      const found = session.students?.find(
        (student) => student.code === studentCode
      );

      if (found && found.status === "غائب") {
        absenceDates.push(session.date);
      }
    });

    return absenceDates.length === 0 ? "0" : absenceDates.join(" / ");
  }

  function getLastAttendance(studentCode) {
    if (!openedGroup) return "—";

    const groupSessions = sessions.filter(
      (session) =>
        session.centerId === currentCenterId &&
        String(session.groupId) === String(openedGroup.id)
    );

    for (let i = groupSessions.length - 1; i >= 0; i--) {
      const found = groupSessions[i].students?.find(
        (student) => student.code === studentCode
      );

      if (found) {
        return found.status === "حاضر" ? "✅" : "❌";
      }
    }

    return "—";
  }

  return (
    <div className="student-page open-session-page">
      <aside className="sidebar">
        <h2>🎓 إدارة السنتر</h2>

        <div className="menu-item" onClick={() => setCurrentPage("students")}>
          👨‍🎓 تعريفات الطالب
        </div>

        <div className="menu-item" onClick={() => setCurrentPage("groups")}>
          📚 المجموعات
        </div>

        <div className="menu-item active">📝 فتح الحصة</div>

        <div className="menu-item" onClick={() => setCurrentPage("exams")}>
          📋 الامتحانات
        </div>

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
            <h1>فتح الحصة</h1>
            <p>اختاري السنة والمادة والمجموعة وافتحي الحصة</p>
          </div>

          <button className="main-btn" onClick={openSession}>
            + فتح حصة
          </button>
        </div>

        <section className="form-card">
          <h2>📝 فتح حصة جديدة</h2>

          <div className="form-grid">
            <div className="field">
              <label>السنة الدراسية</label>
              <select
                value={selectedGrade}
                onChange={(e) => {
                  setSelectedGrade(e.target.value);
                  setSelectedSubject("");
                  setSelectedGroupId("");
                  setOpenedGroup(null);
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
                  setOpenedGroup(null);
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
                  setOpenedGroup(null);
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
          </div>

          <div className="actions">
            <button onClick={openSession}>فتح الحصة</button>
          </div>
        </section>

        {openedGroup && (
          <>
            <section className="session-info-card">
              <h2>
                المجموعة: {openedGroup.name} - {openedGroup.subject}
              </h2>

              <div className="session-stats">
                <div className="stat-box">
                  <span>عدد طلاب المجموعة</span>
                  <strong>{totalGroupStudents}</strong>
                </div>

                <div className="stat-box">
                  <span>حضر من المجموعة</span>
                  <strong>{presentGroupStudents}</strong>
                </div>

                <div className="stat-box">
                  <span>غاب من المجموعة</span>
                  <strong>{absentGroupStudents}</strong>
                </div>
              </div>
            </section>

            <section className="session-search-card">
              <input
                autoFocus
                placeholder="اكتب الكود أو اسم الطالب أو امسح الباركود"
                value={barcodeCode}
                onChange={(e) => setBarcodeCode(e.target.value)}
                onKeyDown={handleBarcodeKeyDown}
              />

              <button onClick={() => registerAttendance(barcodeCode)}>
                تسجيل حضور
              </button>
            </section>

            {lastMessage && <div className="session-message">{lastMessage}</div>}

            <section className="table-card">
              <h2>
                طلاب الحصة: {openedGroup.name} - {openedGroup.subject}
              </h2>

              <table>
                <thead>
                  <tr>
                    <th>اسم الطالب</th>
                    <th>كود الطالب</th>
                    <th>المجموعة</th>
                    <th>وقت حضور الطالب</th>
                    <th>ملاحظات الطالب</th>
                    <th>إضافة ملاحظة</th>
                    <th>غياب الطالب خلال الشهر</th>
                    <th>حضور آخر حصة</th>
                    <th>حذف الطالب</th>
                  </tr>
                </thead>

                <tbody>
                  {sessionStudents.length === 0 ? (
                    <tr>
                      <td colSpan="9">لم يتم تسجيل أي طالب في هذه الحصة بعد</td>
                    </tr>
                  ) : (
                    sessionStudents.map((student) => (
                      <tr key={student.code}>
                        <td>{student.name}</td>
                        <td>{student.code}</td>
                        <td>{student.sessionGroupName || openedGroup.name}</td>
                        <td>{attendance[student.code]?.time || "—"}</td>
                        <td>{attendance[student.code]?.note || "—"}</td>

                        <td>
                          <input
                            placeholder="اكتبي ملاحظة"
                            value={attendance[student.code]?.note || ""}
                            onChange={(e) =>
                              changeNote(student.code, e.target.value)
                            }
                          />
                        </td>

                        <td>{getMonthAbsences(student.code)}</td>
                        <td>{getLastAttendance(student.code)}</td>

                        <td>
                          <button
                            className="delete"
                            onClick={() =>
                              deleteStudentFromSession(student.code)
                            }
                          >
                            حذف
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>

              <div className="actions">
                <button onClick={saveSession}>حفظ الحصة</button>
                <button onClick={updateSession}>تعديل الحصة</button>

                {role === "admin" && (
                  <button className="delete" onClick={deleteSession}>
                    حذف الحصة
                  </button>
                )}
              </div>
            </section>
          </>
        )}
      </main>
    </div>
  );
}

export default OpenSession;