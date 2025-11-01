import { useEffect, useState } from "react";

const API = import.meta.env.VITE_API_URL || "http://localhost:4000";

export default function App() {
  const [drivers, setDrivers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState("");

  async function seed() {
    setMsg("Seeding...");
    try {
      await fetch(`${API}/admin/seed`, { method: "POST" });
      setMsg("Seeded. Reloading drivers...");
      await loadDrivers();
    } catch (e) {
      setMsg("Seed failed");
    }
  }

  async function loadDrivers() {
    setLoading(true);
    try {
      const res = await fetch(`${API}/drivers`);
      const data = await res.json();
      setDrivers(data);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { loadDrivers(); }, []);

  return (
    <div style={{ padding: 20, fontFamily: "ui-sans-serif, system-ui" }}>
      <h1>CrowdCover (Demo)</h1>
      <p>API: {API}</p>
      <div style={{ marginTop: 12 }}>
        <button onClick={seed}>Seed demo data</button>
        <button onClick={loadDrivers} style={{ marginLeft: 8 }}>Reload drivers</button>
        <span style={{ marginLeft: 12 }}>{msg}</span>
      </div>
      <div style={{ marginTop: 20 }}>
        {loading ? <p>Loading…</p> : (
          <ul>
            {drivers.map(d => (
              <li key={d.id}>
                <strong>{d.name}</strong> — {d.city} — {d.car} — Ask ${d.monthlyAsk}/mo
              </li>
            ))}
          </ul>
        )}
        {!loading && drivers.length === 0 && <p>No drivers yet. Click “Seed demo data”.</p>}
      </div>
    </div>
  );
}