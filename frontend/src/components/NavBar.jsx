import React from 'react';
import { NavLink } from 'react-router-dom';

const NAV_ITEMS = [
  { to: '/', label: 'Home', icon: '/home.svg' },
  { to: '/vote', label: 'Vote', icon: '/vote.svg' },
  { to: '/plan', label: 'Plan', icon: '/plan.svg' },
  { to: '/gallery', label: 'Gallery', icon: '/gallery.svg' },
];

export default function NavBar() {
  return (
    <nav className="fixed bottom-0 left-0 z-50 h-16 w-full border-t border-blue-200 bg-blue-100/95 backdrop-blur-md">
      <ul className="mx-auto flex h-full w-full max-w-7xl items-center justify-around px-2">
        {NAV_ITEMS.map((item) => (
          <li key={item.to} className="flex-1">
            <NavLink
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                `mx-auto flex w-full max-w-[96px] flex-col items-center justify-center rounded-xl py-1.5 text-[11px] font-bold transition-colors sm:text-xs ${
                  isActive
                    ? 'bg-white text-blue-700 shadow-sm'
                    : 'text-blue-900/70 hover:bg-blue-50 hover:text-blue-800'
                }`
              }
            >
              <img src={item.icon} alt="" className="h-5 w-5" />
              <span className="mt-0.5">{item.label}</span>
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
