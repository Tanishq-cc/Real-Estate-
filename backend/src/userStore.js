import mysql from "mysql2/promise";

export async function createUserStore(
  config,
  pool = mysql.createPool({
    host: config.host,
    port: config.port,
    database: config.database,
    user: config.user,
    password: config.password,
    ssl: config.ssl,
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
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS pending_signups (
      email VARCHAR(254) NOT NULL PRIMARY KEY,
      name VARCHAR(100) NOT NULL,
      password_hash VARCHAR(255) NOT NULL,
      otp_hash BINARY(32) NOT NULL,
      expires_at_ms BIGINT UNSIGNED NOT NULL,
      resend_at_ms BIGINT UNSIGNED NOT NULL,
      attempts TINYINT UNSIGNED NOT NULL DEFAULT 0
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
    async findPendingSignup(email) {
      const [rows] = await pool.execute(
        `SELECT email, name, password_hash AS passwordHash,
          otp_hash AS otpHash, expires_at_ms AS expiresAt,
          resend_at_ms AS resendAt, attempts
        FROM pending_signups WHERE email = ?`,
        [email]
      );
      if (!rows[0]) {
        return undefined;
      }
      return {
        ...rows[0],
        otpHash: Buffer.from(rows[0].otpHash),
        expiresAt: Number(rows[0].expiresAt),
        resendAt: Number(rows[0].resendAt),
        attempts: Number(rows[0].attempts),
      };
    },
    async savePendingSignup(signup) {
      return pool.execute(
        `INSERT INTO pending_signups
          (email, name, password_hash, otp_hash, expires_at_ms, resend_at_ms, attempts)
        VALUES (?, ?, ?, ?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE
          name = VALUES(name),
          password_hash = VALUES(password_hash),
          otp_hash = VALUES(otp_hash),
          expires_at_ms = VALUES(expires_at_ms),
          resend_at_ms = VALUES(resend_at_ms),
          attempts = VALUES(attempts)`,
        [
          signup.email,
          signup.name,
          signup.passwordHash,
          signup.otpHash,
          signup.expiresAt,
          signup.resendAt,
          signup.attempts,
        ]
      );
    },
    async deletePendingSignup(email, otpHash) {
      if (otpHash) {
        return pool.execute(
          "DELETE FROM pending_signups WHERE email = ? AND otp_hash = ?",
          [email, otpHash]
        );
      }
      return pool.execute("DELETE FROM pending_signups WHERE email = ?", [email]);
    },
    async incrementPendingSignupAttempts(email) {
      const [result] = await pool.execute(
        "UPDATE pending_signups SET attempts = attempts + 1 WHERE email = ?",
        [email]
      );
      return result.affectedRows;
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
