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

const initialStudents = [];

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

const literaryBaseSubjects = [
  "اللغة العربية",
  "اللغة الإنجليزية",
  "فرنساوي",
  "تاريخ",
  "جغرافيا",
  "فلسفة",
  "علم نفس",
];

const scienceBaseSubjects = [
  "اللغة العربية",
  "اللغة الإنجليزية",
  "فرنساوي",
  "فيزياء",
  "كيمياء",
  "أحياء",
];

const mathBaseSubjects = [
  "اللغة العربية",
  "اللغة الإنجليزية",
  "فرنساوي",
  "رياضة",
  "فيزياء",
  "كيمياء",
];

const baccalaureateTracks = [
  "مسار الطب وعلوم الحياة",
  "مسار الهندسة وعلوم الحساب",
  "مسار الآداب والفنون",
  "مسار الأعمال",
];

function Student({ setCurrentPage, centerId }) {
  const role = localStorage.getItem("userRole");
  const currentCenterId = centerId || localStorage.getItem("centerId") || "centerA";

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

  const [appSubjects] = useState(() => {
    const savedSubjects = localStorage.getItem("appSubjects");
    return savedSubjects ? JSON.parse(savedSubjects) : defaultSubjects;
  });

  const [appGrades] = useState(() => {
    const savedGrades = localStorage.getItem("appGrades");
    return savedGrades ? JSON.parse(savedGrades) : defaultGrades;
  });

  const literarySubjects = [
    ...literaryBaseSubjects.filter((subject) => appSubjects.includes(subject)),
    ...appSubjects.filter(
      (subject) =>
        !literaryBaseSubjects.includes(subject) &&
        !scienceBaseSubjects.includes(subject) &&
        !mathBaseSubjects.includes(subject)
    ),
  ];

  const scienceSubjects = [
    ...scienceBaseSubjects.filter((subject) => appSubjects.includes(subject)),
    ...appSubjects.filter(
      (subject) =>
        !literaryBaseSubjects.includes(subject) &&
        !scienceBaseSubjects.includes(subject) &&
        !mathBaseSubjects.includes(subject)
    ),
  ];

  const mathSubjects = [
    ...mathBaseSubjects.filter((subject) => appSubjects.includes(subject)),
    ...appSubjects.filter(
      (subject) =>
        !literaryBaseSubjects.includes(subject) &&
        !scienceBaseSubjects.includes(subject) &&
        !mathBaseSubjects.includes(subject)
    ),
  ];

  const [students, setStudents] = useState(initialStudents);

  const [groups, setGroups] = useState(() => {
    const savedGroups = localStorage.getItem("groups");
    const allGroups = savedGroups ? JSON.parse(savedGroups) : [];
    return allGroups.filter(
      (group) => !group.centerId || group.centerId === currentCenterId
    );
  });

  useEffect(() => {
    async function loadData() {
      try {
        const studentsSnapshot = await getDocs(collection(db, "students"));
        const studentsData = studentsSnapshot.docs
          .map((document) => document.data())
          .filter(
            (student) =>
              !student.centerId || student.centerId === currentCenterId
          );

        const groupsSnapshot = await getDocs(collection(db, "groups"));
        const groupsData = groupsSnapshot.docs
          .map((document) => document.data())
          .filter(
            (group) => !group.centerId || group.centerId === currentCenterId
          );

        setStudents(studentsData);
        setGroups(groupsData);

        localStorage.setItem("groups", JSON.stringify(groupsData));
      } catch (error) {
        console.error("Error loading students/groups:", error);
        alert("حصل خطأ أثناء تحميل بيانات الطلاب والمجموعات من قاعدة البيانات");
      }
    }

    loadData();
  }, [currentCenterId]);

  const [searchCode, setSearchCode] = useState("");
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [isEditing, setIsEditing] = useState(false);

  const emptyStudent = {
    centerId: currentCenterId,
    code: "",
    name: "",
    phone: "",
    parentPhone: "",
    grade: "",
    academicSystem: "",
    section: "",
    track: "",
    date: new Date().toISOString().slice(0, 10),
    status: "نشط",
    subjects: [],
  };

  const [newStudent, setNewStudent] = useState(emptyStudent);

  function getStudentDocId(code) {
    return `${currentCenterId}_${code}`;
  }

  function getGroupDocId(id) {
    return `${currentCenterId}_${id}`;
  }

  function getAvailableSubjects() {
    if (!newStudent.grade) return [];

    if (newStudent.grade === "الصف الأول الثانوي") return appSubjects;

    if (
      newStudent.grade === "الصف الثاني الثانوي" &&
      newStudent.academicSystem === "البكالوريا"
    ) {
      return appSubjects;
    }

    if (newStudent.section === "أدبي") return literarySubjects;
    if (newStudent.section === "علمي علوم") return scienceSubjects;
    if (newStudent.section === "علمي رياضة") return mathSubjects;

    if (
      newStudent.grade !== "الصف الثاني الثانوي" &&
      newStudent.grade !== "الصف الثالث الثانوي"
    ) {
      return appSubjects;
    }

    return [];
  }

  function getSubjectName(item) {
    return typeof item === "string" ? item : item.subject;
  }

  function isSubjectChecked(subject) {
    return newStudent.subjects.some((item) => getSubjectName(item) === subject);
  }

  function getSelectedGroupId(subject) {
    const found = newStudent.subjects.find(
      (item) => getSubjectName(item) === subject
    );

    return typeof found === "object" ? found.groupId || "" : "";
  }

  function getGroupsForSubject(subject) {
    return groups.filter(
      (group) =>
        group.subject === subject &&
        group.grade === newStudent.grade &&
        (!group.centerId || group.centerId === currentCenterId)
    );
  }

  function changeGrade(value) {
    setNewStudent({
      ...newStudent,
      grade: value,
      academicSystem: "",
      section: "",
      track: "",
      subjects: [],
    });
  }

  function changeAcademicSystem(value) {
    setNewStudent({
      ...newStudent,
      academicSystem: value,
      section: "",
      track: "",
      subjects: [],
    });
  }

  function changeSection(value) {
    setNewStudent({
      ...newStudent,
      section: value,
      subjects: [],
    });
  }

  function toggleSubject(subject) {
    const exists = isSubjectChecked(subject);

    if (exists) {
      setNewStudent({
        ...newStudent,
        subjects: newStudent.subjects.filter(
          (item) => getSubjectName(item) !== subject
        ),
      });
    } else {
      setNewStudent({
        ...newStudent,
        subjects: [
          ...newStudent.subjects,
          {
            subject,
            groupId: "",
            group: "",
            teacher: "",
            day: "",
            time: "",
          },
        ],
      });
    }
  }

  function chooseGroupForSubject(subject, groupId) {
    const selectedGroup = groups.find(
      (group) => String(group.id) === String(groupId)
    );

    setNewStudent({
      ...newStudent,
      subjects: newStudent.subjects.map((item) => {
        if (getSubjectName(item) !== subject) return item;

        if (!selectedGroup) {
          return {
            subject,
            groupId: "",
            group: "",
            teacher: "",
            day: "",
            time: "",
          };
        }

        return {
          subject,
          groupId: selectedGroup.id,
          group: selectedGroup.name,
          teacher: selectedGroup.teacher,
          day: selectedGroup.day,
          time: selectedGroup.time,
        };
      }),
    });
  }

  function openAddForm() {
    setShowAddForm(true);
    setIsEditing(false);
    setSelectedStudent(null);
    setNewStudent({
      ...emptyStudent,
      centerId: currentCenterId,
      date: new Date().toISOString().slice(0, 10),
    });
  }

  function searchStudent() {
    const searchValue = String(searchCode || "").trim();

    if (!searchValue) {
      alert("اكتبي كود الطالب أو اسم الطالب أو امسحي الباركود");
      return;
    }

    const foundStudent = students.find(
      (student) =>
        student.centerId === currentCenterId &&
        (String(student.code) === searchValue ||
          String(student.barcode || student.code) === searchValue ||
          String(student.name || "").includes(searchValue))
    );

    if (foundStudent) {
      setSelectedStudent(foundStudent);
      setShowAddForm(false);
      setIsEditing(false);
    } else {
      alert("الطالب غير موجود");
      setSelectedStudent(null);
      setIsEditing(false);
    }
  }

  function openEditForm() {
    if (!selectedStudent) {
      alert("ابحثي عن الطالب الأول قبل التعديل");
      return;
    }

    setNewStudent({
      ...emptyStudent,
      ...selectedStudent,
      centerId: currentCenterId,
      subjects: selectedStudent.subjects || [],
    });

    setShowAddForm(true);
    setIsEditing(true);
  }

  async function syncStudentInGroups(studentData) {
    let updatedGroups = groups.map((group) => ({
      ...group,
      centerId: group.centerId || currentCenterId,
      students: (group.students || []).filter(
        (student) => String(student.code) !== String(studentData.code)
      ),
    }));

    studentData.subjects.forEach((subjectItem) => {
      if (!subjectItem.groupId) return;

      updatedGroups = updatedGroups.map((group) => {
        if (String(group.id) !== String(subjectItem.groupId)) return group;

        return {
          ...group,
          centerId: group.centerId || currentCenterId,
          students: [
            ...(group.students || []),
            {
              centerId: currentCenterId,
              code: studentData.code,
              name: studentData.name,
              phone: studentData.phone,
              parentPhone: studentData.parentPhone,
              grade: studentData.grade,
            },
          ],
        };
      });
    });

    for (const group of updatedGroups) {
      await setDoc(doc(db, "groups", getGroupDocId(group.id)), group);
    }

    setGroups(updatedGroups);
    localStorage.setItem("groups", JSON.stringify(updatedGroups));
  }

  async function saveStudent() {
    if (
      !newStudent.code ||
      !newStudent.name ||
      !newStudent.phone ||
      !newStudent.parentPhone ||
      !newStudent.grade
    ) {
      alert("اكتبي كود الطالب واسم الطالب ورقم الطالب ورقم ولي الأمر واختاري الصف");
      return;
    }

    if (!/^[1-9][0-9]*$/.test(newStudent.code)) {
      alert("كود الطالب لازم يكون أرقام فقط ويبدأ من 1 مش 0");
      return;
    }

    if (
      newStudent.grade === "الصف الثاني الثانوي" &&
      !newStudent.academicSystem
    ) {
      alert("اختاري نظام الصف الثاني الثانوي");
      return;
    }

    if (
      newStudent.grade === "الصف الثاني الثانوي" &&
      newStudent.academicSystem === "النظام العادي" &&
      !newStudent.section
    ) {
      alert("اختاري الشعبة");
      return;
    }

    if (
      newStudent.grade === "الصف الثاني الثانوي" &&
      newStudent.academicSystem === "البكالوريا" &&
      !newStudent.track
    ) {
      alert("اختاري مسار البكالوريا");
      return;
    }

    if (newStudent.grade === "الصف الثالث الثانوي" && !newStudent.section) {
      alert("اختاري الشعبة");
      return;
    }

    if (newStudent.subjects.length === 0) {
      alert("اختاري مادة واحدة على الأقل");
      return;
    }

    if (newStudent.subjects.some((item) => !item.groupId)) {
      alert("اختاري المجموعة لكل مادة");
      return;
    }

    const codeExists = students.some(
      (student) =>
        student.centerId === currentCenterId &&
        student.code === newStudent.code &&
        (!isEditing || student.code !== selectedStudent.code)
    );

    if (codeExists) {
      alert("الكود ده مستخدم بالفعل لطالب آخر في نفس السنتر");
      return;
    }

    const studentToSave = {
      ...newStudent,
      centerId: currentCenterId,
    };

    try {
      if (isEditing) {
        if (selectedStudent.code !== studentToSave.code) {
          await deleteDoc(
            doc(db, "students", getStudentDocId(selectedStudent.code))
          );
        }

        await setDoc(
          doc(db, "students", getStudentDocId(studentToSave.code)),
          studentToSave
        );

        const updatedStudents = students.map((student) =>
          student.code === selectedStudent.code ? studentToSave : student
        );

        setStudents(updatedStudents);
        await syncStudentInGroups(studentToSave);
        setSelectedStudent(studentToSave);
        setSearchCode(studentToSave.code);
        setShowAddForm(false);
        setIsEditing(false);

        alert("تم تعديل بيانات الطالب بنجاح");
        return;
      }

      await setDoc(
        doc(db, "students", getStudentDocId(studentToSave.code)),
        studentToSave
      );

      setStudents([...students, studentToSave]);
      await syncStudentInGroups(studentToSave);

      alert("تم حفظ الطالب بنجاح");

      setSearchCode(studentToSave.code);
      setSelectedStudent(studentToSave);
      setShowAddForm(false);
      setNewStudent({
        ...emptyStudent,
        centerId: currentCenterId,
        date: new Date().toISOString().slice(0, 10),
      });
    } catch (error) {
      console.error("Error saving student:", error);
      alert("حصل خطأ أثناء حفظ الطالب في قاعدة البيانات");
    }
  }

  async function deleteStudent() {
    if (!selectedStudent) {
      alert("ابحثي عن الطالب الأول قبل الحذف");
      return;
    }

    const confirmDelete = window.confirm(
      `هل أنتِ متأكدة من حذف الطالب ${selectedStudent.name}؟`
    );

    if (!confirmDelete) return;

    try {
      await deleteDoc(doc(db, "students", getStudentDocId(selectedStudent.code)));

      const updatedStudents = students.filter(
        (student) =>
          !(
            student.centerId === currentCenterId &&
            student.code === selectedStudent.code
          )
      );

      const updatedGroups = groups.map((group) => ({
        ...group,
        centerId: group.centerId || currentCenterId,
        students: (group.students || []).filter(
          (student) => String(student.code) !== String(selectedStudent.code)
        ),
      }));

      for (const group of updatedGroups) {
        await setDoc(doc(db, "groups", getGroupDocId(group.id)), group);
      }

      setStudents(updatedStudents);
      setGroups(updatedGroups);
      localStorage.setItem("groups", JSON.stringify(updatedGroups));
      setSelectedStudent(null);
      setSearchCode("");
      setShowAddForm(false);
      setIsEditing(false);

      alert("تم حذف الطالب بنجاح");
    } catch (error) {
      console.error("Error deleting student:", error);
      alert("حصل خطأ أثناء حذف الطالب من قاعدة البيانات");
    }
  }

  const availableSubjects = getAvailableSubjects();

  return (
    <div className="student-page">
      <aside className="sidebar">
        <h2>🎓 إدارة السنتر</h2>
        <div className="menu-item active">👨‍🎓 تعريفات الطالب</div>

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
            <h1>تعريفات الطالب</h1>
            <p>ابحث بالكود أو الاسم أو الباركود أو أضف طالب جديد</p>
          </div>

          <button className="main-btn" onClick={openAddForm}>
            + طالب جديد
          </button>
        </div>

        <section className="search-card">
          <input
            placeholder="ابحث بالكود أو الاسم أو الباركود"
            value={searchCode}
            onChange={(e) => setSearchCode(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") searchStudent();
            }}
          />

          <button onClick={searchStudent}>بحث</button>
          <button onClick={openEditForm}>تعديل الطالب</button>
        </section>

        {showAddForm && (
          <section className="form-card">
            <h2>{isEditing ? "تعديل بيانات الطالب" : "إضافة طالب جديد"}</h2>

            <div className="form-grid">
              <div className="field">
                <label>كود الطالب</label>
                <input
                  value={newStudent.code}
                  onChange={(e) =>
                    setNewStudent({ ...newStudent, code: e.target.value })
                  }
                />
              </div>

              <div className="field">
                <label>اسم الطالب</label>
                <input
                  value={newStudent.name}
                  onChange={(e) =>
                    setNewStudent({ ...newStudent, name: e.target.value })
                  }
                />
              </div>

              <div className="field">
                <label>رقم الطالب</label>
                <input
                  value={newStudent.phone}
                  onChange={(e) =>
                    setNewStudent({ ...newStudent, phone: e.target.value })
                  }
                />
              </div>

              <div className="field">
                <label>رقم ولي الأمر</label>
                <input
                  value={newStudent.parentPhone}
                  onChange={(e) =>
                    setNewStudent({
                      ...newStudent,
                      parentPhone: e.target.value,
                    })
                  }
                />
              </div>

              <div className="field">
                <label>الصف الدراسي</label>
                <select
                  value={newStudent.grade}
                  onChange={(e) => changeGrade(e.target.value)}
                >
                  <option value="">اختاري الصف الدراسي</option>

                  {appGrades.map((grade) => (
                    <option key={grade} value={grade}>
                      {grade}
                    </option>
                  ))}
                </select>
              </div>

              {newStudent.grade === "الصف الثاني الثانوي" && (
                <div className="field">
                  <label>النظام</label>
                  <select
                    value={newStudent.academicSystem}
                    onChange={(e) => changeAcademicSystem(e.target.value)}
                  >
                    <option value="">اختاري النظام</option>
                    <option value="النظام العادي">النظام العادي</option>
                    <option value="البكالوريا">البكالوريا</option>
                  </select>
                </div>
              )}

              {newStudent.grade === "الصف الثاني الثانوي" &&
                newStudent.academicSystem === "النظام العادي" && (
                  <div className="field">
                    <label>الشعبة</label>
                    <select
                      value={newStudent.section}
                      onChange={(e) => changeSection(e.target.value)}
                    >
                      <option value="">اختاري الشعبة</option>
                      <option value="أدبي">أدبي</option>
                      <option value="علمي علوم">علمي علوم</option>
                      <option value="علمي رياضة">علمي رياضة</option>
                    </select>
                  </div>
                )}

              {newStudent.grade === "الصف الثالث الثانوي" && (
                <div className="field">
                  <label>الشعبة</label>
                  <select
                    value={newStudent.section}
                    onChange={(e) => changeSection(e.target.value)}
                  >
                    <option value="">اختاري الشعبة</option>
                    <option value="أدبي">أدبي</option>
                    <option value="علمي علوم">علمي علوم</option>
                    <option value="علمي رياضة">علمي رياضة</option>
                  </select>
                </div>
              )}

              {newStudent.grade === "الصف الثاني الثانوي" &&
                newStudent.academicSystem === "البكالوريا" && (
                  <div className="field">
                    <label>مسار البكالوريا</label>
                    <select
                      value={newStudent.track}
                      onChange={(e) =>
                        setNewStudent({
                          ...newStudent,
                          track: e.target.value,
                          subjects: [],
                        })
                      }
                    >
                      <option value="">اختاري مسار البكالوريا</option>
                      {baccalaureateTracks.map((track) => (
                        <option key={track} value={track}>
                          {track}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

              <div className="field">
                <label>تاريخ التسجيل</label>
                <input value={newStudent.date} readOnly />
              </div>

              <div className="field">
                <label>الحالة</label>
                <select
                  value={newStudent.status}
                  onChange={(e) =>
                    setNewStudent({ ...newStudent, status: e.target.value })
                  }
                >
                  <option>نشط</option>
                  <option>متوقف</option>
                </select>
              </div>
            </div>

            {availableSubjects.length > 0 && (
              <div className="subjects-box">
                <h3>اختاري المواد المشترك بها الطالب</h3>

                <div className="subjects-grid">
                  {availableSubjects.map((subject) => (
                    <div className="subject-item" key={subject}>
                      <label>
                        <input
                          type="checkbox"
                          checked={isSubjectChecked(subject)}
                          onChange={() => toggleSubject(subject)}
                        />
                        <span>{subject}</span>
                      </label>

                      {isSubjectChecked(subject) && (
                        <select
                          value={getSelectedGroupId(subject)}
                          onChange={(e) =>
                            chooseGroupForSubject(subject, e.target.value)
                          }
                        >
                          <option value="">اختاري المدرس / المجموعة</option>

                          {getGroupsForSubject(subject).map((group) => (
                            <option key={group.id} value={group.id}>
                              {group.teacher} - {group.day} - {group.time}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="actions">
              <button onClick={saveStudent}>
                {isEditing ? "حفظ التعديل" : "حفظ الطالب"}
              </button>
            </div>
          </section>
        )}

        {selectedStudent && !showAddForm && (
          <>
            <section className="form-card">
              <h2>بيانات الطالب الأساسية</h2>

              <div className="form-grid">
                <div className="field">
                  <label>كود الطالب</label>
                  <input value={selectedStudent.code} readOnly />
                </div>

                <div className="field">
                  <label>اسم الطالب</label>
                  <input value={selectedStudent.name} readOnly />
                </div>

                <div className="field">
                  <label>رقم الطالب</label>
                  <input value={selectedStudent.phone} readOnly />
                </div>

                <div className="field">
                  <label>رقم ولي الأمر</label>
                  <input value={selectedStudent.parentPhone} readOnly />
                </div>

                <div className="field">
                  <label>الصف الدراسي</label>
                  <input value={selectedStudent.grade} readOnly />
                </div>

                <div className="field">
                  <label>النظام</label>
                  <input value={selectedStudent.academicSystem || "—"} readOnly />
                </div>

                <div className="field">
                  <label>الشعبة</label>
                  <input value={selectedStudent.section || "—"} readOnly />
                </div>

                <div className="field">
                  <label>المسار</label>
                  <input value={selectedStudent.track || "—"} readOnly />
                </div>

                <div className="field">
                  <label>تاريخ التسجيل</label>
                  <input value={selectedStudent.date} readOnly />
                </div>

                <div className="field">
                  <label>الحالة</label>
                  <input value={selectedStudent.status} readOnly />
                </div>
              </div>

              <div className="actions">
                <button onClick={openEditForm}>تعديل الطالب</button>

                {role === "admin" && (
                  <button className="delete" onClick={deleteStudent}>
                    حذف الطالب
                  </button>
                )}
              </div>
            </section>

            <section className="table-card">
              <h2>المواد المشترك بها الطالب</h2>

              <table>
                <thead>
                  <tr>
                    <th>المادة</th>
                    <th>المدرس</th>
                    <th>المجموعة</th>
                    <th>الحالة</th>
                  </tr>
                </thead>

                <tbody>
                  {!selectedStudent.subjects ||
                  selectedStudent.subjects.length === 0 ? (
                    <tr>
                      <td colSpan="4">لا توجد مواد مضافة لهذا الطالب</td>
                    </tr>
                  ) : (
                    selectedStudent.subjects.map((item, index) => (
                      <tr key={index}>
                        <td>{typeof item === "string" ? item : item.subject}</td>
                        <td>{typeof item === "string" ? "—" : item.teacher}</td>
                        <td>{typeof item === "string" ? "—" : item.group}</td>
                        <td>
                          <span className="status">نشط</span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </section>
          </>
        )}
      </main>
    </div>
  );
}

export default Student;