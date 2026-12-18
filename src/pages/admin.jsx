import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Building2,
  BriefcaseBusiness,
  CalendarCheck,
  Home,
  LayoutDashboard,
  LogOut,
  Plus,
  Save,
  ShieldCheck,
  Star,
  Trash2,
  Upload,
  Users,
} from "lucide-react";
import { apiUrl } from "../api";
import fallbackProperties from "../data/properties";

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
  brokerName: "",
  brokerPhone: "",
  brokerEmail: "",
  brokerLicense: "",
  brokerCompany: "",
};

const emptyBroker = {
  name: "",
  email: "",
  phone: "",
  company: "",
  license: "",
};

async function compressPhoto(file) {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    throw new Error("Please select a JPG, PNG, or WebP image.");
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new Error("Please choose a photo smaller than 10 MB.");
  }

  const image = await new Promise((resolve, reject) => {
    const element = new Image();
    const objectUrl = URL.createObjectURL(file);
    element.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(element);
    };
    element.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Could not open the selected photo."));
    };
    element.src = objectUrl;
  });

  const maxDimension = 1600;
  const scale = Math.min(1, maxDimension / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(image.height * scale));
  const context = canvas.getContext("2d");
  context.drawImage(image, 0, 0, canvas.width, canvas.height);

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error("Could not prepare the selected photo."));
        return;
      }
      resolve(blob);
    }, "image/jpeg", 0.82);
  });
}

