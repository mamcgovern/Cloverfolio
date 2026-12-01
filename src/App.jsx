
import { useState, useEffect } from "react";
import {
  Plus,
  CalendarDays,
  CheckCircle2,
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

import {
  subscribeToTasks,
  completeTask,
} from "./services/firebase/tasks";

import "./styles/layout.css";

function formatTaskDate(dateString) {
  if (!dateString) return "";

  const date = new Date(`${dateString}T00:00:00`);

  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

function Dashboard({ householdId, onNavigate }) {
  const [tasks, setTasks] = useState([]);
  const [tasksLoading, setTasksLoading] = useState(true);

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

  const now = new Date();

  const today = (() => {
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
  })();

  const formattedDate = now.toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
  });

  const greeting =
    now.getHours() < 12
      ? "Good morning"
      : now.getHours() < 17
        ? "Good afternoon"
        : "Good evening";

  const activeTasks = tasks.filter(
    (task) => task.status !== "Completed"
  );

  const completedTasks = tasks.filter(
    (task) => task.status === "Completed"
  );

  const todaysTasks = activeTasks.filter(
    (task) => task.dueDate === today
  );

  const upcomingTasks = activeTasks
    .filter((task) => task.dueDate && task.dueDate > today)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
    .slice(0, 3);

  async function handleCompleteTask(taskId) {
    try {
      await completeTask(householdId, taskId);
    } catch (error) {
      console.error("Could not complete task:", error);
    }
  }

  return (
    <div className="dashboard-home">
      <header className="dashboard-home-header">
        <div>
          <span className="dashboard-date">
            <CalendarDays size={14} />
            {formattedDate}
          </span>
          <h1>{greeting}, you two.</h1>
          <p>A little space for everything we're doing.</p>
        </div>
      </header>

      <div className="dashboard-home-grid">
        <main className="dashboard-main-column">
          <section className="home-section home-tasks-section">
            <div className="home-section-heading">
              <h2>Today's tasks</h2>
              <button
                className="home-text-link"
                onClick={() => onNavigate("Tasks")}
              >
                View all <ArrowUpRight size={15} />
              </button>
            </div>

            {tasksLoading ? (
              <div className="home-empty">
                Loading your tasks...
              </div>
            ) : todaysTasks.length === 0 ? (
              <div className="home-empty">
                <CheckCircle2 size={25} />
                <strong>Nothing on the list today.</strong>
                <span>Enjoy a little breathing room!</span>
                <button
                  className="home-add-link"
                  onClick={() => onNavigate("Tasks")}
                >
                  <Plus size={15} />
                  Add a task
                </button>
              </div>
            ) : (
              <>
                <div className="home-task-list">
                  {todaysTasks.slice(0, 6).map((task) => (
                    <div className="home-task-row" key={task.id}>
                      <button
                        className="home-task-check"
                        onClick={() => handleCompleteTask(task.id)}
                        aria-label={`Complete ${task.title}`}
                        title="Mark as completed"
                      />

                      <div className="home-task-info">
                        <strong>{task.title}</strong>
                        <span>
                          {task.assignee || "Both"}
                          {task.priority === "High"
                            ? " · High priority"
                            : ""}
                        </span>
                      </div>

                      {task.recurrence &&
                        task.recurrence !== "none" && (
                          <span className="home-task-repeat">
                            Repeats
                          </span>
                        )}
                    </div>
                  ))}
                </div>

                {todaysTasks.length > 6 && (
                  <button
                    className="home-text-link home-more-tasks"
                    onClick={() => onNavigate("Tasks")}
                  >
                    See all {todaysTasks.length} tasks
                    <ArrowUpRight size={15} />
                  </button>
                )}
              </>
            )}
          </section>
        </main>

        <aside className="dashboard-side-column">
          <section className="home-section home-household-section">
            <div className="home-section-heading">
              <h2>Our household</h2>
            </div>

            <div className="home-stats">
              <div className="home-stat">
                <strong>{tasksLoading ? "—" : activeTasks.length}</strong>
                <span>To do</span>
              </div>

              <div className="home-stat">
                <strong>
                  {tasksLoading ? "—" : completedTasks.length}
                </strong>
                <span>Completed</span>
              </div>

              <div className="home-stat">
                <strong>{tasksLoading ? "—" : todaysTasks.length}</strong>
                <span>Today</span>
              </div>
            </div>
          </section>

          <section className="home-section home-upcoming-section">
            <div className="home-section-heading">
              <h2>Coming up</h2>
              <button
                className="home-text-link"
                onClick={() => onNavigate("Tasks")}
              >
                All tasks <ArrowUpRight size={15} />
              </button>
            </div>

            {tasksLoading ? (
              <div className="home-empty compact">
                Loading...
              </div>
            ) : upcomingTasks.length === 0 ? (
              <div className="home-empty compact">
                <span>No upcoming tasks yet.</span>
              </div>
            ) : (
              <div className="home-upcoming-list">
                {upcomingTasks.map((task) => (
                  <div className="home-upcoming-row" key={task.id}>
                    <span className="home-upcoming-date">
                      {formatTaskDate(task.dueDate)}
                    </span>
                    <div>
                      <strong>{task.title}</strong>
                      <span>{task.assignee || "Both"}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="home-section home-spaces-section">
            <div className="home-section-heading">
              <h2>Your spaces</h2>
            </div>

            <div className="home-spaces">
              <button
                className="home-space-link home-space-tasks"
                onClick={() => onNavigate("Tasks")}
              >
                <CheckCircle2 size={19} />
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
        </aside>
      </div>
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
