import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Home, LogOut, Plus, Save, Trash2 } from "lucide-react";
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
};

function Admin() {
  const navigate = useNavigate();
  const [properties, setProperties] = useState([]);
  const [form, setForm] = useState(emptyProperty);
  const [editingId, setEditingId] = useState(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const me = await fetch(apiUrl("/api/auth/me"), { credentials: "include" });
        const meResult = await me.json();
        if (!me.ok || meResult.user?.role !== "admin") {
          navigate("/dashboard", { replace: true });
          return;
        }
        const response = await fetch(apiUrl("/api/properties"));
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Could not load properties.");
        if (active) setProperties(result.properties.length ? result.properties : fallbackProperties);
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
    setForm({ ...form, [event.target.name]: event.target.value });
  };

  const editProperty = (property) => {
    setEditingId(property.id);
    setForm({ ...property });
    setError("");
    setMessage("");
  };

  const saveProperty = async (event) => {
    event.preventDefault();
    setError("");
    setMessage("");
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
        const existing = current.some((item) => item.id === result.property.id);
        return existing
          ? current.map((item) => item.id === result.property.id ? result.property : item)
          : [...current, result.property];
      });
      setForm(emptyProperty);
      setEditingId(null);
      setMessage("Property saved successfully.");
    } catch (requestError) {
      setError(requestError.message || "Could not save property.");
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

  const logout = async () => {
    await fetch(apiUrl("/api/auth/logout"), { method: "POST", credentials: "include" });
    navigate("/login", { replace: true });
  };

  return (
    <main className="admin-page">
      <header className="admin-nav">
        <Link to="/" className="auth-logo"><Home size={26} /> EstateHub Admin</Link>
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

        {error && <p className="auth-message auth-error" role="alert">{error}</p>}
        {message && <p className="auth-message auth-success" role="status">{message}</p>}

        <div className="admin-layout">
          <form className="admin-form" onSubmit={saveProperty}>
            <h2>{editingId ? "Edit Property" : "Add New Property"}</h2>
            <label>Property title<input name="title" value={form.title} onChange={updateField} required /></label>
            <label>Location<input name="location" value={form.location} onChange={updateField} required /></label>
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
            <label>Image URL<input name="image" type="url" value={form.image} onChange={updateField} required /></label>
            <button type="submit"><Save size={18} /> {editingId ? "Save changes" : "Add property"}</button>
            {editingId && <button type="button" className="admin-cancel" onClick={() => {
              setEditingId(null);
              setForm(emptyProperty);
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
      </section>
    </main>
  );
}

export default Admin;
