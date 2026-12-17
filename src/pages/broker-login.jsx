import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Eye, EyeOff, KeyRound, ShieldCheck } from "lucide-react";
import { apiUrl } from "../api";

function BrokerLogin() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");

  const submit = async (event) => {
    event.preventDefault();
    setError("");
    try {
      const response = await fetch(apiUrl("/api/broker?action=login"), {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Invalid broker credentials.");
      navigate("/broker", { replace: true });
    } catch (requestError) {
      setError(requestError.message || "Unable to reach broker login.");
    }
  };

  return (
    <main className="broker-login-page">
      <section className="broker-login-copy">
        <span><ShieldCheck size={26} /> Broker workspace</span>
        <h1>Manage your<br />property portfolio.</h1>
        <p>Add listings, maintain your broker profile, and see EstateHub users.</p>
      </section>
      <section className="broker-login-form-wrap">
        <form className="broker-login-form" onSubmit={submit}>
          <span className="broker-login-icon"><KeyRound size={24} /></span>
          <h2>Broker sign in</h2>
          <p>Use your dedicated broker credentials.</p>
          {error && <p className="auth-message auth-error" role="alert">{error}</p>}
          <label htmlFor="broker-email">Broker email</label>
          <input id="broker-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          <label htmlFor="broker-password">Broker password</label>
          <div className="broker-password-field">
            <input
              id="broker-password"
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            <button type="button" aria-label={showPassword ? "Hide password" : "Show password"} onClick={() => setShowPassword(!showPassword)}>
              {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
          <button type="submit">Sign in to broker panel</button>
          <Link to="/login">Customer login</Link>
        </form>
      </section>
    </main>
  );
}

export default BrokerLogin;
