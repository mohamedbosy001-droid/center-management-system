import { useEffect, useState } from "react";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { db } from "./firebase";
import "./App.css";

import Student from "./pages/student";
import Groups from "./pages/groups";
import OpenSession from "./pages/opensession";
import Attendance from "./pages/attendance";
import Exams from "./pages/exams";
import GeneralDefinitions from "./pages/generaldefinitions";
import WhatsAppPage from "./pages/whatsapp";
import Reports from "./pages/reports";
import Settings from "./pages/settings";

const centerCodes = {
  centerA: "1123AB",
  centerB: "2245CD",
  centerC: "3378EF",
  centerD: "4490KL",
};

const allPermissions = [
  "students",
  "groups",
  "openSession",
  "exams",
  "attendance",
  "generalDefinitions",
  "whatsapp",
  "reports",
  "settings",
  "deleteStudent",
  "deleteGroup",
  "deleteSession",
  "deleteExam",
  "deleteDegree",
];

const defaultUsers = [
  {
    username: "adminA",
    password: "123456",
    role: "admin",
    centerId: "centerA",
    centerCode: "1123",
    centerName: "السنتر A",
    permissions: allPermissions,
  },
  {
    username: "adminB",
    password: "123456",
    role: "admin",
    centerId: "centerB",
    centerCode: "2245",
    centerName: "السنتر B",
    permissions: allPermissions,
  },
  {
    username: "adminC",
    password: "123456",
    role: "admin",
    centerId: "centerC",
    centerCode: "3378",
    centerName: "السنتر C",
    permissions: allPermissions,
  },
  {
    username: "adminD",
    password: "123456",
    role: "admin",
    centerId: "centerD",
    centerCode: "4490",
    centerName: "السنتر D",
    permissions: allPermissions,
  },
];

