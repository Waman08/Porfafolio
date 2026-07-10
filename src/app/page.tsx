/* ============================================
 * Página Root — Redirect al Dashboard
 * ============================================ */
import { redirect } from "next/navigation";

export default function Home() {
  redirect("/dashboard");
}
