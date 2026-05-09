import { useAuth } from "../context/AuthContext";

export default function AdminGuard({ children }) {
  const { user, authLoading, profileLoading } = useAuth();

  if (authLoading || profileLoading || user === undefined) {
    return null;
  }

  if (!user || !user.isAdmin) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-card border border-border rounded-2xl p-6 text-center">
          <h1 className="text-xl font-bold text-foreground mb-2">წვდომა შეზღუდულია</h1>
          <p className="text-sm text-muted-foreground">
            ადმინის პანელზე წვდომა აქვს მხოლოდ მომხმარებელს, რომლის profiles.role არის admin.
          </p>
        </div>
      </div>
    );
  }

  return children;
}
