
import { useState, useEffect } from "react";

import Sidebar from "./components/layout/Sidebar";
import Topbar from "./components/layout/Topbar";
import Login from "./features/auth/Login";
import HouseholdSetup from "./features/household/HouseholdSetup";
import Dashboard from "./features/dashboard/Dashboard";
import Collections from "./features/collections/Collections";
import Wishlist from "./features/wishlist/Wishlist";
import Tasks from "./features/tasks/Tasks";
import Recipes from "./features/recipes/Recipes";
import Calendar from "./features/calendar/Calendar";

import { useAuth } from "./contexts/AuthContext";
import { db } from "./services/firebase/firebase";
import { doc, getDoc } from "firebase/firestore";

import "./styles/layout.css";

function App() {
  const { user, loading } = useAuth();
  const [activeSection, setActiveSection] = useState("Overview");
  const [collapsed, setCollapsed] = useState(false);
  const [householdId, setHouseholdId] = useState(null);
  const [householdLoading, setHouseholdLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    async function loadHousehold() {
      if (!user) {
        setHouseholdId(null);
        setHouseholdLoading(false);
        return;
      }

      setHouseholdLoading(true);

      try {
        const userRef = doc(db, "users", user.uid);
        const userSnapshot = await getDoc(userRef);

        if (!cancelled) {
          setHouseholdId(
            userSnapshot.exists()
              ? userSnapshot.data().householdId || null
              : null
          );
        }
      } catch (error) {
        console.error("Could not load household:", error);
        if (!cancelled) {
          setHouseholdId(null);
        }
      } finally {
        if (!cancelled) {
          setHouseholdLoading(false);
        }
      }
    }

    loadHousehold();

    return () => {
      cancelled = true;
    };
  }, [user]);

  if (loading || (user && householdLoading)) {
    return <div className="app-loading">Opening Cloverfolio...</div>;
  }

  if (!user) {
    return <Login />;
  }

  if (!householdId) {
    return (
      <HouseholdSetup
        onCreated={(id) => setHouseholdId(id)}
      />
    );
  }

  return (
    <div className="app-shell">
      <Sidebar
        activeSection={activeSection}
        onNavigate={setActiveSection}
        collapsed={collapsed}
        onToggle={() => setCollapsed(!collapsed)}
      />

      <main className="main-area">
        <Topbar activeSection={activeSection} />

        <div className="page-content">
          {activeSection === "Overview" ? (
            <Dashboard
              householdId={householdId}
              onNavigate={setActiveSection}
            />
          ) : activeSection === "Calendar" ? (
            <Calendar
              householdId={householdId}
              userId={user.uid}
            />
          ) : activeSection === "Tasks" ? (
            <Tasks householdId={householdId} />
          ) : activeSection === "Collections" ? (
            <Collections householdId={householdId} />
          ) : activeSection === "Wishlist" ? (
            <Wishlist householdId={householdId} />
          ) : activeSection === "Recipes" ? (
            <Recipes householdId={householdId} />
          ) : (
            <div className="coming-soon">
              <span className="section-eyebrow">
                A LITTLE WORK IN PROGRESS
              </span>
              <h1>{activeSection}</h1>
              <p>We're making this space lovely. Check back soon!</p>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

export default App;
