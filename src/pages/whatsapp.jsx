import { useEffect, useState } from "react";
import { collection, getDocs, setDoc, doc } from "firebase/firestore";
import { db } from "../firebase";
import "./whatsapp.css";

const defaultGrades = [
  "الصف الأول الثانوي",
  "الصف الثاني الثانوي",
  "الصف الثالث الثانوي",
];

function cleanPhone(phone) {
  return String(phone || "").replace(/\D/g, "");
}

function formatEgyptPhone(phone) {
  const cleaned = cleanPhone(phone);
  if (!cleaned) return "";
  if (cleaned.startsWith("20")) return cleaned;
  if (cleaned.startsWith("0")) return `2${cleaned}`;
  return `20${cleaned}`;
}

function openWhatsApp(phone, message) {
  const number = formatEgyptPhone(phone);
  if (!number) {
    alert("لا يوجد رقم صحيح");
    return false;
  }

  window.open(
    `https://wa.me/${number}?text=${encodeURIComponent(message)}`,
    "_blank"
  );

  return true;
}

const defaultSettings = {
  attendance:
    "السلام عليكم، تم تسجيل حضور الطالب {اسم_الطالب} في حصة {المادة}.",
  absence:
    "السلام عليكم، نحيط سيادتكم علمًا بغياب الطالب {اسم_الطالب} عن حصة {المادة}.",
  degrees:
    "السلام عليكم، حصل الطالب {اسم_الطالب} على درجة {الدرجة} من {الدرجة_النهائية} في امتحان {اسم_الامتحان}.",
};

