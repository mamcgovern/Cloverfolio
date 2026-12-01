
import { useState, useEffect } from "react";
import {
  Plus,
  CalendarDays,
  CheckCircle2,
  Clock3,
  BookOpen,
  ArrowUpRight,
  Sparkles,
} from "lucide-react";

import Sidebar from "./components/layout/Sidebar";
import Topbar from "./components/layout/Topbar";
import Login from "./features/auth/Login";
import HouseholdSetup from "./features/household/HouseholdSetup";
import { useAuth } from "./contexts/AuthContext";
import { db } from "./services/firebase/firebase";
import { doc, getDoc } from "firebase/firestore";
import Collections from "./features/collections/Collections";
import Tasks from "./features/tasks/Tasks";
import Recipes from "./features/recipes/Recipes";
import Calendar from "./features/calendar/Calendar";
import {
  subscribeToTasks,
  completeTask,
} from "./services/firebase/tasks";
import { subscribeToEvents } from "./services/firebase/calendar";

import "./styles/layout.css";

function getTodayDate() {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function formatEventDate(dateString) {
  if (!dateString) return "";

  const today = getTodayDate();
  const tomorrowDate = new Date(`${today}T12:00:00`);
  tomorrowDate.setDate(tomorrowDate.getDate() + 1);

  const tomorrow = [
    tomorrowDate.getFullYear(),
    String(tomorrowDate.getMonth() + 1).padStart(2, "0"),
    String(tomorrowDate.getDate()).padStart(2, "0"),
  ].join("-");

  if (dateString === today) return "Today";
  if (dateString === tomorrow) return "Tomorrow";

  return new Date(`${dateString}T12:00:00`).toLocaleDateString(
    "en-US",
    {
      weekday: "short",
      month: "short",
      day: "numeric",
    }
  );
}

function formatEventTime(event) {
  if (event.allDay || !event.startTime) return "All day";

  const formatTime = (time) => {
    if (!time) return "";

    const [hours, minutes] = time.split(":");
    const date = new Date();
    date.setHours(Number(hours), Number(minutes), 0, 0);

    return date.toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit",
    });
  };

  if (event.endTime) {
    return `${formatTime(event.startTime)} – ${formatTime(event.endTime)}`;
  }

  return formatTime(event.startTime);
}

