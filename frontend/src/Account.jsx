import { useState } from "react";
import { api } from "./api";

export default function Account() {
  const [message, setMessage] = useState("");
  const user = JSON.parse(localStorage.getItem("user"));

  async function send(e, path, method) {
    e.preventDefault();
    const form = e.target;
    const res = await api(path, method, Object.fromEntries(new FormData(form)));
    setMessage((await res.json()).message);
    if (res.ok) form.reset();
  }

  return (
    <>
      <h2>Account</h2>
      <p>{message}</p>

      <form onSubmit={(e) => send(e, "/api/password", "PUT")}>
        <h3>Change my password</h3>
        <input name="current" type="password" placeholder="Current password" />
        <input name="next" type="password" placeholder="New password (8+ characters)" />
        <button>Change password</button>
      </form>

      {user.role === "admin" && (
        <form onSubmit={(e) => send(e, "/api/agents", "POST")}>
          <h3>Add an agent</h3>
          <input name="name" maxLength="100" placeholder="Agent name" />
          <input name="email" type="email" placeholder="Agent email" />
          <input name="password" type="password" placeholder="Temporary password (8+ characters)" />
          <button>Create agent</button>
        </form>
      )}
    </>
  );
}