
import React, { useEffect, useState } from "react";
import { BrowserRouter, Link, Routes, Route, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  Globe2,
  KeyRound,
  Moon,
  Sparkles,
  Search,
  Sun,
  MapPin,
  Home as HomeIcon,
} from "lucide-react";
import Properties from "./pages/properties";
import "./App.css";
import Login from "./pages/login";
import Signup from "./pages/signup";
import Dashboard from "./pages/dashboard";
import Admin from "./pages/admin";
import AdminLogin from "./pages/admin-login";
import BrokerLogin from "./pages/broker-login";
import Broker from "./pages/broker";
import BrokerProfile from "./pages/broker-profile";
import FAQ, { HomeFAQ } from "./pages/faq";
import PropertyDetails from "./pages/property-details";
import { apiUrl } from "./api";
import heroVideo from "./video/luxury-house-with-swimming-pool-at-night.mp4";
import fallbackProperties from "./data/properties";

function formatPrice(property) {
  if (property.purpose === "Rent") {
    return `₹${property.price.toLocaleString("en-IN")}/month`;
  }
  return `₹${(property.price / 10000000).toFixed(2)} Cr`;
}

function Home() {
  const navigate = useNavigate();
  const [properties, setProperties] = useState(fallbackProperties);
  const [propertiesError, setPropertiesError] = useState("");
  const [searchLocation, setSearchLocation] = useState("");
  const [searchType, setSearchType] = useState("");
  const [searchPurpose, setSearchPurpose] = useState("All");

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
          setProperties(result.properties);
        }
      } catch {
        if (active) {
          setPropertiesError("Live listings are unavailable; browsing sample properties instead.");
        }
      }
    }

    loadProperties();
    return () => {
      active = false;
    };
  }, []);

  const searchProperties = (event) => {
    event.preventDefault();
    const params = new URLSearchParams();
    if (searchLocation.trim()) params.set("location", searchLocation.trim());
    if (searchType) params.set("type", searchType);
    if (searchPurpose !== "All") params.set("purpose", searchPurpose);
    const query = params.toString();
    navigate(query ? `/properties?${query}` : "/properties");
  };

  return (
    <div className="home">
      <nav className="navbar">
        <h2>EstateHub</h2>
        <div className="nav-links">
          <Link className="home-nav-link" to="/">
            <HomeIcon size={18} /> Home
          </Link>
          <Link to="/properties">Properties</Link>
          <a href="#faq">FAQ</a>
          <Link className="broker-nav-link" to="/broker-login">
            <KeyRound size={17} /> Become A Broker
          </Link>
        </div>
        <Link className="nav-button" to="/login">Get Started</Link>
      </nav>

      {/* Hero Section */}
      <section className="hero">
        <video
          className="hero-video"
          src={heroVideo}
          autoPlay
          muted
          loop
          playsInline
          aria-hidden="true"
        />
        <div className="hero-overlay" />
        <div className="hero-content">
          <span className="hero-eyebrow">
            <Sparkles size={15} /> ESTATEHUB PRIVATE COLLECTION
          </span>

          <h1>
            Find a place<br />
            made for <span>your life.</span>
          </h1>

          <p>
            Discover exceptional homes selected for their design,
            location, and the way they make every day feel extraordinary.
          </p>

          <div className="hero-actions">
            <Link to="/properties">
              Explore collection <ArrowRight size={18} />
            </Link>
            <Link to="/signup">Join EstateHub</Link>
          </div>

          <form className="search-box" onSubmit={searchProperties}>
            <div>
              <MapPin />
              <input
                aria-label="Search by city or location"
                placeholder="City or location"
                value={searchLocation}
                onChange={(event) => setSearchLocation(event.target.value)}
              />
            </div>

            <div>
              <HomeIcon />
              <select
                aria-label="Property type"
                value={searchType}
                onChange={(event) => setSearchType(event.target.value)}
              >
                <option value="">Any property type</option>
                <option value="Apartment">Apartment</option>
                <option value="Villa">Villa</option>
                <option value="House">House</option>
              </select>
            </div>

            <div>
              <HomeIcon />
              <select
                aria-label="Buy or rent"
                value={searchPurpose}
                onChange={(event) => setSearchPurpose(event.target.value)}
              >
                <option value="All">Buy or rent</option>
                <option value="Buy">Buy</option>
                <option value="Rent">Rent</option>
              </select>
            </div>

            <button type="submit">
              <Search size={18} />
              Search
            </button>
          </form>

          <div className="hero-trust-row">
            <span><strong>Premium</strong> curated listings</span>
            <span><strong>24/7</strong> property discovery</span>
            <span><strong>Secure</strong> account experience</span>
          </div>
        </div>
      </section>

      {propertiesError && (
        <p className="listing-service-notice" role="status">
          {propertiesError}
        </p>
      )}

      <section className="premium-experience">
        <div>
          <span className="premium-kicker">THE ESTATEHUB STANDARD</span>
          <h2>Luxury discovery,<br />made beautifully simple.</h2>
        </div>
        <div className="premium-experience-copy">
          <p>
            Explore distinctive homes through a refined experience designed
            around clarity, confidence, and effortless discovery.
          </p>
          <Link to="/properties">Discover our collection →</Link>
        </div>
        <div className="premium-benefits">
          <article>
            <span>01</span>
            <h3>Curated properties</h3>
            <p>Thoughtfully presented homes with the details that matter.</p>
          </article>
          <article>
            <span>02</span>
            <h3>Premium experience</h3>
            <p>A calm, elegant journey from discovery to your next viewing.</p>
          </article>
          <article>
            <span>03</span>
            <h3>Secure access</h3>
            <p>Your account and private property journey remain protected.</p>
          </article>
        </div>
      </section>

      {properties.length > 0 && (
        <section className="signature-collection">
          <div className="signature-collection-image">
            <img src={properties[0].image} alt={properties[0].title} />
            <span>Signature Collection</span>
          </div>
          <div className="signature-collection-copy">
            <p className="premium-kicker">A DISTINCTIVE FIRST IMPRESSION</p>
            <h2>Exceptional homes.<br /><em>Extraordinary living.</em></h2>
            <p>
              Begin with a property selected for its character, location,
              and the way it makes everyday life feel extraordinary.
            </p>
            <div className="signature-property">
              <div>
                <span>{properties[0].purpose} · {properties[0].type}</span>
                <strong>{properties[0].title}</strong>
                <small><MapPin size={15} /> {properties[0].location}</small>
              </div>
              <Link to={`/properties/${properties[0].id}`}>
                View property
              </Link>
            </div>
          </div>
        </section>
      )}

      {/* Featured Properties */}
      <section className="featured">
        <div className="section-heading">
          <div>
            <span>EXPLORE</span>
            <h2>Featured Properties</h2>
          </div>
          <Link to="/properties">View All Properties →</Link>
        </div>

        {properties.length > 0 ? (
          <div className="property-grid">
            {[...properties]
              .sort((a, b) => (b.ratingAverage || 0) - (a.ratingAverage || 0))
              .slice(0, 3)
              .map((property) => (
              <article className="property-card" key={property.id}>
                <img src={property.image} alt={property.title} />
                <div className="property-info">
                  <span className="purpose-tag">{property.purpose}</span>
                  <h3>{property.title}</h3>
                  <p>📍 {property.location}</p>
                  <h3 className="property-price">{formatPrice(property)}</h3>
                  <p>
                    🛏 {property.bedrooms} Bedrooms |
                    🛁 {property.bathrooms} Bathrooms
                  </p>
                  <p>📐 {property.area} sq.ft.</p>
                  {property.ratingCount > 0 && (
                    <p className="home-property-rating">
                      ★ {property.ratingAverage} ({property.ratingCount})
                    </p>
                  )}
                  <Link className="home-details-link" to={`/properties/${property.id}`}>
                    View Details
                  </Link>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <p className="featured-empty">No properties have been added yet.</p>
        )}
      </section>

      <HomeFAQ />
    </div>
  );
}

function LiveShowcase() {
  return (
    <main className="live-showcase">
      <div className="live-showcase-orb live-showcase-orb-one" />
      <div className="live-showcase-orb live-showcase-orb-two" />

      <nav className="live-showcase-nav">
        <Link to="/" className="live-showcase-brand">
          <span><HomeIcon size={21} /></span>
          EstateHub
        </Link>
        <Link to="/" className="live-showcase-home-link">
          Back to Home
        </Link>
      </nav>

      <section className="live-showcase-content">
        <div className="live-showcase-copy">
          <span className="live-showcase-pill">
            <Sparkles size={16} /> EstateHub Live Experience
          </span>
          <h1>
            Spaces that move<br />
            <em>with your life.</em>
          </h1>
          <p>
            Explore a modern real-estate experience crafted for inspired
            homes, trusted listings, and beautiful new beginnings.
          </p>
          <div className="live-showcase-actions">
            <Link to="/properties">
              Explore properties <Search size={18} />
            </Link>
            <Link to="/login">
              <KeyRound size={18} /> Member login
            </Link>
          </div>
        </div>

        <div className="live-showcase-visual" aria-label="Animated EstateHub showcase">
          <div className="live-showcase-ring live-showcase-ring-one" />
          <div className="live-showcase-ring live-showcase-ring-two" />
          <div className="live-showcase-card live-showcase-card-main">
            <div className="live-showcase-card-icon"><HomeIcon size={30} /></div>
            <span>Curated living</span>
            <strong>Find a place that feels yours.</strong>
          </div>
          <div className="live-showcase-card live-showcase-card-small">
            <span>Live listings</span>
            <strong>Fresh homes</strong>
          </div>
          <div className="live-showcase-card live-showcase-card-glow">
            <Globe2 size={22} />
            <span>EstateHub</span>
          </div>
        </div>
      </section>

      <div className="live-showcase-marquee" aria-hidden="true">
        <span>DISCOVER • DESIGN • LIVE • GROW • DISCOVER • DESIGN • LIVE • GROW •</span>
      </div>
    </main>
  );
}

function NotFound() {
  return (
    <main className="not-found-page">
      <span>404 · PAGE NOT FOUND</span>
      <h1>This address has moved.</h1>
      <p>Let’s get you back to finding a place that feels like home.</p>
      <div>
        <Link to="/">Return home</Link>
        <Link to="/properties">Explore properties</Link>
      </div>
    </main>
  );
}

function App() {
  return (
    <>
      <ThemeToggle />
      <BrowserRouter
        future={{
          v7_startTransition: true,
          v7_relativeSplatPath: true,
        }}
      >
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/properties" element={<Properties />} />
          <Route path="/properties/:id" element={<PropertyDetails />} />
          <Route path="/faq" element={<FAQ />} />
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/admin-login" element={<AdminLogin />} />
          <Route path="/admin" element={<Admin />} />
          <Route path="/broker-login" element={<BrokerLogin />} />
          <Route path="/broker-profile" element={<BrokerProfile />} />
          <Route path="/broker" element={<Broker />} />
          <Route path="/live" element={<LiveShowcase />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
        <Footer />
      </BrowserRouter>
    </>
  );
}

function Footer() {
  return (
    <footer className="site-footer">
      <div className="site-footer-cta">
        <div>
          <span>YOUR NEXT CHAPTER STARTS HERE</span>
          <h2>Find a place that feels like yours.</h2>
          <p>Explore thoughtful listings and connect directly with the right broker.</p>
        </div>
        <Link to="/properties">
          Explore properties <ArrowRight size={18} />
        </Link>
      </div>

      <div className="site-footer-main">
        <div className="site-footer-brand">
          <Link to="/" className="site-footer-logo">
            <HomeIcon size={24} /> EstateHub
          </Link>
          <p>Thoughtful homes, trusted details, and a more considered way to find your next place.</p>
        </div>

        <div className="site-footer-links">
          <strong>Explore</strong>
          <Link to="/">Home</Link>
          <Link to="/properties">Properties</Link>
          <Link to="/faq">FAQ</Link>
          <Link to="/dashboard">Dashboard</Link>
        </div>

        <div className="site-footer-links">
          <strong>Account</strong>
          <Link to="/login">Login</Link>
          <Link to="/signup">Sign Up</Link>
          <Link to="/admin-login">Admin Login</Link>
          <Link to="/broker-login">Become A Broker</Link>
        </div>

        <div className="site-footer-contact">
          <strong>Here to help</strong>
          <p>Questions about a listing or viewing? Find answers in our help centre.</p>
          <Link to="/faq">Visit the FAQ <ArrowRight size={15} /></Link>
        </div>
      </div>
      <div className="site-footer-bottom">
        <span>© {new Date().getFullYear()} EstateHub. All rights reserved.</span>
        <span>Thoughtful spaces. Better living.</span>
      </div>
    </footer>
  );
}

function ThemeToggle() {
  const [theme, setTheme] = useState(() => {
    const savedTheme = window.localStorage.getItem("estatehub-theme");
    if (savedTheme === "light" || savedTheme === "dark") {
      return savedTheme;
    }
    return window.matchMedia?.("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light";
  });

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    window.localStorage.setItem("estatehub-theme", theme);
  }, [theme]);

  const nextTheme = theme === "dark" ? "light" : "dark";

  return (
    <button
      type="button"
      className="theme-toggle"
      aria-label={`Switch to ${nextTheme} theme`}
      title={`Switch to ${nextTheme} theme`}
      onClick={() => setTheme(nextTheme)}
    >
      {theme === "dark" ? <Sun size={21} /> : <Moon size={21} />}
    </button>
  );
}

export default App;