function Dashboard({ householdId, onNavigate }) {
  const [tasks, setTasks] = useState([]);
  const [events, setEvents] = useState([]);
  const [tasksLoading, setTasksLoading] = useState(true);
  const [eventsLoading, setEventsLoading] = useState(true);

  useEffect(() => {
    if (!householdId) return;

    const unsubscribe = subscribeToTasks(
      householdId,
      (updatedTasks) => {
        setTasks(updatedTasks);
        setTasksLoading(false);
      }
    );

    return unsubscribe;
  }, [householdId]);

  useEffect(() => {
    if (!householdId) return;

    const unsubscribe = subscribeToEvents(
      householdId,
      (updatedEvents) => {
        setEvents(updatedEvents);
        setEventsLoading(false);
      },
      (error) => {
        console.error("Could not load dashboard events:", error);
        setEventsLoading(false);
      }
    );

    return unsubscribe;
  }, [householdId]);

  const today = getTodayDate();

  const activeTasks = tasks.filter(
    (task) => task.status !== "Completed"
  );

  const completedTasks = tasks.filter(
    (task) => task.status === "Completed"
  );

  const todaysTasks = activeTasks.filter(
    (task) => task.dueDate === today
  );

  const overdueTasks = activeTasks.filter(
    (task) => task.dueDate && task.dueDate < today
  );

  const upcomingEvents = events
    .filter((event) => event.date >= today)
    .slice(0, 4);

  async function handleCompleteTask(taskId) {
    try {
      await completeTask(householdId, taskId);
    } catch (error) {
      console.error("Could not complete task:", error);
    }
  }

  return (
    <div className="dashboard">
      <section className="welcome-banner">
        <div className="welcome-content">
          <span className="welcome-eyebrow">
            <Sparkles size={14} />
            A FRESH LITTLE START
          </span>
          <h1>Welcome to your little corner.</h1>
          <p>
            Keep track of the things you love, the things you need to do,
            and everything in between.
          </p>
        </div>

        <div className="welcome-decoration">
          <span>✿</span>
          <span>☘</span>
          <span>✧</span>
        </div>
      </section>

      <div className="dashboard-heading">
        <div>
          <span className="section-eyebrow">YOUR HOUSEHOLD</span>
          <h2>A little overview</h2>
        </div>

        <button className="date-button">
          <CalendarDays size={16} />
          Today
        </button>
      </div>

      <section className="stats-grid">
        <div className="stat-card">
          <div className="stat-icon sage-icon">
            <CheckCircle2 size={20} />
          </div>
          <span className="stat-label">Tasks to do</span>
          <strong>{tasksLoading ? "..." : activeTasks.length}</strong>
          <span className="stat-description">
            {activeTasks.length === 0
              ? "Nothing on the list yet"
              : `${overdueTasks.length} overdue`}
          </span>
        </div>

        <div className="stat-card">
          <div className="stat-icon pink-icon">
            <CalendarDays size={20} />
          </div>
          <span className="stat-label">Upcoming events</span>
          <strong>{eventsLoading ? "..." : upcomingEvents.length}</strong>
          <span className="stat-description">
            {upcomingEvents.length === 1
              ? "One thing coming up"
              : "On your calendar"}
          </span>
        </div>

        <div className="stat-card">
          <div className="stat-icon yellow-icon">
            <BookOpen size={20} />
          </div>
          <span className="stat-label">In your collections</span>
          <strong>0</strong>
          <span className="stat-description">Your library starts here</span>
        </div>

        <div className="stat-card">
          <div className="stat-icon blue-icon">
            <Clock3 size={20} />
          </div>
          <span className="stat-label">Tasks completed</span>
          <strong>{tasksLoading ? "..." : completedTasks.length}</strong>
          <span className="stat-description">Little things accomplished</span>
        </div>
      </section>

      <section className="dashboard-content-grid">
        <div className="dashboard-panel tasks-panel">
          <div className="panel-heading">
            <div>
              <span className="section-eyebrow">STAY ON TOP OF THINGS</span>
              <h3>Today's tasks</h3>
            </div>
            <button
              className="text-link"
              onClick={() => onNavigate("Tasks")}
            >
              View all <ArrowUpRight size={15} />
            </button>
          </div>

          {tasksLoading ? (
            <div className="empty-state">
              <p>Loading your tasks...</p>
            </div>
          ) : todaysTasks.length === 0 ? (
            <div className="empty-state">
              <div className="empty-icon">
                <CheckCircle2 size={25} />
              </div>
              <strong>Nothing to do just yet!</strong>
              <p>Your tasks due today will show up here.</p>
              <button
                className="add-button"
                onClick={() => onNavigate("Tasks")}
              >
                <Plus size={16} />
                View tasks
              </button>
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
              {todaysTasks.map((task) => (
                <div
                  key={task.id}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "12px",
                    padding: "10px 0",
                    borderBottom: "1px solid var(--border-color, #e9e7df)",
                  }}
                >
                  <button
                    onClick={() => handleCompleteTask(task.id)}
                    aria-label={`Complete ${task.title}`}
                    title="Mark as completed"
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      width: "22px",
                      height: "22px",
                      flexShrink: 0,
                      border: "1.5px solid var(--color-sage, #a7b69c)",
                      borderRadius: "50%",
                      background: "transparent",
                      cursor: "pointer",
                    }}
                  />

                  <div style={{ flex: 1, minWidth: 0 }}>
                    <strong style={{ display: "block", fontSize: "14px" }}>
                      {task.title}
                    </strong>
                    <span style={{ fontSize: "12px", color: "var(--text-muted, #85877d)" }}>
                      {task.assignee || "Both"}
                      {task.priority === "High" ? " · High priority" : ""}
                    </span>
                  </div>

                  {task.recurrence && task.recurrence !== "none" && (
                    <span style={{ fontSize: "11px", color: "var(--text-muted, #85877d)" }}>
                      Repeats
                    </span>
                  )}
                </div>
              ))}

              <button
                className="text-link"
                onClick={() => onNavigate("Tasks")}
                style={{ alignSelf: "flex-start", marginTop: "4px" }}
              >
                See all tasks <ArrowUpRight size={15} />
              </button>
            </div>
          )}
        </div>

        <div className="dashboard-panel calendar-panel">
          <div className="panel-heading">
            <div>
              <span className="section-eyebrow">SAVE THE DATE</span>
              <h3>Coming up</h3>
            </div>
            <CalendarDays size={19} className="muted-icon" />
          </div>

          {eventsLoading ? (
            <div className="empty-state">
              <p>Loading your events...</p>
            </div>
          ) : upcomingEvents.length === 0 ? (
            <div className="empty-state">
              <div className="empty-icon pink-empty">
                <CalendarDays size={25} />
              </div>
              <strong>Room for something lovely</strong>
              <p>Your upcoming events will appear here.</p>
              <button
                className="text-link"
                onClick={() => onNavigate("Calendar")}
              >
                View calendar <ArrowUpRight size={15} />
              </button>
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
              {upcomingEvents.map((event) => (
                <div
                  key={event.id}
                  style={{
                    display: "flex",
                    alignItems: "flex-start",
                    gap: "12px",
                    paddingBottom: "12px",
                    borderBottom: "1px solid var(--border-color, #e9e7df)",
                  }}
                >
                  <div
                    style={{
                      minWidth: "54px",
                      textAlign: "center",
                      padding: "7px 5px",
                      borderRadius: "8px",
                      background: "#F5F3ED",
                      color: "var(--deep-green, #52634f)",
                      fontSize: "11px",
                      fontWeight: 600,
                    }}
                  >
                    {formatEventDate(event.date)}
                  </div>

                  <div style={{ flex: 1, minWidth: 0 }}>
                    <strong style={{ display: "block", fontSize: "14px" }}>
                      {event.title}
                    </strong>
                    <span style={{ fontSize: "12px", color: "var(--text-muted, #85877d)" }}>
                      {formatEventTime(event)}
                      {event.location ? ` · ${event.location}` : ""}
                    </span>
                  </div>
                </div>
              ))}

              <button
                className="text-link"
                onClick={() => onNavigate("Calendar")}
                style={{ alignSelf: "flex-start" }}
              >
                View calendar <ArrowUpRight size={15} />
              </button>
            </div>
          )}
        </div>
      </section>

      <section className="dashboard-panel quick-add-panel">
        <div className="panel-heading">
          <div>
            <span className="section-eyebrow">A LITTLE SOMETHING</span>
            <h3>Quick add</h3>
          </div>
        </div>

        <div className="quick-add-grid">
          <button
            className="quick-add-item"
            onClick={() => onNavigate("Tasks")}
          >
            <span className="quick-icon sage-icon"><Plus size={19} /></span>
            <span>Add a task</span>
          </button>

          <button
            className="quick-add-item"
            onClick={() => onNavigate("Collections")}
          >
            <span className="quick-icon pink-icon"><BookOpen size={19} /></span>
            <span>Add to a collection</span>
          </button>

          <button
            className="quick-add-item"
            onClick={() => onNavigate("Calendar")}
          >
            <span className="quick-icon yellow-icon"><CalendarDays size={19} /></span>
            <span>Add an event</span>
          </button>

          <button
            className="quick-add-item"
            onClick={() => onNavigate("Recipes")}
          >
            <span className="quick-icon blue-icon"><Sparkles size={19} /></span>
            <span>Add a recipe</span>
          </button>
        </div>
      </section>

      <footer className="dashboard-footer">
        <span>That's all for now.</span>
        <span>✿</span>
      </footer>
    </div>
  );
}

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
          ) : activeSection === "Tasks" ? (
            <Tasks householdId={householdId} />
          ) : activeSection === "Collections" ? (
            <Collections householdId={householdId} />
          ) : activeSection === "Recipes" ? (
            <Recipes householdId={householdId} />
          ) : activeSection === "Calendar" ? (
            <Calendar householdId={householdId} />
          ) : (
            <div className="coming-soon">
              <span className="section-eyebrow">A LITTLE WORK IN PROGRESS</span>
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
