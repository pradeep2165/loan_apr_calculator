import React, { useState } from "react";
import { Link, useLocation } from "react-router"; // make sure you're using react-router-dom
import "./Navbar.css";

const Navbar = () => {
  const location = useLocation();
  const [open, setOpen] = useState(false);

  const isActive = (path) => location.pathname === path;

  return (
    <nav className="navbar">
      <div className="nav-container">
        <div className="brand">
          <Link to="/" className="brand-link">
            Loan Simulator
          </Link>
        </div>
        <button className={`hamburger ${open ? "open" : ""}`} aria-label="Toggle menu" onClick={() => setOpen((v) => !v)}>
          <span />
          <span />
          <span />
        </button>
        <ul className={`nav-list ${open ? "show" : ""}`}>
          <li>
            <Link to="/" className={`nav-link ${isActive("/") ? "active" : ""}`} onClick={() => setOpen(false)}>
              LoanCalculator
            </Link>
          </li>
          <li>
            <Link to="/simulator" className={`nav-link ${isActive("/simulator") ? "active" : ""}`} onClick={() => setOpen(false)}>
              LoanAprSimulator
            </Link>
          </li>
          <li>
            <Link to="/simulator_with_chart" className={`nav-link ${isActive("/simulator_with_chart") ? "active" : ""}`} onClick={() => setOpen(false)}>
              LoanAprSimulator
            </Link>
          </li>
        </ul>
      </div>
    </nav>
  );
};

export default Navbar;
