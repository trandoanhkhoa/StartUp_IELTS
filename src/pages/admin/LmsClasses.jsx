import { Navigate, useSearchParams } from "react-router-dom";
import TeacherClassesPage from "@/pages/teacher/class.jsx";

export function AdminClasses() {
  return <TeacherClassesPage adminView />;
}

export function LegacyClassDetail() {
  const [params] = useSearchParams();
  const id = params.get("id");
  return <Navigate replace to={id ? `/admin-class/${encodeURIComponent(id)}/work` : "/admin-class"} />;
}
