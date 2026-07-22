import { Navigate } from "react-router-dom";
import Cookies from "js-cookie";

const ProtectedRoute = ({ children, mail }) => {
  const token = Cookies.get("sessionToken");
  if (!mail || !token) return <Navigate to="/" replace />;
  return children;
};

export default ProtectedRoute;
