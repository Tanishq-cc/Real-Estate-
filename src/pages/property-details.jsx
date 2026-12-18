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
  Star,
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
  const [dataNotice, setDataNotice] = useState("");
  const [isSampleListing, setIsSampleListing] = useState(false);
  const [showReservation, setShowReservation] = useState(false);
  const [reservation, setReservation] = useState({
    name: "",
    email: "",
    phone: "",
    message: "",
  });
  const [reservationMessage, setReservationMessage] = useState("");
  const [reservationError, setReservationError] = useState("");
  const [reservationSubmitting, setReservationSubmitting] = useState(false);
  const [rating, setRating] = useState(0);
  const [ratingName, setRatingName] = useState("");
  const [ratingReview, setRatingReview] = useState("");
  const [ratingMessage, setRatingMessage] = useState("");
  const [ratingError, setRatingError] = useState("");
  const [ratingSubmitting, setRatingSubmitting] = useState(false);

  useEffect(() => {
    let active = true;

    async function loadProperty() {
      try {
        const response = await fetch(apiUrl("/api/properties"));
        const result = await response.json();
        if (!response.ok) {
          throw new Error(result.error || "Could not load property.");
        }
        const isFallback = result.properties.length === 0;
        const properties = isFallback ? fallbackProperties : result.properties;
        const selected = properties.find((item) => String(item.id) === String(id));
        if (!selected) {
          throw new Error("Property not found.");
        }
        if (active) {
          setProperty(selected);
          setIsSampleListing(isFallback);
          setDataNotice(
            isFallback
              ? "No live listings are available right now. This is a sample listing."
              : ""
          );
        }
      } catch (requestError) {
        const sampleProperty = fallbackProperties.find(
          (item) => String(item.id) === String(id)
        );
        if (active && sampleProperty) {
          setProperty(sampleProperty);
          setIsSampleListing(true);
          setDataNotice(
            "Live property details are unavailable. This sample listing is for browsing only."
          );
        } else if (active) {
          setError(requestError.message || "Could not load property.");
        }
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
    setReservationSubmitting(true);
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
    } finally {
      setReservationSubmitting(false);
    }
  };

  const submitRating = async (event) => {
    event.preventDefault();
    setRatingError("");
    setRatingMessage("");
    setRatingSubmitting(true);
    try {
      const response = await fetch(
        apiUrl(`/api/properties/${property.id}/rate`),
        {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: ratingName,
          rating,
          review: ratingReview,
        }),
        }
      );
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not submit rating.");
      setProperty((current) => ({
        ...current,
        ratingAverage: result.ratingAverage,
        ratingCount: result.ratingCount,
        ratings: [result.rating, ...(current.ratings || [])],
      }));
      setRatingMessage(result.message);
      setRating(0);
      setRatingName("");
      setRatingReview("");
    } catch (requestError) {
      setRatingError(requestError.message || "Could not submit rating.");
    } finally {
      setRatingSubmitting(false);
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
          {dataNotice && (
            <p className="listing-service-notice" role="status">{dataNotice}</p>
          )}
          <p className="tag">{isSampleListing ? "SAMPLE PROPERTY" : "PREMIUM PROPERTY"}</p>
          {property.ratingCount > 0 && (
            <div className="property-rating-summary">
              <Star size={18} fill="currentColor" />
              <strong>{property.ratingAverage}</strong>
              <span>{property.ratingCount} rating{property.ratingCount === 1 ? "" : "s"}</span>
            </div>
          )}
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

          <form className="property-rating-form" onSubmit={submitRating}>
            <h3>Rate this property</h3>
            <p>
              {isSampleListing
                ? "Ratings are unavailable for sample listings."
                : "Share your experience with other EstateHub users."}
            </p>
            {ratingError && <span className="rating-error">{ratingError}</span>}
            {ratingMessage && <span className="rating-success">{ratingMessage}</span>}
            <div className="property-rating-stars" aria-label="Choose rating">
              {[1, 2, 3, 4, 5].map((value) => (
                <button
                  type="button"
                  key={value}
                  aria-label={`${value} star${value === 1 ? "" : "s"}`}
                  disabled={isSampleListing}
                  onClick={() => setRating(value)}
                >
                  <Star size={25} fill={value <= rating ? "currentColor" : "none"} />
                </button>
              ))}
            </div>
            <label>Your name<input value={ratingName} onChange={(e) => setRatingName(e.target.value)} required disabled={isSampleListing} /></label>
            <label>Review<textarea value={ratingReview} onChange={(e) => setRatingReview(e.target.value)} rows="3" maxLength="1000" placeholder="Tell other users about this property..." disabled={isSampleListing} /></label>
            <button
              type="submit"
              disabled={rating === 0 || isSampleListing || ratingSubmitting}
            >
              {isSampleListing
                ? "Ratings unavailable for sample listings"
                : ratingSubmitting
                  ? "Submitting rating..."
                  : "Submit rating"}
            </button>
          </form>

          <section className="property-review-list" aria-label="Visitor ratings and reviews">
            <h3>Visitor reviews ({property.ratingCount || 0})</h3>
            {property.ratings?.length ? property.ratings.map((item, index) => (
              <article key={`${item.name}-${item.createdAt || index}`}>
                <div>
                  <strong>{item.name}</strong>
                  <span><Star size={15} fill="currentColor" /> {item.rating} / 5</span>
                </div>
                {item.review && <p>{item.review}</p>}
                <time>
                  {item.createdAt
                    ? new Date(item.createdAt).toLocaleDateString()
                    : ""}
                </time>
              </article>
            )) : (
              <p>No ratings yet. Be the first to share your experience.</p>
            )}
          </section>
        </div>

        <aside className="property-details-price-card">
          <span>{isSampleListing ? "Sample listing price" : "Property price"}</span>
          <strong>{formatPrice(property)}</strong>
          {property.reservationCount > 0 && (
            <p className="property-reservation-count">
              {property.reservationCount} reservation{property.reservationCount === 1 ? "" : "s"} received
            </p>
          )}
          <p>
            <ShieldCheck size={17} />
            {isSampleListing ? "Sample listing — not live inventory" : "Verified EstateHub listing"}
          </p>
          <button
            type="button"
            className="property-reserve-button"
            disabled={isSampleListing}
            onClick={() => setShowReservation((visible) => !visible)}
          >
            <CalendarCheck size={18} />
            {isSampleListing
              ? "Reservations unavailable"
              : showReservation
                ? "Close reservation"
                : "Reserve property"}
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
              <button type="submit" disabled={reservationSubmitting}>
                {reservationSubmitting ? "Sending request..." : "Send reservation request"}
              </button>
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
