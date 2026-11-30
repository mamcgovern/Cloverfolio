
import { Search, Bell, ChevronDown } from "lucide-react";

function Topbar({ activeSection }) {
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

        <button className="profile-button">
          <div className="profile-avatar">M</div>
          <span>Our Household</span>
          <ChevronDown size={15} />
        </button>
      </div>
    </header>
  );
}

export default Topbar;
