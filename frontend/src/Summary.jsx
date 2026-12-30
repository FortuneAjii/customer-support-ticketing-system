import { useState, useEffect } from "react";
import { api } from "./api";

export default function Summary({ tickets }) {
  const [s, setS] = useState(null);

  useEffect(() => {
    api("/api/summary").then((res) => res.json()).then(setS);
  }, [tickets]);

  if (!s) return null;

  return (
    <>
      <div className="stats">
        <div className="stat"><strong>{s.total}</strong>Total tickets</div>
        <div className="stat"><strong>{s.unresolved}</strong>Unresolved</div>
        <div className="stat"><strong>{s.resolved}</strong>Resolved</div>
      </div>
      <p className="muted">
        Average first response: {s.response_hours ?? "-"} hours | Average resolution: {s.resolution_hours ?? "-"} hours
      </p>
    </>
  );
}