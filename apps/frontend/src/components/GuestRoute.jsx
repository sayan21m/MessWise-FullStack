import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";

export function GuestRoute({ children }) {
  const { isAuthenticated } = useAuth();

  if (isAuthenticated) {
    return <Navigate to="/app" replace />;
  }

  return children;
}