function Admin() {
  const navigate = useNavigate();
  const [properties, setProperties] = useState([]);
  const [form, setForm] = useState(emptyProperty);
  const [editingId, setEditingId] = useState(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [imageMode, setImageMode] = useState("url");
  const [uploadingImage, setUploadingImage] = useState(false);
  const [reservations, setReservations] = useState([]);
  const [brokers, setBrokers] = useState([]);
  const [users, setUsers] = useState([]);
  const [ratings, setRatings] = useState([]);
  const [savingProperty, setSavingProperty] = useState(false);
  const [saveStatus, setSaveStatus] = useState("");
  const [editingBrokerEmail, setEditingBrokerEmail] = useState(null);
  const [brokerForm, setBrokerForm] = useState(emptyBroker);
  const [savingBroker, setSavingBroker] = useState(false);
  const [deletingBrokerEmail, setDeletingBrokerEmail] = useState(null);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const me = await fetch(apiUrl("/api/auth/me"), { credentials: "include" });
        const meResult = await me.json();
        if (!me.ok || meResult.user?.role !== "admin") {
          navigate("/admin-login", { replace: true });
          return;
        }
        const response = await fetch(apiUrl("/api/properties"));
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Could not load properties.");
        if (active) setProperties(result.properties.length ? result.properties : fallbackProperties);
        const reservationResponse = await fetch(
          apiUrl("/api/admin/properties?action=reservations"),
          {
          credentials: "include",
          }
        );
        const reservationResult = await reservationResponse.json();
        if (!reservationResponse.ok) {
          throw new Error(reservationResult.error || "Could not load reservations.");
        }
        const brokerResponse = await fetch(
          apiUrl("/api/admin/brokers"),
          { credentials: "include" }
        );
        const brokerResult = await brokerResponse.json();
        if (!brokerResponse.ok) {
          throw new Error(brokerResult.error || "Could not load broker profiles.");
        }
        const userResponse = await fetch(
          apiUrl("/api/admin/properties?action=users"),
          { credentials: "include" }
        );
        const userResult = await userResponse.json();
        if (!userResponse.ok) {
          throw new Error(userResult.error || "Could not load user accounts.");
        }
        const ratingResponse = await fetch(
          apiUrl("/api/admin/properties?action=ratings"),
          { credentials: "include" }
        );
        const ratingResult = await ratingResponse.json();
        if (!ratingResponse.ok) {
          throw new Error(ratingResult.error || "Could not load property ratings.");
        }
        if (active) {
          setReservations(reservationResult.reservations);
          setBrokers(brokerResult.brokers);
          setUsers(userResult.users);
          setRatings(ratingResult.ratings);
        }
      } catch (requestError) {
        if (active) {
          setProperties(fallbackProperties);
          setError(requestError.message || "Could not load properties.");
        }
      }
    }
    load();
    return () => { active = false; };
  }, [navigate]);

  const updateField = (event) => {
    setSaveStatus("");
    setForm({ ...form, [event.target.name]: event.target.value });
  };

  const editProperty = (property) => {
    setEditingId(property.id);
    setForm({
      ...emptyProperty,
      ...property,
      brokerName: property.broker?.name || "",
      brokerPhone: property.broker?.phone || "",
      brokerEmail: property.broker?.email || "",
      brokerLicense: property.broker?.license || "",
      brokerCompany: property.broker?.company || "",
      amenities: Array.isArray(property.amenities)
        ? property.amenities.join(", ")
        : property.amenities || "",
    });
    setImageMode(property.image?.startsWith("data:image") ? "upload" : "url");
    setError("");
    setMessage("");
  };

  const handlePhotoUpload = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setError("");
    setUploadingImage(true);
    try {
      const compressedPhoto = await compressPhoto(file);
      const uploadData = new FormData();
      uploadData.append("image", compressedPhoto, "property.jpg");
      const response = await fetch(apiUrl("/api/admin/images"), {
        method: "POST",
        credentials: "include",
        body: uploadData,
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error || "Could not upload the photo.");
      }
      setForm((current) => ({ ...current, image: result.image }));
      setMessage("Photo uploaded to Cloudinary.");
    } catch (uploadError) {
      setError(uploadError.message || "Could not upload the photo.");
    } finally {
      setUploadingImage(false);
      event.target.value = "";
    }
  };

  const changeImageMode = (mode) => {
    setImageMode(mode);
    setForm((current) => ({ ...current, image: "" }));
    setError("");
    setMessage("");
  };

  const saveProperty = async (event) => {
    event.preventDefault();
    setError("");
    setMessage("");
    setSaveStatus("");
    setSavingProperty(true);
    try {
      const response = await fetch(apiUrl("/api/admin/properties"), {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, id: editingId }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not save property.");
      setProperties((current) => {
        const existing = current.some(
          (item) => String(item.id) === String(result.property.id)
        );
        return existing
          ? current.map((item) => String(item.id) === String(result.property.id)
            ? result.property
            : item)
          : [...current, result.property];
      });
      setForm(emptyProperty);
      setEditingId(null);
      setImageMode("url");
      setSaveStatus("Saved successfully. The property listing has been updated.");
    } catch (requestError) {
      setError(requestError.message || "Could not save property.");
    } finally {
      setSavingProperty(false);
    }
  };

  const deleteProperty = async (id) => {
    if (!window.confirm("Delete this property?")) return;
    setError("");
    try {
      const response = await fetch(apiUrl(`/api/admin/properties/${id}`), {
        method: "DELETE",
        credentials: "include",
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not delete property.");
      setProperties((current) => current.filter((property) => property.id !== id));
      setMessage(result.message);
    } catch (requestError) {
      setError(requestError.message || "Could not delete property.");
    }
  };

  const editBroker = (broker) => {
    setEditingBrokerEmail(broker.email);
    setBrokerForm({
      name: broker.name || "",
      email: broker.email || "",
      phone: broker.phone || "",
      company: broker.company || "",
      license: broker.license || "",
    });
    setError("");
    setMessage("");
  };

  const saveBroker = async (event) => {
    event.preventDefault();
    setError("");
    setMessage("");
    setSavingBroker(true);
    try {
      const response = await fetch(
        apiUrl(`/api/admin/brokers?email=${encodeURIComponent(editingBrokerEmail)}`),
        {
          method: "PATCH",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(brokerForm),
        }
      );
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not update broker.");

      const oldEmail = editingBrokerEmail.toLowerCase();
      const updatedBroker = result.broker;
      setBrokers((current) => current.map((broker) =>
        broker.email.toLowerCase() === oldEmail ? updatedBroker : broker
      ));
      setProperties((current) => current.map((property) =>
        property.brokerEmail?.toLowerCase() === oldEmail
          ? {
            ...property,
            brokerEmail: updatedBroker.email,
            broker: updatedBroker,
          }
          : property
      ));
      setReservations((current) => current.map((reservation) =>
        reservation.broker?.email?.toLowerCase() === oldEmail
          ? { ...reservation, broker: updatedBroker }
          : reservation
      ));
      setEditingBrokerEmail(null);
      setBrokerForm(emptyBroker);
      setMessage(
        "Broker details updated. The broker will need to sign in again if their email changed."
      );
    } catch (requestError) {
      setError(requestError.message || "Could not update broker.");
    } finally {
      setSavingBroker(false);
    }
  };

  const deleteBroker = async (email) => {
    if (!window.confirm(
      `Permanently delete ${email}, their property listings, ratings, and reservation history?`
    )) {
      return;
    }
    setError("");
    setMessage("");
    setDeletingBrokerEmail(email);
    try {
      const response = await fetch(
        apiUrl(`/api/admin/brokers?email=${encodeURIComponent(email)}`),
        { method: "DELETE", credentials: "include" }
      );
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not delete broker.");

      const deletedEmail = email.toLowerCase();
      const deletedPropertyIds = new Set((result.propertyIds || []).map(Number));
      setBrokers((current) => current.filter(
        (broker) => broker.email.toLowerCase() !== deletedEmail
      ));
      setProperties((current) => current.filter((property) =>
        property.brokerEmail?.toLowerCase() !== deletedEmail &&
        property.broker?.email?.toLowerCase() !== deletedEmail &&
        !deletedPropertyIds.has(Number(property.id))
      ));
      setReservations((current) => current.filter((reservation) =>
        reservation.broker?.email?.toLowerCase() !== deletedEmail &&
        !deletedPropertyIds.has(Number(reservation.propertyId))
      ));
      setRatings((current) => current.filter(
        (rating) => !deletedPropertyIds.has(Number(rating.propertyId))
      ));
      setMessage(result.message);
    } catch (requestError) {
      setError(requestError.message || "Could not delete broker.");
    } finally {
      setDeletingBrokerEmail(null);
    }
  };

  const deleteReservation = async (id) => {
    if (!window.confirm("Delete this reservation request?")) return;
    setError("");
    try {
      const response = await fetch(
        apiUrl(`/api/admin/properties/${id}?action=reservation`),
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
    navigate("/admin-login", { replace: true });
  };

  return (
    <main className="admin-page">
      <header className="admin-nav">
        <Link to="/" className="auth-logo"><Home size={26} /> EstateHub Admin</Link>
        <nav className="admin-nav-links" aria-label="Admin quick navigation">
          <Link to="/" aria-label="Go to home" title="Home"><Home size={19} /></Link>
          <Link to="/properties" aria-label="Go to properties" title="Properties">
            <Building2 size={19} />
          </Link>
          <Link to="/dashboard" aria-label="Go to dashboard" title="Dashboard">
            <LayoutDashboard size={19} />
          </Link>
          <Link to="/admin" aria-label="Admin panel" title="Admin panel" className="active">
            <ShieldCheck size={19} />
          </Link>
        </nav>
        <button type="button" onClick={logout}><LogOut size={17} /> Logout</button>
      </header>

      <section className="admin-content">
        <div className="admin-heading">
          <div>
            <p className="tag">ADMIN CONTROL PANEL</p>
            <h1>Manage Properties</h1>
            <p>Add, edit, or remove listings shown on the website.</p>
          </div>
          <span><Plus size={18} /> {properties.length} listings</span>
        </div>

        <div className="admin-overview-grid" aria-label="Admin overview">
          <article>
            <span><Building2 size={20} /></span>
            <div><small>Property listings</small><strong>{properties.length}</strong></div>
          </article>
          <article>
            <span><CalendarCheck size={20} /></span>
            <div><small>Reservations</small><strong>{reservations.length}</strong></div>
          </article>
          <article>
            <span><BriefcaseBusiness size={20} /></span>
            <div><small>Registered brokers</small><strong>{brokers.length}</strong></div>
          </article>
          <article>
            <span><Users size={20} /></span>
            <div><small>Customer accounts</small><strong>{users.length}</strong></div>
          </article>
        </div>

        {error && <p className="auth-message auth-error" role="alert">{error}</p>}
        {message && <p className="auth-message auth-success" role="status">{message}</p>}

        <div className="admin-layout">
          <form className="admin-form" onSubmit={saveProperty}>
            <h2>{editingId ? "Edit Property" : "Add New Property"}</h2>
            <label>Property title<input name="title" value={form.title} onChange={updateField} required /></label>
            <label>Location<input name="location" value={form.location} onChange={updateField} required /></label>
            <label>Full address<input name="address" value={form.address} onChange={updateField} placeholder="Street, area, city, PIN" /></label>
            <label>
              Property description
              <textarea
                name="description"
                value={form.description}
                onChange={updateField}
                placeholder="Describe the property, surroundings, and highlights..."
                rows="4"
              />
            </label>
            <div className="admin-form-row">
              <label>Purpose<select name="purpose" value={form.purpose} onChange={updateField}>
                <option>Buy</option><option>Rent</option>
              </select></label>
              <label>Type<select name="type" value={form.type} onChange={updateField}>
                <option>Villa</option><option>House</option><option>Apartment</option>
              </select></label>
            </div>
            <label>Price<input name="price" type="number" value={form.price} onChange={updateField} required /></label>
            <div className="admin-form-row">
              <label>Bedrooms<input name="bedrooms" type="number" value={form.bedrooms} onChange={updateField} required /></label>
              <label>Bathrooms<input name="bathrooms" type="number" value={form.bathrooms} onChange={updateField} required /></label>
              <label>Area (sq.ft.)<input name="area" type="number" value={form.area} onChange={updateField} required /></label>
            </div>
            <div className="admin-form-row">
              <label>Year built<input name="yearBuilt" type="number" value={form.yearBuilt} onChange={updateField} placeholder="2024" /></label>
              <label>Parking spaces<input name="parking" type="number" value={form.parking} onChange={updateField} placeholder="2" /></label>
            </div>
            <div className="admin-form-row">
              <label>Furnishing<select name="furnishing" value={form.furnishing} onChange={updateField}>
                <option>Unfurnished</option>
                <option>Semi-furnished</option>
                <option>Fully furnished</option>
              </select></label>
              <label>Floor<input name="floor" value={form.floor} onChange={updateField} placeholder="e.g. 3rd floor" /></label>
            </div>
            <label>
              Amenities
              <input
                name="amenities"
                value={form.amenities}
                onChange={updateField}
                placeholder="Swimming pool, Gym, Garden, Security"
              />
              <small>Separate amenities with commas.</small>
            </label>
            <div className="admin-broker-section">
              <div>
                <span>Broker details</span>
                <small>Shown publicly so users can contact the listing broker.</small>
              </div>
              <label>Broker name<input name="brokerName" value={form.brokerName} onChange={updateField} required /></label>
              <div className="admin-form-row">
                <label>Phone<input name="brokerPhone" type="tel" value={form.brokerPhone} onChange={updateField} placeholder="+91-9876543210" required /></label>
                <label>Email<input name="brokerEmail" type="email" value={form.brokerEmail} onChange={updateField} required /></label>
              </div>
              <div className="admin-form-row">
                <label>Company<input name="brokerCompany" value={form.brokerCompany} onChange={updateField} placeholder="EstateHub Realty" required /></label>
                <label>License<input name="brokerLicense" value={form.brokerLicense} onChange={updateField} placeholder="Broker license" required /></label>
              </div>
            </div>
            <div className="admin-image-section">
              <div className="admin-image-heading">
                <span>Property image</span>
                <small>Use an image URL or upload a photo from your device.</small>
              </div>
              <div className="admin-image-tabs">
                <button
                  type="button"
                  className={imageMode === "url" ? "active" : ""}
                  aria-pressed={imageMode === "url"}
                  onClick={() => changeImageMode("url")}
                >
                  Image URL
                </button>
                <button
                  type="button"
                  className={imageMode === "upload" ? "active" : ""}
                  aria-pressed={imageMode === "upload"}
                  onClick={() => changeImageMode("upload")}
                >
                  <Upload size={16} /> Upload photo
                </button>
              </div>

              {imageMode === "url" ? (
                <label>
                  Image URL
                  <input
                    name="image"
                    type="url"
                    value={form.image}
                    onChange={updateField}
                    placeholder="https://example.com/property.jpg"
                    required
                  />
                </label>
              ) : (
                <label className="admin-photo-input">
                  Choose local photo
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoUpload}
                    disabled={uploadingImage}
                    required={!form.image}
                  />
                  <span>{uploadingImage ? "Uploading photo..." : "Choose JPG, PNG, or WebP"}</span>
                </label>
              )}

              {form.image && (
                <div className="admin-image-preview">
                  <img src={form.image} alt="Property preview" />
                </div>
              )}
            </div>
            <button type="submit" disabled={savingProperty || uploadingImage}>
              <Save size={18} />
              {savingProperty ? "Saving..." : editingId ? "Save changes" : "Add property"}
            </button>
            {saveStatus && <p className="panel-save-status" role="status">{saveStatus}</p>}
            {editingId && <button type="button" className="admin-cancel" onClick={() => {
              setEditingId(null);
              setForm(emptyProperty);
              setImageMode("url");
            }}>Cancel editing</button>}
          </form>

          <div className="admin-list">
            {properties.map((property) => (
              <article key={property.id}>
                <img src={property.image} alt={property.title} />
                <div>
                  <span>{property.purpose} · {property.type}</span>
                  <h3>{property.title}</h3>
                  <p>{property.location} · ₹{Number(property.price).toLocaleString("en-IN")}</p>
                  <small className="admin-property-rating">
                    <Star size={14} fill="currentColor" />
                    {property.ratingCount > 0
                      ? `${property.ratingAverage} · ${property.ratingCount} review${property.ratingCount === 1 ? "" : "s"}`
                      : "No ratings yet"}
                  </small>
                </div>
                <div className="admin-actions">
                  <button type="button" onClick={() => editProperty(property)}>Edit</button>
                  <button type="button" className="danger" onClick={() => deleteProperty(property.id)}>
                    <Trash2 size={16} />
                  </button>
                </div>
              </article>
            ))}
          </div>
        </div>

        <section className="admin-reservations">
          <h2>Property reservations ({reservations.length})</h2>
          {reservations.length === 0 ? (
            <p>No property reservation requests yet.</p>
          ) : reservations.map((reservation) => (
            <article key={reservation._id?.toString() || `${reservation.email}-${reservation.createdAt}`}>
              <div>
                <span>{reservation.status}</span>
                <h3>{reservation.propertyTitle}</h3>
                <p>{reservation.name} · {reservation.email} · {reservation.phone}</p>
                {reservation.broker && (
                  <small>
                    Broker: {reservation.broker.name} · {reservation.broker.phone}
                  </small>
                )}
                {reservation.message && <small>{reservation.message}</small>}
              </div>
              <div className="admin-reservation-actions">
                <a href={`mailto:${reservation.email}`}>Contact user</a>
                <button
                  type="button"
                  className="danger"
                  onClick={() => deleteReservation(reservation._id?.toString())}
                >
                  <Trash2 size={16} /> Delete
                </button>
              </div>
            </article>
          ))}
        </section>

        <section className="admin-reservations admin-brokers">
          <h2>Registered brokers ({brokers.length})</h2>
          {brokers.length === 0 ? (
            <p>No broker accounts registered yet.</p>
          ) : brokers.map((broker) => (
            <article key={broker.email}>
              {editingBrokerEmail === broker.email ? (
                <form className="admin-broker-edit-form" onSubmit={saveBroker}>
                  <div className="admin-broker-edit-grid">
                    <label>
                      Name
                      <input
                        name="name"
                        value={brokerForm.name}
                        onChange={(event) => setBrokerForm({
                          ...brokerForm,
                          name: event.target.value,
                        })}
                        required
                      />
                    </label>
                    <label>
                      Email
                      <input
                        name="email"
                        type="email"
                        value={brokerForm.email}
                        onChange={(event) => setBrokerForm({
                          ...brokerForm,
                          email: event.target.value,
                        })}
                        required
                      />
                    </label>
                    <label>
                      Phone
                      <input
                        name="phone"
                        type="tel"
                        value={brokerForm.phone}
                        onChange={(event) => setBrokerForm({
                          ...brokerForm,
                          phone: event.target.value,
                        })}
                        required
                      />
                    </label>
                    <label>
                      Company
                      <input
                        name="company"
                        value={brokerForm.company}
                        onChange={(event) => setBrokerForm({
                          ...brokerForm,
                          company: event.target.value,
                        })}
                      />
                    </label>
                    <label>
                      License
                      <input
                        name="license"
                        value={brokerForm.license}
                        onChange={(event) => setBrokerForm({
                          ...brokerForm,
                          license: event.target.value,
                        })}
                      />
                    </label>
                  </div>
                  <div className="admin-reservation-actions">
                    <button type="submit" disabled={savingBroker}>
                      {savingBroker ? "Saving..." : "Save changes"}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingBrokerEmail(null);
                        setBrokerForm(emptyBroker);
                      }}
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              ) : (
                <>
                  <div>
                    <span>Broker profile</span>
                    <h3>{broker.name}</h3>
                    <p>{broker.company || "Independent broker"} · {broker.license || "License not provided"}</p>
                    <small>{broker.email} · {broker.phone}</small>
                  </div>
                  <div className="admin-reservation-actions">
                    <a href={`mailto:${broker.email}`}>Email broker</a>
                    <a href={`tel:${broker.phone}`}>Call broker</a>
                    <button type="button" onClick={() => editBroker(broker)}>Edit</button>
                    <button
                      type="button"
                      className="danger"
                      disabled={deletingBrokerEmail === broker.email}
                      onClick={() => deleteBroker(broker.email)}
                    >
                      <Trash2 size={16} />
                      {deletingBrokerEmail === broker.email ? "Deleting..." : "Delete"}
                    </button>
                  </div>
                </>
              )}
            </article>
          ))}
        </section>

        <section className="admin-reservations admin-users">
          <h2>Registered users ({users.length})</h2>
          {users.length === 0 ? (
            <p>No customer accounts registered yet.</p>
          ) : users.map((user) => (
            <article key={user._id?.toString() || user.email}>
              <div>
                <span>Customer account</span>
                <h3>{user.name}</h3>
                <p>{user.email}</p>
                <small>
                  Joined {user.createdAt
                    ? new Date(user.createdAt).toLocaleDateString()
                    : "date unavailable"}
                </small>
              </div>
              <div className="admin-reservation-actions">
                <a href={`mailto:${user.email}`}>Email user</a>
              </div>
            </article>
          ))}
        </section>

        <section className="admin-reservations admin-property-ratings">
          <h2>Property ratings and reviews ({ratings.length})</h2>
          {ratings.length === 0 ? (
            <p>No customer ratings have been submitted yet.</p>
          ) : ratings.map((rating, index) => (
            <article key={rating._id?.toString() || `${rating.propertyId}-${rating.createdAt}-${index}`}>
              <div>
                <span>{rating.propertyTitle}</span>
                <h3>{rating.name} · ★ {rating.rating}/5</h3>
                <p>{rating.review || "No written review provided."}</p>
                <small>
                  {rating.createdAt
                    ? new Date(rating.createdAt).toLocaleDateString()
                    : ""}
                </small>
              </div>
            </article>
          ))}
        </section>
      </section>
    </main>
  );
}

export default Admin;
