import React from 'react';
import { NavLink } from 'react-router-dom';
import { LayoutDashboard, PlusCircle, History, ShieldCheck, BarChart2 } from 'lucide-react';
import './Navigation.css';

const navItems = [
  { path: '/dashboard', label: 'Dash',     icon: LayoutDashboard },
  { path: '/history',   label: 'History',  icon: History },
  { path: '/add-trade', label: 'Add',      icon: PlusCircle, isMain: true },
  { path: '/analytics', label: 'Stats',    icon: BarChart2 },
  { path: '/funded',    label: 'Accounts', icon: ShieldCheck },
];

const BottomNav = () => (
  <nav className="bottom-nav">
    <ul>
      {navItems.map((item) => (
        <li key={item.path} className={item.isMain ? 'main-nav-item' : ''}>
          <NavLink
            to={item.path}
            className={({ isActive }) =>
              `bottom-nav-link ${isActive ? 'active' : ''} ${item.isMain ? 'main-btn' : ''}`
            }
          >
            <item.icon size={24} />
            {!item.isMain && <span>{item.label}</span>}
          </NavLink>
        </li>
      ))}
    </ul>
  </nav>
);

export default BottomNav;
