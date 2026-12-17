import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Eye, EyeOff, LockKeyhole, ShieldCheck } from "lucide-react";
import { apiUrl } from "../api";

function AdminLogin() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");

    try {
      const response = await fetch(apiUrl("/api/admin/login"), {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, rememberMe }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(result?.error || "Invalid admin credentials.");
      }
      navigate("/admin", { replace: true });
    } catch (requestError) {
      setError(requestError.message || "Unable to reach the admin service.");
    }
  };

  return (
    <main className="admin-login-page">
      <section className="admin-login-panel">
        <div className="admin-login-brand">
          <span><ShieldCheck size={30} /></span>
          <div>
            <p>EstateHub</p>
            <strong>Secure Administration</strong>
          </div>
        </div>
        <div className="admin-login-copy">
          <p className="tag">PRIVATE ACCESS</p>
          <h1>Admin Control Center</h1>
          <p>Manage properties and listings through a dedicated secure workspace.</p>
        </div>
        <div className="admin-login-note">
          <LockKeyhole size={18} />
          This portal is separate from customer accounts.
        </div>
      </section>

      <section className="admin-login-form-wrap">
        <form className="admin-login-form" onSubmit={handleSubmit}>
          <span className="admin-login-icon"><ShieldCheck size={24} /></span>
          <h2>Admin sign in</h2>
          <p>Enter the dedicated administrator credentials.</p>
          {error && <p className="auth-message auth-error" role="alert">{error}</p>}

          <label htmlFor="admin-email">Admin email</label>
          <input
            id="admin-email"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            autoComplete="username"
            required
          />

          <label htmlFor="admin-password">Admin password</label>
          <div className="admin-password-field">
            <input
              id="admin-password"
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="current-password"
              required
            />
            <button
              type="button"
              aria-label={showPassword ? "Hide password" : "Show password"}
              onClick={() => setShowPassword((visible) => !visible)}
            >
              {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>

          <label className="admin-login-checkbox">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(event) => setRememberMe(event.target.checked)}
            />
            Keep me signed in
          </label>

          <button className="admin-login-submit" type="submit">
            <LockKeyhole size={18} /> Sign in to admin
          </button>
          <Link className="admin-login-back" to="/login">Customer login</Link>
        </form>
      </section>
    </main>
  );
}

export default AdminLogin;
