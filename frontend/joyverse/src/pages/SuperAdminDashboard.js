import React, { useCallback, useEffect, useMemo, useState } from "react";
import axios from "axios";
import "./SuperAdminDashboard.css";

import { API_BASE } from '../config/api';
import { logout } from '../utils/logout';

const EMPTY_FORM = { therapistId: '', name: '', username: '', password: '' };

/** Server message if there is one, otherwise a readable fallback. */
function errorMessage(error, fallback) {
  return error?.response?.data?.message || fallback;
}

const SuperAdminDashboard = () => {
  const [therapists, setTherapists] = useState([]);
  const [loading, setLoading]       = useState(true);
  const [loadError, setLoadError]   = useState('');
  const [query, setQuery]           = useState('');

  const [form, setForm]             = useState(EMPTY_FORM);
  const [showForm, setShowForm]     = useState(false);
  const [saving, setSaving]         = useState(false);
  const [formError, setFormError]   = useState('');
  const [notice, setNotice]         = useState('');

  const fetchTherapists = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const res = await axios.get(`${API_BASE}/api/superadmin/therapists-with-children`);
      setTherapists(Array.isArray(res.data) ? res.data : []);
    } catch (error) {
      console.error("Error fetching therapists:", error);
      setLoadError(errorMessage(error, "Couldn't load therapists. Check that the server is running."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchTherapists();
  }, [fetchTherapists]);

  const totalChildren = useMemo(
    () => therapists.reduce((sum, t) => sum + (t.children?.length || 0), 0),
    [therapists]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return therapists;
    return therapists.filter(({ therapist, children }) =>
      [therapist.therapistId, therapist.name, therapist.username]
        .some((v) => String(v || '').toLowerCase().includes(q)) ||
      (children || []).some((c) =>
        [c.name, c.username].some((v) => String(v || '').toLowerCase().includes(q))
      )
    );
  }, [therapists, query]);

  const updateField = (field) => (e) => setForm({ ...form, [field]: e.target.value });

  const openForm = () => {
    setNotice('');
    setFormError('');
    setShowForm(true);
  };

  const closeForm = () => {
    setShowForm(false);
    setForm(EMPTY_FORM);
    setFormError('');
  };

  const handleAddTherapist = async (e) => {
    e.preventDefault();
    setFormError('');
    setSaving(true);
    try {
      await axios.post(`${API_BASE}/api/superadmin/therapists`, form);
      setNotice(`Therapist "${form.name.trim()}" was added.`);
      setForm(EMPTY_FORM);
      setShowForm(false);
      fetchTherapists();
    } catch (error) {
      console.error("Error adding therapist:", error);
      setFormError(errorMessage(error, "Couldn't add the therapist. Please try again."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="sa-page">
      <header className="sa-header">
        <div>
          <p className="sa-eyebrow">JoyVerse</p>
          <h1 className="sa-title">Admin dashboard</h1>
        </div>
        <button className="dashboard-logout-btn" onClick={logout} aria-label="Log out">
          🚪 Logout
        </button>
      </header>

      <main className="sa-main">
        <section className="sa-stats" aria-label="Summary">
          <div className="sa-stat">
            <span className="sa-stat-value">{loading ? '–' : therapists.length}</span>
            <span className="sa-stat-label">Therapists</span>
          </div>
          <div className="sa-stat">
            <span className="sa-stat-value">{loading ? '–' : totalChildren}</span>
            <span className="sa-stat-label">Children</span>
          </div>
        </section>

        {notice && (
          <div className="sa-alert sa-alert--success" role="status">
            {notice}
            <button className="sa-alert-close" onClick={() => setNotice('')} aria-label="Dismiss">×</button>
          </div>
        )}

        {showForm && (
          <section className="sa-card" aria-labelledby="sa-form-title">
            <h2 id="sa-form-title" className="sa-card-title">Add a therapist</h2>
            <form className="sa-form" onSubmit={handleAddTherapist}>
              <label className="sa-field">
                <span className="sa-label">Therapist ID</span>
                <input
                  className="sa-input"
                  value={form.therapistId}
                  onChange={updateField('therapistId')}
                  required
                  autoFocus
                />
              </label>
              <label className="sa-field">
                <span className="sa-label">Full name</span>
                <input
                  className="sa-input"
                  value={form.name}
                  onChange={updateField('name')}
                  required
                  maxLength={100}
                />
              </label>
              <label className="sa-field">
                <span className="sa-label">Username</span>
                <input
                  className="sa-input"
                  value={form.username}
                  onChange={updateField('username')}
                  required
                  minLength={3}
                  maxLength={50}
                  autoComplete="off"
                />
                <span className="sa-hint">At least 3 characters. Used to log in.</span>
              </label>
              <label className="sa-field">
                <span className="sa-label">Password</span>
                <input
                  className="sa-input"
                  type="password"
                  value={form.password}
                  onChange={updateField('password')}
                  required
                  minLength={8}
                  autoComplete="new-password"
                />
                <span className="sa-hint">At least 8 characters.</span>
              </label>

              {formError && (
                <div className="sa-alert sa-alert--error sa-form-full" role="alert">{formError}</div>
              )}

              <div className="sa-form-actions sa-form-full">
                <button type="button" className="sa-btn sa-btn--ghost" onClick={closeForm} disabled={saving}>
                  Cancel
                </button>
                <button type="submit" className="sa-btn sa-btn--primary" disabled={saving}>
                  {saving ? 'Adding…' : 'Add therapist'}
                </button>
              </div>
            </form>
          </section>
        )}

        <section className="sa-card" aria-labelledby="sa-list-title">
          <div className="sa-toolbar">
            <h2 id="sa-list-title" className="sa-card-title">Therapists and their children</h2>
            <div className="sa-toolbar-actions">
              <input
                className="sa-input sa-search"
                type="search"
                placeholder="Search…"
                aria-label="Search therapists or children"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              {!showForm && (
                <button className="sa-btn sa-btn--primary" onClick={openForm}>
                  + Add therapist
                </button>
              )}
            </div>
          </div>

          {loadError ? (
            <div className="sa-alert sa-alert--error" role="alert">
              {loadError}
              <button className="sa-btn sa-btn--ghost sa-btn--sm" onClick={fetchTherapists}>Retry</button>
            </div>
          ) : loading ? (
            <p className="sa-empty">Loading therapists…</p>
          ) : therapists.length === 0 ? (
            <div className="sa-empty">
              <p className="sa-empty-title">No therapists yet</p>
              <p>Add the first therapist to get started. They can then register children from their own dashboard.</p>
            </div>
          ) : filtered.length === 0 ? (
            <p className="sa-empty">No therapists or children match “{query}”.</p>
          ) : (
            <div className="sa-table-wrap">
              <table className="sa-table">
                <thead>
                  <tr>
                    <th scope="col">Therapist ID</th>
                    <th scope="col">Name</th>
                    <th scope="col">Username</th>
                    <th scope="col">Children</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map(({ therapist, children }) => (
                    <tr key={therapist._id || therapist.therapistId}>
                      <td className="sa-mono">{therapist.therapistId}</td>
                      <td className="sa-strong">{therapist.name}</td>
                      <td>{therapist.username}</td>
                      <td>
                        {children?.length > 0 ? (
                          <ul className="sa-chips">
                            {children.map((child) => (
                              <li key={child._id} className="sa-chip" title={child.username}>
                                {child.name} <span className="sa-chip-sub">@{child.username}</span>
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <span className="sa-muted">No children yet</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>
    </div>
  );
};

export default SuperAdminDashboard;
