import { useAuth } from "../context/AuthContext";
import UserDashboard from "./dashboard/UserDashboard";
import AdminDashboard from "./admin/AdminDashboard";

export default function Dashboard() {
  const { user } = useAuth();

  if (!user) return null;

  return user.role === "admin" ? <AdminDashboard /> : <UserDashboard />;
}
