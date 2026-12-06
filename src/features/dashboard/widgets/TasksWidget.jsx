
import { useEffect, useState } from "react";
import {
  CheckCircle2,
  ArrowUpRight,
  Circle,
} from "lucide-react";

import {
  subscribeToTasks,
  completeTask,
} from "../../../services/firebase/tasks";

function formatTaskDate(dateString) {
  if (!dateString) return "";

  const date = new Date(`${dateString}T00:00:00`);

  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

function TasksWidget({ householdId, onNavigate }) {
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!householdId) return;

    const unsubscribe = subscribeToTasks(
      householdId,
      (updatedTasks) => {
        setTasks(updatedTasks);
        setLoading(false);
        setError(false);
      }
    );

    return unsubscribe;
  }, [householdId]);

  const now = new Date();

  const today = [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0"),
  ].join("-");

  const activeTasks = tasks
    .filter((task) => task.status !== "Completed")
    .sort((a, b) => {
      if (!a.dueDate) return 1;
      if (!b.dueDate) return -1;

      return a.dueDate.localeCompare(b.dueDate);
    });

  const displayedTasks = activeTasks.slice(0, 5);

  async function handleCompleteTask(taskId) {
    try {
      await completeTask(householdId, taskId);
    } catch (error) {
      console.error("Could not complete task:", error);
    }
  }

  return (
    <section className="tasks-widget">
      <div className="tasks-widget-header">
        <div>
          <span>Household</span>
          <div className="tasks-widget-heading">
            <CheckCircle2 size={16} />
            Tasks
          </div>
        </div>

        <button
          onClick={() => onNavigate("Tasks")}
          aria-label="View all tasks"
          title="View all tasks"
        >
          <ArrowUpRight size={17} />
        </button>
      </div>

      {loading ? (
        <div className="tasks-widget-message">
          Loading tasks...
        </div>
      ) : error ? (
        <div className="tasks-widget-message">
          Couldn't load tasks.
        </div>
      ) : displayedTasks.length === 0 ? (
        <div className="tasks-widget-empty">
          <CheckCircle2 size={28} />
          <strong>All caught up!</strong>
          <span>Nothing left on your to-do list.</span>
        </div>
      ) : (
        <div className="tasks-widget-list">
          {displayedTasks.map((task) => (
            <div className="tasks-widget-row" key={task.id}>
              <button
                className="tasks-widget-check"
                onClick={() => handleCompleteTask(task.id)}
                aria-label={`Complete ${task.title}`}
                title="Mark as completed"
              >
                <Circle size={19} strokeWidth={1.5} />
              </button>

              <div className="tasks-widget-info">
                <strong>{task.title}</strong>

                <span>
                  {task.assignee || "Both"}
                  {task.priority === "High" && (
                    <span className="tasks-widget-priority">
                      High priority
                    </span>
                  )}
                </span>
              </div>

              {task.dueDate && (
                <span
                  className={`tasks-widget-date ${
                    task.dueDate < today ? "overdue" : ""
                  }`}
                >
                  {task.dueDate < today
                    ? "Overdue"
                    : task.dueDate === today
                      ? "Today"
                      : formatTaskDate(task.dueDate)}
                </span>
              )}
            </div>
          ))}
        </div>
      )}

      <div className="tasks-widget-footer">
        <button onClick={() => onNavigate("Tasks")}>
          View all tasks
          <ArrowUpRight size={14} />
        </button>
      </div>
    </section>
  );
}

export default TasksWidget;