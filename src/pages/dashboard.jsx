import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Home } from "lucide-react";

function Dashboard() {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    const apiUrl = process.env.REACT_APP_API_URL || "http://localhost:4000";

    async function loadUser() {
      try {
        const response = await fetch(`${apiUrl}/api/auth/me`, {
          credentials: "include",
        });

        if (response.status === 401) {
          navigate("/login", { replace: true });
          return;
        }

        const result = await response.json();
        if (!response.ok) {
          throw new Error(result.error || "Could not load your account.");
        }

        if (active) {
          setUser(result.user);
        }
      } catch (requestError) {
        if (active) {
          setError(requestError.message || "Unable to reach the account service.");
        }
      }
    }

    loadUser();
    return () => {
      active = false;
    };
  }, [navigate]);

  const handleLogout = async () => {
    setError("");
    try {
      const apiUrl = process.env.REACT_APP_API_URL || "http://localhost:4000";
      const response = await fetch(`${apiUrl}/api/auth/logout`, {
        method: "POST",
        credentials: "include",
      });

      if (!response.ok) {
        const result = await response.json();
        throw new Error(result.error || "Could not log out.");
      }

      navigate("/login", { replace: true });
    } catch (requestError) {
      setError(requestError.message || "Unable to reach the account service.");
    }
  };

  return (
    <main className="dashboard-page">
      <header className="dashboard-nav">
        <Link to="/" className="auth-logo">
          <Home size={26} /> EstateHub
        </Link>
        <div className="dashboard-nav-actions">
          <Link to="/properties">Explore Properties</Link>
          <button type="button" className="dashboard-logout" onClick={handleLogout}>
            Log out
          </button>
        </div>
      </header>

      <section className="dashboard-content">
        {error && <p className="auth-message auth-error" role="alert">{error}</p>}
        {!user && !error ? (
          <p role="status">Loading your dashboard...</p>
        ) : user ? (
          <>
            <p className="tag">YOUR ESTATEHUB ACCOUNT</p>
            <h1>Welcome back, {user.name}.</h1>
            <p className="dashboard-email">{user.email}</p>

            <div className="dashboard-card">
              <div>
                <h2>Find your next home</h2>
                <p>Explore properties selected for your next move.</p>
              </div>
              <Link className="nav-button" to="/properties">
                Browse properties
              </Link>
            </div>
          </>
        ) : null}
      </section>
    </main>
  );
}

export default Dashboard;
