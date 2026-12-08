import React, { useCallback, useEffect, useState } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import AccessCodePage from "./pages/AccessCodePage";
import GetCodePage from "./pages/GetCodePage";
import WatchPage from "./pages/WatchPage";
import AdminPage from "./pages/AdminPage";

export default function App() {
  const [toastMsg, setToastMsg] = useState("");
  const showToast = useCallback((msg) => setToastMsg(String(msg || "")), []);

  useEffect(() => {
    if (!toastMsg) return;
    const t = setTimeout(() => setToastMsg(""), 3000);
    return () => clearTimeout(t);
  }, [toastMsg]);

  return (
    <>
      <Routes>
        <Route path="/" element={<AccessCodePage showToast={showToast} />} />
        <Route path="/get-code" element={<GetCodePage showToast={showToast} />} />
        <Route path="/watch" element={<WatchPage showToast={showToast} />} />
        <Route path="/admin" element={<AdminPage showToast={showToast} />} />
        <Route path="/admin.html" element={<Navigate to="/admin" replace />} />
        <Route path="/app.html" element={<Navigate to="/watch" replace />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>

      {toastMsg && (
        <div className="toast" role="status">
          {toastMsg}
        </div>
      )}
    </>
  );
}
