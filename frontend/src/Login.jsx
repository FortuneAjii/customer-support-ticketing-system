import { useState } from "react";
import { api } from "./api";

export default function Login({ children }) {
  const [user, setUser] = useState(JSON.parse(localStorage.getItem("user")));
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  async function handleSubmit(e) {
    e.preventDefault();
    const res = await api("/api/login", "POST", { email, password });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return setError(data.message || "Login failed");
    localStorage.setItem("token", data.token);
    localStorage.setItem("user", JSON.stringify(data.user));
    setUser(data.user);
  }

  function logout() {
    localStorage.clear();
    location.reload();
  }

  if (user) {
    return (
      <>
        <p>{user.name} ({user.role}) <button onClick={logout}>Log out</button></p>
        {children}
      </>
    );
  }

  return (
    <form onSubmit={handleSubmit}>
      <h1>BTravels Login</h1>
      <input type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
      <input type="password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} />
      <button>Log in</button>
      <p>{error}</p>
    </form>
  );
}