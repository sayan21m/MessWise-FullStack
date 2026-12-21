import { Navigate, Route, Routes } from "react-router-dom";
import { AppShell } from "./components/app/AppShell.jsx";
import { GuestRoute } from "./components/GuestRoute.jsx";
import { ProtectedRoute } from "./components/ProtectedRoute.jsx";
import { AcceptInvitation } from "./pages/AcceptInvitation.jsx";
import { Dashboard } from "./pages/Dashboard.jsx";
import { ForgotPassword } from "./pages/ForgotPassword.jsx";
import { Login } from "./pages/Login.jsx";
import { Register } from "./pages/Register.jsx";
import { ResetPassword } from "./pages/ResetPassword.jsx";
import { VerifyEmail } from "./pages/VerifyEmail.jsx";
import MessDashboard from "./pages/MessDashboard.jsx";
import Meals from "./pages/Meals.jsx";
import Members from "./pages/Members.jsx";
import Summary from "./pages/Summary.jsx";
import Transactions from "./pages/Transactions.jsx";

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
      <Route
        path="/forgot-password"
        element={
          <GuestRoute>
            <ForgotPassword />
          </GuestRoute>
        }
      />
      <Route path="/reset-password" element={<ResetPassword />} />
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
      </Route>

      <Route
        path="/app/messes/:messId"
        element={
          <ProtectedRoute>
            <MessDashboard />
          </ProtectedRoute>
        }
      />

      <Route
        path="/app/messes/:messId/transactions"
        element={
          <ProtectedRoute>
            <Transactions />
          </ProtectedRoute>
        }
      />

      <Route
        path="/app/messes/:messId/meals"
        element={
          <ProtectedRoute>
            <Meals />
          </ProtectedRoute>
        }
      />

      <Route
        path="/app/messes/:messId/members"
        element={
          <ProtectedRoute>
            <Members />
          </ProtectedRoute>
        }
      />

      <Route
        path="/app/messes/:messId/summary"
        element={
          <ProtectedRoute>
            <Summary />
          </ProtectedRoute>
        }
      />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
