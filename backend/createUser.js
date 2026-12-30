import "dotenv/config";
import bcrypt from "bcryptjs";
import pg from "pg";

const [name, email, password, role] = process.argv.slice(2);
const db = new pg.Pool({ connectionString: process.env.DATABASE_URL });

const hash = await bcrypt.hash(password, 10);
await db.query(
  "INSERT INTO users (name, email, password_hash, role) VALUES ($1, $2, $3, $4)",
  [name, email.toLowerCase(), hash, role]
);
console.log("User created");
await db.end();