
import { useState } from "react";
import { Search, Bell, ChevronDown, LogOut } from "lucide-react";
import { useAuth } from "../../contexts/AuthContext";
import "./topbar.css";

function Topbar({ activeSection }) {
  const { user, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);

  const initial = user?.email?.charAt(0).toUpperCase() || "M";

  async function handleLogout() {
    try {
      await logout();
      setMenuOpen(false);
    } catch (error) {
      console.error("Error signing out:", error);
    }
  }

  return (
    <header className="topbar">
      <div className="topbar-heading">
        <span className="topbar-eyebrow">OUR LITTLE CORNER</span>
        <h2>{activeSection}</h2>
      </div>

      <div className="topbar-actions">
        <div className="search-box">
          <Search size={17} />
          <input type="text" placeholder="Search everything..." />
          <span className="search-shortcut">⌘ K</span>
        </div>

        <button className="icon-button" aria-label="Notifications">
          <Bell size={19} />
          <span className="notification-dot" />
        </button>

        <div className="profile-menu-container">
          <button
            className="profile-button"
            onClick={() => setMenuOpen(!menuOpen)}
            aria-expanded={menuOpen}
            aria-haspopup="true"
          >
            <div className="profile-avatar">{initial}</div>
            <span>Our Household</span>
            <ChevronDown size={15} />
          </button>

          {menuOpen && (
            <div className="profile-dropdown">
              <div className="profile-dropdown-info">
                <strong>Signed in as</strong>
                <span>{user?.email}</span>
              </div>

              <div className="profile-dropdown-divider" />

              <button
                className="profile-dropdown-item"
                onClick={handleLogout}
              >
                <LogOut size={16} />
                Sign out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

export default Topbar;
