import React, { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Armchair,
  Bath,
  BedDouble,
  BriefcaseBusiness,
  Building2,
  CalendarDays,
  CarFront,
  Mail,
  Home,
  Layers3,
  Phone,
  MapPin,
  Maximize2,
  ShieldCheck,
  CalendarCheck,
} from "lucide-react";
import { apiUrl } from "../api";
import fallbackProperties from "../data/properties";

function formatPrice(property) {
  if (property.purpose === "Rent") {
    return `₹${property.price.toLocaleString("en-IN")}/month`;
  }
  return `₹${(property.price / 10000000).toFixed(2)} Cr`;
}

function PropertyDetails() {
  const { id } = useParams();
  const [property, setProperty] = useState(null);
  const [error, setError] = useState("");
  const [showReservation, setShowReservation] = useState(false);
  const [reservation, setReservation] = useState({
    name: "",
    email: "",
    phone: "",
    message: "",
  });
  const [reservationMessage, setReservationMessage] = useState("");
  const [reservationError, setReservationError] = useState("");

  useEffect(() => {
    let active = true;

    async function loadProperty() {
      try {
        const response = await fetch(apiUrl("/api/properties"));
        const result = await response.json();
        if (!response.ok) {
          throw new Error(result.error || "Could not load property.");
        }
        const properties = result.properties.length > 0
          ? result.properties
          : fallbackProperties;
        const selected = properties.find((item) => String(item.id) === String(id));
        if (!selected) {
          throw new Error("Property not found.");
        }
        if (active) setProperty(selected);
      } catch (requestError) {
        if (active) setError(requestError.message || "Could not load property.");
      }
    }

    loadProperty();
    return () => {
      active = false;
    };
  }, [id]);

  if (error) {
    return (
      <main className="property-details-page">
        <div className="property-details-error">
          <h1>Property unavailable</h1>
          <p>{error}</p>
          <Link to="/properties"><ArrowLeft size={18} /> Back to properties</Link>
        </div>
      </main>
    );
  }

  if (!property) {
    return (
      <main className="property-details-page">
        <div className="property-details-loading">Loading property details...</div>
      </main>
    );
  }

  const updateReservation = (event) => {
    setReservation({ ...reservation, [event.target.name]: event.target.value });
  };

  const submitReservation = async (event) => {
    event.preventDefault();
    setReservationError("");
    setReservationMessage("");
    try {
      const response = await fetch(apiUrl(`/api/properties/${property.id}/reserve`), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(reservation),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not reserve property.");
      setReservationMessage(result.message);
      setReservation({ name: "", email: "", phone: "", message: "" });
    } catch (requestError) {
      setReservationError(requestError.message || "Could not reserve property.");
    }
  };

  return (
    <main className="property-details-page">
      <nav className="property-details-nav">
        <Link to="/" className="auth-logo"><Home size={26} /> EstateHub</Link>
        <Link to="/properties"><ArrowLeft size={18} /> All properties</Link>
      </nav>

      <section className="property-details-hero">
        <img src={property.image} alt={property.title} />
        <div className="property-details-hero-overlay">
          <span>{property.purpose} · {property.type}</span>
          {property.reservationStatus === "reserved" && (
            <span className="property-reserved-badge">Reserved</span>
          )}
          <h1>{property.title}</h1>
          <p><MapPin size={18} /> {property.location}</p>
        </div>
      </section>

      <section className="property-details-content">
        <div className="property-details-main">
          <p className="tag">PREMIUM PROPERTY</p>
          <h2>Designed for a better way of living</h2>
          <p className="property-details-description">
            {property.description ||
              `Discover a beautifully presented ${property.type.toLowerCase()} in ${property.location}, selected for comfort, space, and everyday convenience.`}
          </p>

          {property.address && (
            <div className="property-details-address">
              <MapPin size={19} />
              <div><span>Full address</span><strong>{property.address}</strong></div>
            </div>
          )}

          <div className="property-details-facts">
            <div><BedDouble size={23} /><span>Bedrooms</span><strong>{property.bedrooms}</strong></div>
            <div><Bath size={23} /><span>Bathrooms</span><strong>{property.bathrooms}</strong></div>
            <div><Maximize2 size={23} /><span>Area</span><strong>{property.area} sq.ft.</strong></div>
          </div>

          <div className="property-details-information">
            {property.yearBuilt && (
              <div><CalendarDays size={20} /><span>Year built</span><strong>{property.yearBuilt}</strong></div>
            )}
            {property.furnishing && (
              <div><Armchair size={20} /><span>Furnishing</span><strong>{property.furnishing}</strong></div>
            )}
            {property.parking !== undefined && property.parking !== "" && (
              <div><CarFront size={20} /><span>Parking</span><strong>{property.parking} spaces</strong></div>
            )}
            {property.floor && (
              <div><Layers3 size={20} /><span>Floor</span><strong>{property.floor}</strong></div>
            )}
            {property.type && (
              <div><Building2 size={20} /><span>Property type</span><strong>{property.type}</strong></div>
            )}
          </div>

          {property.amenities?.length > 0 && (
            <div className="property-details-amenities">
              <h3>Premium amenities</h3>
              <div>
                {property.amenities.map((amenity) => (
                  <span key={amenity}><ShieldCheck size={16} /> {amenity}</span>
                ))}
              </div>
            </div>
          )}

          {property.broker && (
            <div className="property-details-broker">
              <div className="property-details-broker-icon"><BriefcaseBusiness size={24} /></div>
              <div>
                <span>Listed by broker</span>
                <h3>{property.broker.name}</h3>
                <p>{property.broker.company} · {property.broker.license}</p>
                <a href={`tel:${property.broker.phone}`}><Phone size={14} /> {property.broker.phone}</a>
                <a href={`mailto:${property.broker.email}`}><Mail size={14} /> {property.broker.email}</a>
              </div>
            </div>
          )}
        </div>

        <aside className="property-details-price-card">
          <span>Property price</span>
          <strong>{formatPrice(property)}</strong>
          {property.reservationCount > 0 && (
            <p className="property-reservation-count">
              {property.reservationCount} reservation{property.reservationCount === 1 ? "" : "s"} received
            </p>
          )}
          <p><ShieldCheck size={17} /> Verified EstateHub listing</p>
          <button
            type="button"
            className="property-reserve-button"
            onClick={() => setShowReservation((visible) => !visible)}
          >
            <CalendarCheck size={18} /> {showReservation ? "Close reservation" : "Reserve property"}
          </button>
          {showReservation && (
            <form className="property-reservation-form" onSubmit={submitReservation}>
              <h3>Reserve this property</h3>
              <p>No login required. The broker and admin will receive your request.</p>
              {reservationError && <span className="reservation-error">{reservationError}</span>}
              {reservationMessage && <span className="reservation-success">{reservationMessage}</span>}
              <label>Name<input name="name" value={reservation.name} onChange={updateReservation} required /></label>
              <label>Email<input name="email" type="email" value={reservation.email} onChange={updateReservation} required /></label>
              <label>Phone<input name="phone" type="tel" value={reservation.phone} onChange={updateReservation} required /></label>
              <label>Message<textarea name="message" value={reservation.message} onChange={updateReservation} rows="3" placeholder="Preferred viewing date or questions..." /></label>
              <button type="submit">Send reservation request</button>
            </form>
          )}
          {property.broker ? (
            <div className="property-viewing-actions">
              <a href={`tel:${property.broker.phone}`}>
                <Phone size={18} /> Call broker
              </a>
              <a
                href={`https://wa.me/${property.broker.phone.replace(/\D/g, "")}?text=${encodeURIComponent(
                  `Hi ${property.broker.name}, I am interested in ${property.title} at ${property.location}.`
                )}`}
                target="_blank"
                rel="noreferrer"
              >
                WhatsApp broker
              </a>
              <a href={`mailto:${property.broker.email}?subject=${encodeURIComponent(
                `Viewing request: ${property.title}`
              )}`}>
                <Mail size={18} /> Email broker
              </a>
            </div>
          ) : (
            <p className="property-viewing-unavailable">
              Broker contact details are not available for this listing.
            </p>
          )}
        </aside>
      </section>
    </main>
  );
}

export default PropertyDetails;
