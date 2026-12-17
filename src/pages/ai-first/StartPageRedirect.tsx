// @summary "/" lands on the person's start page: Wingz home (default for new accounts) or the classic Dashboard.

import { Navigate } from "react-router-dom";
import { useAiFirstStore } from "@/store/aiFirst";

export default function StartPageRedirect() {
  const startPage = useAiFirstStore((s) => s.startPage);
  const welcomed = useAiFirstStore((s) => s.welcomed);
  if (!welcomed) return <Navigate to="/welcome" replace />;
  return <Navigate to={startPage === "dashboard" ? "/home/dashboard" : "/home/wingz"} replace />;
}
