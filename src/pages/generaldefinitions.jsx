import { useEffect, useState } from "react";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { db } from "../firebase";
import "./generaldefinitions.css";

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

const permissionsList = [
  { key: "students", label: "تعريفات الطالب" },
  { key: "groups", label: "المجموعات" },
  { key: "openSession", label: "فتح الحصة" },
  { key: "exams", label: "الامتحانات" },
  { key: "attendance", label: "الحضور والغياب" },
  { key: "generalDefinitions", label: "تعريفات عامة" },
  { key: "whatsapp", label: "واتساب" },
  { key: "reports", label: "التقارير" },
  { key: "settings", label: "الإعدادات" },
  { key: "deleteStudent", label: "حذف طالب" },
  { key: "deleteGroup", label: "حذف مجموعة" },
  { key: "deleteSession", label: "حذف حصة" },
  { key: "deleteExam", label: "حذف امتحان" },
  { key: "deleteDegree", label: "حذف درجة طالب" },
];

function GeneralDefinitions({ setCurrentPage, centerId }) {
  const role = localStorage.getItem("userRole");
  const currentCenterId = centerId || localStorage.getItem("centerId") || "center1";
  const currentCenterName =
    localStorage.getItem("centerName") || "السنتر الأول";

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

  const defaultUsers = [
    {
      username: "admin",
      password: "123456",
      role: "admin",
      centerId: "center1",
      centerName: "السنتر الأول",
      permissions: permissionsList.map((p) => p.key),
    },
  ];

  const [activeSection, setActiveSection] = useState("subjects");
  const [newValue, setNewValue] = useState("");
  const [editIndex, setEditIndex] = useState(null);

  const [userForm, setUserForm] = useState({
    username: "",
    password: "",
    role: "employee",
    centerId: currentCenterId,
    centerName: currentCenterName,
    permissions: [],
  });

  const [subjects, setSubjects] = useState(defaultSubjects);
  const [grades, setGrades] = useState(defaultGrades);
  const [users, setUsers] = useState(defaultUsers);
  const [allUsers, setAllUsers] = useState(defaultUsers);

  useEffect(() => {
    async function loadDefinitions() {
      try {
        const subjectsDoc = await getDoc(
          doc(db, "definitions", `subjects_${currentCenterId}`)
        );
        const gradesDoc = await getDoc(
          doc(db, "definitions", `grades_${currentCenterId}`)
        );
        const usersDoc = await getDoc(doc(db, "definitions", "users"));

        const subjectsData = subjectsDoc.exists()
          ? subjectsDoc.data().items || defaultSubjects
          : defaultSubjects;

        const gradesData = gradesDoc.exists()
          ? gradesDoc.data().items || defaultGrades
          : defaultGrades;

        const allUsersData = usersDoc.exists()
          ? usersDoc.data().items || defaultUsers
          : defaultUsers;

        const centerUsersData = allUsersData.filter(
          (user) => !user.centerId || user.centerId === currentCenterId
        );

        setSubjects(subjectsData);
        setGrades(gradesData);
        setAllUsers(allUsersData);
        setUsers(centerUsersData);

        localStorage.setItem("appSubjects", JSON.stringify(subjectsData));
        localStorage.setItem("appGrades", JSON.stringify(gradesData));
        localStorage.setItem("appUsers", JSON.stringify(allUsersData));

        if (!subjectsDoc.exists()) {
          await setDoc(doc(db, "definitions", `subjects_${currentCenterId}`), {
            centerId: currentCenterId,
            items: defaultSubjects,
          });
        }

        if (!gradesDoc.exists()) {
          await setDoc(doc(db, "definitions", `grades_${currentCenterId}`), {
            centerId: currentCenterId,
            items: defaultGrades,
          });
        }

        if (!usersDoc.exists()) {
          await setDoc(doc(db, "definitions", "users"), {
            items: defaultUsers,
          });
        }
      } catch (error) {
        console.error("Error loading definitions:", error);
        alert("حصل خطأ أثناء تحميل التعريفات العامة من قاعدة البيانات");
      }
    }

    loadDefinitions();
  }, [currentCenterId]);

  const currentList =
    activeSection === "subjects"
      ? subjects
      : activeSection === "grades"
      ? grades
      : users;

  const title =
    activeSection === "subjects"
      ? "المواد الدراسية"
      : activeSection === "grades"
      ? "السنين الدراسية"
      : "المستخدمين";

  function resetForm() {
    setNewValue("");
    setEditIndex(null);
    setUserForm({
      username: "",
      password: "",
      role: "employee",
      centerId: currentCenterId,
      centerName: currentCenterName,
      permissions: [],
    });
  }

  function openUsersSection() {
    if (role !== "admin") {
      alert("ليس لديك صلاحية الدخول إلى المستخدمين");
      setActiveSection("subjects");
      return;
    }

    setActiveSection("users");
    resetForm();
  }

  async function saveList(newList) {
    try {
      if (activeSection === "subjects") {
        setSubjects(newList);
        localStorage.setItem("appSubjects", JSON.stringify(newList));
        await setDoc(doc(db, "definitions", `subjects_${currentCenterId}`), {
          centerId: currentCenterId,
          items: newList,
        });
      }

      if (activeSection === "grades") {
        setGrades(newList);
        localStorage.setItem("appGrades", JSON.stringify(newList));
        await setDoc(doc(db, "definitions", `grades_${currentCenterId}`), {
          centerId: currentCenterId,
          items: newList,
        });
      }
    } catch (error) {
      console.error("Error saving list:", error);
      alert("حصل خطأ أثناء حفظ التعريفات في قاعدة البيانات");
    }
  }

  async function saveUsers(newCenterUsers) {
    try {
      const otherCentersUsers = allUsers.filter(
        (user) => user.centerId && user.centerId !== currentCenterId
      );

      const updatedAllUsers = [...otherCentersUsers, ...newCenterUsers];

      setUsers(newCenterUsers);
      setAllUsers(updatedAllUsers);

      localStorage.setItem("appUsers", JSON.stringify(updatedAllUsers));
      await setDoc(doc(db, "definitions", "users"), {
        items: updatedAllUsers,
      });
    } catch (error) {
      console.error("Error saving users:", error);
      alert("حصل خطأ أثناء حفظ المستخدمين في قاعدة البيانات");
    }
  }

  async function addOrEditItem() {
    if (!newValue.trim()) {
      alert("اكتبي الاسم الأول");
      return;
    }

    let updatedList = [...currentList];

    if (editIndex !== null) {
      updatedList[editIndex] = newValue;
      setEditIndex(null);
    } else {
      if (updatedList.includes(newValue)) {
        alert("العنصر ده موجود بالفعل");
        return;
      }

      updatedList.push(newValue);
    }

    await saveList(updatedList);
    setNewValue("");
    alert("تم الحفظ بنجاح");
  }

  async function addOrEditUser() {
    if (role !== "admin") {
      alert("ليس لديك صلاحية تعديل المستخدمين");
      return;
    }

    if (!userForm.username.trim() || !userForm.password.trim()) {
      alert("اكتبي اسم المستخدم وكلمة المرور");
      return;
    }

    let updatedUsers = [...users];

    const usernameExists = allUsers.some(
      (user, index) =>
        user.username === userForm.username &&
        (!isEditingUser() || users[index]?.username !== userForm.username)
    );

    if (usernameExists && !isEditingUser()) {
      alert("اسم المستخدم موجود بالفعل");
      return;
    }

    const userToSave = {
      ...userForm,
      centerId: currentCenterId,
      centerName: currentCenterName,
      permissions:
        userForm.role === "admin"
          ? permissionsList.map((p) => p.key)
          : userForm.permissions,
    };

    if (isEditingUser()) {
      updatedUsers[editIndex] = userToSave;
    } else {
      updatedUsers.push(userToSave);
    }

    await saveUsers(updatedUsers);
    resetForm();
    alert("تم حفظ المستخدم بنجاح");
  }

  function isEditingUser() {
    return activeSection === "users" && editIndex !== null;
  }

  function editItem(index) {
    if (activeSection === "users") {
      if (role !== "admin") {
        alert("ليس لديك صلاحية تعديل المستخدمين");
        return;
      }

      setUserForm({
        ...users[index],
        centerId: currentCenterId,
        centerName: currentCenterName,
      });
      setEditIndex(index);
      return;
    }

    setNewValue(currentList[index]);
    setEditIndex(index);
  }

  async function deleteItem(index) {
    if (activeSection === "users") {
      if (role !== "admin") {
        alert("ليس لديك صلاحية حذف المستخدمين");
        return;
      }

      if (users[index].username === "admin") {
        alert("لا يمكن حذف صاحب السنتر الأساسي");
        return;
      }

      const confirmDelete = window.confirm("هل تريدين حذف هذا المستخدم؟");
      if (!confirmDelete) return;

      const updatedUsers = users.filter((_, i) => i !== index);
      await saveUsers(updatedUsers);
      resetForm();
      alert("تم حذف المستخدم بنجاح");
      return;
    }

    const confirmDelete = window.confirm("هل تريدين حذف هذا العنصر؟");
    if (!confirmDelete) return;

    const updatedList = currentList.filter((_, i) => i !== index);
    await saveList(updatedList);
    alert("تم الحذف بنجاح");
  }

  function togglePermission(permissionKey) {
    if (userForm.role === "admin") return;

    const exists = userForm.permissions.includes(permissionKey);

    setUserForm({
      ...userForm,
      permissions: exists
        ? userForm.permissions.filter((p) => p !== permissionKey)
        : [...userForm.permissions, permissionKey],
    });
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

        <div className="menu-item active">🧩 تعريفات عامة</div>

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
            <h1>🧩 التعريفات العامة</h1>
            <p>إدارة المواد الدراسية والسنين الدراسية والمستخدمين</p>
          </div>
        </div>

        <div className="definition-tabs">
          <button
            className={activeSection === "subjects" ? "def-tab active" : "def-tab"}
            onClick={() => {
              setActiveSection("subjects");
              resetForm();
            }}
          >
            📚 المواد الدراسية
          </button>

          <button
            className={activeSection === "grades" ? "def-tab active" : "def-tab"}
            onClick={() => {
              setActiveSection("grades");
              resetForm();
            }}
          >
            🎓 السنين الدراسية
          </button>

          {role === "admin" && (
            <button
              className={activeSection === "users" ? "def-tab active" : "def-tab"}
              onClick={openUsersSection}
            >
              👥 المستخدمين
            </button>
          )}
        </div>

        {activeSection !== "users" && (
          <section className="form-card">
            <h2>{title}</h2>

            <div className="definition-actions">
              <input
                placeholder={`اكتبي اسم ${title}`}
                value={newValue}
                onChange={(e) => setNewValue(e.target.value)}
              />

              <button onClick={addOrEditItem}>
                {editIndex !== null ? "حفظ التعديل" : "إضافة"}
              </button>
            </div>
          </section>
        )}

        {activeSection === "users" && role === "admin" && (
          <section className="form-card">
            <h2>{isEditingUser() ? "تعديل مستخدم" : "إضافة مستخدم جديد"}</h2>

            <div className="form-grid">
              <div className="field">
                <label>اسم المستخدم</label>
                <input
                  value={userForm.username}
                  onChange={(e) =>
                    setUserForm({ ...userForm, username: e.target.value })
                  }
                  placeholder="ادخل الاسم"
                />
              </div>

              <div className="field">
                <label>كلمة المرور</label>
                <input
                  value={userForm.password}
                  onChange={(e) =>
                    setUserForm({ ...userForm, password: e.target.value })
                  }
                  placeholder="ادخل الباسورد"
                />
              </div>

              <div className="field">
                <label>نوع المستخدم</label>
                <select
                  value={userForm.role}
                  onChange={(e) =>
                    setUserForm({
                      ...userForm,
                      role: e.target.value,
                      permissions:
                        e.target.value === "admin"
                          ? permissionsList.map((p) => p.key)
                          : [],
                    })
                  }
                >
                  <option value="employee">موظف</option>
                  <option value="admin">صاحب السنتر</option>
                </select>
              </div>
            </div>

            <div className="subjects-box">
              <h3>الصلاحيات</h3>

              <div className="subjects-grid">
                {permissionsList.map((permission) => (
                  <label className="subject-item" key={permission.key}>
                    <input
                      type="checkbox"
                      checked={
                        userForm.role === "admin" ||
                        userForm.permissions.includes(permission.key)
                      }
                      disabled={userForm.role === "admin"}
                      onChange={() => togglePermission(permission.key)}
                    />
                    <span>{permission.label}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="actions">
              <button onClick={addOrEditUser}>
                {isEditingUser() ? "حفظ التعديل" : "إضافة المستخدم"}
              </button>

              {isEditingUser() && (
                <button className="delete" onClick={resetForm}>
                  إلغاء التعديل
                </button>
              )}
            </div>
          </section>
        )}

        <section className="table-card">
          <h2>عرض {title}</h2>

          <table>
            <thead>
              <tr>
                <th>#</th>
                {activeSection === "users" ? (
                  <>
                    <th>اسم المستخدم</th>
                    <th>كلمة المرور</th>
                    <th>النوع</th>
                    <th>الصلاحيات</th>
                  </>
                ) : (
                  <th>الاسم</th>
                )}
                <th>تعديل</th>
                <th>حذف</th>
              </tr>
            </thead>

            <tbody>
              {currentList.length === 0 ? (
                <tr>
                  <td colSpan="7">لا توجد بيانات</td>
                </tr>
              ) : (
                currentList.map((item, index) => (
                  <tr key={index}>
                    <td>{index + 1}</td>

                    {activeSection === "users" ? (
                      <>
                        <td>{item.username}</td>
                        <td>{item.password}</td>
                        <td>{item.role === "admin" ? "صاحب السنتر" : "موظف"}</td>
                        <td>
                          {item.role === "admin"
                            ? "كل الصلاحيات"
                            : `${item.permissions?.length || 0} صلاحية`}
                        </td>
                      </>
                    ) : (
                      <td>{item}</td>
                    )}

                    <td>
                      <button className="small-btn" onClick={() => editItem(index)}>
                        تعديل
                      </button>
                    </td>

                    <td>
                      <button className="delete" onClick={() => deleteItem(index)}>
                        حذف
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </section>
      </main>
    </div>
  );
}

export default GeneralDefinitions;