import { useState, useEffect } from "react";
import { api } from "./api";

export default function TicketDetails({ ticket, canEdit }) {
  const [details, setDetails] = useState({ messages: [], history: [] });
  const [body, setBody] = useState("");

  async function load() {
    const res = await api(`/api/tickets/${ticket.id}/details`);
    setDetails(await res.json());
  }

  useEffect(() => {
    load();
  }, [ticket.status, ticket.priority, ticket.agent_id]);

  async function save(isInternal) {
    const res = await api(`/api/tickets/${ticket.id}/messages`, "POST", { body, is_internal: isInternal });
    if (!res.ok) return alert((await res.json()).message);
    setBody("");
    load();
  }

  return (
    <div>
      <p>{ticket.description}</p>

      <h4>Replies and notes</h4>
      {details.messages.map((m) => (
        <p key={m.id}>
          <strong>{m.name}</strong> ({m.is_internal ? "Internal note" : "Reply"}): {m.body}
        </p>
      ))}

      {canEdit && (
        <>
          <textarea placeholder="Write here" value={body} onChange={(e) => setBody(e.target.value)} />
          <button onClick={() => save(false)}>Record reply</button>
          <button onClick={() => save(true)}>Add internal note</button>
        </>
      )}

      <h4>History</h4>
      {details.history.map((h) => (
        <p key={h.id}>{new Date(h.created_at).toLocaleString()}: {h.name} changed to {h.action}</p>
      ))}
    </div>
  );
}