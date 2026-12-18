import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  Bath,
  BedDouble,
  Home,
  LogOut,
  MapPin,
  Maximize2,
  Search,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { apiUrl } from "../api";
import fallbackProperties from "../data/properties";

function formatPrice(property) {
  if (property.purpose === "Rent") {
    return `₹${property.price.toLocaleString("en-IN")}/month`;
  }
  return `₹${(property.price / 10000000).toFixed(2)} Cr`;
}

function Dashboard() {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [error, setError] = useState("");
  const [properties, setProperties] = useState(fallbackProperties);
  const [propertyNotice, setPropertyNotice] = useState("");
  const featuredProperties = properties.slice(0, 3);
  const featuredProperty = featuredProperties[0];

  useEffect(() => {
    let active = true;

    async function loadUser() {
      try {
        const response = await fetch(apiUrl("/api/auth/me"), {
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

  useEffect(() => {
    let active = true;

    async function loadProperties() {
      try {
        const response = await fetch(apiUrl("/api/properties"));
        const result = await response.json();
        if (!response.ok) {
          throw new Error(result.error || "Could not load properties.");
        }
        if (active) {
          if (result.properties.length > 0) {
            setProperties(result.properties);
            setPropertyNotice("");
          } else {
            setPropertyNotice("No live listings are available. Showing sample properties.");
          }
        }
      } catch {
        if (active) {
          setPropertyNotice("Live listings are unavailable. Showing sample properties for browsing.");
        }
      }
    }

    loadProperties();
    return () => {
      active = false;
    };
  }, []);

  const handleLogout = async () => {
    setError("");
    try {
      const response = await fetch(apiUrl("/api/auth/logout"), {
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
          <Link className="dashboard-nav-link" to="/properties">
            <Search size={18} /> Explore Properties
          </Link>
          <button type="button" className="dashboard-logout" onClick={handleLogout}>
            <LogOut size={17} /> Log out
          </button>
        </div>
      </header>

      <section className="dashboard-content">
        {error && <p className="auth-message auth-error" role="alert">{error}</p>}
        {!user && !error ? (
          <div className="dashboard-loading" role="status">
            <span className="dashboard-loading-spinner" />
            Loading your dashboard...
          </div>
        ) : user ? (
          <>
            <div className="dashboard-welcome">
              <div>
                <p className="tag"><Sparkles size={15} /> YOUR ESTATEHUB ACCOUNT</p>
                <h1>Welcome back, {user.name}.</h1>
                <p className="dashboard-email">{user.email}</p>
              </div>
              <div className="dashboard-profile" aria-label={`Signed in as ${user.name}`}>
                <span>{user.name.charAt(0).toUpperCase()}</span>
                <div>
                  <strong>{user.name}</strong>
                  <small>EstateHub member</small>
                </div>
              </div>
            </div>

            <section className="dashboard-hero">
              <div className="dashboard-hero-copy">
                <span className="dashboard-eyebrow"><ShieldCheck size={16} /> Your next move starts here</span>
                <h2>Find a place that feels like <em>home.</em></h2>
                <p>Handpicked homes, trusted locations, and a simpler way to discover your perfect property.</p>
                <Link className="dashboard-hero-button" to="/properties">
                  Browse all properties <ArrowRight size={18} />
                </Link>
              </div>
              <div className="dashboard-hero-image-wrap">
                <img
                  className="dashboard-hero-image"
                  src={featuredProperty.image}
                  alt={featuredProperty.title}
                />
                <div className="dashboard-hero-badge">
                  <span>Featured</span>
                  <strong>{featuredProperty.title}</strong>
                  <small><MapPin size={14} /> {featuredProperty.location}</small>
                </div>
              </div>
            </section>

            <section className="dashboard-recommendations">
              <div className="dashboard-section-heading">
                <div>
                  <p className="tag">CURATED FOR YOU</p>
                  <h2>Homes worth exploring</h2>
                </div>
                <Link to="/properties">View all properties <ArrowRight size={17} /></Link>
              </div>

              {propertyNotice && (
                <p className="listing-service-notice" role="status">{propertyNotice}</p>
              )}

              <div className="dashboard-property-grid">
                {featuredProperties.map((property) => (
                  <article className="dashboard-property-card" key={property.id}>
                    <div className="dashboard-property-image">
                      <img src={property.image} alt={property.title} />
                      <span>{property.purpose}</span>
                    </div>
                    <div className="dashboard-property-info">
                      <p className="dashboard-property-location">
                        <MapPin size={15} /> {property.location}
                      </p>
                      <h3>{property.title}</h3>
                      <p className="dashboard-property-price">{formatPrice(property)}</p>
                      <div className="dashboard-property-meta">
                        <span><BedDouble size={16} /> {property.bedrooms} beds</span>
                        <span><Bath size={16} /> {property.bathrooms} baths</span>
                        <span><Maximize2 size={15} /> {property.area} sq.ft.</span>
                      </div>
                      <Link
                        className="dashboard-property-cta"
                        to={`/properties/${property.id}`}
                      >
                        Explore this home <ArrowRight size={16} />
                      </Link>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          </>
        ) : null}
      </section>
    </main>
  );
}

export default Dashboard;