function App() {
  const [loggedIn, setLoggedIn] = useState(() => {
    return localStorage.getItem("isLoggedIn") === "true";
  });

  const [currentPage, setCurrentPage] = useState("students");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [centerCode, setCenterCode] = useState("");
  const [users, setUsers] = useState(defaultUsers);

  const currentCenterId = localStorage.getItem("centerId") || "centerA";

  useEffect(() => {
    async function loadUsers() {
      try {
        const usersDoc = await getDoc(doc(db, "definitions", "users"));

        if (usersDoc.exists()) {
          const firebaseUsers = usersDoc.data().items || [];
          const mergedUsers = [...firebaseUsers];

          defaultUsers.forEach((defaultUser) => {
            const index = mergedUsers.findIndex(
              (user) => user.username === defaultUser.username
            );

            if (index === -1) {
              mergedUsers.push(defaultUser);
            } else {
              mergedUsers[index] = {
                ...defaultUser,
                ...mergedUsers[index],
                centerCode:
                  mergedUsers[index].centerCode ||
                  centerCodes[mergedUsers[index].centerId] ||
                  defaultUser.centerCode,
              };
            }
          });

          await setDoc(doc(db, "definitions", "users"), {
            items: mergedUsers,
          });

          setUsers(mergedUsers);
          localStorage.setItem("appUsers", JSON.stringify(mergedUsers));
        } else {
          await setDoc(doc(db, "definitions", "users"), {
            items: defaultUsers,
          });

          setUsers(defaultUsers);
          localStorage.setItem("appUsers", JSON.stringify(defaultUsers));
        }
      } catch (error) {
        console.error("Error loading users:", error);

        const savedUsers = localStorage.getItem("appUsers");
        if (savedUsers) {
          setUsers(JSON.parse(savedUsers));
        } else {
          setUsers(defaultUsers);
        }
      }
    }

    loadUsers();
  }, []);

  function hasPermission(permission) {
    const role = localStorage.getItem("userRole");
    const permissions = JSON.parse(
      localStorage.getItem("userPermissions") || "[]"
    );

    if (role === "admin") return true;
    return permissions.includes(permission);
  }

  function goToPage(page) {
    if (!hasPermission(page)) {
      alert("ليس لديك صلاحية الدخول إلى هذه الصفحة");
      setCurrentPage("students");
      return;
    }

    setCurrentPage(page);
  }

  function handleLogin() {
    const foundUser = users.find(
      (user) =>
        String(user.username).trim() === username.trim() &&
        String(user.password).trim() === password.trim()
    );

    if (!foundUser) {
      alert("اسم المستخدم أو كلمة المرور غير صحيحة");
      return;
    }

    const correctCenterCode =
      foundUser.centerCode || centerCodes[foundUser.centerId];

    if (String(correctCenterCode).trim() !== centerCode.trim()) {
      alert("كود السنتر غير صحيح");
      return;
    }

    localStorage.setItem("isLoggedIn", "true");
    localStorage.setItem("userRole", foundUser.role);
    localStorage.setItem("username", foundUser.username);
    localStorage.setItem("centerId", foundUser.centerId || "centerA");
    localStorage.setItem("centerName", foundUser.centerName || "السنتر A");
    localStorage.setItem(
      "userPermissions",
      JSON.stringify(foundUser.permissions || [])
    );

    setLoggedIn(true);
    setCurrentPage("students");
  }

  function logout() {
    localStorage.removeItem("isLoggedIn");
    localStorage.removeItem("userRole");
    localStorage.removeItem("username");
    localStorage.removeItem("centerId");
    localStorage.removeItem("centerName");
    localStorage.removeItem("userPermissions");

    setLoggedIn(false);
    setCurrentPage("students");
    setUsername("");
    setPassword("");
    setCenterCode("");
  }

  const pageProps = {
    setCurrentPage: goToPage,
    centerId: currentCenterId,
  };

  if (loggedIn) {
    if (!hasPermission(currentPage)) {
      alert("ليس لديك صلاحية الدخول إلى هذه الصفحة");
      setCurrentPage("students");
      return <Student {...pageProps} />;
    }

    if (currentPage === "groups") return <Groups {...pageProps} />;
    if (currentPage === "openSession") return <OpenSession {...pageProps} />;
    if (currentPage === "exams") return <Exams {...pageProps} />;
    if (currentPage === "attendance") return <Attendance {...pageProps} />;
    if (currentPage === "generalDefinitions") {
      return <GeneralDefinitions {...pageProps} />;
    }
    if (currentPage === "whatsapp") return <WhatsAppPage {...pageProps} />;
    if (currentPage === "reports") return <Reports {...pageProps} />;

    if (currentPage === "settings") {
      return (
        <Settings {...pageProps} setLoggedIn={setLoggedIn} logout={logout} />
      );
    }

    return <Student {...pageProps} />;
  }

  return (
    <div className="page">
      <div className="card">
        <div className="left">
          <div className="logo">🎓</div>

          <h1>إدارة السنتر</h1>
          <p className="subtitle">نظام إدارة مراكز التعليم</p>

          <h2>مرحباً بك مجدداً</h2>
          <p className="hint">الرجاء تسجيل الدخول للمتابعة</p>

          <input
            placeholder="اسم المستخدم"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
          />

          <input
            placeholder="كلمة المرور"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />

          <input
            placeholder="كود السنتر"
            value={centerCode}
            onChange={(e) => setCenterCode(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") handleLogin();
            }}
          />

          <button className="login" onClick={handleLogin}>
            تسجيل الدخول
          </button>

          <p className="copy">©️ 2026 نظام إدارة السنتر</p>
        </div>

        <div className="right">
          <div className="circle">
            <div className="icon i1">🎓</div>
            <div className="icon i2">👨‍🏫</div>
            <div className="icon i3">📋</div>
            <div className="icon i4">📚</div>
            <div className="shield">✓</div>
          </div>

          <h2>منصة متكاملة لإدارة سنترك التعليمي</h2>
          <p>إدارة ذكية.. لمستقبل أفضل</p>

          <div className="dots">
            <span></span>
            <span></span>
            <span></span>
          </div>
        </div>
      </div>
    </div>
  );
}

export default App;