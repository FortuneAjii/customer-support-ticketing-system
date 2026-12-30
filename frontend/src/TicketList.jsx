import { useState, useEffect } from "react";
import { api } from "./api";
import TicketDetails from "./TicketDetails";

export default function TicketList({ tickets, onSaved }) {
  const [agents, setAgents] = useState([]);
  const [openId, setOpenId] = useState(null);
  const user = JSON.parse(localStorage.getItem("user"));
  const isAdmin = user.role === "admin";

  useEffect(() => {
    api("/api/agents").then((res) => res.json()).then(setAgents);
  }, []);

  async function update(id, change) {
    const res = await api(`/api/tickets/${id}`, "PUT", change);
    if (!res.ok) alert((await res.json()).message);
    onSaved();
  }

  if (tickets.length === 0) return <p className="muted">No tickets found.</p>;

  return tickets.map((t) => {
    const canEdit = isAdmin || t.agent_id === user.id;
    return (
      <div key={t.id} className="card">
        <div>
          <strong>{t.number}</strong>
          <span className={`badge ${t.status.replace(" ", "-")}`}>{t.status}</span>
          <span className={`badge ${t.priority}`}>{t.priority} priority</span>
        </div>
        <h3>{t.subject}</h3>
        <div className="muted">{t.customer_name} | {t.category}</div>

        <div className="controls">
          <label>Priority
            <select value={t.priority} disabled={!canEdit} onChange={(e) => update(t.id, { priority: e.target.value })}>
              <option>Low</option>
              <option>Medium</option>
              <option>High</option>
            </select>
          </label>
          <label>Status
            <select value={t.status} disabled={!canEdit} onChange={(e) => update(t.id, { status: e.target.value })}>
              <option>Open</option>
              <option>In Progress</option>
              <option>Resolved</option>
              <option>Closed</option>
            </select>
          </label>
          <label>Agent
            <select value={t.agent_id || ""} disabled={!isAdmin} onChange={(e) => update(t.id, { agent_id: e.target.value })}>
              <option value="">Unassigned</option>
              {agents.map((a) => (
                <option key={a.id} value={a.id}>{a.name}</option>
              ))}
            </select>
          </label>
        </div>

        <button onClick={() => setOpenId(openId === t.id ? null : t.id)}>
          {openId === t.id ? "Close" : "View details"}
        </button>
        {openId === t.id && <TicketDetails ticket={t} canEdit={canEdit} />}
      </div>
    );
  });
}