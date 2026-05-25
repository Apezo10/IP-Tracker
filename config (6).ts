import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import "./admin.css";

export function AdminApp() {
  const [token, setToken] = useState("");
  return (
    <main className="admin-shell">
      <header>
        <p>Remote Auth</p>
        <h1>Admin Console</h1>
      </header>
      <section className="panel">
        <label>
          Admin session token
          <input value={token} onChange={(event) => setToken(event.target.value)} placeholder="Paste admin bearer token" />
        </label>
        <p className="note">Admin pages manage accounts and auth audit events only. Local network scan data is never uploaded here.</p>
      </section>
      <AdminData token={token} />
    </main>
  );
}

function AdminData({ token }: { token: string }) {
  const [users, setUsers] = useState<unknown[]>([]);
  async function loadUsers() {
    const response = await fetch("/api/admin/users", { headers: { authorization: `Bearer ${token}` } });
    setUsers(await response.json());
  }
  return (
    <section className="panel">
      <button onClick={loadUsers}>Load users</button>
      <pre>{JSON.stringify(users, null, 2)}</pre>
    </section>
  );
}

createRoot(document.getElementById("root")!).render(<AdminApp />);
