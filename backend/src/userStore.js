import mysql from "mysql2/promise";

export async function createUserStore(
  config,
  pool = mysql.createPool({
    host: config.host,
    port: config.port,
    database: config.database,
    user: config.user,
    password: config.password,
    allowPublicKeyRetrieval: ["localhost", "127.0.0.1", "::1"].includes(
      config.host.toLowerCase()
    ),
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
  })
) {
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS users (
      id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(100) NOT NULL,
      email VARCHAR(254) NOT NULL UNIQUE,
      password_hash VARCHAR(255) NOT NULL,
      email_verified BOOLEAN NOT NULL DEFAULT TRUE,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  return {
    async findByEmail(email) {
      const [rows] = await pool.execute(
        "SELECT id, name, email FROM users WHERE email = ?",
        [email]
      );
      return rows[0];
    },
    async findCredentialsByEmail(email) {
      const [rows] = await pool.execute(
        "SELECT id, name, email, password_hash AS passwordHash FROM users WHERE email = ?",
        [email]
      );
      return rows[0];
    },
    async findById(id) {
      const [rows] = await pool.execute(
        "SELECT id, name, email FROM users WHERE id = ?",
        [id]
      );
      return rows[0];
    },
    async create(user) {
      return pool.execute(
        "INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)",
        [user.name, user.email, user.passwordHash]
      );
    },
    close() {
      return pool.end();
    },
  };
}
