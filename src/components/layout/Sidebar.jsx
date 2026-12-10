
import {
    House,
    CalendarDays,
    CheckSquare,
    Library,
    Heart,
    Utensils,
    Settings,
    ChevronLeft,
    ChevronRight,
    Leaf,
} from "lucide-react";

const navigation = [
    { label: "Overview", icon: House },
    { label: "Calendar", icon: CalendarDays },
    { label: "Tasks", icon: CheckSquare },
    { label: "Collections", icon: Library },
    { label: "Wishlist", icon: Heart },
    { label: "Recipes", icon: Utensils },
];

function Sidebar({ activeSection, onNavigate, collapsed, onToggle }) {
    return (
        <aside className={`sidebar ${collapsed ? "collapsed" : ""}`}>
            <div className="sidebar-brand">
                <div className="brand-icon">
                    <Leaf size={23} />
                </div>

                {!collapsed && (
                    <div className="brand-text">
                        <span className="brand-name">Cloverfolio</span>
                        <span className="brand-tagline">Our little book of everything</span>
                    </div>
                )}
            </div>

            <div className="sidebar-content">
                <span className="sidebar-label">
                    {collapsed ? "" : "YOUR HOUSEHOLD"}
                </span>

                <nav className="sidebar-nav">
                    {navigation.map(({ label, icon: Icon }) => (
                        <button
                            key={label}
                            className={`nav-item ${activeSection === label ? "active" : ""}`}
                            onClick={() => onNavigate(label)}
                            title={collapsed ? label : undefined}
                        >
                            <Icon size={19} strokeWidth={1.8} />
                            {!collapsed && <span>{label}</span>}
                        </button>
                    ))}
                </nav>
            </div>

            <div className="sidebar-bottom">
                <button
                    className={`nav-item ${activeSection === "Settings" ? "active" : ""}`}
                    onClick={() => onNavigate("Settings")}
                    title={collapsed ? "Settings" : undefined}
                >
                    <Settings size={19} strokeWidth={1.8} />
                    {!collapsed && <span>Settings</span>}
                </button>

                <button
                    className="collapse-button"
                    onClick={onToggle}
                    title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
                >
                    {collapsed ? (
                        <ChevronRight size={17} />
                    ) : (
                        <>
                            <ChevronLeft size={17} />
                            <span>Collapse sidebar</span>
                        </>
                    )}
                </button>

                {!collapsed && (
                    <div className="sidebar-footer">
                        <span>Made with a little love</span>
                        <span>✿</span>
                    </div>
                )}
            </div>
        </aside>
    );
}

export default Sidebar;
