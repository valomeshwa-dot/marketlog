import React, { useState, useEffect } from 'react';
import { User, Bell, Lock, Palette, LogOut, Upload, Check, AlertTriangle } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useNavigate } from 'react-router-dom';
import './Pages.css';

// Helpers for localStorage
const loadData = (key, fallback) => { const s = localStorage.getItem(key); return s ? JSON.parse(s) : fallback; };
const saveData = (key, val) => localStorage.setItem(key, JSON.stringify(val));

const Settings = () => {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('profile');
  const [saveAnim, setSaveAnim] = useState(false);

  // States
  const [profile, setProfile] = useState(() => loadData('ml_profile', {
    displayName: '', username: '', experience: 'Intermediate', market: 'Forex', session: 'New York', timezone: 'UTC', avatar: null
  }));
  const [appearance, setAppearance] = useState(() => loadData('ml_appearance', {
    theme: 'Dark', accent: 'Blue', fontSize: 'Medium', compact: false, animations: true
  }));
  const [notifs, setNotifs] = useState(() => loadData('ml_notifs', {
    tradeSaved: true, dailyReminder: false, weeklyReview: true, monthlyReport: true, goalAchieved: true, warnings: true, browser: false
  }));

  // Handlers
  const handleSave = () => {
    saveData('ml_profile', profile);
    saveData('ml_appearance', appearance);
    saveData('ml_notifs', notifs);
    setSaveAnim(true);
    setTimeout(() => setSaveAnim(false), 2000);
  };

  const handleAvatar = (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => setProfile({ ...profile, avatar: reader.result });
      reader.readAsDataURL(file);
    }
  };

  // Immediate Appearance Effects
  useEffect(() => {
    if (appearance.theme === 'Light') document.body.style.backgroundColor = '#ffffff';
    else if (appearance.theme === 'Dark') document.body.style.backgroundColor = ''; // fallback to default
    
    // In a real app we'd inject CSS vars here, simulating the instant apply
    const r = document.documentElement;
    if (appearance.accent === 'Blue') r.style.setProperty('--accent-primary', '#2962ff');
    if (appearance.accent === 'Purple') r.style.setProperty('--accent-primary', '#8c52ff');
    if (appearance.accent === 'Green') r.style.setProperty('--accent-primary', '#089981');
    if (appearance.accent === 'Orange') r.style.setProperty('--accent-primary', '#ff8a00');
    
    if (appearance.fontSize === 'Small') r.style.setProperty('font-size', '12px');
    else if (appearance.fontSize === 'Large') r.style.setProperty('font-size', '16px');
    else r.style.setProperty('font-size', '14px');

  }, [appearance]);

  const handleLogout = async () => {
    await signOut();
    navigate('/login');
  };

  const renderTab = () => {
    if (activeTab === 'profile') return (
      <div className="tab-content" style={{ animation: appearance.animations ? 'fadeIn 0.3s ease' : 'none' }}>
        <h2 className="section-title" style={{ marginBottom: '24px' }}>Profile Information</h2>
        <div className="form-group" style={{ marginBottom: '24px' }}>
          <div className="avatar-upload">
            <div className="avatar-large" style={{ backgroundImage: `url(${profile.avatar})`, backgroundSize: 'cover', backgroundPosition: 'center' }}>
              {!profile.avatar && (user?.email?.charAt(0).toUpperCase() || 'U')}
            </div>
            <div>
              <input type="file" id="avatarUpload" accept="image/*" style={{ display: 'none' }} onChange={handleAvatar} />
              <button className="btn btn-secondary" onClick={() => document.getElementById('avatarUpload').click()}><Upload size={16}/> Upload Picture</button>
            </div>
          </div>
        </div>
        <div className="form-row" style={{ marginBottom: '16px' }}>
          <div className="form-group flex-1">
            <label className="form-label">Display Name</label>
            <input type="text" className="form-input" value={profile.displayName} onChange={e=>setProfile({...profile, displayName: e.target.value})} placeholder="John Doe" />
          </div>
          <div className="form-group flex-1">
            <label className="form-label">Username</label>
            <input type="text" className="form-input" value={profile.username} onChange={e=>setProfile({...profile, username: e.target.value})} placeholder="@johndoe" />
          </div>
        </div>
        <div className="form-group" style={{ marginBottom: '16px' }}>
          <label className="form-label">Email Address (Read-only)</label>
          <input type="email" className="form-input" value={user?.email || ''} readOnly style={{ opacity: 0.7, cursor: 'not-allowed' }} />
        </div>
        <div className="form-row" style={{ marginBottom: '16px' }}>
          <div className="form-group flex-1">
            <label className="form-label">Trading Experience</label>
            <select className="form-select" value={profile.experience} onChange={e=>setProfile({...profile, experience: e.target.value})}>
              <option>Beginner (0-1 yr)</option><option>Intermediate (1-3 yrs)</option><option>Advanced (3-5 yrs)</option><option>Professional (5+ yrs)</option>
            </select>
          </div>
          <div className="form-group flex-1">
            <label className="form-label">Preferred Market</label>
            <select className="form-select" value={profile.market} onChange={e=>setProfile({...profile, market: e.target.value})}>
              <option>Forex</option><option>Crypto</option><option>Indices</option><option>Stocks</option><option>Commodities</option>
            </select>
          </div>
        </div>
        <div className="form-row" style={{ marginBottom: '16px' }}>
          <div className="form-group flex-1">
            <label className="form-label">Preferred Session</label>
            <select className="form-select" value={profile.session} onChange={e=>setProfile({...profile, session: e.target.value})}>
              <option>London</option><option>New York</option><option>Asian</option><option>Sydney</option>
            </select>
          </div>
          <div className="form-group flex-1">
            <label className="form-label">Timezone</label>
            <select className="form-select" value={profile.timezone} onChange={e=>setProfile({...profile, timezone: e.target.value})}>
              <option>UTC</option><option>EST</option><option>PST</option><option>GMT</option><option>CET</option>
            </select>
          </div>
        </div>
      </div>
    );

    if (activeTab === 'appearance') return (
      <div className="tab-content" style={{ animation: appearance.animations ? 'fadeIn 0.3s ease' : 'none' }}>
        <h2 className="section-title" style={{ marginBottom: '24px' }}>Appearance Settings</h2>
        <div className="form-group" style={{ marginBottom: '24px' }}>
          <label className="form-label">Theme</label>
          <div style={{ display: 'flex', gap: '12px' }}>
            {['Dark', 'Light', 'System'].map(t => (
              <button key={t} className={`btn ${appearance.theme === t ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setAppearance({...appearance, theme: t})}>{t}</button>
            ))}
          </div>
        </div>
        <div className="form-group" style={{ marginBottom: '24px' }}>
          <label className="form-label">Accent Color</label>
          <div style={{ display: 'flex', gap: '12px' }}>
            {[ {n:'Blue', c:'#2962ff'}, {n:'Purple', c:'#8c52ff'}, {n:'Green', c:'#089981'}, {n:'Orange', c:'#ff8a00'} ].map(t => (
              <button key={t.n} onClick={() => setAppearance({...appearance, accent: t.n})} style={{ width:'36px', height:'36px', borderRadius:'50%', background: t.c, border: appearance.accent === t.n ? '2px solid #fff' : 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                {appearance.accent === t.n && <Check size={16} color="#fff"/>}
              </button>
            ))}
          </div>
        </div>
        <div className="form-group" style={{ marginBottom: '24px' }}>
          <label className="form-label">Font Size</label>
          <div style={{ display: 'flex', gap: '12px' }}>
            {['Small', 'Medium', 'Large'].map(t => (
              <button key={t} className={`btn ${appearance.fontSize === t ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setAppearance({...appearance, fontSize: t})}>{t}</button>
            ))}
          </div>
        </div>
        <div className="form-row" style={{ gap: '40px' }}>
          <div className="form-group flex-1">
            <label className="form-label" style={{ display: 'flex', justifyContent: 'space-between' }}>Compact Mode 
              <input type="checkbox" checked={appearance.compact} onChange={e=>setAppearance({...appearance, compact: e.target.checked})} style={{width:'18px',height:'18px',accentColor:'var(--accent-primary)'}}/>
            </label>
            <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Reduces padding in tables and lists to fit more data.</span>
          </div>
          <div className="form-group flex-1">
            <label className="form-label" style={{ display: 'flex', justifyContent: 'space-between' }}>UI Animations 
              <input type="checkbox" checked={appearance.animations} onChange={e=>setAppearance({...appearance, animations: e.target.checked})} style={{width:'18px',height:'18px',accentColor:'var(--accent-primary)'}}/>
            </label>
            <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Enable smooth transitions and hover effects.</span>
          </div>
        </div>
      </div>
    );

    if (activeTab === 'notifications') return (
      <div className="tab-content" style={{ animation: appearance.animations ? 'fadeIn 0.3s ease' : 'none' }}>
        <h2 className="section-title" style={{ marginBottom: '24px' }}>Notification Preferences</h2>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          {[
            { k: 'tradeSaved', l: 'Trade Saved Confirmations', d: 'Show a success toast when a trade is logged.' },
            { k: 'dailyReminder', l: 'Daily Journal Reminder', d: 'Send a browser notification at the end of your session.' },
            { k: 'weeklyReview', l: 'Weekly Review Ready', d: 'Notify when your AI weekly review is generated.' },
            { k: 'monthlyReport', l: 'Monthly Report', d: 'Receive an email digest of your monthly performance.' },
            { k: 'goalAchieved', l: 'Goal Achieved Alerts', d: 'Celebrate when you hit a profit target or RR goal.' },
            { k: 'warnings', l: 'Funded Account Warnings', d: 'Urgent alerts when nearing max daily drawdown limits.' },
            { k: 'browser', l: 'Enable Browser Push Notifications', d: 'Allow MarketLog to send notifications to your desktop.' }
          ].map(opt => (
            <div key={opt.k} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: '20px', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
              <div>
                <div style={{ fontSize: '14px', fontWeight: 600, color: '#fff', marginBottom: '4px' }}>{opt.l}</div>
                <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>{opt.d}</div>
              </div>
              <input type="checkbox" checked={notifs[opt.k]} onChange={e => setNotifs({...notifs, [opt.k]: e.target.checked})} style={{ width: '20px', height: '20px', accentColor: 'var(--accent-primary)', cursor: 'pointer' }} />
            </div>
          ))}
        </div>
      </div>
    );

    if (activeTab === 'security') return (
      <div className="tab-content" style={{ animation: appearance.animations ? 'fadeIn 0.3s ease' : 'none' }}>
        <h2 className="section-title" style={{ marginBottom: '24px' }}>Security Settings</h2>
        
        <div className="form-group" style={{ marginBottom: '24px' }}>
          <label className="form-label">Account Email</label>
          <input type="email" className="form-input" value={user?.email || ''} readOnly style={{ opacity: 0.7 }} />
        </div>
        
        <div className="form-group" style={{ marginBottom: '32px', paddingBottom: '32px', borderBottom: '1px solid var(--border-color)' }}>
          <label className="form-label">Password</label>
          <div style={{ display: 'flex', gap: '12px' }}>
            <button className="btn btn-secondary">Change Password</button>
            <button className="btn btn-secondary">Send Password Reset Email</button>
          </div>
        </div>

        <div style={{ marginBottom: '32px' }}>
          <h3 style={{ fontSize: '14px', fontWeight: 600, color: '#fff', marginBottom: '12px' }}>Active Sessions</h3>
          <p style={{ fontSize: '13px', color: 'var(--text-secondary)', marginBottom: '16px' }}>You are currently signed in on this device. Sign out of all other devices to secure your account.</p>
          <button className="btn" style={{ background: 'rgba(242,54,69,0.1)', color: 'var(--trade-loss)', border: '1px solid rgba(242,54,69,0.3)' }}>Sign Out Other Sessions</button>
        </div>

        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
            <h3 style={{ fontSize: '14px', fontWeight: 600, color: '#fff' }}>Two-Factor Authentication</h3>
            <span className="badge badge-pending">Coming Soon</span>
          </div>
          <p style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>Add an extra layer of security to your trading journal using an authenticator app.</p>
        </div>
      </div>
    );
  };

  return (
    <div className="page-container" style={{ maxWidth: '1000px', margin: '0 auto' }}>
      <div className="page-header">
        <div>
          <h1 className="page-title">Settings</h1>
          <p className="page-subtitle">Manage your account, preferences, and security.</p>
        </div>
      </div>

      <div className="settings-grid">
        <div className="settings-sidebar bg-panel" style={{ border: '1px solid var(--border-color)' }}>
          <ul className="settings-nav">
            <li className={`settings-nav-item ${activeTab === 'profile' ? 'active' : ''}`} onClick={() => setActiveTab('profile')}><User size={18} /> Profile</li>
            <li className={`settings-nav-item ${activeTab === 'appearance' ? 'active' : ''}`} onClick={() => setActiveTab('appearance')}><Palette size={18} /> Appearance</li>
            <li className={`settings-nav-item ${activeTab === 'notifications' ? 'active' : ''}`} onClick={() => setActiveTab('notifications')}><Bell size={18} /> Notifications</li>
            <li className={`settings-nav-item ${activeTab === 'security' ? 'active' : ''}`} onClick={() => setActiveTab('security')}><Lock size={18} /> Security</li>
            <li className="settings-nav-item" onClick={handleLogout} style={{ color: 'var(--trade-loss)' }}><LogOut size={18} /> Logout</li>
          </ul>
        </div>
        
        <div className="settings-content bg-panel card" style={{ position: 'relative', minHeight: '500px' }}>
          {renderTab()}
          
          <div style={{ marginTop: '32px', paddingTop: '24px', borderTop: '1px solid var(--border-color)', display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: '16px' }}>
            {saveAnim && <span style={{ color: 'var(--trade-profit)', display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', fontWeight: 600, animation: 'fadeIn 0.3s ease' }}><Check size={16}/> Saved successfully</span>}
            <button className="btn btn-primary" onClick={handleSave} style={{ transition: 'all 0.2s', transform: saveAnim ? 'scale(0.95)' : 'scale(1)' }}>Save Changes</button>
          </div>
        </div>
      </div>
      
      <style dangerouslySetInnerHTML={{__html: `
        @keyframes fadeIn { from { opacity: 0; transform: translateY(5px); } to { opacity: 1; transform: translateY(0); } }
      `}} />
    </div>
  );
};

export default Settings;
