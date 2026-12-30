import { useState, useEffect } from "react";
import { api } from "./api";
import TicketList from "./TicketList";
import Summary from "./Summary";
import Account from "./Account";

const API = "/api/tickets";
const EMPTY = { customer_name: "", subject: "", description: "", category: "Complaint" };

export default function App() {
  const [tickets, setTickets] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [message, setMessage] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("All");

  async function load() {
    const res = await api(API);
    setTickets(await res.json());
  }

  useEffect(() => {
    load();
  }, []);

  function handleChange(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const res = await api(API, "POST", form);
    setMessage((await res.json()).message);
    if (res.ok) {
      setForm(EMPTY);
      load();
    }
  }

  const shown = tickets.filter((t) => {
    const text = `${t.number} ${t.subject} ${t.customer_name}`.toLowerCase();
    return text.includes(search.toLowerCase()) && (status === "All" || t.status === status);
  });

  return (
    <main>
      <h1>BTravels Help Desk</h1>
      <Summary tickets={tickets} />
    
      <form onSubmit={handleSubmit}>
        <h2>New Ticket</h2>
        <input name="customer_name" maxLength="100" placeholder="Customer name" value={form.customer_name} onChange={handleChange} />
        <input name="subject" maxLength="150" placeholder="Subject" value={form.subject} onChange={handleChange} />
        <textarea name="description" placeholder="What happened?" value={form.description} onChange={handleChange} />
        <select name="category" value={form.category} onChange={handleChange}>
          <option>Complaint</option>
          <option>Enquiry</option>
          <option>Support</option>
        </select>
        <button>Create ticket</button>
      </form>
      <p>{message}</p>

      <input placeholder="Search number, subject or customer" value={search} onChange={(e) => setSearch(e.target.value)} />
      <select value={status} onChange={(e) => setStatus(e.target.value)}>
        <option>All</option>
        <option>Open</option>
        <option>In Progress</option>
        <option>Resolved</option>
        <option>Closed</option>
      </select>

      <TicketList tickets={shown} onSaved={load} />
      <Account />
    </main>
  );
}