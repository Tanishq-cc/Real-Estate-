
import React, { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Star } from "lucide-react";
import fallbackProperties from "../data/properties";
import { apiUrl } from "../api";

function Properties() {
  const [searchParams] = useSearchParams();
  const [properties, setProperties] = useState(fallbackProperties);
  const [dataNotice, setDataNotice] = useState("");
  const [search, setSearch] = useState(searchParams.get("location") || "");
  const [purpose, setPurpose] = useState(
    ["Buy", "Rent"].includes(searchParams.get("purpose"))
      ? searchParams.get("purpose")
      : "All"
  );
  const [type, setType] = useState(
    ["Villa", "Apartment", "House"].includes(searchParams.get("type"))
      ? searchParams.get("type")
      : "All"
  );

  const [maxPrice, setMaxPrice] = useState(50000000);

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
            setDataNotice("");
          } else {
            setProperties(fallbackProperties);
            setDataNotice("No live listings are available right now. Showing sample properties.");
          }
        }
      } catch {
        if (active) {
          setDataNotice("Live listings are unavailable. Showing sample properties for browsing.");
        }
      }
    }

    loadProperties();
    return () => {
      active = false;
    };
  }, []);

  const filteredProperties = properties.filter((property) => {
    return (
      property.location.toLowerCase().includes(search.toLowerCase()) &&
      (purpose === "All" || property.purpose === purpose) &&
      (type === "All" || property.type === type) &&
      property.price <= maxPrice
    );
  });

  const formatPrice = (price, purpose) => {
    if (purpose === "Rent") {
      return `₹${price.toLocaleString("en-IN")}/month`;
    }

    return `₹${(price / 10000000).toFixed(2)} Cr`;
  };

  return (
    <div className="properties-page">

      <div className="properties-header">
        <span className="properties-kicker">A PLACE FOR WHAT COMES NEXT</span>
        <h1>Find your next place to belong.</h1>
        <p>
          Explore homes to buy or rent, compare the details that matter, and
          connect with each listing's broker when you're ready.
        </p>
      </div>

      {/* FILTER SECTION */}

      <div className="filters">

        <input
          type="text"
          aria-label="Filter by city or location"
          placeholder="Search by city or location"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />

        <select
          aria-label="Buy or rent"
          value={purpose}
          onChange={(e) => setPurpose(e.target.value)}
        >
          <option value="All">Buy & Rent</option>
          <option value="Buy">Buy</option>
          <option value="Rent">Rent</option>
        </select>

        <select
          aria-label="Property type"
          value={type}
          onChange={(e) => setType(e.target.value)}
        >
          <option value="All">All Types</option>
          <option value="Villa">Villa</option>
          <option value="Apartment">Apartment</option>
          <option value="House">House</option>
        </select>

        <select
          aria-label="Maximum price"
          value={maxPrice}
          onChange={(e) => setMaxPrice(Number(e.target.value))}
        >
          <option value="50000000">Any Price</option>
          <option value="10000000">Under 1 Crore</option>
          <option value="20000000">Under 2 Crore</option>
          <option value="30000000">Under 3 Crore</option>
        </select>

      </div>

      {/* PROPERTY LIST */}

      {dataNotice && (
        <p className="listing-service-notice" role="status">{dataNotice}</p>
      )}

      <h2 className="result-heading">
        Available Properties ({filteredProperties.length})
      </h2>

      <div className="property-grid">

        {filteredProperties.length > 0 ? (
          filteredProperties.map((property) => (

            <div className="property-card" key={property.id}>

              <img src={property.image} alt={property.title} />

              <div className="property-info">

                <span className="purpose-tag">
                  {property.purpose === "Rent" ? "For rent" : "For sale"}
                </span>

                <h3>{property.title}</h3>

                <p>📍 {property.location}</p>

                <h3 className="property-price">
                  {formatPrice(property.price, property.purpose)}
                </h3>

                <p>
                  🛏 {property.bedrooms} Bedrooms |
                  🛁 {property.bathrooms} Bathrooms
                </p>

                <p>📐 {property.area} sq.ft.</p>

                {property.ratingCount > 0 && (
                  <p className="listing-rating">
                    <Star size={16} fill="currentColor" />
                    <strong>{property.ratingAverage}</strong>
                    <span>({property.ratingCount} review{property.ratingCount === 1 ? "" : "s"})</span>
                  </p>
                )}

                <Link className="details-btn" to={`/properties/${property.id}`}>
                  View Details
                </Link>

              </div>
            </div>

          ))
        ) : (
          <p>No properties found. Try changing your filters.</p>
        )}

      </div>

    </div>
  );
}

export default Properties;
