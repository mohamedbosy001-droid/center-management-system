import { useEffect, useRef, useState } from "react";
import { collection, doc, getDoc, getDocs } from "firebase/firestore";
import { db } from "../firebase";
import jsPDF from "jspdf";
import html2canvas from "html2canvas";
import * as XLSX from "xlsx";
import "./reports.css";

function Reports({ setCurrentPage, centerId }) {
  const currentCenterId =
    centerId || localStorage.getItem("centerId") || "center1";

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

  const [students, setStudents] = useState([]);
  const [groups, setGroups] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [exams, setExams] = useState([]);
  const [deletedStudents, setDeletedStudents] = useState([]);
  const [users, setUsers] = useState([
    {
      username: "admin",
      password: "123456",
      role: "admin",
      centerId: "center1",
      permissions: [],
    },
  ]);

  const reportRef = useRef(null);

  const [searchText, setSearchText] = useState("");
  const [selectedBox, setSelectedBox] = useState("");
  const [selectedStudent, setSelectedStudent] = useState(null);

  useEffect(() => {
    async function loadReportsData() {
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

        const examsSnapshot = await getDocs(collection(db, "exams"));
        const examsData = examsSnapshot.docs
          .map((document) => document.data())
          .filter((exam) => !exam.centerId || exam.centerId === currentCenterId);

        const usersDoc = await getDoc(doc(db, "definitions", "users"));
        const allUsers = usersDoc.exists()
          ? usersDoc.data().items || []
          : [
              {
                username: "admin",
                password: "123456",
                role: "admin",
                centerId: "center1",
                permissions: [],
              },
            ];

        const usersData = allUsers.filter(
          (user) => !user.centerId || user.centerId === currentCenterId
        );

        const savedDeletedStudents =
          JSON.parse(localStorage.getItem("deletedStudents")) || [];

        const filteredDeletedStudents = savedDeletedStudents.filter(
          (student) => !student.centerId || student.centerId === currentCenterId
        );

        setStudents(studentsData);
        setGroups(groupsData);
        setSessions(sessionsData);
        setExams(examsData);
        setUsers(usersData);
        setDeletedStudents(filteredDeletedStudents);

        localStorage.setItem("students", JSON.stringify(studentsData));
        localStorage.setItem("groups", JSON.stringify(groupsData));
        localStorage.setItem("sessions", JSON.stringify(sessionsData));
        localStorage.setItem("exams", JSON.stringify(examsData));
        localStorage.setItem("appUsers", JSON.stringify(allUsers));
      } catch (error) {
        console.error("Error loading reports data:", error);
        alert("حصل خطأ أثناء تحميل بيانات التقارير من قاعدة البيانات");
      }
    }

    loadReportsData();
  }, [currentCenterId]);

  const teachers = [...new Set(groups.map((g) => g.teacher).filter(Boolean))];
  const subjects = [...new Set(groups.map((g) => g.subject).filter(Boolean))];
  const grades = [...new Set(students.map((s) => s.grade).filter(Boolean))];

  function printReport() {
    window.print();
  }

  async function exportPDF() {
    const element = reportRef.current?.querySelector(".content");

    if (!element) {
      alert("لا يوجد تقرير للتصدير");
      return;
    }

    try {
      const canvas = await html2canvas(element, {
        scale: 2,
        useCORS: true,
        backgroundColor: "#ffffff",
        windowWidth: element.scrollWidth,
        windowHeight: element.scrollHeight,
      });

      const imgData = canvas.toDataURL("image/png");
      const pdf = new jsPDF("p", "mm", "a4");

      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();

      const imgWidth = pageWidth - 20;
      const imgHeight = (canvas.height * imgWidth) / canvas.width;

      let heightLeft = imgHeight;
      let position = 10;

      pdf.addImage(imgData, "PNG", 10, position, imgWidth, imgHeight);
      heightLeft -= pageHeight - 20;

      while (heightLeft > 0) {
        position = heightLeft - imgHeight + 10;
        pdf.addPage();
        pdf.addImage(imgData, "PNG", 10, position, imgWidth, imgHeight);
        heightLeft -= pageHeight - 20;
      }

      pdf.save(`Center-Report-${currentCenterId}.pdf`);
    } catch (error) {
      console.error("PDF Error:", error);
      alert("حصل خطأ أثناء تصدير ملف PDF");
    }
  }

  function exportExcel() {
    try {
      const workbook = XLSX.utils.book_new();

      const studentsSheet = students.map((student, index) => ({
        "#": index + 1,
        "كود الطالب": student.code || "",
        "اسم الطالب": student.name || "",
        "الصف": student.grade || "",
        "النظام": student.academicSystem || "",
        "الشعبة": student.section || "",
        "المسار": student.track || "",
        "رقم الطالب": student.phone || "",
        "رقم ولي الأمر": student.parentPhone || "",
        "الحالة": student.status || "",
        "تاريخ التسجيل": student.date || "",
      }));

      const groupsSheet = groups.map((group, index) => ({
        "#": index + 1,
        "اسم المجموعة": group.name || "",
        "الصف": group.grade || "",
        "المادة": group.subject || "",
        "المدرس": group.teacher || "",
        "اليوم": group.day || "",
        "الميعاد": group.time || "",
        "عدد الطلاب": (group.students || []).length,
      }));

      const sessionsSheet = sessions.map((session, index) => ({
        "#": index + 1,
        "التاريخ": session.date || "",
        "الصف": session.grade || "",
        "المادة": session.subject || "",
        "المجموعة": session.groupName || "",
        "عدد الطلاب": (session.students || []).length,
        "عدد الحضور": (session.students || []).filter(
          (s) => s.status === "حاضر"
        ).length,
        "عدد الغياب": (session.students || []).filter(
          (s) => s.status === "غائب"
        ).length,
      }));

      const examsSheet = exams.map((exam, index) => ({
        "#": index + 1,
        "اسم الامتحان": exam.examName || "",
        "نوع الامتحان": exam.examType || "",
        "المادة": exam.subject || "",
        "المجموعة": exam.groupName || "",
        "المدرس": exam.groupTeacher || "",
        "التاريخ": exam.examDate || "",
        "الدرجة النهائية": exam.finalDegree || "",
        "عدد الطلاب": (exam.students || []).length,
      }));

      const usersSheet = users.map((user, index) => ({
        "#": index + 1,
        "اسم المستخدم": user.username || "",
        "النوع": user.role === "admin" ? "صاحب السنتر" : "موظف",
        "عدد الصلاحيات":
          user.role === "admin"
            ? "كل الصلاحيات"
            : `${user.permissions?.length || 0}`,
      }));

      XLSX.utils.book_append_sheet(
        workbook,
        XLSX.utils.json_to_sheet(studentsSheet),
        "Students"
      );
      XLSX.utils.book_append_sheet(
        workbook,
        XLSX.utils.json_to_sheet(groupsSheet),
        "Groups"
      );
      XLSX.utils.book_append_sheet(
        workbook,
        XLSX.utils.json_to_sheet(sessionsSheet),
        "Sessions"
      );
      XLSX.utils.book_append_sheet(
        workbook,
        XLSX.utils.json_to_sheet(examsSheet),
        "Exams"
      );
      XLSX.utils.book_append_sheet(
        workbook,
        XLSX.utils.json_to_sheet(usersSheet),
        "Users"
      );

      XLSX.writeFile(workbook, `Center-Full-Report-${currentCenterId}.xlsx`);
    } catch (error) {
      console.error("Excel Error:", error);
      alert("حصل خطأ أثناء تصدير ملف Excel");
    }
  }

  function searchStudent() {
    const text = String(searchText || "").trim();

    if (!text) {
      alert("اكتبي كود الطالب أو اسمه أو امسحي الباركود");
      return;
    }

    const found = students.find(
      (student) =>
        student.centerId === currentCenterId &&
        (String(student.code) === text ||
          String(student.barcode || student.code) === text ||
          String(student.name || "").toLowerCase().includes(text.toLowerCase()))
    );

    if (!found) {
      alert("الطالب غير موجود");
      setSelectedStudent(null);
      return;
    }

    setSelectedStudent(found);
    setSelectedBox("studentSearch");
  }

  function getTeacherGroups(teacher) {
    return groups.filter(
      (group) =>
        group.teacher === teacher &&
        (!group.centerId || group.centerId === currentCenterId)
    );
  }

  function getTeacherGroupsCount(teacher) {
    return getTeacherGroups(teacher).length;
  }

  function getTeacherStudentsCodes(teacher) {
    const codes = new Set();

    getTeacherGroups(teacher).forEach((group) => {
      (group.students || []).forEach((student) => {
        if (student.code) codes.add(String(student.code));
      });
    });

    return [...codes];
  }

  function getTeacherStudentsCount(teacher) {
    return getTeacherStudentsCodes(teacher).length;
  }

  function getTeacherStatistics(teacher) {
    const teacherGroupIds = getTeacherGroups(teacher).map((group) =>
      String(group.id)
    );

    const studentStats = {};

    sessions.forEach((session) => {
      if (session.centerId !== currentCenterId) return;
      if (!teacherGroupIds.includes(String(session.groupId))) return;

      (session.students || []).forEach((student) => {
        const code = String(student.code);

        if (!studentStats[code]) {
          studentStats[code] = { present: 0, absent: 0 };
        }

        if (student.status === "حاضر") studentStats[code].present++;
        if (student.status === "غائب") studentStats[code].absent++;
      });
    });

    let regularStudents = 0;
    let absentStudents = 0;
    let irregularStudents = 0;

    Object.values(studentStats).forEach((stat) => {
      const total = stat.present + stat.absent;
      const attendancePercent =
        total === 0 ? 0 : Math.round((stat.present / total) * 100);

      if (attendancePercent >= 75) regularStudents++;
      else if (attendancePercent >= 50) irregularStudents++;
      else absentStudents++;
    });

    const totalStudents = getTeacherStudentsCount(teacher);

    return {
      totalStudents,
      regularStudents,
      absentStudents,
      irregularStudents,
      regularPercent:
        totalStudents === 0
          ? 0
          : Math.round((regularStudents / totalStudents) * 100),
      absentPercent:
        totalStudents === 0
          ? 0
          : Math.round((absentStudents / totalStudents) * 100),
      irregularPercent:
        totalStudents === 0
          ? 0
          : Math.round((irregularStudents / totalStudents) * 100),
    };
  }

  function getSubjectGroupsCount(subject) {
    return groups.filter(
      (group) =>
        group.subject === subject &&
        (!group.centerId || group.centerId === currentCenterId)
    ).length;
  }

  function getSubjectStudentsCount(subject) {
    const codes = new Set();

    groups
      .filter(
        (group) =>
          group.subject === subject &&
          (!group.centerId || group.centerId === currentCenterId)
      )
      .forEach((group) => {
        (group.students || []).forEach((student) => {
          if (student.code) codes.add(String(student.code));
        });
      });

    return codes.size;
  }

  function getSubjectTeachersCount(subject) {
    return [
      ...new Set(
        groups
          .filter(
            (group) =>
              group.subject === subject &&
              (!group.centerId || group.centerId === currentCenterId)
          )
          .map((group) => group.teacher)
          .filter(Boolean)
      ),
    ].length;
  }

  function getGradeStudentsCount(grade) {
    return students.filter(
      (student) =>
        student.grade === grade &&
        (!student.centerId || student.centerId === currentCenterId)
    ).length;
  }

  function getGradeGroupsCount(grade) {
    return groups.filter(
      (group) =>
        group.grade === grade &&
        (!group.centerId || group.centerId === currentCenterId)
    ).length;
  }

  function getGradeSubjectsCount(grade) {
    return [
      ...new Set(
        groups
          .filter(
            (group) =>
              group.grade === grade &&
              (!group.centerId || group.centerId === currentCenterId)
          )
          .map((group) => group.subject)
          .filter(Boolean)
      ),
    ].length;
  }

  function getGradeTeachersCount(grade) {
    return [
      ...new Set(
        groups
          .filter(
            (group) =>
              group.grade === grade &&
              (!group.centerId || group.centerId === currentCenterId)
          )
          .map((group) => group.teacher)
          .filter(Boolean)
      ),
    ].length;
  }

  function getStudentGroups(studentCode) {
    return groups.filter(
      (group) =>
        (!group.centerId || group.centerId === currentCenterId) &&
        (group.students || []).some(
          (student) => String(student.code) === String(studentCode)
        )
    );
  }

  function getStudentSessions(studentCode) {
    const result = [];

    sessions.forEach((session) => {
      if (session.centerId !== currentCenterId) return;

      const found = session.students?.find(
        (student) => String(student.code) === String(studentCode)
      );

      if (found) {
        result.push({
          date: session.date,
          subject: session.subject,
          groupName: session.groupName,
          status: found.status,
          time: found.time,
          note: found.note,
        });
      }
    });

    return result;
  }

  function getStudentExams(studentCode) {
    const result = [];

    exams.forEach((exam) => {
      if (exam.centerId !== currentCenterId) return;

      const found = exam.students?.find(
        (student) => String(student.code) === String(studentCode)
      );

      if (found) {
        result.push({
          examName: exam.examName,
          subject: exam.subject,
          date: exam.examDate,
          degree: found.degree,
          finalDegree: exam.finalDegree,
          notes: found.notes,
        });
      }
    });

    return result;
  }

  const reportCards = [
    { key: "students", title: "إجمالي الطلاب", value: students.length },
    { key: "gradesStatistics", title: "إحصائية المراحل", value: grades.length },
    { key: "teachersStatistics", title: "إحصائية المدرسين", value: teachers.length },
    { key: "subjectsStatistics", title: "إحصائية المواد", value: subjects.length },
    { key: "teachers", title: "إجمالي المدرسين", value: teachers.length },
    { key: "groups", title: "إجمالي المجموعات", value: groups.length },
    { key: "sessions", title: "إجمالي الحصص", value: sessions.length },
    { key: "exams", title: "إجمالي الامتحانات", value: exams.length },
    { key: "users", title: "إجمالي المستخدمين", value: users.length },
    {
      key: "deletedStudents",
      title: "الطلاب المحذوفين",
      value: deletedStudents.length,
    },
  ];

  return (
    <div className="student-page" ref={reportRef}>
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

        <div className="menu-item active">📊 التقارير</div>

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
            <h1>📊 التقارير</h1>
            <p>ملخص شامل عن السنتر والطلاب والحضور والامتحانات</p>
          </div>
        </div>

        <div className="report-actions">
          <button onClick={printReport}>🖨️ طباعة</button>
          <button onClick={exportPDF}>📄 PDF</button>
          <button onClick={exportExcel}>📊 Excel</button>
        </div>

        <div className="reports-grid">
          {reportCards.map((card) => (
            <div className="report-card" key={card.key}>
              <h3>{card.title}</h3>
              <p>{card.value}</p>
              <button onClick={() => setSelectedBox(card.key)}>عرض</button>
            </div>
          ))}
        </div>

        <section className="form-card">
          <h2>بحث شامل عن طالب</h2>

          <div className="search-card">
            <input
              autoFocus
              placeholder="اكتبي كود الطالب أو اسمه أو امسحي الباركود"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") searchStudent();
              }}
            />

            <button onClick={searchStudent}>بحث</button>
          </div>
        </section>

        {selectedBox === "users" && (
          <section className="table-card">
            <h2>كل المستخدمين</h2>
            <table>
              <thead>
                <tr>
                  <th>#</th>
                  <th>اسم المستخدم</th>
                  <th>النوع</th>
                  <th>عدد الصلاحيات</th>
                </tr>
              </thead>
              <tbody>
                {users.map((user, index) => (
                  <tr key={index}>
                    <td>{index + 1}</td>
                    <td>{user.username}</td>
                    <td>{user.role === "admin" ? "صاحب السنتر" : "موظف"}</td>
                    <td>
                      {user.role === "admin"
                        ? "كل الصلاحيات"
                        : `${user.permissions?.length || 0} صلاحية`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}

        {selectedBox === "gradesStatistics" && (
          <section className="table-card">
            <h2>🎓 إحصائيات المراحل</h2>

            <div className="reports-grid">
              {grades.map((grade) => (
                <div
                  key={grade}
                  className="report-card grade-card"
                  onClick={() => setSelectedBox(`grade-${grade}`)}
                >
                  <h3>{grade}</h3>
                  <p>{getGradeStudentsCount(grade)}</p>
                  <small>طالب</small>
                </div>
              ))}
            </div>
          </section>
        )}

        {grades.map((grade) => {
          const count = getGradeStudentsCount(grade);
          const percent =
            students.length === 0
              ? 0
              : Math.round((count / students.length) * 100);

          return (
            selectedBox === `grade-${grade}` && (
              <section className="table-card" key={grade}>
                <h2>🎓 {grade}</h2>

                <div className="reports-grid">
                  <div className="report-card">
                    <h3>عدد الطلاب</h3>
                    <p>{count}</p>
                  </div>

                  <div className="report-card">
                    <h3>عدد المجموعات</h3>
                    <p>{getGradeGroupsCount(grade)}</p>
                  </div>

                  <div className="report-card">
                    <h3>عدد المواد</h3>
                    <p>{getGradeSubjectsCount(grade)}</p>
                  </div>

                  <div className="report-card">
                    <h3>عدد المدرسين</h3>
                    <p>{getGradeTeachersCount(grade)}</p>
                  </div>

                  <div className="report-card">
                    <h3>نسبة المرحلة</h3>
                    <p>{percent}%</p>
                  </div>
                </div>

                <button
                  className="back-btn"
                  onClick={() => setSelectedBox("gradesStatistics")}
                >
                  🔙 رجوع
                </button>
              </section>
            )
          );
        })}

        {selectedBox === "subjectsStatistics" && (
          <section className="table-card">
            <h2>📚 إحصائيات المواد</h2>

            <div className="reports-grid">
              {subjects.map((subject) => (
                <div
                  key={subject}
                  className="report-card subject-card"
                  onClick={() => setSelectedBox(`subject-${subject}`)}
                >
                  <h3>{subject}</h3>
                  <p>{getSubjectStudentsCount(subject)}</p>
                  <small>طالب</small>
                </div>
              ))}
            </div>
          </section>
        )}

        {subjects.map(
          (subject) =>
            selectedBox === `subject-${subject}` && (
              <section className="table-card" key={subject}>
                <h2>📚 {subject}</h2>

                <div className="reports-grid">
                  <div className="report-card">
                    <h3>عدد الطلاب</h3>
                    <p>{getSubjectStudentsCount(subject)}</p>
                  </div>

                  <div className="report-card">
                    <h3>عدد المجموعات</h3>
                    <p>{getSubjectGroupsCount(subject)}</p>
                  </div>

                  <div className="report-card">
                    <h3>عدد المدرسين</h3>
                    <p>{getSubjectTeachersCount(subject)}</p>
                  </div>
                </div>

                <button
                  className="back-btn"
                  onClick={() => setSelectedBox("subjectsStatistics")}
                >
                  🔙 رجوع
                </button>
              </section>
            )
        )}

        {selectedBox === "teachersStatistics" && (
          <section className="table-card">
            <h2>📈 إحصائيات المدرسين</h2>

            <div className="reports-grid">
              {teachers.map((teacher) => {
                const stats = getTeacherStatistics(teacher);

                return (
                  <div
                    key={teacher}
                    className="report-card teacher-card"
                    onClick={() => setSelectedBox(`teacher-${teacher}`)}
                  >
                    <h3>{teacher}</h3>
                    <p>{stats.totalStudents}</p>
                    <small>طالب</small>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {teachers.map((teacher) => {
          const stats = getTeacherStatistics(teacher);

          return (
            selectedBox === `teacher-${teacher}` && (
              <section className="table-card" key={teacher}>
                <h2>👨‍🏫 {teacher}</h2>

                <div className="reports-grid">
                  <div className="report-card">
                    <h3>عدد الطلاب</h3>
                    <p>{stats.totalStudents}</p>
                  </div>

                  <div className="report-card">
                    <h3>عدد المجموعات</h3>
                    <p>{getTeacherGroupsCount(teacher)}</p>
                  </div>

                  <div className="report-card">
                    <h3>نسبة الحضور</h3>
                    <p>{stats.regularPercent}%</p>
                  </div>

                  <div className="report-card">
                    <h3>نسبة الغياب</h3>
                    <p>{stats.absentPercent}%</p>
                  </div>

                  <div className="report-card">
                    <h3>غير منتظمين</h3>
                    <p>{stats.irregularPercent}%</p>
                  </div>

                  <div className="report-card">
                    <h3>الفقد</h3>
                    <p>
                      {Math.max(
                        0,
                        100 - stats.regularPercent - stats.irregularPercent
                      )}
                      %
                    </p>
                  </div>
                </div>

                <button
                  className="back-btn"
                  onClick={() => setSelectedBox("teachersStatistics")}
                >
                  🔙 رجوع
                </button>
              </section>
            )
          );
        })}

        {selectedBox === "students" && (
          <section className="table-card">
            <h2>كل الطلاب</h2>
            <table>
              <thead>
                <tr>
                  <th>الكود</th>
                  <th>الاسم</th>
                  <th>الصف</th>
                  <th>رقم الطالب</th>
                  <th>رقم ولي الأمر</th>
                </tr>
              </thead>
              <tbody>
                {students.map((student) => (
                  <tr
                    key={`${student.centerId || currentCenterId}-${student.code}`}
                  >
                    <td>{student.code}</td>
                    <td>{student.name}</td>
                    <td>{student.grade}</td>
                    <td>{student.phone}</td>
                    <td>{student.parentPhone}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}

        {selectedBox === "teachers" && (
          <section className="table-card">
            <h2>كل المدرسين</h2>
            <table>
              <thead>
                <tr>
                  <th>#</th>
                  <th>اسم المدرس</th>
                  <th>عدد المجموعات</th>
                  <th>عدد الطلاب</th>
                </tr>
              </thead>
              <tbody>
                {teachers.map((teacher, index) => (
                  <tr key={teacher}>
                    <td>{index + 1}</td>
                    <td>{teacher}</td>
                    <td>{getTeacherGroupsCount(teacher)}</td>
                    <td>{getTeacherStudentsCount(teacher)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}

        {selectedBox === "groups" && (
          <section className="table-card">
            <h2>كل المجموعات</h2>
            <table>
              <thead>
                <tr>
                  <th>المجموعة</th>
                  <th>السنة</th>
                  <th>المادة</th>
                  <th>المدرس</th>
                  <th>عدد الطلاب</th>
                </tr>
              </thead>
              <tbody>
                {groups.map((group) => (
                  <tr key={`${group.centerId || currentCenterId}-${group.id}`}>
                    <td>{group.name}</td>
                    <td>{group.grade}</td>
                    <td>{group.subject}</td>
                    <td>{group.teacher}</td>
                    <td>{(group.students || []).length}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}

        {selectedBox === "sessions" && (
          <section className="table-card">
            <h2>كل الحصص</h2>
            <table>
              <thead>
                <tr>
                  <th>التاريخ</th>
                  <th>المادة</th>
                  <th>المجموعة</th>
                  <th>عدد الطلاب</th>
                </tr>
              </thead>
              <tbody>
                {sessions.map((session) => (
                  <tr
                    key={`${session.centerId || currentCenterId}-${session.id}`}
                  >
                    <td>{session.date}</td>
                    <td>{session.subject}</td>
                    <td>{session.groupName}</td>
                    <td>{(session.students || []).length}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}

        {selectedBox === "exams" && (
          <section className="table-card">
            <h2>كل الامتحانات</h2>
            <table>
              <thead>
                <tr>
                  <th>اسم الامتحان</th>
                  <th>المادة</th>
                  <th>المجموعة</th>
                  <th>التاريخ</th>
                  <th>الدرجة النهائية</th>
                </tr>
              </thead>
              <tbody>
                {exams.map((exam) => (
                  <tr key={`${exam.centerId || currentCenterId}-${exam.id}`}>
                    <td>{exam.examName}</td>
                    <td>{exam.subject}</td>
                    <td>{exam.groupName}</td>
                    <td>{exam.examDate}</td>
                    <td>{exam.finalDegree}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}

        {selectedBox === "deletedStudents" && (
          <section className="table-card">
            <h2>الطلاب المحذوفين</h2>
            <table>
              <thead>
                <tr>
                  <th>الكود</th>
                  <th>الاسم</th>
                  <th>الصف</th>
                  <th>رقم الطالب</th>
                  <th>تاريخ الحذف</th>
                </tr>
              </thead>
              <tbody>
                {deletedStudents.length === 0 ? (
                  <tr>
                    <td colSpan="5">لا يوجد طلاب محذوفين</td>
                  </tr>
                ) : (
                  deletedStudents.map((student, index) => (
                    <tr key={index}>
                      <td>{student.code}</td>
                      <td>{student.name}</td>
                      <td>{student.grade}</td>
                      <td>{student.phone}</td>
                      <td>{student.deletedAt || "—"}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </section>
        )}

        {selectedBox === "studentSearch" && selectedStudent && (
          <>
            <section className="form-card">
              <h2>بيانات الطالب: {selectedStudent.name}</h2>

              <div className="form-grid">
                <div className="field">
                  <label>كود الطالب</label>
                  <input value={selectedStudent.code || ""} readOnly />
                </div>

                <div className="field">
                  <label>اسم الطالب</label>
                  <input value={selectedStudent.name || ""} readOnly />
                </div>

                <div className="field">
                  <label>رقم الطالب</label>
                  <input value={selectedStudent.phone || ""} readOnly />
                </div>

                <div className="field">
                  <label>رقم ولي الأمر</label>
                  <input value={selectedStudent.parentPhone || ""} readOnly />
                </div>

                <div className="field">
                  <label>الصف</label>
                  <input value={selectedStudent.grade || ""} readOnly />
                </div>

                <div className="field">
                  <label>الحالة</label>
                  <input value={selectedStudent.status || ""} readOnly />
                </div>
              </div>
            </section>

            <section className="table-card">
              <h2>مجموعات الطالب</h2>
              <table>
                <thead>
                  <tr>
                    <th>المجموعة</th>
                    <th>المادة</th>
                    <th>المدرس</th>
                    <th>اليوم</th>
                    <th>الميعاد</th>
                  </tr>
                </thead>
                <tbody>
                  {getStudentGroups(selectedStudent.code).map((group) => (
                    <tr key={`${group.centerId || currentCenterId}-${group.id}`}>
                      <td>{group.name}</td>
                      <td>{group.subject}</td>
                      <td>{group.teacher}</td>
                      <td>{group.day}</td>
                      <td>{group.time}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>

            <section className="table-card">
              <h2>حضور وغياب الطالب</h2>
              <table>
                <thead>
                  <tr>
                    <th>التاريخ</th>
                    <th>المادة</th>
                    <th>المجموعة</th>
                    <th>الحالة</th>
                    <th>الوقت</th>
                    <th>ملاحظات</th>
                  </tr>
                </thead>
                <tbody>
                  {getStudentSessions(selectedStudent.code).map(
                    (item, index) => (
                      <tr key={index}>
                        <td>{item.date}</td>
                        <td>{item.subject}</td>
                        <td>{item.groupName}</td>
                        <td>{item.status}</td>
                        <td>{item.time || "—"}</td>
                        <td>{item.note || "—"}</td>
                      </tr>
                    )
                  )}
                </tbody>
              </table>
            </section>

            <section className="table-card">
              <h2>امتحانات ودرجات الطالب</h2>
              <table>
                <thead>
                  <tr>
                    <th>الامتحان</th>
                    <th>المادة</th>
                    <th>التاريخ</th>
                    <th>الدرجة</th>
                    <th>ملاحظات</th>
                  </tr>
                </thead>
                <tbody>
                  {getStudentExams(selectedStudent.code).map((item, index) => (
                    <tr key={index}>
                      <td>{item.examName}</td>
                      <td>{item.subject}</td>
                      <td>{item.date}</td>
                      <td>
                        {item.degree || "—"} / {item.finalDegree}
                      </td>
                      <td>{item.notes || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          </>
        )}
      </main>
    </div>
  );
}

export default Reports;