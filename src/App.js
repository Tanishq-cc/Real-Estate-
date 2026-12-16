
import React from "react";
import "./App.css";

function Home() {
  return (
    <div>
      <section className="hero">
        <div className="hero-content">
          <p className="tagline">FIND YOUR PERFECT PLACE</p>

          <h1>
            Discover a Place
            <br />
            You'll Love to Call
            <br />
            <span>Home.</span>
          </h1>

          <p className="hero-description">
            Explore premium properties, find your dream home
            and make your next move with confidence.
          </p>

          <div className="search-box">
            <input placeholder="Enter city or location" />

            <select>
              <option>Buy</option>
              <option>Rent</option>
            </select>

            <button>Search Property</button>
          </div>
        </div>
      </section>

      <section className="featured">
        <p className="tagline">EXPLORE OUR COLLECTION</p>
        <h2>Featured Properties</h2>

        <div className="property-grid">
          <div className="property-card">
            <img src="https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?w=800" alt="Luxury house" />
            <h3>Luxury Modern Villa</h3>
            <p>New Delhi, India</p>
            <h3>₹2.5 Crore</h3>
          </div>

          <div className="property-card">
            <img src="https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?w=800" alt="Modern home" />
            <h3>Modern Family Home</h3>
            <p>Noida, India</p>
            <h3>₹1.2 Crore</h3>
          </div>

          <div className="property-card">
            <img src="https://images.unsplash.com/photo-1600566753086-00f18fb6b3ea?w=800" alt="Premium apartment" />
            <h3>Premium Apartment</h3>
            <p>Gurugram, India</p>
            <h3>₹85 Lakh</h3>
          </div>
        </div>
      </section>
    </div>
  );
}

export default Home;
