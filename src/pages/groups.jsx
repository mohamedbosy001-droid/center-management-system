import { useEffect, useState } from "react";
import {
  collection,
  getDocs,
  setDoc,
  doc,
  deleteDoc,
} from "firebase/firestore";
import { db } from "../firebase";
import "./groups.css";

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

const days = [
  "السبت",
  "الأحد",
  "الإثنين",
  "الثلاثاء",
  "الأربعاء",
  "الخميس",
  "الجمعة",
];

function Groups({ setCurrentPage, centerId }) {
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

  const [subjects] = useState(() => {
    const savedSubjects = localStorage.getItem("appSubjects");
    return savedSubjects ? JSON.parse(savedSubjects) : defaultSubjects;
  });

  const [grades] = useState(() => {
    const savedGrades = localStorage.getItem("appGrades");
    return savedGrades ? JSON.parse(savedGrades) : defaultGrades;
  });

  const [groups, setGroups] = useState([]);
  const [students, setStudents] = useState([]);

  const [showAddForm, setShowAddForm] = useState(false);
  const [selectedGroup, setSelectedGroup] = useState(null);
  const [studentCode, setStudentCode] = useState("");
  const [isEditing, setIsEditing] = useState(false);
  const [editingGroupId, setEditingGroupId] = useState(null);

  const emptyGroup = {
    centerId: currentCenterId,
    name: "",
    grade: "",
    subject: "",
    teacher: "",
    day: "",
    time: "",
    students: [],
  };

  const [newGroup, setNewGroup] = useState(emptyGroup);

  function getGroupDocId(id) {
    return `${currentCenterId}_${id}`;
  }

  useEffect(() => {
    async function loadGroups() {
      try {
        const querySnapshot = await getDocs(collection(db, "groups"));

        const groupsData = querySnapshot.docs
          .map((document) => document.data())
          .filter(
            (group) => !group.centerId || group.centerId === currentCenterId
          );

        setGroups(groupsData);
        localStorage.setItem("groups", JSON.stringify(groupsData));
      } catch (error) {
        console.error("Error loading groups:", error);
        alert("حصل خطأ أثناء تحميل المجموعات من قاعدة البيانات");
      }
    }

    async function loadStudents() {
      try {
        const querySnapshot = await getDocs(collection(db, "students"));

        const studentsData = querySnapshot.docs
          .map((document) => document.data())
          .filter(
            (student) =>
              !student.centerId || student.centerId === currentCenterId
          );

        setStudents(studentsData);
      } catch (error) {
        console.error("Error loading students:", error);
        alert("حصل خطأ أثناء تحميل الطلاب من قاعدة البيانات");
      }
    }

    loadGroups();
    loadStudents();
  }, [currentCenterId]);

  useEffect(() => {
    localStorage.setItem("groups", JSON.stringify(groups));
  }, [groups]);

  function shortGradeName(grade) {
    if (grade === "الصف الأول الثانوي") return "أولى ث";
    if (grade === "الصف الثاني الثانوي") return "ثانية ث";
    if (grade === "الصف الثالث الثانوي") return "ثالثة ث";
    return grade || "—";
  }

  function openAddForm() {
    setShowAddForm(true);
    setSelectedGroup(null);
    setIsEditing(false);
    setEditingGroupId(null);
    setNewGroup({
      ...emptyGroup,
      centerId: currentCenterId,
    });
  }

  function openEditForm(group) {
    setShowAddForm(true);
    setSelectedGroup(null);
    setIsEditing(true);
    setEditingGroupId(group.id);
    setNewGroup({
      centerId: group.centerId || currentCenterId,
      name: group.name,
      grade: group.grade || "",
      subject: group.subject,
      teacher: group.teacher,
      day: group.day,
      time: group.time,
      students: group.students || [],
    });
  }

  function cancelForm() {
    setShowAddForm(false);
    setIsEditing(false);
    setEditingGroupId(null);
    setNewGroup({
      ...emptyGroup,
      centerId: currentCenterId,
    });
  }

  async function saveGroup() {
    if (
      !newGroup.name ||
      !newGroup.grade ||
      !newGroup.subject ||
      !newGroup.teacher ||
      !newGroup.day ||
      !newGroup.time
    ) {
      alert("اكتبي كل بيانات المجموعة");
      return;
    }

    try {
      if (isEditing) {
        const oldGroup = groups.find((group) => group.id === editingGroupId);

        const groupToUpdate = {
          ...oldGroup,
          centerId: currentCenterId,
          name: newGroup.name,
          grade: newGroup.grade,
          subject: newGroup.subject,
          teacher: newGroup.teacher,
          day: newGroup.day,
          time: newGroup.time,
          students: oldGroup?.students || [],
        };

        await setDoc(
          doc(db, "groups", getGroupDocId(editingGroupId)),
          groupToUpdate
        );

        const updatedGroups = groups.map((group) =>
          group.id === editingGroupId ? groupToUpdate : group
        );

        setGroups(updatedGroups);
        cancelForm();

        alert("تم تعديل المجموعة بنجاح");
        return;
      }

      const groupId = String(Date.now());

      const groupToSave = {
        ...newGroup,
        centerId: currentCenterId,
        id: groupId,
        students: [],
      };

      await setDoc(doc(db, "groups", getGroupDocId(groupId)), groupToSave);

      setGroups([...groups, groupToSave]);
      cancelForm();

      alert("تم حفظ المجموعة بنجاح");
    } catch (error) {
      console.error("Error saving group:", error);
      alert("حصل خطأ أثناء حفظ المجموعة في قاعدة البيانات");
    }
  }

  async function deleteGroup(id) {
    if (role !== "admin") {
      alert("ليس لديك صلاحية حذف المجموعة");
      return;
    }

    const confirmDelete = window.confirm("هل أنتِ متأكدة من حذف المجموعة؟");

    if (!confirmDelete) return;

    try {
      await deleteDoc(doc(db, "groups", getGroupDocId(id)));

      const updatedGroups = groups.filter((group) => group.id !== id);
      setGroups(updatedGroups);

      if (selectedGroup && selectedGroup.id === id) {
        setSelectedGroup(null);
      }

      alert("تم حذف المجموعة بنجاح");
    } catch (error) {
      console.error("Error deleting group:", error);
      alert("حصل خطأ أثناء حذف المجموعة من قاعدة البيانات");
    }
  }

  function openGroup(group) {
    setSelectedGroup(group);
    setShowAddForm(false);
    setIsEditing(false);
    setEditingGroupId(null);
    setStudentCode("");
  }

  async function addStudentToGroup() {
    if (!selectedGroup) {
      alert("اختاري مجموعة الأول");
      return;
    }

    if (!studentCode) {
      alert("اكتبي كود الطالب");
      return;
    }

    const foundStudent = students.find(
      (student) =>
        student.centerId === currentCenterId &&
        String(student.code) === String(studentCode)
    );

    if (!foundStudent) {
      alert("الطالب غير موجود في تعريفات الطالب");
      return;
    }

    const alreadyExists = selectedGroup.students?.some(
      (student) => String(student.code) === String(foundStudent.code)
    );

    if (alreadyExists) {
      alert("الطالب موجود بالفعل في هذه المجموعة");
      return;
    }

    const studentToAdd = {
      centerId: currentCenterId,
      code: foundStudent.code,
      name: foundStudent.name,
      phone: foundStudent.phone,
      parentPhone: foundStudent.parentPhone,
      grade: foundStudent.grade,
    };

    const updatedSelectedGroup = {
      ...selectedGroup,
      centerId: currentCenterId,
      students: [...(selectedGroup.students || []), studentToAdd],
    };

    try {
      await setDoc(
        doc(db, "groups", getGroupDocId(selectedGroup.id)),
        updatedSelectedGroup
      );

      const updatedGroups = groups.map((group) =>
        group.id === selectedGroup.id ? updatedSelectedGroup : group
      );

      setGroups(updatedGroups);
      setSelectedGroup(updatedSelectedGroup);
      setStudentCode("");

      alert("تم إضافة الطالب للمجموعة بنجاح");
    } catch (error) {
      console.error("Error adding student to group:", error);
      alert("حصل خطأ أثناء إضافة الطالب للمجموعة");
    }
  }

  async function removeStudentFromGroup(code) {
    if (!selectedGroup) return;

    const updatedSelectedGroup = {
      ...selectedGroup,
      centerId: currentCenterId,
      students: (selectedGroup.students || []).filter(
        (student) => String(student.code) !== String(code)
      ),
    };

    try {
      await setDoc(
        doc(db, "groups", getGroupDocId(selectedGroup.id)),
        updatedSelectedGroup
      );

      const updatedGroups = groups.map((group) =>
        group.id === selectedGroup.id ? updatedSelectedGroup : group
      );

      setGroups(updatedGroups);
      setSelectedGroup(updatedSelectedGroup);

      alert("تم حذف الطالب من المجموعة بنجاح");
    } catch (error) {
      console.error("Error removing student from group:", error);
      alert("حصل خطأ أثناء حذف الطالب من المجموعة");
    }
  }

  return (
    <div className="student-page">
      <aside className="sidebar">
        <h2>🎓 إدارة السنتر</h2>

        <div className="menu-item" onClick={() => setCurrentPage("students")}>
          👨‍🎓 تعريفات الطالب
        </div>

        <div className="menu-item active">📚 المجموعات</div>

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
            <h1>إدارة المجموعات</h1>
            <p>أضف مجموعة جديدة وحدد السنة والمادة والمدرس والميعاد</p>
          </div>

          <button className="main-btn" onClick={openAddForm}>
            + مجموعة جديدة
          </button>
        </div>

        {showAddForm && (
          <section className="form-card">
            <h2>{isEditing ? "تعديل المجموعة" : "إضافة مجموعة"}</h2>

            <div className="form-grid">
              <div className="field">
                <label>اسم المجموعة</label>
                <input
                  value={newGroup.name}
                  onChange={(e) =>
                    setNewGroup({ ...newGroup, name: e.target.value })
                  }
                />
              </div>

              <div className="field">
                <label>السنة الدراسية</label>
                <select
                  value={newGroup.grade}
                  onChange={(e) =>
                    setNewGroup({ ...newGroup, grade: e.target.value })
                  }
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
                  value={newGroup.subject}
                  onChange={(e) =>
                    setNewGroup({ ...newGroup, subject: e.target.value })
                  }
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
                <label>اسم المدرس</label>
                <input
                  value={newGroup.teacher}
                  onChange={(e) =>
                    setNewGroup({ ...newGroup, teacher: e.target.value })
                  }
                />
              </div>

              <div className="field">
                <label>اليوم</label>
                <select
                  value={newGroup.day}
                  onChange={(e) =>
                    setNewGroup({ ...newGroup, day: e.target.value })
                  }
                >
                  <option value="">اختاري اليوم</option>
                  {days.map((day) => (
                    <option key={day} value={day}>
                      {day}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field">
                <label>ميعاد المجموعة</label>
                <input
                  type="time"
                  value={newGroup.time}
                  onChange={(e) =>
                    setNewGroup({ ...newGroup, time: e.target.value })
                  }
                />
              </div>
            </div>

            <div className="actions">
              <button onClick={saveGroup}>
                {isEditing ? "حفظ التعديل" : "حفظ المجموعة"}
              </button>

              <button className="delete" onClick={cancelForm}>
                إلغاء
              </button>
            </div>
          </section>
        )}

        <section className="table-card">
          <h2>قائمة المجموعات</h2>

          <table>
            <thead>
              <tr>
                <th>اسم المجموعة</th>
                <th>السنة</th>
                <th>المادة</th>
                <th>المدرس</th>
                <th>اليوم</th>
                <th>الميعاد</th>
                <th>عدد الطلاب</th>
                <th>إجراء</th>
              </tr>
            </thead>

            <tbody>
              {groups.length === 0 ? (
                <tr>
                  <td colSpan="8">لا توجد مجموعات مضافة حتى الآن</td>
                </tr>
              ) : (
                groups.map((group) => (
                  <tr key={group.id}>
                    <td>{group.name}</td>
                    <td>{shortGradeName(group.grade)}</td>
                    <td>{group.subject}</td>
                    <td>{group.teacher}</td>
                    <td>{group.day}</td>
                    <td>{group.time}</td>
                    <td>{(group.students || []).length}</td>
                    <td>
                      <button onClick={() => openGroup(group)}>
                        إدارة الطلاب
                      </button>

                      <button onClick={() => openEditForm(group)}>
                        تعديل
                      </button>

                      {role === "admin" && (
                        <button
                          className="delete"
                          onClick={() => deleteGroup(group.id)}
                        >
                          حذف
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </section>

        {selectedGroup && (
          <section className="form-card">
            <h2>طلاب مجموعة: {selectedGroup.name}</h2>

            <div className="search-card">
              <input
                placeholder="ادخل كود الطالب"
                value={studentCode}
                onChange={(e) => setStudentCode(e.target.value)}
              />

              <button onClick={addStudentToGroup}>إضافة الطالب</button>
            </div>

            <section className="table-card">
              <h2>الطلاب داخل المجموعة</h2>

              <table>
                <thead>
                  <tr>
                    <th>كود الطالب</th>
                    <th>اسم الطالب</th>
                    <th>الصف</th>
                    <th>رقم الطالب</th>
                    <th>إجراء</th>
                  </tr>
                </thead>

                <tbody>
                  {!selectedGroup.students ||
                  selectedGroup.students.length === 0 ? (
                    <tr>
                      <td colSpan="5">لا يوجد طلاب داخل هذه المجموعة</td>
                    </tr>
                  ) : (
                    selectedGroup.students.map((student) => (
                      <tr key={student.code}>
                        <td>{student.code}</td>
                        <td>{student.name}</td>
                        <td>{shortGradeName(student.grade)}</td>
                        <td>{student.phone}</td>
                        <td>
                          <button
                            className="delete"
                            onClick={() => removeStudentFromGroup(student.code)}
                          >
                            حذف من المجموعة
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </section>
          </section>
        )}
      </main>
    </div>
  );
}

export default Groups;