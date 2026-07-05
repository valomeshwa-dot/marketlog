import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { LayoutDashboard, PlusCircle, History, BarChart2, Settings, TrendingUp, LogOut, ShieldCheck, CalendarDays, Calculator } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import './Navigation.css';

const navItems = [
  { path: '/dashboard',  label: 'Dashboard',  icon: LayoutDashboard },
  { path: '/add-trade',  label: 'Add Trade',   icon: PlusCircle },
  { path: '/history',    label: 'History',     icon: History },
  { path: '/analytics',  label: 'Analytics',   icon: BarChart2 },
  { path: '/funded',     label: 'Funded Accts',icon: ShieldCheck },
  { path: '/performance',label: 'Performance', icon: CalendarDays },
  { path: '/risk-calculator', label: 'Risk Calc', icon: Calculator },
  { path: '/settings',   label: 'Settings',    icon: Settings },
];

const Sidebar = () => {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await signOut();
    navigate('/login');
  };

  return (
    <aside className="sidebar">
      <div className="sidebar-header">
        <TrendingUp className="logo-icon" size={28} />
        <h1 className="logo-text">MarketLog</h1>
      </div>
      <nav className="sidebar-nav">
        <ul>
          {navItems.map((item) => (
            <li key={item.path}>
              <NavLink
                to={item.path}
                className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
              >
                <item.icon size={20} className="nav-icon" />
                <span>{item.label}</span>
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
      <div className="sidebar-footer">
        <div className="user-profile" style={{ marginBottom: '16px' }}>
          <div className="avatar">{user?.email?.charAt(0).toUpperCase() || 'U'}</div>
          <div className="user-info">
            <span className="user-name" style={{ wordBreak: 'break-all' }}>{user?.email?.split('@')[0] || 'User'}</span>
            <span className="user-tier">Pro Trader</span>
          </div>
        </div>
        <button className="btn btn-secondary" style={{ width: '100%', justifyContent: 'center' }} onClick={handleLogout}>
          <LogOut size={16} /> Logout
        </button>
      </div>
    </aside>
  );
};

export default Sidebar;
