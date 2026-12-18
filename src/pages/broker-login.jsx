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
  const [message, setMessage] = useState("");
  const [mode, setMode] = useState("login");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [company, setCompany] = useState("");
  const [license, setLicense] = useState("");

  const submit = async (event) => {
    event.preventDefault();
    setError("");
    setMessage("");
    try {
      const response = await fetch(apiUrl(
        mode === "signup" ? "/api/broker?action=signup" : "/api/broker?action=login"
      ), {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          password,
          ...(mode === "signup" ? { name, phone, company, license } : {}),
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Invalid broker credentials.");
      if (mode === "signup") {
        setMode("login");
        setError("");
        setPassword("");
        setName("");
        setPhone("");
        setCompany("");
        setLicense("");
        setMessage("Broker account created. Please sign in.");
        return;
      }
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
        <p>Add listings, manage your broker profile, and follow up on reservation requests.</p>
      </section>
      <section className="broker-login-form-wrap">
        <form className="broker-login-form" onSubmit={submit}>
          <span className="broker-login-icon"><KeyRound size={24} /></span>
          <h2>{mode === "signup" ? "Become a broker" : "Broker sign in"}</h2>
          <p>{mode === "signup"
            ? "Create your broker profile and start adding properties."
            : "Use your broker credentials."}</p>
          {error && <p className="auth-message auth-error" role="alert">{error}</p>}
          {message && <p className="auth-message auth-success" role="status">{message}</p>}
          {mode === "signup" && (
            <>
              <label htmlFor="broker-name">Full name</label>
              <input id="broker-name" value={name} onChange={(e) => setName(e.target.value)} required />
              <label htmlFor="broker-phone">Phone</label>
              <input id="broker-phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} required />
              <label htmlFor="broker-company">Company</label>
              <input id="broker-company" value={company} onChange={(e) => setCompany(e.target.value)} />
              <label htmlFor="broker-license">License</label>
              <input id="broker-license" value={license} onChange={(e) => setLicense(e.target.value)} />
            </>
          )}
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
          <button type="submit">{mode === "signup" ? "Create broker account" : "Sign in to broker panel"}</button>
          <button type="button" className="broker-mode-switch" onClick={() => setMode(
            mode === "signup" ? "login" : "signup"
          )}>
            {mode === "signup" ? "Already a broker? Sign in" : "New broker? Create account"}
          </button>
          <Link to="/login">Customer login</Link>
        </form>
      </section>
    </main>
  );
}

export default BrokerLogin;
