import Nav from "../components/Nav";
import VacationsPage from "../components/vacations/VacationsPage";

export default function Vacaciones() {
  return (
    <div style={{ minHeight: "100vh", background: "var(--color-bg)" }}>
      <Nav />
      <VacationsPage />
    </div>
  );
}
