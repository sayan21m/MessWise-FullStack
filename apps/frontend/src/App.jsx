import { Navigate, Route, Routes } from "react-router-dom";
import { AppShell } from "./components/app/AppShell.jsx";
import { GuestRoute } from "./components/GuestRoute.jsx";
import { ProtectedRoute } from "./components/ProtectedRoute.jsx";
import { AcceptInvitation } from "./pages/AcceptInvitation.jsx";
import { Dashboard } from "./pages/Dashboard.jsx";
import { Login } from "./pages/Login.jsx";
import { MessDetail } from "./pages/MessDetail.jsx";
import { Register } from "./pages/Register.jsx";
import { VerifyEmail } from "./pages/VerifyEmail.jsx";

export default function App() {
  return (
    <Routes>
      <Route
        path="/"
        element={
          <GuestRoute>
            <Login />
          </GuestRoute>
        }
      />
      <Route
        path="/register"
        element={
          <GuestRoute>
            <Register />
          </GuestRoute>
        }
      />
      <Route path="/verify-email" element={<VerifyEmail />} />
      <Route path="/accept-invitation" element={<AcceptInvitation />} />

      <Route
        path="/app"
        element={
          <ProtectedRoute>
            <AppShell />
          </ProtectedRoute>
        }
      >
        <Route index element={<Dashboard />} />
        <Route path="messes/:messId" element={<MessDetail />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
