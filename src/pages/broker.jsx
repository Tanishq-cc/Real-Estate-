import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Building2, CalendarCheck, Home, LogOut, Save, Star } from "lucide-react";
import { apiUrl } from "../api";

const emptyProperty = {
  title: "",
  location: "",
  purpose: "Buy",
  type: "Villa",
  price: "",
  bedrooms: "",
  bathrooms: "",
  area: "",
  image: "",
  address: "",
  description: "",
  yearBuilt: "",
  furnishing: "Unfurnished",
  parking: "",
  floor: "",
  amenities: "",
};

function Broker() {
  const navigate = useNavigate();
  const [profile, setProfile] = useState(null);
  const [properties, setProperties] = useState([]);
  const [reservations, setReservations] = useState([]);
  const [ratings, setRatings] = useState([]);
  const [form, setForm] = useState(emptyProperty);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [savingProperty, setSavingProperty] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [saveStatus, setSaveStatus] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const me = await fetch(apiUrl("/api/auth/me"), { credentials: "include" });
        const meResult = await me.json();
        if (!me.ok || meResult.user?.role !== "broker") {
          navigate("/broker-login", { replace: true });
          return;
        }
        if (active) setProfile(meResult.user.broker);
        const [propertyResponse, reservationResponse, ratingResponse] = await Promise.all([
          fetch(apiUrl("/api/properties")),
          fetch(apiUrl("/api/broker?action=reservations"), { credentials: "include" }),
          fetch(apiUrl("/api/broker?action=ratings"), { credentials: "include" }),
        ]);
        const [propertyResult, reservationResult, ratingResult] = await Promise.all([
          propertyResponse.json(),
          reservationResponse.json(),
          ratingResponse.json(),
        ]);
        if (!propertyResponse.ok) throw new Error(propertyResult.error || "Could not load properties.");
        if (!reservationResponse.ok) {
          throw new Error(reservationResult.error || "Could not load reservations.");
        }
        if (!ratingResponse.ok) {
          throw new Error(ratingResult.error || "Could not load property ratings.");
        }
        if (active) {
          setProperties(propertyResult.properties.filter((item) => item.brokerEmail === meResult.user.email));
          setReservations(reservationResult.reservations);
          setRatings(ratingResult.ratings);
        }
      } catch (requestError) {
        if (active) setError(requestError.message || "Could not load broker workspace.");
      }
    }
    load();
    return () => { active = false; };
  }, [navigate]);

  const updateField = (event) => {
    setSaveStatus("");
    setForm({ ...form, [event.target.name]: event.target.value });
  };

  const uploadPropertyPhoto = async (event) => {
    const file = event.target.files?.[0];
    const input = event.currentTarget;
    if (!file) return;

    setError("");
    setMessage("");
    setUploadingImage(true);
    try {
      if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
        throw new Error("Please choose a JPG, PNG, or WebP photo.");
      }
      if (file.size > 10 * 1024 * 1024) {
        throw new Error("Please choose a photo smaller than 10 MB.");
      }

      const formData = new FormData();
      formData.append("image", file);
      const response = await fetch(apiUrl("/api/broker?action=images"), {
        method: "POST",
        credentials: "include",
        body: formData,
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not upload the photo.");
      setForm((current) => ({ ...current, image: result.image }));
      setMessage("Photo uploaded to Cloudinary.");
    } catch (uploadError) {
      setError(uploadError.message || "Could not upload the photo.");
    } finally {
      setUploadingImage(false);
      input.value = "";
    }
  };

  const saveProperty = async (event) => {
    event.preventDefault();
    setError("");
    setMessage("");
    setSaveStatus("");
    setSavingProperty(true);
    try {
      const response = await fetch(apiUrl("/api/broker?action=properties"), {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not add property.");
      setProperties((current) => [...current, result.property]);
      setForm(emptyProperty);
      setSaveStatus("Your new listing is now available on EstateHub.");
    } catch (requestError) {
      setError(requestError.message || "Could not add property.");
    } finally {
      setSavingProperty(false);
    }
  };

  const updateReservationStatus = async (id, status) => {
    setError("");
    setMessage("");
    try {
      const response = await fetch(apiUrl("/api/broker?action=reservation-status"), {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, status }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not update reservation.");
      setReservations((current) => current.map((item) =>
        item._id?.toString() === id ? { ...item, status } : item
      ));
      setMessage(`Reservation marked ${status}.`);
    } catch (requestError) {
      setError(requestError.message || "Could not update reservation.");
    }
  };

  const deleteReservation = async (id) => {
    if (!window.confirm("Delete this reservation request?")) return;
    setError("");
    try {
      const response = await fetch(
        apiUrl(`/api/broker?action=reservations&id=${id}`),
        {
          method: "DELETE",
          credentials: "include",
        }
      );
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not delete reservation.");
      setReservations((current) => current.filter(
        (reservation) => reservation._id?.toString() !== id
      ));
      setMessage(result.message);
    } catch (requestError) {
      setError(requestError.message || "Could not delete reservation.");
    }
  };

  const logout = async () => {
    await fetch(apiUrl("/api/auth/logout"), { method: "POST", credentials: "include" });
    navigate("/broker-login", { replace: true });
  };

  const averageRating = ratings.length
    ? (ratings.reduce((sum, item) => sum + Number(item.rating), 0) / ratings.length).toFixed(1)
    : "—";

  if (!profile) return <main className="broker-page"><p>Loading broker workspace...</p></main>;

  return (
    <main className="broker-page">
      <header className="broker-nav">
        <Link to="/" className="auth-logo"><Home size={26} /> EstateHub Broker</Link>
        <button type="button" onClick={logout}><LogOut size={17} /> Logout</button>
      </header>
      <section className="broker-content">
        <div className="broker-heading">
          <div>
            <p className="tag">BROKER WORKSPACE</p>
            <h1>Welcome, {profile.name}</h1>
            <p>{profile.company} · {profile.license}</p>
          </div>
          <div className="broker-profile-card">
            <strong>{profile.name}</strong>
            <span>{profile.phone}</span>
            <span>{profile.email}</span>
          </div>
        </div>
        <div className="broker-overview-grid" aria-label="Broker overview">
          <article>
            <span><Building2 size={20} /></span>
            <div><small>My listings</small><strong>{properties.length}</strong></div>
          </article>
          <article>
            <span><CalendarCheck size={20} /></span>
            <div><small>Reservation requests</small><strong>{reservations.length}</strong></div>
          </article>
          <article>
            <span><Star size={20} fill="currentColor" /></span>
            <div><small>Customer ratings</small><strong>{averageRating}</strong></div>
          </article>
        </div>
        {error && <p className="auth-message auth-error" role="alert">{error}</p>}
        {message && <p className="auth-message auth-success" role="status">{message}</p>}
        <div className="broker-layout">
          <form className="broker-form" onSubmit={saveProperty}>
            <h2><Building2 size={21} /> Add property</h2>
            <label>Title<input name="title" value={form.title} onChange={updateField} required /></label>
            <label>Location<input name="location" value={form.location} onChange={updateField} required /></label>
            <label>Full address<input name="address" value={form.address} onChange={updateField} /></label>
            <label>Description<textarea name="description" value={form.description} onChange={updateField} rows="4" /></label>
            <div className="broker-form-row">
              <label>Purpose<select name="purpose" value={form.purpose} onChange={updateField}><option>Buy</option><option>Rent</option></select></label>
              <label>Type<select name="type" value={form.type} onChange={updateField}><option>Villa</option><option>House</option><option>Apartment</option></select></label>
            </div>
            <label>Price<input name="price" type="number" value={form.price} onChange={updateField} required /></label>
            <div className="broker-form-row">
              <label>Bedrooms<input name="bedrooms" type="number" value={form.bedrooms} onChange={updateField} required /></label>
              <label>Bathrooms<input name="bathrooms" type="number" value={form.bathrooms} onChange={updateField} required /></label>
              <label>Area<input name="area" type="number" value={form.area} onChange={updateField} required /></label>
            </div>
            <label>
              Upload photo to Cloudinary
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={uploadPropertyPhoto}
                disabled={uploadingImage}
              />
              <small>{uploadingImage ? "Uploading photo..." : "JPG, PNG, or WebP; up to 10 MB."}</small>
            </label>
            <label>Image URL<input name="image" type="url" value={form.image} onChange={updateField} required /></label>
            <div className="broker-form-row">
              <label>Year built<input name="yearBuilt" type="number" value={form.yearBuilt} onChange={updateField} /></label>
              <label>Parking<input name="parking" type="number" value={form.parking} onChange={updateField} /></label>
            </div>
            <div className="broker-form-row">
              <label>Furnishing<select name="furnishing" value={form.furnishing} onChange={updateField}><option>Unfurnished</option><option>Semi-furnished</option><option>Fully furnished</option></select></label>
              <label>Floor<input name="floor" value={form.floor} onChange={updateField} /></label>
            </div>
            <label>Amenities<input name="amenities" value={form.amenities} onChange={updateField} placeholder="Pool, Gym, Security" /></label>
            <button type="submit" disabled={savingProperty || uploadingImage}>
              <Save size={18} /> {savingProperty ? "Saving..." : "Add property"}
            </button>
            {saveStatus && <p className="panel-save-status" role="status">{saveStatus}</p>}
          </form>
          <div className="broker-side">
            <section className="broker-properties">
              <h2><Building2 size={20} /> My properties ({properties.length})</h2>
              {properties.map((property) => (
                <article key={property.id}>
                  <img src={property.image} alt={property.title} />
                  <div>
                    <strong>{property.title}</strong>
                    <small>{property.location}</small>
                    <small className="broker-property-rating">
                      <Star size={14} fill="currentColor" />
                      {property.ratingCount > 0
                        ? `${property.ratingAverage} · ${property.ratingCount} review${property.ratingCount === 1 ? "" : "s"}`
                        : "No ratings yet"}
                    </small>
                    {property.reservationCount > 0 && (
                      <span>{property.reservationCount} reservation{property.reservationCount === 1 ? "" : "s"} · {property.reservationStatus || "pending"}</span>
                    )}
                  </div>
                </article>
              ))}
            </section>
            <section className="broker-ratings">
              <h2>Property reviews ({ratings.length})</h2>
              {ratings.length === 0 ? (
                <p>No customer ratings for your properties yet.</p>
              ) : ratings.map((rating, index) => (
                <article key={rating._id?.toString() || `${rating.propertyId}-${rating.createdAt}-${index}`}>
                  <strong>{rating.propertyTitle}</strong>
                  <span>{rating.name} · ★ {rating.rating}/5</span>
                  {rating.review && <p>{rating.review}</p>}
                  <small>
                    {rating.createdAt
                      ? new Date(rating.createdAt).toLocaleDateString()
                      : ""}
                  </small>
                </article>
              ))}
            </section>
            <section className="broker-reservations">
              <h2>Property reservations ({reservations.length})</h2>
              {reservations.map((reservation) => (
                <article key={reservation._id?.toString() || reservation.email}>
                  <div>
                    <strong>{reservation.propertyTitle}</strong>
                    <span className="broker-reservation-status">{reservation.status || "pending"}</span>
                    <span>{reservation.name} · {reservation.phone}</span>
                    <small>{reservation.email}</small>
                    {reservation.message && <p>{reservation.message}</p>}
                  </div>
                  <div className="broker-reservation-actions">
                    <a href={`tel:${reservation.phone}`}>Call</a>
                    <a
                      href={`https://wa.me/${reservation.phone.replace(/\D/g, "")}?text=${encodeURIComponent(
                        `Hi ${reservation.name}, this is ${profile.name} from EstateHub regarding ${reservation.propertyTitle}.`
                      )}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      WhatsApp
                    </a>
                    <a href={`mailto:${reservation.email}`}>Email</a>
                    <button
                      type="button"
                      onClick={() => updateReservationStatus(
                        reservation._id?.toString(),
                        "contacted"
                      )}
                    >
                      Mark contacted
                    </button>
                    <button
                      type="button"
                      onClick={() => updateReservationStatus(
                        reservation._id?.toString(),
                        "reserved"
                      )}
                    >
                      Mark reserved
                    </button>
                    <button
                      type="button"
                      className="danger"
                      onClick={() => deleteReservation(reservation._id?.toString())}
                    >
                      Delete
                    </button>
                  </div>
                </article>
              ))}
            </section>
          </div>
        </div>
      </section>
    </main>
  );
}

export default Broker;
