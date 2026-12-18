import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  BriefcaseBusiness,
  Home,
  Mail,
  Phone,
  ShieldCheck,
} from "lucide-react";
import { apiUrl } from "../api";

function BrokerProfile() {
  const [brokers, setBrokers] = useState([]);
  const [error, setError] = useState("");
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const response = await fetch(apiUrl("/api/broker?action=profile"));
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Could not load broker details.");
        if (active) {
          setBrokers(result.brokers || []);
          setLoaded(true);
        }
      } catch (requestError) {
        if (active) {
          setError(requestError.message || "Could not load broker details.");
          setLoaded(true);
        }
      }
    }
    load();
    return () => { active = false; };
  }, []);

  return (
    <main className="broker-profile-page">
      <nav className="broker-profile-nav">
        <Link to="/" className="auth-logo"><Home size={26} /> EstateHub</Link>
        <Link to="/broker-login">Become a broker</Link>
      </nav>
      <section className="broker-profile-hero">
        <div className="broker-profile-copy">
          <span><ShieldCheck size={16} /> EstateHub verified broker</span>
          <h1>Meet your<br />property broker.</h1>
          <p>Personal guidance, verified listings, and direct support for every property journey.</p>
        </div>
        <div className="broker-profile-card-large">
          {error ? (
            <p className="auth-message auth-error" role="alert">{error}</p>
          ) : brokers.length > 0 ? (
            <div className="broker-profile-list">
            {brokers.map((broker) => (
              <article key={broker.email}>
              <div className="broker-profile-avatar">
                <BriefcaseBusiness size={34} />
              </div>
              <p>EstateHub broker</p>
              <h2>{broker.name}</h2>
              <strong>{broker.company}</strong>
              <small>{broker.license}</small>
              <div className="broker-profile-contact">
                <a href={`tel:${broker.phone}`}><Phone size={18} /> {broker.phone}</a>
                <a href={`mailto:${broker.email}`}><Mail size={18} /> {broker.email}</a>
                <a
                  href={`https://wa.me/${broker.phone.replace(/\D/g, "")}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  Chat on WhatsApp
                </a>
              </div>
              </article>
            ))}
            </div>
          ) : (
            <p>{loaded ? "Broker profiles will appear here as they join EstateHub." : "Loading broker details..."}</p>
          )}
        </div>
      </section>
    </main>
  );
}

export default BrokerProfile;
