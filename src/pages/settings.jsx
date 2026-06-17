import { useEffect, useState } from "react";
import {
  collection,
  getDocs,
  setDoc,
  doc,
  deleteDoc,
} from "firebase/firestore";
import { db } from "../firebase";
import "./settings.css";

function Settings({ setCurrentPage, setLoggedIn, centerId, logout: appLogout }) {
  const currentCenterId = centerId || localStorage.getItem("centerId") || "center1";

  const emptyCenterData = {
    centerId: currentCenterId,
    name: "",
    logo: "",
    phone1: "",
    phone2: "",
    whatsapp: "",
    address: "",
  };

  const [centerData, setCenterData] = useState(emptyCenterData);
  const [showMonths, setShowMonths] = useState(false);
  const [showAbsenceReport, setShowAbsenceReport] = useState(false);

  const [students, setStudents] = useState([]);
  const [groups, setGroups] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [exams, setExams] = useState([]);
  const [deletedStudents, setDeletedStudents] = useState([]);

  function getStudentDocId(code) {
    return `${currentCenterId}_${code}`;
  }

  function getGroupDocId(id) {
    return `${currentCenterId}_${id}`;
  }

  function getSessionDocId(id) {
    return `${currentCenterId}_${id}`;
  }

  function getExamDocId(id) {
    return `${currentCenterId}_${id}`;
  }

  useEffect(() => {
    async function loadSettingsData() {
      try {
        const studentsData = (await getDocs(collection(db, "students"))).docs
          .map((d) => d.data())
          .filter((x) => !x.centerId || x.centerId === currentCenterId);

        const groupsData = (await getDocs(collection(db, "groups"))).docs
          .map((d) => d.data())
          .filter((x) => !x.centerId || x.centerId === currentCenterId);

        const sessionsData = (await getDocs(collection(db, "sessions"))).docs
          .map((d) => d.data())
          .filter((x) => !x.centerId || x.centerId === currentCenterId);

        const examsData = (await getDocs(collection(db, "exams"))).docs
          .map((d) => d.data())
          .filter((x) => !x.centerId || x.centerId === currentCenterId);

        const deletedData = (await getDocs(collection(db, "deletedStudents"))).docs
          .map((d) => d.data())
          .filter((x) => !x.centerId || x.centerId === currentCenterId);

        const centerDataSnapshot = await getDocs(collection(db, "centerData"));
        const centerDataDoc = centerDataSnapshot.docs
          .map((d) => d.data())
          .find((x) => !x.centerId || x.centerId === currentCenterId);

        setStudents(studentsData);
        setGroups(groupsData);
        setSessions(sessionsData);
        setExams(examsData);
        setDeletedStudents(deletedData);
        setCenterData(centerDataDoc || emptyCenterData);

        localStorage.setItem("students", JSON.stringify(studentsData));
        localStorage.setItem("groups", JSON.stringify(groupsData));
        localStorage.setItem("sessions", JSON.stringify(sessionsData));
        localStorage.setItem("exams", JSON.stringify(examsData));
        localStorage.setItem("deletedStudents", JSON.stringify(deletedData));
        localStorage.setItem(
          `centerData_${currentCenterId}`,
          JSON.stringify(centerDataDoc || emptyCenterData)
        );
      } catch (error) {
        console.error("Error loading settings data:", error);
        alert("حصل خطأ أثناء تحميل بيانات الإعدادات من قاعدة البيانات");
      }
    }

    loadSettingsData();
  }, [currentCenterId]);

  const grades = [...new Set(students.map((student) => student.grade).filter(Boolean))];

  const months = [
    ...new Set(sessions.map((session) => session.date?.slice(0, 7)).filter(Boolean)),
  ];

  async function saveCenterData() {
    try {
      const dataToSave = { ...centerData, centerId: currentCenterId };
      await setDoc(doc(db, "centerData", currentCenterId), dataToSave);
      localStorage.setItem(`centerData_${currentCenterId}`, JSON.stringify(dataToSave));
      setCenterData(dataToSave);
      alert("تم حفظ بيانات السنتر بنجاح");
    } catch (error) {
      console.error("Error saving center data:", error);
      alert("حصل خطأ أثناء حفظ بيانات السنتر");
    }
  }

  function editCenterData() {
    alert("عدلي البيانات في الخانات ثم اضغطي حفظ بيانات السنتر");
  }

  async function deleteCenterData() {
    const confirmDelete = window.confirm("هل تريدين حذف بيانات السنتر؟");
    if (!confirmDelete) return;

    try {
      await deleteDoc(doc(db, "centerData", currentCenterId));
      localStorage.removeItem(`centerData_${currentCenterId}`);
      setCenterData(emptyCenterData);
      alert("تم حذف بيانات السنتر");
    } catch (error) {
      console.error("Error deleting center data:", error);
      alert("حصل خطأ أثناء حذف بيانات السنتر");
    }
  }

  function backupData() {
    const backup = {
      centerId: currentCenterId,
      students,
      groups,
      sessions,
      exams,
      deletedStudents,
      appSubjects: localStorage.getItem("appSubjects"),
      appGrades: localStorage.getItem("appGrades"),
      centerData,
      whatsappLogs: localStorage.getItem("whatsappLogs"),
      whatsappSettings: localStorage.getItem(`whatsappSettings_${currentCenterId}`),
      backupDate: new Date().toLocaleString("ar-EG"),
    };

    const blob = new Blob([JSON.stringify(backup, null, 2)], {
      type: "application/json",
    });

    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `center-backup-${currentCenterId}.json`;
    link.click();
  }

  function restoreData(e) {
    alert("استعادة النسخة من ملف هنظبطها في مرحلة النسخة الاحترافية بعد ما نخلص الربط الكامل");
    e.target.value = "";
  }

  function getMonthDetails(month) {
    const monthSessions = sessions.filter((session) =>
      session.date?.startsWith(month)
    );

    const monthExams = exams.filter((exam) => exam.examDate?.startsWith(month));

    let presentCount = 0;
    let absenceCount = 0;

    monthSessions.forEach((session) => {
      (session.students || []).forEach((student) => {
        if (student.status === "حاضر") presentCount++;
        if (student.status === "غائب") absenceCount++;
      });
    });

    return {
      sessionsCount: monthSessions.length,
      examsCount: monthExams.length,
      presentCount,
      absenceCount,
    };
  }

  async function deleteMonth() {
    const month = window.prompt("اكتبي الشهر المراد حذفه بالشكل ده: 2026-06");
    if (!month) return;

    const confirmDelete = window.confirm(`هل تريدين حذف بيانات شهر ${month}؟`);
    if (!confirmDelete) return;

    try {
      const sessionsToDelete = sessions.filter((session) =>
        session.date?.startsWith(month)
      );

      const examsToDelete = exams.filter((exam) =>
        exam.examDate?.startsWith(month)
      );

      for (const session of sessionsToDelete) {
        await deleteDoc(doc(db, "sessions", getSessionDocId(session.id)));
      }

      for (const exam of examsToDelete) {
        await deleteDoc(doc(db, "exams", getExamDocId(exam.id)));
      }

      const updatedSessions = sessions.filter(
        (session) => !session.date?.startsWith(month)
      );

      const updatedExams = exams.filter(
        (exam) => !exam.examDate?.startsWith(month)
      );

      setSessions(updatedSessions);
      setExams(updatedExams);

      localStorage.setItem("sessions", JSON.stringify(updatedSessions));
      localStorage.setItem("exams", JSON.stringify(updatedExams));

      alert("تم حذف الشهر من الحصص والامتحانات");
    } catch (error) {
      console.error("Error deleting month:", error);
      alert("حصل خطأ أثناء حذف بيانات الشهر");
    }
  }

  function getAbsentStudentsReport() {
    const report = [];

    students.forEach((student) => {
      let absentCount = 0;

      sessions.forEach((session) => {
        const found = session.students?.find(
          (item) => String(item.code) === String(student.code)
        );

        if (found && found.status === "غائب") absentCount++;
      });

      if (absentCount > 0) {
        report.push({
          ...student,
          absentCount,
        });
      }
    });

    return report;
  }

  async function deleteAbsentStudents() {
    const minAbsences = Number(
      window.prompt("احذفي الطلاب اللي غيابهم كام مرة أو أكثر؟", "3")
    );

    if (!minAbsences) return;

    const confirmDelete = window.confirm(
      `هل تريدين حذف الطلاب اللي غيابهم ${minAbsences} مرات أو أكثر؟`
    );

    if (!confirmDelete) return;

    const absentStudents = getAbsentStudentsReport().filter(
      (student) => student.absentCount >= minAbsences
    );

    if (absentStudents.length === 0) {
      alert("لا يوجد طلاب ينطبق عليهم الشرط");
      return;
    }

    try {
      const deletedNow = absentStudents.map((student) => ({
        ...student,
        centerId: currentCenterId,
        deletedAt: new Date().toLocaleString("ar-EG"),
        deleteReason: `غياب ${student.absentCount} مرات`,
      }));

      const remainingStudents = students.filter(
        (student) =>
          !absentStudents.some(
            (deleted) => String(deleted.code) === String(student.code)
          )
      );

      const updatedGroups = groups.map((group) => ({
        ...group,
        centerId: currentCenterId,
        students: (group.students || []).filter(
          (student) =>
            !absentStudents.some(
              (deleted) => String(deleted.code) === String(student.code)
            )
        ),
      }));

      for (const student of absentStudents) {
        await deleteDoc(doc(db, "students", getStudentDocId(student.code)));
      }

      for (const group of updatedGroups) {
        await setDoc(doc(db, "groups", getGroupDocId(group.id)), group);
      }

      for (const student of deletedNow) {
        await setDoc(
          doc(db, "deletedStudents", getStudentDocId(student.code)),
          student
        );
      }

      setStudents(remainingStudents);
      setGroups(updatedGroups);
      setDeletedStudents([...deletedStudents, ...deletedNow]);

      localStorage.setItem("students", JSON.stringify(remainingStudents));
      localStorage.setItem("groups", JSON.stringify(updatedGroups));
      localStorage.setItem(
        "deletedStudents",
        JSON.stringify([...deletedStudents, ...deletedNow])
      );

      alert("تم حذف طلاب الغياب ونقلهم للطلاب المحذوفين");
    } catch (error) {
      console.error("Error deleting absent students:", error);
      alert("حصل خطأ أثناء حذف طلاب الغياب");
    }
  }

  async function deleteGroup() {
    const groupName = window.prompt("اكتبي اسم المجموعة المراد حذفها");
    if (!groupName) return;

    const foundGroup = groups.find((group) => group.name === groupName);

    if (!foundGroup) {
      alert("المجموعة غير موجودة");
      return;
    }

    const confirmDelete = window.confirm(`هل تريدين حذف مجموعة ${groupName}؟`);
    if (!confirmDelete) return;

    try {
      await deleteDoc(doc(db, "groups", getGroupDocId(foundGroup.id)));

      const updatedGroups = groups.filter((group) => group.name !== groupName);

      setGroups(updatedGroups);
      localStorage.setItem("groups", JSON.stringify(updatedGroups));

      alert("تم حذف المجموعة");
    } catch (error) {
      console.error("Error deleting group:", error);
      alert("حصل خطأ أثناء حذف المجموعة");
    }
  }

  async function deleteGradeStudents() {
    const grade = window.prompt(
      `اكتبي السنة الدراسية المراد حذف طلابها:\n${grades.join("\n")}`
    );

    if (!grade) return;

    const confirmDelete = window.confirm(`هل تريدين حذف كل طلاب ${grade}؟`);
    if (!confirmDelete) return;

    const studentsToDelete = students.filter((student) => student.grade === grade);

    if (studentsToDelete.length === 0) {
      alert("لا يوجد طلاب في هذه السنة الدراسية");
      return;
    }

    try {
      const deletedNow = studentsToDelete.map((student) => ({
        ...student,
        centerId: currentCenterId,
        deletedAt: new Date().toLocaleString("ar-EG"),
        deleteReason: `حذف طلاب سنة دراسية: ${grade}`,
      }));

      const remainingStudents = students.filter(
        (student) => student.grade !== grade
      );

      const updatedGroups = groups.map((group) => ({
        ...group,
        centerId: currentCenterId,
        students: (group.students || []).filter(
          (student) => student.grade !== grade
        ),
      }));

      for (const student of studentsToDelete) {
        await deleteDoc(doc(db, "students", getStudentDocId(student.code)));
      }

      for (const group of updatedGroups) {
        await setDoc(doc(db, "groups", getGroupDocId(group.id)), group);
      }

      for (const student of deletedNow) {
        await setDoc(
          doc(db, "deletedStudents", getStudentDocId(student.code)),
          student
        );
      }

      setStudents(remainingStudents);
      setGroups(updatedGroups);
      setDeletedStudents([...deletedStudents, ...deletedNow]);

      localStorage.setItem("students", JSON.stringify(remainingStudents));
      localStorage.setItem("groups", JSON.stringify(updatedGroups));
      localStorage.setItem(
        "deletedStudents",
        JSON.stringify([...deletedStudents, ...deletedNow])
      );

      alert("تم حذف طلاب السنة الدراسية ونقلهم للطلاب المحذوفين");
    } catch (error) {
      console.error("Error deleting grade students:", error);
      alert("حصل خطأ أثناء حذف طلاب السنة الدراسية");
    }
  }

  function logout() {
    if (appLogout) {
      appLogout();
      return;
    }

    const confirmLogout = window.confirm("هل تريدين تسجيل الخروج؟");
    if (!confirmLogout) return;

    localStorage.removeItem("isLoggedIn");
    localStorage.removeItem("userRole");
    localStorage.removeItem("username");
    localStorage.removeItem("userPermissions");
    localStorage.removeItem("centerId");
    localStorage.removeItem("centerName");

    if (setLoggedIn) setLoggedIn(false);
    setCurrentPage("students");
    window.location.reload();
  }

  const absenceReport = getAbsentStudentsReport();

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

        <div className="menu-item" onClick={() => setCurrentPage("whatsapp")}>
          📱 واتساب
        </div>

        <div className="menu-item" onClick={() => setCurrentPage("reports")}>
          📊 التقارير
        </div>

        <div className="menu-item active">⚙️ الإعدادات</div>

        <div className="menu-item logout-item" onClick={logout}>
           تسجيل الخروج
        </div>
      </aside>

      <main className="content">
        <div className="header">
          <div>
            <h1>⚙️ الإعدادات</h1>
            <p>إعدادات النظام والسنتر</p>
          </div>
        </div>

        <section className="form-card">
          <h2>بيانات السنتر</h2>

          <div className="form-grid">
            <div className="field">
              <label>اسم السنتر</label>
              <input
                value={centerData.name}
                onChange={(e) =>
                  setCenterData({ ...centerData, name: e.target.value })
                }
                placeholder="اكتبي اسم السنتر"
              />
            </div>

            <div className="field">
              <label>شعار السنتر</label>
              <input
                value={centerData.logo}
                onChange={(e) =>
                  setCenterData({ ...centerData, logo: e.target.value })
                }
                placeholder="رابط أو اسم الشعار"
              />
            </div>

            <div className="field">
              <label>رقم الهاتف 1</label>
              <input
                value={centerData.phone1}
                onChange={(e) =>
                  setCenterData({ ...centerData, phone1: e.target.value })
                }
                placeholder="رقم الهاتف الأول"
              />
            </div>

            <div className="field">
              <label>رقم الهاتف 2</label>
              <input
                value={centerData.phone2}
                onChange={(e) =>
                  setCenterData({ ...centerData, phone2: e.target.value })
                }
                placeholder="رقم الهاتف الثاني"
              />
            </div>

            <div className="field">
              <label>واتساب السنتر</label>
              <input
                value={centerData.whatsapp}
                onChange={(e) =>
                  setCenterData({ ...centerData, whatsapp: e.target.value })
                }
                placeholder="رقم واتساب السنتر"
              />
            </div>

            <div className="field">
              <label>العنوان</label>
              <input
                value={centerData.address}
                onChange={(e) =>
                  setCenterData({ ...centerData, address: e.target.value })
                }
                placeholder="عنوان السنتر"
              />
            </div>
          </div>

          <div className="actions">
            <button onClick={saveCenterData}>حفظ بيانات السنتر</button>
            <button onClick={editCenterData}>تعديل بيانات السنتر</button>
            <button className="delete" onClick={deleteCenterData}>
              حذف بيانات السنتر
            </button>
          </div>
        </section>

        <section className="form-card">
          <h2>قاعدة البيانات</h2>

          <div className="settings-simple-actions">
            <button onClick={backupData}>حفظ نسخة احتياطية</button>

            <label className="settings-upload-btn">
              استعادة نسخة
              <input type="file" hidden onChange={restoreData} />
            </label>
          </div>
        </section>

        <section className="form-card">
          <h2>لوحة القيادة</h2>

          <div className="settings-simple-actions">
            <button onClick={() => setShowMonths(!showMonths)}>
              تفاصيل الشهور
            </button>

            <button className="danger" onClick={deleteMonth}>
              حذف الشهر
            </button>

            <button className="danger" onClick={deleteAbsentStudents}>
              حذف طلاب الغياب
            </button>

            <button onClick={() => setShowAbsenceReport(!showAbsenceReport)}>
              تقرير حذف طلاب الغياب
            </button>

            <button className="danger" onClick={deleteGroup}>
              حذف المجموعة
            </button>

            <button className="danger" onClick={deleteGradeStudents}>
              حذف طلاب سنة دراسية
            </button>
          </div>
        </section>

        {showMonths && (
          <section className="table-card">
            <h2>تفاصيل الشهور</h2>

            <table>
              <thead>
                <tr>
                  <th>الشهر</th>
                  <th>عدد الحصص</th>
                  <th>عدد الامتحانات</th>
                  <th>عدد الحضور</th>
                  <th>عدد الغياب</th>
                </tr>
              </thead>

              <tbody>
                {months.length === 0 ? (
                  <tr>
                    <td colSpan="5">لا توجد شهور مسجلة</td>
                  </tr>
                ) : (
                  months.map((month) => {
                    const details = getMonthDetails(month);

                    return (
                      <tr key={month}>
                        <td>{month}</td>
                        <td>{details.sessionsCount}</td>
                        <td>{details.examsCount}</td>
                        <td>{details.presentCount}</td>
                        <td>{details.absenceCount}</td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </section>
        )}

        {showAbsenceReport && (
          <section className="table-card">
            <h2>تقرير طلاب الغياب</h2>

            <table>
              <thead>
                <tr>
                  <th>كود الطالب</th>
                  <th>اسم الطالب</th>
                  <th>الصف</th>
                  <th>عدد مرات الغياب</th>
                </tr>
              </thead>

              <tbody>
                {absenceReport.length === 0 ? (
                  <tr>
                    <td colSpan="4">لا يوجد طلاب غياب</td>
                  </tr>
                ) : (
                  absenceReport.map((student) => (
                    <tr key={`${currentCenterId}-${student.code}`}>
                      <td>{student.code}</td>
                      <td>{student.name}</td>
                      <td>{student.grade}</td>
                      <td>{student.absentCount}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </section>
        )}

        <section className="form-card">
          <h2>النظام</h2>

          <div className="settings-simple-actions">
            <button className="danger" onClick={logout}>
              تسجيل الخروج
            </button>
          </div>
        </section>
      </main>
    </div>
  );
}

export default Settings;