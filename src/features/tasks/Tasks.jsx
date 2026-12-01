
import { useEffect, useMemo, useState } from "react";
import {
  Check,
  CheckCircle2,
  Circle,
  Clock3,
  ListTodo,
  Plus,
  Search,
  SlidersHorizontal,
  X,
  Pencil,
  Trash2,
  Repeat,
  CalendarDays,
} from "lucide-react";

import {
  TASK_CATEGORIES,
  TASK_PRIORITIES,
  TASK_ASSIGNEES,
  TASK_RECURRENCES,
  subscribeToTasks,
  addTask,
  updateTask,
  deleteTask,
  completeTask,
} from "../../services/firebase/tasks";

import "./tasks.css";

const emptyForm = {
  title: "",
  description: "",
  dueDate: "",
  assignee: "Both",
  priority: "Normal",
  category: "Household",
  status: "To do",
  recurrence: "none",
};

const emptyFilters = {
  assignee: "",
  priority: "",
  category: "",
  status: "active",
};

function formatDate(dateString) {
  if (!dateString) return "No due date";

  const date = new Date(`${dateString}T00:00:00`);

  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function getDueDateStatus(dateString, status) {
  if (!dateString || status === "Completed") return "";

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const dueDate = new Date(`${dateString}T00:00:00`);
  const difference = Math.round(
    (dueDate - today) / (1000 * 60 * 60 * 24)
  );

  if (difference < 0) return "overdue";
  if (difference === 0) return "due-today";
  if (difference === 1) return "due-tomorrow";

  return "";
}

export default function Tasks({ householdId }) {
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState(emptyFilters);
  const [showFilters, setShowFilters] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editingTaskId, setEditingTaskId] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!householdId) return;

    setLoading(true);

    const unsubscribe = subscribeToTasks(
      householdId,
      (newTasks) => {
        setTasks(newTasks);
        setLoading(false);
      }
    );

    return unsubscribe;
  }, [householdId]);

  const activeTasks = tasks.filter(
    (task) => task.status !== "Completed"
  );

  const completedTasks = tasks.filter(
    (task) => task.status === "Completed"
  );

  const filteredTasks = useMemo(() => {
    const term = search.trim().toLowerCase();

    return tasks.filter((task) => {
      const matchesSearch =
        !term ||
        [task.title, task.description, task.category]
          .filter(Boolean)
          .some((value) =>
            value.toLowerCase().includes(term)
          );

      const matchesAssignee =
        !filters.assignee || task.assignee === filters.assignee;

      const matchesPriority =
        !filters.priority || task.priority === filters.priority;

      const matchesCategory =
        !filters.category || task.category === filters.category;

      const matchesStatus =
        filters.status === "all" ||
        (filters.status === "active" &&
          task.status !== "Completed") ||
        (filters.status === "completed" &&
          task.status === "Completed");

      return (
        matchesSearch &&
        matchesAssignee &&
        matchesPriority &&
        matchesCategory &&
        matchesStatus
      );
    });
  }, [tasks, search, filters]);

  const hasActiveFilters =
    search.trim() !== "" ||
    filters.assignee !== "" ||
    filters.priority !== "" ||
    filters.category !== "" ||
    filters.status !== "active";

  function updateForm(field, value) {
    setForm((current) => ({
      ...current,
      [field]: value,
    }));
  }

  function updateFilter(field, value) {
    setFilters((current) => ({
      ...current,
      [field]: value,
    }));
  }

  function clearFilters() {
    setSearch("");
    setFilters(emptyFilters);
  }

  function openAddForm() {
    setForm(emptyForm);
    setEditingTaskId(null);
    setError("");
    setShowForm(true);
  }

  function openEditForm(task) {
    setForm({
      title: task.title || "",
      description: task.description || "",
      dueDate: task.dueDate || "",
      assignee: task.assignee || "Both",
      priority: task.priority || "Normal",
      category: task.category || "Household",
      status: task.status || "To do",
      recurrence: task.recurrence || "none",
    });

    setEditingTaskId(task.id);
    setError("");
    setShowForm(true);
  }

  function closeForm() {
    setShowForm(false);
    setForm(emptyForm);
    setEditingTaskId(null);
    setError("");
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");

    if (!form.title.trim()) {
      setError("Please enter a task name.");
      return;
    }

    setSaving(true);

    try {
      const taskData = {
        ...form,
        title: form.title.trim(),
        description: form.description.trim(),
        dueDate: form.dueDate || "",
      };

      if (editingTaskId) {
        await updateTask(
          householdId,
          editingTaskId,
          taskData
        );
      } else {
        await addTask(householdId, taskData);
      }

      closeForm();
    } catch (err) {
      console.error("Could not save task:", err);
      setError("We couldn't save that task. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  async function handleComplete(task) {
    try {
      if (task.status === "Completed") {
        await updateTask(householdId, task.id, {
          status: "To do",
          completedAt: null,
        });
      } else {
        await completeTask(householdId, task.id);
      }
    } catch (err) {
      console.error("Could not update task:", err);
      setError("We couldn't update that task. Please try again.");
    }
  }

  async function handleDelete(task) {
    const confirmed = window.confirm(
      `Are you sure you want to delete "${task.title}"?`
    );

    if (!confirmed) return;

    try {
      await deleteTask(householdId, task.id);
    } catch (err) {
      console.error("Could not delete task:", err);
      setError("We couldn't delete that task. Please try again.");
    }
  }

  return (
    <div className="tasks-page">
      <div className="tasks-heading">
        <div>
          <span className="section-eyebrow">OUR LITTLE TO-DO LIST</span>
          <h1>Tasks</h1>
          <p>A little progress adds up to a lot.</p>
        </div>

        <button className="add-task-button" onClick={openAddForm}>
          <Plus size={17} />
          Add task
        </button>
      </div>

      <div className="task-summary-grid">
        <div className="task-summary-card">
          <div className="task-summary-icon sage">
            <ListTodo size={19} />
          </div>
          <div>
            <strong>{activeTasks.length}</strong>
            <span>Active tasks</span>
          </div>
        </div>

        <div className="task-summary-card">
          <div className="task-summary-icon pink">
            <Clock3 size={19} />
          </div>
          <div>
            <strong>
              {activeTasks.filter(
                (task) =>
                  getDueDateStatus(task.dueDate, task.status) ===
                  "overdue"
              ).length}
            </strong>
            <span>Overdue</span>
          </div>
        </div>

        <div className="task-summary-card">
          <div className="task-summary-icon blue">
            <CheckCircle2 size={19} />
          </div>
          <div>
            <strong>{completedTasks.length}</strong>
            <span>Completed</span>
          </div>
        </div>
      </div>

      <div className="tasks-toolbar">
        <div className="tasks-view-tabs">
          <button
            className={filters.status === "active" ? "active" : ""}
            onClick={() => updateFilter("status", "active")}
          >
            To do
            <span>{activeTasks.length}</span>
          </button>

          <button
            className={filters.status === "all" ? "active" : ""}
            onClick={() => updateFilter("status", "all")}
          >
            All tasks
            <span>{tasks.length}</span>
          </button>

          <button
            className={filters.status === "completed" ? "active" : ""}
            onClick={() => updateFilter("status", "completed")}
          >
            Completed
            <span>{completedTasks.length}</span>
          </button>
        </div>

        <div className="tasks-toolbar-actions">
          <div className="tasks-search">
            <Search size={17} />
            <input
              type="search"
              placeholder="Search tasks..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
            {search && (
              <button
                onClick={() => setSearch("")}
                aria-label="Clear search"
              >
                <X size={15} />
              </button>
            )}
          </div>

          <button
            className={`tasks-filter-toggle ${showFilters ? "active" : ""}`}
            onClick={() => setShowFilters((current) => !current)}
          >
            <SlidersHorizontal size={16} />
            Filters
          </button>
        </div>
      </div>

      {showFilters && (
        <div className="tasks-filter-panel">
          <div className="tasks-filter-heading">
            <strong>Refine your tasks</strong>
            {hasActiveFilters && (
              <button onClick={clearFilters}>Clear filters</button>
            )}
          </div>

          <div className="tasks-filter-grid">
            <label>
              Assigned to
              <select
                value={filters.assignee}
                onChange={(event) =>
                  updateFilter("assignee", event.target.value)
                }
              >
                <option value="">Everyone</option>
                {TASK_ASSIGNEES.map((assignee) => (
                  <option key={assignee} value={assignee}>
                    {assignee}
                  </option>
                ))}
              </select>
            </label>

            <label>
              Priority
              <select
                value={filters.priority}
                onChange={(event) =>
                  updateFilter("priority", event.target.value)
                }
              >
                <option value="">All priorities</option>
                {TASK_PRIORITIES.map((priority) => (
                  <option key={priority} value={priority}>
                    {priority}
                  </option>
                ))}
              </select>
            </label>

            <label>
              Category
              <select
                value={filters.category}
                onChange={(event) =>
                  updateFilter("category", event.target.value)
                }
              >
                <option value="">All categories</option>
                {TASK_CATEGORIES.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>
      )}

      {error && !showForm && (
        <p className="tasks-error">{error}</p>
      )}

      <div className="tasks-list-heading">
        <div>
          <h2>
            {filters.status === "completed"
              ? "Completed tasks"
              : filters.status === "all"
                ? "All tasks"
                : "Your tasks"}
          </h2>
          <span>
            {filteredTasks.length}{" "}
            {filteredTasks.length === 1 ? "task" : "tasks"}
          </span>
        </div>
      </div>

      {loading ? (
        <div className="tasks-empty">
          <p>Gathering your tasks...</p>
        </div>
      ) : filteredTasks.length === 0 ? (
        <div className="tasks-empty">
          <CheckCircle2 size={34} />
          <h3>
            {tasks.length === 0
              ? "A fresh start!"
              : "No tasks found"}
          </h3>
          <p>
            {tasks.length === 0
              ? "Add a task whenever something needs doing."
              : "Try changing your search or filters."}
          </p>
          {tasks.length === 0 ? (
            <button onClick={openAddForm}>
              <Plus size={16} />
              Add your first task
            </button>
          ) : (
            <button onClick={clearFilters}>Clear filters</button>
          )}
        </div>
      ) : (
        <div className="tasks-list">
          {filteredTasks.map((task) => {
            const dueStatus = getDueDateStatus(
              task.dueDate,
              task.status
            );

            return (
              <article
                className={`task-card ${task.status === "Completed" ? "completed" : ""}`}
                key={task.id}
              >
                <button
                  className="task-complete-button"
                  onClick={() => handleComplete(task)}
                  aria-label={
                    task.status === "Completed"
                      ? `Reopen ${task.title}`
                      : `Complete ${task.title}`
                  }
                >
                  {task.status === "Completed" ? (
                    <CheckCircle2 size={22} />
                  ) : (
                    <Circle size={22} />
                  )}
                </button>

                <div className="task-card-content">
                  <div className="task-card-title-row">
                    <h3>{task.title}</h3>
                    <span
                      className={`task-priority priority-${(task.priority || "Normal").toLowerCase()}`}
                    >
                      {task.priority || "Normal"}
                    </span>
                  </div>

                  {task.description && (
                    <p className="task-description">
                      {task.description}
                    </p>
                  )}

                  <div className="task-meta">
                    <span className="task-category">
                      {task.category || "Household"}
                    </span>

                    <span>
                      {task.assignee || "Both"}
                    </span>

                    <span
                      className={`task-due-date ${dueStatus}`}
                    >
                      <CalendarDays size={14} />
                      {formatDate(task.dueDate)}
                    </span>

                    {task.recurrence &&
                      task.recurrence !== "none" && (
                        <span className="task-recurring">
                          <Repeat size={13} />
                          {task.recurrence}
                        </span>
                      )}

                    {task.status === "In progress" && (
                      <span className="task-in-progress">
                        In progress
                      </span>
                    )}
                  </div>
                </div>

                <div className="task-card-actions">
                  <button
                    onClick={() => openEditForm(task)}
                    aria-label={`Edit ${task.title}`}
                  >
                    <Pencil size={15} />
                  </button>

                  <button
                    onClick={() => handleDelete(task)}
                    aria-label={`Delete ${task.title}`}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {showForm && (
        <div className="task-modal-backdrop">
          <div className="task-modal">
            <div className="task-modal-heading">
              <div>
                <span className="section-eyebrow">
                  {editingTaskId ? "UPDATE YOUR TO-DO" : "ADD TO YOUR TO-DO LIST"}
                </span>
                <h2>{editingTaskId ? "Edit task" : "New task"}</h2>
              </div>

              <button
                className="task-modal-close"
                onClick={closeForm}
                aria-label="Close form"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              <div className="task-form-grid">
                <label className="full-width">
                  Task name *
                  <input
                    value={form.title}
                    onChange={(event) =>
                      updateForm("title", event.target.value)
                    }
                    placeholder="What needs to get done?"
                    required
                  />
                </label>

                <label className="full-width">
                  Description
                  <textarea
                    value={form.description}
                    onChange={(event) =>
                      updateForm("description", event.target.value)
                    }
                    placeholder="Add any helpful details..."
                    rows="3"
                  />
                </label>

                <label>
                  Due date
                  <input
                    type="date"
                    value={form.dueDate}
                    onChange={(event) =>
                      updateForm("dueDate", event.target.value)
                    }
                  />
                </label>

                <label>
                  Assigned to
                  <select
                    value={form.assignee}
                    onChange={(event) =>
                      updateForm("assignee", event.target.value)
                    }
                  >
                    {TASK_ASSIGNEES.map((assignee) => (
                      <option key={assignee} value={assignee}>
                        {assignee}
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  Priority
                  <select
                    value={form.priority}
                    onChange={(event) =>
                      updateForm("priority", event.target.value)
                    }
                  >
                    {TASK_PRIORITIES.map((priority) => (
                      <option key={priority} value={priority}>
                        {priority}
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  Category
                  <select
                    value={form.category}
                    onChange={(event) =>
                      updateForm("category", event.target.value)
                    }
                  >
                    {TASK_CATEGORIES.map((category) => (
                      <option key={category} value={category}>
                        {category}
                      </option>
                    ))}
                  </select>
                </label>

                {editingTaskId && (
                  <label>
                    Status
                    <select
                      value={form.status}
                      onChange={(event) =>
                        updateForm("status", event.target.value)
                      }
                    >
                      <option value="To do">To do</option>
                      <option value="In progress">In progress</option>
                      <option value="Completed">Completed</option>
                    </select>
                  </label>
                )}

                <label className="full-width">
                  Repeat
                  <select
                    value={form.recurrence}
                    onChange={(event) =>
                      updateForm("recurrence", event.target.value)
                    }
                  >
                    {TASK_RECURRENCES.map((recurrence) => (
                      <option
                        key={recurrence.id}
                        value={recurrence.id}
                      >
                        {recurrence.name}
                      </option>
                    ))}
                  </select>
                  {form.recurrence !== "none" && !form.dueDate && (
                    <span className="task-form-hint">
                      Add a due date to enable automatic recurring tasks.
                    </span>
                  )}
                </label>
              </div>

              {error && <p className="tasks-error">{error}</p>}

              <div className="task-form-actions">
                <button
                  type="button"
                  className="task-cancel-button"
                  onClick={closeForm}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="add-task-button"
                  disabled={saving}
                >
                  {saving
                    ? "Saving..."
                    : editingTaskId
                      ? "Save changes"
                      : "Add task"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