function WhatsAppPage({ setCurrentPage, centerId }) {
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

  const [activeTab, setActiveTab] = useState("send");

  const [students, setStudents] = useState([]);
  const [groups, setGroups] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [grades, setGrades] = useState(defaultGrades);
  const [logs, setLogs] = useState([]);
  const [settings, setSettings] = useState(defaultSettings);

  const [message, setMessage] = useState("");
  const [selectedTemplate, setSelectedTemplate] = useState("");
  const [targetType, setTargetType] = useState("all");

  const [selectedGrade, setSelectedGrade] = useState("");
  const [selectedSubject, setSelectedSubject] = useState("");
  const [selectedGroupId, setSelectedGroupId] = useState("");
  const [selectedSessionId, setSelectedSessionId] = useState("");
  const [attendanceStatus, setAttendanceStatus] = useState("");

  const [sendToStudent, setSendToStudent] = useState(false);
  const [sendToParent, setSendToParent] = useState(true);

  const [preparedStudents, setPreparedStudents] = useState([]);

  function getWhatsappSettingsKey() {
    return `whatsappSettings_${currentCenterId}`;
  }

  function getLogDocId(id) {
    return `${currentCenterId}_${id}`;
  }

  useEffect(() => {
    async function loadData() {
      try {
        const studentsSnapshot = await getDocs(collection(db, "students"));
        const studentsData = studentsSnapshot.docs
          .map((document) => document.data())
          .filter(
            (student) => !student.centerId || student.centerId === currentCenterId
          );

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

        const logsSnapshot = await getDocs(collection(db, "whatsappLogs"));
        const logsData = logsSnapshot.docs
          .map((document) => document.data())
          .filter((log) => !log.centerId || log.centerId === currentCenterId);

        const savedGrades = localStorage.getItem("appGrades");
        const gradesData = savedGrades ? JSON.parse(savedGrades) : defaultGrades;

        const savedSettings = localStorage.getItem(getWhatsappSettingsKey());
        const localSettings = savedSettings
          ? JSON.parse(savedSettings)
          : defaultSettings;

        setStudents(studentsData);
        setGroups(groupsData);
        setSessions(sessionsData);
        setLogs(logsData);
        setGrades(gradesData);
        setSettings(localSettings);

        localStorage.setItem("students", JSON.stringify(studentsData));
        localStorage.setItem("groups", JSON.stringify(groupsData));
        localStorage.setItem("sessions", JSON.stringify(sessionsData));
        localStorage.setItem("whatsappLogs", JSON.stringify(logsData));
      } catch (error) {
        console.error("Error loading WhatsApp data:", error);
        alert("حصل خطأ أثناء تحميل بيانات الواتساب من قاعدة البيانات");
      }
    }

    loadData();
  }, [currentCenterId]);

  const subjects = [
    ...new Set(
      groups
        .filter((group) => !group.centerId || group.centerId === currentCenterId)
        .map((group) => group.subject)
        .filter(Boolean)
    ),
  ];

  const filteredGroups = groups.filter(
    (group) =>
      (!group.centerId || group.centerId === currentCenterId) &&
      (selectedSubject ? group.subject === selectedSubject : true)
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

  function chooseTemplate(value) {
    setSelectedTemplate(value);

    if (value === "attendance") setMessage(settings.attendance || "");
    if (value === "absence") setMessage(settings.absence || "");
    if (value === "degrees") setMessage(settings.degrees || "");
    if (value === "") setMessage("");

    setPreparedStudents([]);
  }

  function getStudentFullInfo(student) {
    const originalStudent = students.find(
      (item) =>
        String(item.code) === String(student.code) &&
        (!item.centerId || item.centerId === currentCenterId)
    );

    return {
      ...student,
      centerId: currentCenterId,
      phone: student.phone || originalStudent?.phone || "",
      parentPhone: student.parentPhone || originalStudent?.parentPhone || "",
      grade: student.grade || originalStudent?.grade || "",
    };
  }

  function getTargetStudents() {
    if (targetType === "all") {
      return students.filter(
        (student) => !student.centerId || student.centerId === currentCenterId
      );
    }

    if (targetType === "grade") {
      return students.filter(
        (student) =>
          (!student.centerId || student.centerId === currentCenterId) &&
          student.grade === selectedGrade
      );
    }

    if (targetType === "group") {
      if (!selectedSession || !attendanceStatus) return [];

      return (selectedSession.students || [])
        .filter(
          (student) =>
            (!student.centerId || student.centerId === currentCenterId) &&
            student.status === attendanceStatus
        )
        .map((student) => getStudentFullInfo(student));
    }

    return [];
  }

  const targetStudents = getTargetStudents();

  const recipientsCount =
    targetStudents.length * Number(sendToStudent) +
    targetStudents.length * Number(sendToParent);

  function buildStudentMessage(student) {
    return message
      .replaceAll("{اسم_الطالب}", student.name || "الطالب")
      .replaceAll("{كود_الطالب}", student.code || "")
      .replaceAll("{المادة}", selectedSubject || selectedSession?.subject || "")
      .replaceAll("{المجموعة}", selectedGroup?.name || "")
      .replaceAll("{تاريخ_الحصة}", selectedSession?.date || "")
      .replaceAll("{الحالة}", attendanceStatus || "");
  }

  function resetGroupChoices() {
    setSelectedSubject("");
    setSelectedGroupId("");
    setSelectedSessionId("");
    setAttendanceStatus("");
    setPreparedStudents([]);
  }

  async function prepareMessages() {
    if (!message.trim()) {
      alert("اكتبي الرسالة أو اختاري قالب رسالة");
      return;
    }

    if (!sendToStudent && !sendToParent) {
      alert("اختاري الإرسال للطالب أو ولي الأمر");
      return;
    }

    if (targetType === "grade" && !selectedGrade) {
      alert("اختاري السنة الدراسية");
      return;
    }

    if (targetType === "group") {
      if (!selectedSubject) {
        alert("اختاري المادة");
        return;
      }

      if (!selectedGroupId) {
        alert("اختاري المجموعة");
        return;
      }

      if (!selectedSessionId) {
        alert("اختاري تاريخ الحصة");
        return;
      }

      if (!attendanceStatus) {
        alert("اختاري طلاب الحضور أو الغياب");
        return;
      }
    }

    if (targetStudents.length === 0) {
      alert("لا يوجد طلاب لعرضهم");
      return;
    }

    const prepared = targetStudents.map((student) => ({
      ...student,
      centerId: currentCenterId,
      finalMessage: buildStudentMessage(student),
    }));

    setPreparedStudents(prepared);

    const logId = String(Date.now());

    const newLog = {
      centerId: currentCenterId,
      id: logId,
      date: new Date().toLocaleString("ar-EG"),
      message,
      total: recipientsCount,
      success: 0,
      failed: 0,
      sender:
        targetType === "all"
          ? "كل الطلاب"
          : targetType === "grade"
          ? selectedGrade
          : `${selectedGroup?.name || "مجموعة"} - ${attendanceStatus} - ${
              selectedSession?.date || ""
            }`,
      details: prepared.map((student) => ({
        centerId: currentCenterId,
        studentName: student.name,
        code: student.code,
        receiver:
          sendToStudent && sendToParent
            ? "الطالب وولي الأمر"
            : sendToStudent
            ? "الطالب"
            : "ولي الأمر",
        phone: `${student.phone || "—"} / ${student.parentPhone || "—"}`,
        status: "تم التجهيز",
      })),
    };

    try {
      await setDoc(doc(db, "whatsappLogs", getLogDocId(logId)), newLog);

      const updatedLogs = [newLog, ...logs];
      setLogs(updatedLogs);
      localStorage.setItem("whatsappLogs", JSON.stringify(updatedLogs));
    } catch (error) {
      console.error("Error saving WhatsApp log:", error);
      alert("حصل خطأ أثناء حفظ سجل الواتساب");
    }
  }

  async function saveSettings() {
    try {
      const settingsToSave = {
        ...settings,
        centerId: currentCenterId,
      };

      localStorage.setItem(
        getWhatsappSettingsKey(),
        JSON.stringify(settingsToSave)
      );

      await setDoc(doc(db, "definitions", `whatsappSettings_${currentCenterId}`), {
        items: settingsToSave,
      });

      alert("تم حفظ إعدادات الرسائل");
    } catch (error) {
      console.error("Error saving WhatsApp settings:", error);
      alert("حصل خطأ أثناء حفظ إعدادات الواتساب");
    }
  }

  function editSettings() {
    alert("عدلي الرسائل في الخانات واضغطي حفظ الإعدادات");
  }

  async function deleteSettings() {
    const confirmDelete = window.confirm("هل تريدين حذف قوالب الرسائل؟");
    if (!confirmDelete) return;

    const emptySettings = {
      centerId: currentCenterId,
      attendance: "",
      absence: "",
      degrees: "",
    };

    try {
      setSettings(emptySettings);
      localStorage.setItem(getWhatsappSettingsKey(), JSON.stringify(emptySettings));

      await setDoc(doc(db, "definitions", `whatsappSettings_${currentCenterId}`), {
        items: emptySettings,
      });

      alert("تم حذف قوالب الرسائل");
    } catch (error) {
      console.error("Error deleting WhatsApp settings:", error);
      alert("حصل خطأ أثناء حذف إعدادات الواتساب");
    }
  }

  function resendLog(log) {
    setMessage(log.message);
    setActiveTab("send");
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

        <div className="menu-item" onClick={() => setCurrentPage("attendance")}>
          ✅ الحضور والغياب
        </div>

        <div
          className="menu-item"
          onClick={() => setCurrentPage("generalDefinitions")}
        >
          🧩 تعريفات عامة
        </div>

        <div className="menu-item active">📱 واتساب</div>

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
            <h1>📱 واتساب</h1>
            <p>إرسال الرسائل وإدارة قوالب الواتساب</p>
          </div>
        </div>

        <div className="attendance-tabs">
          <button
            className={
              activeTab === "send" ? "attendance-tab active" : "attendance-tab"
            }
            onClick={() => setActiveTab("send")}
          >
            إرسال واتساب
          </button>

          <button
            className={
              activeTab === "logs" ? "attendance-tab active" : "attendance-tab"
            }
            onClick={() => setActiveTab("logs")}
          >
            سجل الرسائل
          </button>

          <button
            className={
              activeTab === "settings"
                ? "attendance-tab active"
                : "attendance-tab"
            }
            onClick={() => setActiveTab("settings")}
          >
            إعدادات الرسائل
          </button>
        </div>

        {activeTab === "send" && (
          <>
            <section className="form-card whatsapp-card">
              <h2>إرسال واتساب</h2>

              <div className="field">
                <label>اختيار قالب جاهز</label>
                <select
                  value={selectedTemplate}
                  onChange={(e) => chooseTemplate(e.target.value)}
                >
                  <option value="">اكتبي رسالة يدويًا</option>
                  <option value="attendance">رسالة الحضور</option>
                  <option value="absence">رسالة الغياب</option>
                  <option value="degrees">رسالة الدرجات</option>
                </select>
              </div>

              <div className="field">
                <label>نص الرسالة</label>
                <textarea
                  rows="8"
                  placeholder="اكتبي الرسالة هنا..."
                  value={message}
                  onChange={(e) => {
                    setMessage(e.target.value);
                    setPreparedStudents([]);
                  }}
                />
              </div>

              <div className="whatsapp-options">
                <h3>المستلمين</h3>

                <label>
                  <input
                    type="checkbox"
                    checked={targetType === "all"}
                    onChange={() => {
                      setTargetType("all");
                      setPreparedStudents([]);
                    }}
                  />
                  كل الطلاب
                </label>

                <br />
                <br />

                <label>
                  <input
                    type="checkbox"
                    checked={targetType === "grade"}
                    onChange={() => {
                      setTargetType("grade");
                      setPreparedStudents([]);
                    }}
                  />
                  طلاب سنة دراسية
                </label>

                {targetType === "grade" && (
                  <div className="field">
                    <select
                      value={selectedGrade}
                      onChange={(e) => {
                        setSelectedGrade(e.target.value);
                        setPreparedStudents([]);
                      }}
                    >
                      <option value="">--- اختاري السنة الدراسية ---</option>
                      {grades.map((grade) => (
                        <option key={grade} value={grade}>
                          {grade}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <br />

                <label>
                  <input
                    type="checkbox"
                    checked={targetType === "group"}
                    onChange={() => {
                      setTargetType("group");
                      resetGroupChoices();
                    }}
                  />
                  طلاب مجموعة
                </label>

                {targetType === "group" && (
                  <>
                    <div className="field">
                      <label>المادة</label>
                      <select
                        value={selectedSubject}
                        onChange={(e) => {
                          setSelectedSubject(e.target.value);
                          setSelectedGroupId("");
                          setSelectedSessionId("");
                          setAttendanceStatus("");
                          setPreparedStudents([]);
                        }}
                      >
                        <option value="">--- اختاري المادة ---</option>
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
                          setAttendanceStatus("");
                          setPreparedStudents([]);
                        }}
                      >
                        <option value="">--- اختاري المجموعة ---</option>
                        {filteredGroups.map((group) => (
                          <option key={group.id} value={group.id}>
                            {group.name} - {group.subject} - {group.teacher}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="field">
                      <label>التاريخ</label>
                      <select
                        value={selectedSessionId}
                        onChange={(e) => {
                          setSelectedSessionId(e.target.value);
                          setAttendanceStatus("");
                          setPreparedStudents([]);
                        }}
                      >
                        <option value="">--- اختاري تاريخ الحصة ---</option>
                        {filteredSessions.map((session) => (
                          <option key={session.id} value={session.id}>
                            {session.date}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="field">
                      <label>اختاري الطلاب</label>
                      <select
                        value={attendanceStatus}
                        onChange={(e) => {
                          setAttendanceStatus(e.target.value);
                          setPreparedStudents([]);
                        }}
                      >
                        <option value="">--- اختاري نوع الطلاب ---</option>
                        <option value="حاضر">طلاب الحضور</option>
                        <option value="غائب">طلاب الغياب</option>
                      </select>
                    </div>
                  </>
                )}

                <hr />

                <h3>نوع الإرسال</h3>

                <label>
                  <input
                    type="checkbox"
                    checked={sendToStudent}
                    onChange={(e) => {
                      setSendToStudent(e.target.checked);
                      setPreparedStudents([]);
                    }}
                  />
                  الطالب
                </label>

                <br />
                <br />

                <label>
                  <input
                    type="checkbox"
                    checked={sendToParent}
                    onChange={(e) => {
                      setSendToParent(e.target.checked);
                      setPreparedStudents([]);
                    }}
                  />
                  ولي الأمر
                </label>

                <p className="monthly-summary">
                  عدد المستلمين: {recipientsCount}
                </p>
              </div>

              <div className="actions">
                <button onClick={prepareMessages}>🚀 عرض الطلاب</button>
              </div>
            </section>

            {preparedStudents.length > 0 && (
              <section className="table-card whatsapp-table-card">
                <h2>قائمة الطلاب الجاهزة للإرسال</h2>

                <table>
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>كود الطالب</th>
                      <th>اسم الطالب</th>
                      {sendToStudent && <th>رقم الطالب</th>}
                      {sendToStudent && <th>واتساب الطالب</th>}
                      {sendToParent && <th>رقم ولي الأمر</th>}
                      {sendToParent && <th>واتساب ولي الأمر</th>}
                    </tr>
                  </thead>

                  <tbody>
                    {preparedStudents.map((student, index) => (
                      <tr key={`${currentCenterId}-${student.code}`}>
                        <td>{index + 1}</td>
                        <td>{student.code}</td>
                        <td>{student.name}</td>

                        {sendToStudent && <td>{student.phone || "—"}</td>}
                        {sendToStudent && (
                          <td>
                            <button
                              className="whatsapp-btn"
                              onClick={() =>
                                openWhatsApp(student.phone, student.finalMessage)
                              }
                            >
                              واتساب
                            </button>
                          </td>
                        )}

                        {sendToParent && <td>{student.parentPhone || "—"}</td>}
                        {sendToParent && (
                          <td>
                            <button
                              className="whatsapp-btn"
                              onClick={() =>
                                openWhatsApp(
                                  student.parentPhone,
                                  student.finalMessage
                                )
                              }
                            >
                              واتساب
                            </button>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>
            )}
          </>
        )}

        {activeTab === "logs" && (
          <section className="table-card">
            <h2>سجل الرسائل</h2>

            <table>
              <thead>
                <tr>
                  <th>التاريخ</th>
                  <th>الرسالة</th>
                  <th>إجمالي الرسائل</th>
                  <th>المرسل</th>
                  <th>إعادة الإرسال</th>
                </tr>
              </thead>

              <tbody>
                {logs.length === 0 ? (
                  <tr>
                    <td colSpan="5">لا توجد رسائل حتى الآن</td>
                  </tr>
                ) : (
                  logs.map((log) => (
                    <tr key={`${currentCenterId}-${log.id}`}>
                      <td>{log.date}</td>
                      <td>{String(log.message || "").slice(0, 40)}...</td>
                      <td>{log.total}</td>
                      <td>{log.sender}</td>
                      <td>
                        <button onClick={() => resendLog(log)}>إعادة</button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </section>
        )}

        {activeTab === "settings" && (
          <section className="form-card whatsapp-card whatsapp-settings">
            <h2>إعدادات الرسائل</h2>

            <p className="monthly-summary">
              تقدري تستخدمي: {"{اسم_الطالب}"} - {"{المادة}"} -{" "}
              {"{المجموعة}"} - {"{تاريخ_الحصة}"} - {"{الحالة}"}
            </p>

            <div className="field">
              <label>رسالة الحضور</label>
              <textarea
                rows="4"
                value={settings.attendance}
                onChange={(e) =>
                  setSettings({ ...settings, attendance: e.target.value })
                }
              />
            </div>

            <div className="field">
              <label>رسالة الغياب</label>
              <textarea
                rows="4"
                value={settings.absence}
                onChange={(e) =>
                  setSettings({ ...settings, absence: e.target.value })
                }
              />
            </div>

            <div className="field">
              <label>رسالة الدرجات</label>
              <textarea
                rows="4"
                value={settings.degrees}
                onChange={(e) =>
                  setSettings({ ...settings, degrees: e.target.value })
                }
              />
            </div>

            <div className="actions">
              <button onClick={saveSettings}>💾 حفظ الإعدادات</button>
              <button onClick={editSettings}>✏️ تعديل</button>
              <button className="delete" onClick={deleteSettings}>
                🗑 حذف
              </button>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}

export default WhatsAppPage;