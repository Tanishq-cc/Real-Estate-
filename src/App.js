
import React from "react";
import { BrowserRouter, Link, Routes, Route } from "react-router-dom";
import { Search, MapPin, Home as HomeIcon } from "lucide-react";
import Properties from "./pages/properties";
import "./App.css";
import Login from "./pages/login";
import Signup from "./pages/signup";
import Dashboard from "./pages/dashboard";
import Admin from "./pages/admin";

function Home() {
  return (
    <div className="home">
      <nav className="navbar">
        <h2>EstateHub</h2>
        <div className="nav-links">
          <Link to="/">Home</Link>
          <Link to="/properties">Properties</Link>
          <Link to="/login">Login</Link>
          <Link to="/signup">Sign Up</Link>
          <a
            href="https://real-estate-sigma-navy.vercel.app"
            target="_blank"
            rel="noreferrer"
          >
            Live Website
          </a>
        </div>
        <Link className="nav-button" to="/properties">Get Started</Link>
      </nav>

      {/* Hero Section */}
      <section className="hero">
        <div className="hero-content">
          <span className="tag">FIND YOUR DREAM HOME</span>

          <h1>
            Find a place<br />
            where life <span>happens.</span>
          </h1>

          <p>
            Discover beautiful properties, apartments and
            homes that match your lifestyle.
          </p>

          <div className="search-box">
            <div>
              <MapPin />
              <input placeholder="Enter city or location" />
            </div>

            <div>
              <HomeIcon />
              <select>
                <option>Property Type</option>
                <option>Apartment</option>
                <option>Villa</option>
                <option>House</option>
              </select>
            </div>

            <button>
              <Search size={18} />
              Search
            </button>
          </div>
        </div>
      </section>

      {/* Featured Properties */}
      <section className="featured">
        <div className="section-heading">
          <div>
            <span>EXPLORE</span>
            <h2>Featured Properties</h2>
          </div>
          <Link to="/properties">View All Properties →</Link>
        </div>

        <div className="property-grid">
          <div className="property-card">
            <img src="https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?w=800"
              alt="Luxury house" />
            <div className="property-info">
              <h3>Luxury Modern Villa</h3>
              <p>📍 Gurgaon, India</p>
              <h3>₹2.5 Crore</h3>
            </div>
          </div>

          <div className="property-card">
            <img src="https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?w=800"
              alt="Modern apartment" />
            <div className="property-info">
              <h3>Premium Apartment</h3>
              <p>📍 Noida, India</p>
              <h3>₹85 Lakh</h3>
            </div>
          </div>

          <div className="property-card">
            <img src="https://images.unsplash.com/photo-1600047509807-ba8f99d2cdde?w=800"
              alt="Modern home" />
            <div className="property-info">
              <h3>Contemporary Home</h3>
              <p>📍 Delhi, India</p>
              <h3>₹1.2 Crore</h3>
            </div>
          </div>
        </div>
      </section>

    </div>
  );
}

function App() {
  return (
    <BrowserRouter
      future={{
        v7_startTransition: true,
        v7_relativeSplatPath: true,
      }}
    >
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/properties" element={<Properties />} />
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/admin" element={<Admin />} />
        <Route path="*" element={<Home />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
