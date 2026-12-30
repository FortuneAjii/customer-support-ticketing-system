import "dotenv/config";
import express from "express";
import cors from "cors";
import pg from "pg";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { rateLimit } from "express-rate-limit";

const app = express();
const db = new pg.Pool({ connectionString: process.env.DATABASE_URL });
db.on("error", console.error);
app.set("trust proxy", 1);

app.use(cors());
app.use(express.json());

app.post("/api/login", rateLimit({ windowMs: 15 * 60 * 1000, limit: 10 }), async (req, res) => {
  const { email, password } = req.body;
  const result = await db.query("SELECT * FROM users WHERE email = $1", [String(email).toLowerCase()]);
  const user = result.rows[0];

  if (!user || !(await bcrypt.compare(String(password), user.password_hash))) {
    return res.status(401).json({ message: "Wrong email or password" });
  }

  const info = { id: user.id, name: user.name, role: user.role };
  res.json({ token: jwt.sign(info, process.env.JWT_SECRET, { expiresIn: "8h" }), user: info });
});

// Everything below this needs a login
app.use("/api", (req, res, next) => {
  try {
    req.user = jwt.verify(req.headers.authorization, process.env.JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ message: "Please log in" });
  }
});

app.get("/api/tickets", async (req, res) => {
  const result = await db.query(`
    SELECT tickets.*, 'TKT-' || (1000 + tickets.id) AS number, users.name AS agent_name
    FROM tickets
    LEFT JOIN users ON users.id = tickets.agent_id
    ORDER BY tickets.id DESC
  `);
  res.json(result.rows);
});

app.get("/api/agents", async (req, res) => {
  const result = await db.query("SELECT id, name FROM users WHERE role = 'agent' ORDER BY name");
  res.json(result.rows);
});

app.post("/api/tickets", async (req, res) => {
  const { customer_name, subject, description, category } = req.body;
  if (!customer_name?.trim() || !subject?.trim() || !description?.trim() || !category) {
    return res.status(400).json({ message: "Fill in all fields" });
  }

  await db.query(
    "INSERT INTO tickets (customer_name, subject, description, category) VALUES ($1, $2, $3, $4)",
    [customer_name, subject, description, category]
  );
  res.json({ message: "Ticket created" });
});

app.put("/api/tickets/:id", async (req, res) => {
  const ticket = (await db.query("SELECT * FROM tickets WHERE id = $1", [req.params.id])).rows[0];
  if (!ticket) return res.status(404).json({ message: "Ticket not found" });

  const isAdmin = req.user.role === "admin";
  if (!isAdmin && ticket.agent_id !== req.user.id) {
    return res.status(403).json({ message: "This ticket isn't assigned to you" });
  }

  const priority = req.body.priority ?? ticket.priority;
  const status = req.body.status ?? ticket.status;
  let agentId = ticket.agent_id;
  if (isAdmin && req.body.agent_id !== undefined) agentId = req.body.agent_id || null;

  if (!["Low", "Medium", "High"].includes(priority) ||
      !["Open", "In Progress", "Resolved", "Closed"].includes(status)) {
    return res.status(400).json({ message: "Invalid value" });
  }

  // Update the ticket and record who changed it (the audit trail)
  await db.query(`
    WITH updated AS (
      UPDATE tickets SET priority = $1, status = $2::varchar, agent_id = $3,
        resolved_at = CASE WHEN $2::varchar IN ('Resolved', 'Closed')
                      THEN COALESCE(resolved_at, NOW()) END
      WHERE id = $4
      RETURNING id
    )
    INSERT INTO history (ticket_id, user_id, action)
    SELECT id, $5, $6 FROM updated
  `, [priority, status, agentId, ticket.id, req.user.id,
      `Priority: ${priority}, Status: ${status}, Agent ID: ${agentId ?? "none"}`]);

  res.json({ message: "Ticket updated" });
});

app.get("/api/tickets/:id/details", async (req, res) => {
  const messages = await db.query(`
    SELECT messages.*, users.name FROM messages
    JOIN users ON users.id = messages.user_id
    WHERE ticket_id = $1 ORDER BY messages.id
  `, [req.params.id]);

  const history = await db.query(`
    SELECT history.*, users.name FROM history
    JOIN users ON users.id = history.user_id
    WHERE ticket_id = $1 ORDER BY history.id
  `, [req.params.id]);

  res.json({ messages: messages.rows, history: history.rows });
});

app.post("/api/tickets/:id/messages", async (req, res) => {
  const ticket = (await db.query("SELECT * FROM tickets WHERE id = $1", [req.params.id])).rows[0];
  if (!ticket) return res.status(404).json({ message: "Ticket not found" });

  if (req.user.role !== "admin" && ticket.agent_id !== req.user.id) {
    return res.status(403).json({ message: "This ticket isn't assigned to you" });
  }

  const { body, is_internal } = req.body;
  if (!body?.trim()) return res.status(400).json({ message: "Write something first" });

  await db.query(
    "INSERT INTO messages (ticket_id, user_id, body, is_internal) VALUES ($1, $2, $3, $4)",
    [ticket.id, req.user.id, body.trim(), Boolean(is_internal)]
  );
  res.json({ message: "Saved" });
});

app.get("/api/summary", async (req, res) => {
  const result = await db.query(`
    SELECT COUNT(*) AS total,
      COUNT(*) FILTER (WHERE status IN ('Open', 'In Progress')) AS unresolved,
      COUNT(*) FILTER (WHERE status IN ('Resolved', 'Closed')) AS resolved,
      ROUND(AVG(EXTRACT(EPOCH FROM first_reply - created_at) / 3600), 1) AS response_hours,
      ROUND(AVG(EXTRACT(EPOCH FROM resolved_at - created_at) / 3600), 1) AS resolution_hours
    FROM (
      SELECT *, (SELECT MIN(created_at) FROM messages
                 WHERE ticket_id = tickets.id AND NOT is_internal) AS first_reply
      FROM tickets
    ) AS t
  `);
  res.json(result.rows[0]);
});

app.put("/api/password", async (req, res) => {
  const current = String(req.body.current || "");
  const next = String(req.body.next || "");
  if (next.length < 8 || next.length > 72) {
    return res.status(400).json({ message: "New password must be 8 to 72 characters" });
  }

  const user = (await db.query("SELECT password_hash FROM users WHERE id = $1", [req.user.id])).rows[0];
  if (!(await bcrypt.compare(current, user.password_hash))) {
    return res.status(400).json({ message: "Current password is wrong" });
  }

  await db.query("UPDATE users SET password_hash = $1 WHERE id = $2", [await bcrypt.hash(next, 10), req.user.id]);
  res.json({ message: "Password changed" });
});

app.post("/api/agents", async (req, res) => {
  if (req.user.role !== "admin") return res.status(403).json({ message: "Admins only" });

  const name = String(req.body.name || "").trim();
  const email = String(req.body.email || "").trim().toLowerCase();
  const password = String(req.body.password || "");
  if (!name || !email.includes("@") || password.length < 8 || password.length > 72) {
    return res.status(400).json({ message: "Enter a name, email and password of 8 to 72 characters" });
  }

  const result = await db.query(
    "INSERT INTO users (name, email, password_hash, role) VALUES ($1, $2, $3, 'agent') ON CONFLICT (email) DO NOTHING",
    [name, email, await bcrypt.hash(password, 10)]
  );
  if (result.rowCount === 0) return res.status(400).json({ message: "That email is already used" });
  res.json({ message: "Agent created. Refresh the page to assign tickets to them." });
});

app.listen(process.env.PORT || 5000, () => console.log("Server running"));