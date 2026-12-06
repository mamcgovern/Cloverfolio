
import { useEffect, useRef, useState } from "react";
import {
  BookOpen,
  ArrowUpRight,
  Sparkles,
  Maximize2,
  Minimize2,
} from "lucide-react";

import "./dashboard.css";

import ClockWidget from "./widgets/ClockWidget";
import WeatherWidget from "./widgets/WeatherWidget";
import CalendarWidget from "./widgets/CalendarWidget";
import TasksWidget from "./widgets/TasksWidget";
import MoonWidget from "./widgets/MoonWidget";
import PhotoWidget from "./widgets/PhotoWidget";

function Dashboard({ householdId, onNavigate }) {
  const dashboardRef = useRef(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    function handleFullscreenChange() {
      setIsFullscreen(
        document.fullscreenElement === dashboardRef.current
      );
    }

    document.addEventListener("fullscreenchange", handleFullscreenChange);

    return () => {
      document.removeEventListener(
        "fullscreenchange",
        handleFullscreenChange
      );
    };
  }, []);

  async function toggleFullscreen() {
    if (!document.fullscreenElement) {
      await dashboardRef.current?.requestFullscreen();
    } else {
      await document.exitFullscreen();
    }
  }

  return (
    <div
      ref={dashboardRef}
      className={`dashboard-home ${
        isFullscreen ? "dashboard-home-fullscreen" : ""
      }`}
    >
      <button
        className="dashboard-fullscreen-toggle"
        onClick={toggleFullscreen}
        aria-label={isFullscreen ? "Exit full screen" : "Enter full screen"}
        title={isFullscreen ? "Exit full screen" : "Full screen"}
      >
        {isFullscreen ? (
          <Minimize2 size={19} />
        ) : (
          <Maximize2 size={19} />
        )}
      </button>

      <div className="dashboard-widget-grid">
        <div className="dashboard-widget-clock">
          <ClockWidget />
        </div>

        <div className="dashboard-widget-weather">
          <WeatherWidget />
        </div>

        <div className="dashboard-widget-calendar">
          <CalendarWidget
            householdId={householdId}
            onNavigate={onNavigate}
          />
        </div>

        <div className="dashboard-widget-tasks">
          <TasksWidget
            householdId={householdId}
            onNavigate={onNavigate}
          />
        </div>

        <div className="dashboard-widget-moon">
          <MoonWidget />
        </div>

        <div className="dashboard-widget-photos">
          <PhotoWidget householdId={householdId} />
        </div>
      </div>

      <section className="home-section home-spaces-section">
        <div className="home-section-heading">
          <h2>Your spaces</h2>
        </div>

        <div className="home-spaces">
          <button
            className="home-space-link home-space-tasks"
            onClick={() => onNavigate("Tasks")}
          >
            <span>Tasks</span>
            <ArrowUpRight size={14} />
          </button>

          <button
            className="home-space-link home-space-collections"
            onClick={() => onNavigate("Collections")}
          >
            <BookOpen size={19} />
            <span>Collections</span>
            <ArrowUpRight size={14} />
          </button>

          <button
            className="home-space-link home-space-recipes"
            onClick={() => onNavigate("Recipes")}
          >
            <Sparkles size={19} />
            <span>Recipes</span>
            <ArrowUpRight size={14} />
          </button>
        </div>
      </section>
    </div>
  );
}

export default Dashboard;
