import { useEffect, useMemo, useState } from "react";
import {
  CalendarDays,
  CheckCircle2,
  Circle,
  Clock3,
  ChevronDown,
  ChevronRight,
  Folder,
  Hash,
  Inbox,
  ListTodo,
  Pencil,
  Plus,
  Repeat,
  Search,
  SlidersHorizontal,
  Tag,
  Trash2,
  UserRound,
  X,
} from "lucide-react";

import {
  TASK_PRIORITIES,
  TASK_ASSIGNEES,
  TASK_RECURRENCES,
  DEFAULT_TASK_BOARD,
  initializeTaskBoards,
  subscribeToTaskBoards,
  addTaskBoard,
  updateTaskBoard,
  deleteTaskBoard,
  addTaskSection,
  updateTaskSection,
  deleteTaskSection,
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
  status: "To do",
  recurrence: "none",
  boardId: "",
  sectionId: "",
  tags: "",
  subtasks: [],
};

const emptyFilters = {
  assignee: "",
  priority: "",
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

function parseTags(value) {
  return [...new Set(
    value
      .split(",")
      .map((tag) => tag.trim().replace(/^#/, ""))
      .filter(Boolean)
  )];
}

function getTaskTags(task) {
  if (Array.isArray(task.tags)) return task.tags;
  return [];
}

function getSubtasks(task) {
  if (!Array.isArray(task.subtasks)) return [];
  return task.subtasks;
}

function getSubtaskProgress(task) {
  const subtasks = getSubtasks(task);
  const completed = subtasks.filter(
    (subtask) => subtask.completed
  ).length;

  return {
    total: subtasks.length,
    completed,
    percentage: subtasks.length
      ? (completed / subtasks.length) * 100
      : 0,
  };
}

export default function Tasks({ householdId }) {
  const [tasks, setTasks] = useState([]);
  const [boards, setBoards] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState(emptyFilters);
  const [sortBy, setSortBy] = useState("manual");
  const [selectedView, setSelectedView] = useState("board");
  const [selectedBoardId, setSelectedBoardId] = useState("inbox");
  const [selectedTag, setSelectedTag] = useState("");
  const [expandedTaskIds, setExpandedTaskIds] = useState([]);
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedTaskIds, setSelectedTaskIds] = useState([]);
  const [bulkTag, setBulkTag] = useState("");
  const [showCompleted, setShowCompleted] = useState(false);

  const [showFilters, setShowFilters] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editingTaskId, setEditingTaskId] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [showBoardForm, setShowBoardForm] = useState(false);
  const [editingBoardId, setEditingBoardId] = useState(null);
  const [boardName, setBoardName] = useState("");
  const [boardSaving, setBoardSaving] = useState(false);

  const [showSectionForm, setShowSectionForm] = useState(false);
  const [sectionBoardId, setSectionBoardId] = useState("");
  const [sectionName, setSectionName] = useState("");
  const [sectionSaving, setSectionSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteDestinationId, setDeleteDestinationId] = useState("");
  const [deleteSaving, setDeleteSaving] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  useEffect(() => {
    if (!householdId) return;

    let unsubscribeTasks;
    let unsubscribeBoards;
    let cancelled = false;

    async function initialize() {
      setLoading(true);

      try {
        await initializeTaskBoards(householdId);

        if (cancelled) return;

        unsubscribeTasks = subscribeToTasks(
          householdId,
          (newTasks) => {
            setTasks(newTasks);
            setLoading(false);
          }
        );

        unsubscribeBoards = subscribeToTaskBoards(
          householdId,
          (newBoards) => {
            setBoards(newBoards);

            setSelectedBoardId((current) => {
              if (
                current === "all" ||
                current === "today" ||
                current === "upcoming" ||
                current === "completed" ||
                current === "tags" ||
                current === "myTasks" ||
                current === "nicksTasks"
              ) {
                return current;
              }

              return newBoards.some((board) => board.id === current)
                ? current
                : newBoards.find((board) => board.id === "inbox")?.id ||
                  newBoards[0]?.id ||
                  DEFAULT_TASK_BOARD.id;
            });
          }
        );
      } catch (err) {
        console.error("Could not initialize tasks:", err);
        setError("We couldn't load your task boards. Please refresh.");
        setLoading(false);
      }
    }

    initialize();

    return () => {
      cancelled = true;
      unsubscribeTasks?.();
      unsubscribeBoards?.();
    };
  }, [householdId]);

  const activeTasks = tasks.filter(
    (task) => task.status !== "Completed"
  );

  const completedTasks = tasks.filter(
    (task) => task.status === "Completed"
  );

  const myTasks = activeTasks.filter(
    (task) => task.assignee === "Maddie"
  );

  const nicksTasks = activeTasks.filter(
    (task) => task.assignee === "Nick"
  );

  const allTags = useMemo(() => {
    const tags = new Set();

    tasks.forEach((task) => {
      getTaskTags(task).forEach((tag) => tags.add(tag));
    });

    return [...tags].sort((a, b) => a.localeCompare(b));
  }, [tasks]);

  const orderedBoards = useMemo(() => {
    return [...boards].sort((a, b) => {
      if (a.id === "inbox") return -1;
      if (b.id === "inbox") return 1;
      return 0;
    });
  }, [boards]);

  const selectedBoard = boards.find(
    (board) => board.id === selectedBoardId
  );

  const canToggleCompleted = [
    "all",
    "tags",
    "board",
  ].includes(selectedView);

  const filteredTasks = useMemo(() => {
    const term = search.trim().toLowerCase();

    let result = tasks.filter((task) => {
      const taskTags = getTaskTags(task);
      const subtasks = getSubtasks(task);

      const matchesSearch =
        !term ||
        [
          task.title,
          task.description,
          ...taskTags,
          ...subtasks.map((subtask) => subtask.title),
        ]
          .filter(Boolean)
          .some((value) =>
            value.toLowerCase().includes(term)
          );

      const matchesAssignee =
        !filters.assignee || task.assignee === filters.assignee;

      const matchesPriority =
        !filters.priority || task.priority === filters.priority;

      const matchesTag =
        !selectedTag || taskTags.includes(selectedTag);

      const isCompleted = task.status === "Completed";

      const matchesCompletion =
        selectedView === "completed"
          ? isCompleted
          : ["today", "upcoming", "myTasks", "nicksTasks"].includes(
              selectedView
            )
            ? !isCompleted
            : showCompleted || !isCompleted;

      const matchesView =
        selectedView === "all" ||
        (selectedView === "today" &&
          task.dueDate === new Date().toLocaleDateString("en-CA")) ||
        (selectedView === "upcoming" &&
          task.dueDate &&
          task.dueDate > new Date().toLocaleDateString("en-CA")) ||
        selectedView === "completed" ||
        (selectedView === "myTasks" &&
          task.assignee === "Maddie") ||
        (selectedView === "nicksTasks" &&
          task.assignee === "Nick") ||
        (selectedView === "tags" && matchesTag) ||
        (selectedView === "board" &&
          task.boardId === selectedBoardId);

      return (
        matchesSearch &&
        matchesAssignee &&
        matchesPriority &&
        matchesView &&
        matchesTag &&
        matchesCompletion
      );
    });

    if (sortBy === "dueDate") {
      result = [...result].sort((a, b) => {
        if (!a.dueDate) return 1;
        if (!b.dueDate) return -1;
        return a.dueDate.localeCompare(b.dueDate);
      });
    }

    if (sortBy === "priority") {
      const priorityOrder = {
        High: 0,
        Normal: 1,
        Low: 2,
      };

      result = [...result].sort(
        (a, b) =>
          (priorityOrder[a.priority] ?? 1) -
          (priorityOrder[b.priority] ?? 1)
      );
    }

    return result;
  }, [
    tasks,
    search,
    filters,
    selectedView,
    selectedBoardId,
    selectedTag,
    sortBy,
    showCompleted,
  ]);

  const overdueCount = activeTasks.filter(
    (task) =>
      getDueDateStatus(task.dueDate, task.status) === "overdue"
  ).length;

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

  function toggleTaskSelection(taskId) {
    setSelectedTaskIds((current) =>
      current.includes(taskId)
        ? current.filter((id) => id !== taskId)
        : [...current, taskId]
    );
  }

  function closeSelectionMode() {
    setSelectionMode(false);
    setSelectedTaskIds([]);
    setBulkTag("");
  }

  async function handleBulkAddTag(event) {
    event.preventDefault();

    const tag = bulkTag.trim().replace(/^#/, "");
    if (!tag || selectedTaskIds.length === 0) return;

    const selectedTasks = tasks.filter((task) =>
      selectedTaskIds.includes(task.id)
    );

    try {
      await Promise.all(
        selectedTasks.map((task) => {
          const existingTags = getTaskTags(task);
          const updatedTags = existingTags.some(
            (existingTag) =>
              existingTag.toLowerCase() === tag.toLowerCase()
          )
            ? existingTags
            : [...existingTags, tag];

          return updateTask(householdId, task.id, {
            tags: updatedTags,
          });
        })
      );

      closeSelectionMode();
      setError("");
    } catch (err) {
      console.error("Could not bulk add task tag:", err);
      setError(
        "We couldn't add that tag to every selected task. Please try again."
      );
    }
  }

  async function handleBulkRemoveTag() {
    const tag = bulkTag.trim().replace(/^#/, "");
    if (!tag || selectedTaskIds.length === 0) return;

    const selectedTasks = tasks.filter((task) =>
      selectedTaskIds.includes(task.id)
    );

    try {
      await Promise.all(
        selectedTasks.map((task) => {
          const updatedTags = getTaskTags(task).filter(
            (existingTag) =>
              existingTag.toLowerCase() !== tag.toLowerCase()
          );

          return updateTask(householdId, task.id, {
            tags: updatedTags,
          });
        })
      );

      closeSelectionMode();
      setError("");
    } catch (err) {
      console.error("Could not bulk remove task tag:", err);
      setError(
        "We couldn't remove that tag from every selected task. Please try again."
      );
    }
  }

  function clearFilters() {
    setSearch("");
    setFilters(emptyFilters);
    setSelectedTag("");
  }

  function openAddForm(boardId = selectedBoardId, sectionId = "") {
    const board = boards.find((item) => item.id === boardId);
    const firstSection = board?.sections?.[0];

    const personalAssignee =
      selectedView === "myTasks"
        ? "Maddie"
        : selectedView === "nicksTasks"
          ? "Nick"
          : "Both";

    setForm({
      ...emptyForm,
      assignee: personalAssignee,
      boardId:
        boardId === "all" ||
        boardId === "today" ||
        boardId === "upcoming" ||
        boardId === "completed" ||
        boardId === "tags" ||
        boardId === "myTasks" ||
        boardId === "nicksTasks"
          ? boards.find((item) => item.id === "inbox")?.id ||
            boards[0]?.id ||
            "inbox"
          : boardId,
      sectionId: sectionId || firstSection?.id || "tasks",
    });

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
      status: task.status || "To do",
      recurrence: task.recurrence || "none",
      boardId: task.boardId || boards[0]?.id || "inbox",
      sectionId: task.sectionId || "tasks",
      tags: getTaskTags(task).join(", "),
      subtasks: getSubtasks(task).map((subtask) => ({
        id: subtask.id || crypto.randomUUID(),
        title: subtask.title || "",
        completed: Boolean(subtask.completed),
      })),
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

  function addSubtaskToForm() {
    setForm((current) => ({
      ...current,
      subtasks: [
        ...current.subtasks,
        {
          id: crypto.randomUUID(),
          title: "",
          completed: false,
        },
      ],
    }));
  }

  function updateSubtaskInForm(subtaskId, field, value) {
    setForm((current) => ({
      ...current,
      subtasks: current.subtasks.map((subtask) =>
        subtask.id === subtaskId
          ? { ...subtask, [field]: value }
          : subtask
      ),
    }));
  }

  function removeSubtaskFromForm(subtaskId) {
    setForm((current) => ({
      ...current,
      subtasks: current.subtasks.filter(
        (subtask) => subtask.id !== subtaskId
      ),
    }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");

    if (!form.title.trim()) {
      setError("Please enter a task name.");
      return;
    }

    if (!form.boardId || !form.sectionId) {
      setError("Choose a board and section for this task.");
      return;
    }

    setSaving(true);

    try {
      const taskData = {
        ...form,
        title: form.title.trim(),
        description: form.description.trim(),
        dueDate: form.dueDate || "",
        tags: parseTags(form.tags),
        subtasks: form.subtasks
          .map((subtask) => ({
            ...subtask,
            title: subtask.title.trim(),
          }))
          .filter((subtask) => subtask.title),
      };

      delete taskData.tagsString;
      delete taskData.category;

      if (editingTaskId) {
        await updateTask(householdId, editingTaskId, taskData);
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

  async function handleToggleSubtask(task, subtaskId) {
    const updatedSubtasks = getSubtasks(task).map((subtask) =>
      subtask.id === subtaskId
        ? { ...subtask, completed: !subtask.completed }
        : subtask
    );

    try {
      await updateTask(householdId, task.id, {
        subtasks: updatedSubtasks,
      });
    } catch (err) {
      console.error("Could not update subtask:", err);
      setError("We couldn't update that subtask. Please try again.");
    }
  }

  function toggleSubtasks(taskId) {
    setExpandedTaskIds((current) =>
      current.includes(taskId)
        ? current.filter((id) => id !== taskId)
        : [...current, taskId]
    );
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

  function openNewBoardForm() {
    setEditingBoardId(null);
    setBoardName("");
    setShowBoardForm(true);
  }

  function openEditBoardForm(board) {
    if (board.id === "inbox") return;

    setEditingBoardId(board.id);
    setBoardName(board.name);
    setShowBoardForm(true);
  }

  async function handleBoardSubmit(event) {
    event.preventDefault();

    if (!boardName.trim()) return;

    setBoardSaving(true);

    try {
      if (editingBoardId) {
        await updateTaskBoard(householdId, editingBoardId, {
          name: boardName.trim(),
        });
      } else {
        const newBoard = await addTaskBoard(householdId, {
          name: boardName.trim(),
          sections: [
            {
              id: crypto.randomUUID(),
              name: "Tasks",
              order: 0,
            },
          ],
        });

        if (newBoard?.id) {
          setSelectedBoardId(newBoard.id);
          setSelectedView("board");
        }
      }

      setShowBoardForm(false);
      setBoardName("");
      setEditingBoardId(null);
    } catch (err) {
      console.error("Could not save board:", err);
      setError("We couldn't save that board. Please try again.");
    } finally {
      setBoardSaving(false);
    }
  }

  function openDeleteBoard(board) {
    if (board.id === "inbox" || boards.length <= 1) return;

    const destinations = boards.filter(
      (item) => item.id !== board.id
    );

    setDeleteTarget({
      type: "board",
      board,
      destinations,
    });
    setDeleteDestinationId(destinations[0]?.id || "");
    setDeleteError("");
  }

  function openDeleteSection(board, section) {
    if (!board.sections || board.sections.length <= 1) return;

    const destinations = board.sections.filter(
      (item) => item.id !== section.id
    );

    setDeleteTarget({
      type: "section",
      board,
      section,
      destinations,
    });
    setDeleteDestinationId(destinations[0]?.id || "");
    setDeleteError("");
  }

  function closeDeleteModal() {
    if (deleteSaving) return;

    setDeleteTarget(null);
    setDeleteDestinationId("");
    setDeleteError("");
  }

  async function handleConfirmDelete(event) {
    event.preventDefault();

    if (!deleteTarget || !deleteDestinationId) return;

    const destination = deleteTarget.destinations.find(
      (item) => item.id === deleteDestinationId
    );

    if (!destination) {
      setDeleteError("Please choose a valid destination.");
      return;
    }

    setDeleteSaving(true);
    setDeleteError("");

    try {
      if (deleteTarget.type === "board") {
        await deleteTaskBoard(
          householdId,
          deleteTarget.board.id,
          destination.id
        );

        setSelectedBoardId(destination.id);
        setSelectedView("board");
      } else {
        await deleteTaskSection(
          householdId,
          deleteTarget.board.id,
          deleteTarget.section.id,
          destination.id
        );
      }

      setDeleteTarget(null);
      setDeleteDestinationId("");
    } catch (err) {
      console.error(
        `Could not delete ${deleteTarget.type}:`,
        err
      );
      setDeleteError(
        `We couldn't delete that ${deleteTarget.type}. Please try again.`
      );
    } finally {
      setDeleteSaving(false);
    }
  }

  function handleAddSection(board) {
    setSectionBoardId(board.id);
    setSectionName("");
    setShowSectionForm(true);
  }

  function closeSectionForm() {
    setShowSectionForm(false);
    setSectionBoardId("");
    setSectionName("");
  }

  async function handleSectionSubmit(event) {
    event.preventDefault();

    if (!sectionName.trim()) return;

    const board = boards.find(
      (item) => item.id === sectionBoardId
    );

    if (!board) {
      setError("We couldn't find that board. Please try again.");
      return;
    }

    setSectionSaving(true);
    setError("");

    try {
      await addTaskSection(
        householdId,
        board.id,
        sectionName.trim()
      );

      closeSectionForm();
    } catch (err) {
      console.error("Could not add section:", err);
      setError("We couldn't add that section. Please try again.");
    } finally {
      setSectionSaving(false);
    }
  }

  async function handleRenameSection(board, section) {
    const name = window.prompt("Rename this section:", section.name);

    if (!name?.trim()) return;

    try {
      await updateTaskSection(
        householdId,
        board.id,
        section.id,
        { name: name.trim() }
      );
    } catch (err) {
      console.error("Could not rename section:", err);
      setError("We couldn't rename that section. Please try again.");
    }
  }

  const viewTitle = {
    all: "All tasks",
    today: "Today",
    upcoming: "Upcoming",
    completed: "Completed",
    tags: "Tasks by tag",
    myTasks: "My tasks",
    nicksTasks: "Nick's tasks",
  };

  const displayedTitle =
    selectedView === "board"
      ? selectedBoard?.name || "Tasks"
      : viewTitle[selectedView];

  const sectionsToDisplay =
    selectedView === "board"
      ? selectedBoard?.sections || []
      : [];

  function renderTask(task) {
    const dueStatus = getDueDateStatus(
      task.dueDate,
      task.status
    );

    const subtasks = getSubtasks(task);
    const progress = getSubtaskProgress(task);
    const isExpanded = expandedTaskIds.includes(task.id);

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
            <CheckCircle2 size={21} />
          ) : (
            <Circle size={21} />
          )}
        </button>

        {selectionMode && (
          <label
            className="task-select-checkbox"
            aria-label={`Select ${task.title}`}
          >
            <input
              type="checkbox"
              checked={selectedTaskIds.includes(task.id)}
              onChange={() => toggleTaskSelection(task.id)}
            />
          </label>
        )}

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
            <span>{task.assignee || "Both"}</span>

            {task.dueDate && (
              <span className={`task-due-date ${dueStatus}`}>
                <CalendarDays size={13} />
                {formatDate(task.dueDate)}
              </span>
            )}

            {task.recurrence && task.recurrence !== "none" && (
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

          {subtasks.length > 0 && (
            <div className="task-subtasks">
              <button
                type="button"
                className="task-subtasks-toggle"
                onClick={() => toggleSubtasks(task.id)}
                aria-expanded={isExpanded}
              >
                {isExpanded ? (
                  <ChevronDown size={15} />
                ) : (
                  <ChevronRight size={15} />
                )}
                <span>
                  {progress.completed} of {progress.total} subtasks
                </span>
                <span className="task-subtask-progress-track">
                  <span
                    className="task-subtask-progress-fill"
                    style={{ width: `${progress.percentage}%` }}
                  />
                </span>
              </button>

              {isExpanded && (
                <div className="task-subtask-list">
                  {subtasks.map((subtask) => (
                    <label
                      className={`task-subtask-item ${subtask.completed ? "completed" : ""}`}
                      key={subtask.id}
                    >
                      <input
                        type="checkbox"
                        checked={Boolean(subtask.completed)}
                        onChange={() =>
                          handleToggleSubtask(task, subtask.id)
                        }
                      />
                      <span>{subtask.title}</span>
                    </label>
                  ))}
                </div>
              )}
            </div>
          )}

          {getTaskTags(task).length > 0 && (
            <div className="task-tags">
              {getTaskTags(task).map((tag) => (
                <button
                  type="button"
                  className="task-tag"
                  key={tag}
                  onClick={() => {
                    setSelectedTag(tag);
                    setSelectedView("tags");
                  }}
                >
                  <Hash size={11} />
                  {tag}
                </button>
              ))}
            </div>
          )}
        </div>

        {!selectionMode && (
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
        )}
      </article>
    );
  }

  const deleteTaskCount = deleteTarget
    ? tasks.filter((task) =>
        deleteTarget.type === "board"
          ? task.boardId === deleteTarget.board.id
          : task.boardId === deleteTarget.board.id &&
            task.sectionId === deleteTarget.section.id
      ).length
    : 0;

  return (
    <div className="tasks-page">
      <div className="tasks-heading">
        <div>
          <h1>Tasks</h1>
          <p>Keep track of the little things that make life run.</p>
        </div>

        <button
          className="add-task-button"
          onClick={() => openAddForm()}
        >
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
            <strong>{overdueCount}</strong>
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

      <datalist id="task-tag-options">
        {allTags.map((tag) => (
          <option key={tag} value={tag} />
        ))}
      </datalist>

      <div className="tasks-workspace">
        <aside className="tasks-sidebar">
          <div className="tasks-sidebar-group">
            <span className="tasks-sidebar-label">SMART LISTS</span>

            <button
              className={`tasks-sidebar-item ${selectedView === "all" ? "active" : ""}`}
              onClick={() => setSelectedView("all")}
            >
              <ListTodo size={17} />
              <span>All tasks</span>
              <small>{activeTasks.length}</small>
            </button>

            <button
              className={`tasks-sidebar-item ${selectedView === "today" ? "active" : ""}`}
              onClick={() => setSelectedView("today")}
            >
              <CalendarDays size={17} />
              <span>Today</span>
              <small>
                {activeTasks.filter(
                  (task) =>
                    task.dueDate ===
                    new Date().toLocaleDateString("en-CA")
                ).length}
              </small>
            </button>

            <button
              className={`tasks-sidebar-item ${selectedView === "upcoming" ? "active" : ""}`}
              onClick={() => setSelectedView("upcoming")}
            >
              <Clock3 size={17} />
              <span>Upcoming</span>
            </button>

            <button
              className={`tasks-sidebar-item ${selectedView === "completed" ? "active" : ""}`}
              onClick={() => setSelectedView("completed")}
            >
              <CheckCircle2 size={17} />
              <span>Completed</span>
              <small>{completedTasks.length}</small>
            </button>
          </div>

          <div className="tasks-sidebar-group">
            <span className="tasks-sidebar-label">PEOPLE</span>

            <button
              className={`tasks-sidebar-item ${selectedView === "myTasks" ? "active" : ""}`}
              onClick={() => {
                setSelectedView("myTasks");
                setSelectedTag("");
              }}
            >
              <UserRound size={17} />
              <span>My Tasks</span>
              <small>{myTasks.length}</small>
            </button>

            <button
              className={`tasks-sidebar-item ${selectedView === "nicksTasks" ? "active" : ""}`}
              onClick={() => {
                setSelectedView("nicksTasks");
                setSelectedTag("");
              }}
            >
              <UserRound size={17} />
              <span>Nick's Tasks</span>
              <small>{nicksTasks.length}</small>
            </button>
          </div>

          <div className="tasks-sidebar-group">
            <div className="tasks-sidebar-group-heading">
              <span className="tasks-sidebar-label">MY BOARDS</span>
              <button
                onClick={openNewBoardForm}
                aria-label="Add board"
                title="Add board"
              >
                <Plus size={16} />
              </button>
            </div>

            {orderedBoards.map((board) => (
              <div
                className={`tasks-sidebar-board ${selectedView === "board" && selectedBoardId === board.id ? "active" : ""}`}
                key={board.id}
              >
                <button
                  className="tasks-sidebar-item"
                  onClick={() => {
                    setSelectedView("board");
                    setSelectedBoardId(board.id);
                    setSelectedTag("");
                  }}
                >
                  {board.id === "inbox" ? (
                    <Inbox size={17} />
                  ) : (
                    <Folder size={17} />
                  )}
                  <span>{board.name}</span>
                  <small>
                    {activeTasks.filter(
                      (task) => task.boardId === board.id
                    ).length}
                  </small>
                </button>

                {board.id !== "inbox" && (
                  <div className="tasks-board-menu">
                    <button
                      onClick={() => openEditBoardForm(board)}
                      title="Rename board"
                      aria-label={`Rename ${board.name}`}
                    >
                      <Pencil size={13} />
                    </button>

                    {boards.length > 1 && (
                      <button
                        onClick={() => openDeleteBoard(board)}
                        title="Delete board"
                        aria-label={`Delete ${board.name}`}
                      >
                        <Trash2 size={13} />
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="tasks-sidebar-group">
            <button
              className={`tasks-sidebar-item ${selectedView === "tags" ? "active" : ""}`}
              onClick={() => {
                setSelectedView("tags");
                setSelectedTag("");
              }}
            >
              <Tag size={17} />
              <span>Tags</span>
              <small>{allTags.length}</small>
            </button>

            {selectedView === "tags" && allTags.length > 0 && (
              <div className="tasks-tag-list">
                {allTags.map((tag) => (
                  <button
                    key={tag}
                    className={selectedTag === tag ? "active" : ""}
                    onClick={() => setSelectedTag(tag)}
                  >
                    <Hash size={12} />
                    {tag}
                  </button>
                ))}
              </div>
            )}
          </div>
        </aside>

        <main className="tasks-main">
          <div className="tasks-main-heading">
            <div>
              <h2>{displayedTitle}</h2>
              <span>
                {filteredTasks.length}{" "}
                {filteredTasks.length === 1 ? "task" : "tasks"}
                {selectedTag ? ` tagged ${selectedTag}` : ""}
              </span>
            </div>

            {selectedView === "board" && selectedBoard && (
              <button
                className="tasks-add-section-button"
                onClick={() => handleAddSection(selectedBoard)}
              >
                <Plus size={15} />
                Add section
              </button>
            )}
          </div>

          <div className="tasks-toolbar">
            <div className="tasks-search">
              <Search size={16} />
              <input
                type="search"
                placeholder="Search tasks and tags..."
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
              {search && (
                <button
                  onClick={() => setSearch("")}
                  aria-label="Clear search"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            <div className="tasks-toolbar-actions">
              {canToggleCompleted && (
                <button
                  type="button"
                  className={`tasks-completed-toggle ${showCompleted ? "active" : ""}`}
                  onClick={() =>
                    setShowCompleted((current) => !current)
                  }
                  aria-pressed={showCompleted}
                >
                  <CheckCircle2 size={15} />
                  {showCompleted ? "Hide completed" : "Show completed"}
                </button>
              )}

              <button
                type="button"
                className={`tasks-select-toggle ${selectionMode ? "active" : ""}`}
                onClick={() =>
                  selectionMode
                    ? closeSelectionMode()
                    : setSelectionMode(true)
                }
              >
                {selectionMode ? "Cancel selection" : "Select tasks"}
              </button>

              <select
                className="tasks-sort-select"
                value={sortBy}
                onChange={(event) => setSortBy(event.target.value)}
                aria-label="Sort tasks"
              >
                <option value="manual">Default order</option>
                <option value="dueDate">Due date</option>
                <option value="priority">Priority</option>
              </select>

              <button
                className={`tasks-filter-toggle ${showFilters ? "active" : ""}`}
                onClick={() => setShowFilters((current) => !current)}
              >
                <SlidersHorizontal size={15} />
                Filters
              </button>
            </div>
          </div>

          {selectionMode && (
            <form
              className="tasks-bulk-tag-panel"
              onSubmit={handleBulkAddTag}
            >
              <div className="tasks-bulk-tag-summary">
                <strong>{selectedTaskIds.length} selected</strong>
                <span>
                  Add or remove a tag from the selected tasks.
                </span>
              </div>

              <div className="tasks-bulk-tag-controls">
                <input
                  type="text"
                  list="task-tag-options"
                  value={bulkTag}
                  onChange={(event) => setBulkTag(event.target.value)}
                  placeholder="Choose or create a tag..."
                  aria-label="Tag to add or remove"
                />

                <button
                  type="submit"
                  disabled={
                    !bulkTag.trim() || selectedTaskIds.length === 0
                  }
                >
                  <Tag size={14} />
                  Add tag
                </button>

                <button
                  type="button"
                  onClick={handleBulkRemoveTag}
                  disabled={
                    !bulkTag.trim() || selectedTaskIds.length === 0
                  }
                >
                  <Trash2 size={14} />
                  Remove tag
                </button>
              </div>
            </form>
          )}

          {showFilters && (
            <div className="tasks-filter-panel">
              <div className="tasks-filter-heading">
                <strong>Filter tasks</strong>
                <button onClick={clearFilters}>Clear filters</button>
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
              </div>
            </div>
          )}

          {error && <p className="tasks-error">{error}</p>}

          {loading ? (
            <div className="tasks-empty">
              <p>Gathering your tasks...</p>
            </div>
          ) : selectedView === "board" ? (
            <div className="tasks-sections">
              {sectionsToDisplay.map((section) => {
                const sectionTasks = filteredTasks.filter(
                  (task) => task.sectionId === section.id
                );

                return (
                  <section
                    className="tasks-section"
                    key={section.id}
                  >
                    <div className="tasks-section-heading">
                      <div>
                        <h3>{section.name}</h3>
                        <span>{sectionTasks.length}</span>
                      </div>

                      <div className="tasks-section-actions">
                        <button
                          onClick={() =>
                            openAddForm(selectedBoardId, section.id)
                          }
                          title="Add task to section"
                          aria-label={`Add task to ${section.name}`}
                        >
                          <Plus size={16} />
                        </button>

                        <button
                          onClick={() =>
                            handleRenameSection(selectedBoard, section)
                          }
                          title="Rename section"
                          aria-label={`Rename ${section.name}`}
                        >
                          <Pencil size={14} />
                        </button>

                        {sectionsToDisplay.length > 1 && (
                          <button
                            onClick={() =>
                              openDeleteSection(selectedBoard, section)
                            }
                            title="Delete section"
                            aria-label={`Delete ${section.name}`}
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                    </div>

                    {sectionTasks.length > 0 ? (
                      <div className="tasks-list">
                        {sectionTasks.map(renderTask)}
                      </div>
                    ) : (
                      <button
                        className="tasks-section-empty"
                        onClick={() =>
                          openAddForm(selectedBoardId, section.id)
                        }
                      >
                        <Plus size={15} />
                        Add a task
                      </button>
                    )}
                  </section>
                );
              })}

              {sectionsToDisplay.length === 0 && (
                <div className="tasks-empty">
                  <Folder size={30} />
                  <h3>No sections yet</h3>
                  <p>Add a section to start organizing this board.</p>
                  <button onClick={() => handleAddSection(selectedBoard)}>
                    <Plus size={15} />
                    Add section
                  </button>
                </div>
              )}
            </div>
          ) : filteredTasks.length > 0 ? (
            <div className="tasks-list tasks-smart-list">
              {filteredTasks.map(renderTask)}
            </div>
          ) : (
            <div className="tasks-empty">
              <CheckCircle2 size={34} />
              <h3>
                {selectedView === "completed"
                  ? "Nothing completed just yet"
                  : search || selectedTag
                    ? "No matching tasks"
                    : selectedView === "myTasks"
                      ? "You're all caught up"
                      : selectedView === "nicksTasks"
                        ? "Nick is all caught up"
                        : "Nothing on your list"}
              </h3>
              <p>
                {search || selectedTag
                  ? "Try another search or choose a different tag."
                  : selectedView === "myTasks"
                    ? "Tasks assigned specifically to Maddie will show up here."
                    : selectedView === "nicksTasks"
                      ? "Tasks assigned specifically to Nick will show up here."
                      : "Add a task whenever something needs doing."}
              </p>
              {search || selectedTag ? (
                <button onClick={clearFilters}>
                  Clear search and filters
                </button>
              ) : (
                <button onClick={() => openAddForm()}>
                  <Plus size={15} />
                  Add a task
                </button>
              )}
            </div>
          )}
        </main>
      </div>

      {showForm && (
        <div className="task-modal-backdrop">
          <div className="task-modal">
            <div className="task-modal-heading">
              <div>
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
                  Board
                  <select
                    value={form.boardId}
                    onChange={(event) => {
                      const board = boards.find(
                        (item) => item.id === event.target.value
                      );

                      setForm((current) => ({
                        ...current,
                        boardId: event.target.value,
                        sectionId: board?.sections?.[0]?.id || "",
                      }));
                    }}
                  >
                    {orderedBoards.map((board) => (
                      <option key={board.id} value={board.id}>
                        {board.name}
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  Section
                  <select
                    value={form.sectionId}
                    onChange={(event) =>
                      updateForm("sectionId", event.target.value)
                    }
                  >
                    {(
                      boards.find(
                        (board) => board.id === form.boardId
                      )?.sections || []
                    ).map((section) => (
                      <option key={section.id} value={section.id}>
                        {section.name}
                      </option>
                    ))}
                  </select>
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
                  Tags
                  <input
                    type="text"
                    list="task-tag-options"
                    value={form.tags}
                    onChange={(event) =>
                      updateForm("tags", event.target.value)
                    }
                    placeholder="Choose an existing tag or type a new one"
                  />
                  <span className="task-form-hint">
                    Choose an existing tag or type a new one. Separate
                    multiple tags with commas. New tags are added
                    automatically when you save the task.
                  </span>
                </label>

                <div className="task-subtask-editor full-width">
                  <div className="task-subtask-editor-heading">
                    <div>
                      <strong>Subtasks</strong>
                      <span>Break this task into smaller steps.</span>
                    </div>

                    <button
                      type="button"
                      onClick={addSubtaskToForm}
                    >
                      <Plus size={15} />
                      Add subtask
                    </button>
                  </div>

                  {form.subtasks.length > 0 && (
                    <div className="task-subtask-editor-list">
                      {form.subtasks.map((subtask, index) => (
                        <div
                          className="task-subtask-editor-row"
                          key={subtask.id}
                        >
                          <input
                            type="checkbox"
                            checked={Boolean(subtask.completed)}
                            onChange={(event) =>
                              updateSubtaskInForm(
                                subtask.id,
                                "completed",
                                event.target.checked
                              )
                            }
                            aria-label={`Mark subtask ${index + 1} complete`}
                          />

                          <input
                            type="text"
                            value={subtask.title}
                            onChange={(event) =>
                              updateSubtaskInForm(
                                subtask.id,
                                "title",
                                event.target.value
                              )
                            }
                            placeholder="Subtask name"
                            aria-label={`Subtask ${index + 1} name`}
                          />

                          <button
                            type="button"
                            onClick={() =>
                              removeSubtaskFromForm(subtask.id)
                            }
                            aria-label={`Remove subtask ${index + 1}`}
                            title="Remove subtask"
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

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

      {showSectionForm && (
        <div className="task-modal-backdrop">
          <div className="task-modal task-board-modal">
            <div className="task-modal-heading">
              <h2>New section</h2>
              <button
                className="task-modal-close"
                onClick={closeSectionForm}
                aria-label="Close form"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSectionSubmit}>
              <div className="task-form-grid">
                <label className="full-width">
                  Section name
                  <input
                    autoFocus
                    value={sectionName}
                    onChange={(event) =>
                      setSectionName(event.target.value)
                    }
                    placeholder="For example, To do or In progress"
                    required
                  />
                </label>
              </div>

              <div className="task-form-actions">
                <button
                  type="button"
                  className="task-cancel-button"
                  onClick={closeSectionForm}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="add-task-button"
                  disabled={sectionSaving || !sectionName.trim()}
                >
                  {sectionSaving ? "Saving..." : "Add section"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showBoardForm && (
        <div className="task-modal-backdrop">
          <div className="task-modal task-board-modal">
            <div className="task-modal-heading">
              <h2>{editingBoardId ? "Rename board" : "New board"}</h2>
              <button
                className="task-modal-close"
                onClick={() => setShowBoardForm(false)}
                aria-label="Close form"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleBoardSubmit}>
              <div className="task-form-grid">
                <label className="full-width">
                  Board name
                  <input
                    autoFocus
                    value={boardName}
                    onChange={(event) =>
                      setBoardName(event.target.value)
                    }
                    placeholder="For example, Home or Errands"
                    required
                  />
                </label>
              </div>

              <div className="task-form-actions">
                <button
                  type="button"
                  className="task-cancel-button"
                  onClick={() => setShowBoardForm(false)}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="add-task-button"
                  disabled={boardSaving}
                >
                  {boardSaving
                    ? "Saving..."
                    : editingBoardId
                      ? "Save changes"
                      : "Create board"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {deleteTarget && (
        <div className="task-modal-backdrop">
          <div className="task-modal task-board-modal task-delete-modal">
            <div className="task-modal-heading">
              <div>
                <h2>
                  Delete {deleteTarget.type}
                </h2>
              </div>

              <button
                className="task-modal-close"
                onClick={closeDeleteModal}
                aria-label="Close confirmation"
                disabled={deleteSaving}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleConfirmDelete}>
              <div className="task-delete-message">
                <p>
                  You're about to delete{" "}
                  <strong>
                    {deleteTarget.type === "board"
                      ? deleteTarget.board.name
                      : deleteTarget.section.name}
                  </strong>
                  .
                </p>

                <p>
                  {deleteTaskCount === 0
                    ? "This won't affect any tasks."
                    : `${deleteTaskCount} ${deleteTaskCount === 1 ? "task is" : "tasks are"} currently in this ${deleteTarget.type}. Choose where ${deleteTaskCount === 1 ? "it" : "they"} should go before deleting.`}
                </p>
              </div>

              {deleteTaskCount > 0 && (
                <div className="task-form-grid">
                  <label className="full-width">
                    Move tasks to
                    <select
                      value={deleteDestinationId}
                      onChange={(event) =>
                        setDeleteDestinationId(event.target.value)
                      }
                      required
                    >
                      {deleteTarget.destinations.map((destination) => (
                        <option
                          key={destination.id}
                          value={destination.id}
                        >
                          {destination.name}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              )}

              {deleteError && (
                <p className="tasks-error">{deleteError}</p>
              )}

              <div className="task-form-actions">
                <button
                  type="button"
                  className="task-cancel-button"
                  onClick={closeDeleteModal}
                  disabled={deleteSaving}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="task-delete-confirm-button"
                  disabled={
                    deleteSaving ||
                    (deleteTaskCount > 0 && !deleteDestinationId)
                  }
                >
                  {deleteSaving
                    ? "Deleting..."
                    : `Delete ${deleteTarget.type}`}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}