'use client';

import { useState } from 'react';

export function ProfileClient({ initialName, email, initialPhone }: { initialName: string; email: string; initialPhone: string }) {
  const [name, setName] = useState(initialName);
  const [phone, setPhone] = useState(initialPhone);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    setMsg('');
    const res = await fetch('/api/profile', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name,
        phone,
        ...(newPassword ? { currentPassword, newPassword } : {}),
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErr(data.error || 'Could not update profile.');
      return;
    }
    setMsg(data.message);
    setCurrentPassword('');
    setNewPassword('');
  };

  return (
    <form onSubmit={save} className="settings-form" style={{ maxWidth: 620 }}>
      {err && <div className="alert alert-error">{err}</div>}
      {msg && <div className="alert alert-success">{msg}</div>}
      <div className="card form-section">
        <h2>Account Details</h2>
        <div className="form-group"><label>Email</label><input className="form-control" value={email} disabled /></div>
        <div className="form-group"><label>Full Name</label><input className="form-control" value={name} onChange={(e) => setName(e.target.value)} required /></div>
        <div className="form-group"><label>Phone</label><input className="form-control" value={phone} onChange={(e) => setPhone(e.target.value)} /></div>
      </div>
      <div className="card form-section">
        <h2>Change Password (Optional)</h2>
        <div className="form-group"><label>Current Password</label><input type="password" className="form-control" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} /></div>
        <div className="form-group"><label>New Password (min 8 chars)</label><input type="password" minLength={8} className="form-control" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} /></div>
        <div className="form-actions-bar"><button type="submit" className="btn btn-primary">Save Profile</button></div>
      </div>
    </form>
  );
}
