
import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDocs,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore";

import { db } from "./firebase";

// Task options
export const TASK_PRIORITIES = [
  "Low",
  "Normal",
  "High",
];

export const TASK_ASSIGNEES = [
  "Both",
  "Maddie",
  "Nick",
];

export const TASK_STATUSES = [
  "To do",
  "In progress",
  "Completed",
];

export const TASK_RECURRENCES = [
  { id: "none", name: "Does not repeat" },
  { id: "daily", name: "Daily" },
  { id: "weekly", name: "Weekly" },
  { id: "monthly", name: "Monthly" },
  { id: "yearly", name: "Yearly" },
];

// Temporary compatibility for the existing Tasks page.
// This can be removed when Tasks.jsx is updated.
export const TASK_CATEGORIES = [
  "Household",
  "Cleaning",
  "Errands",
  "Finance",
  "Pets",
  "Personal",
  "Other",
];

export const DEFAULT_TASK_BOARD = {
  id: "inbox",
  name: "Inbox",
  icon: "Inbox",
  color: "sage",
  sections: [
    {
      id: "tasks",
      name: "Tasks",
      order: 0,
    },
  ],
};

// Firestore references
function getTasksCollection(householdId) {
  if (!householdId) {
    throw new Error("A household ID is required.");
  }

  return collection(db, "households", householdId, "tasks");
}

function getTaskBoardsCollection(householdId) {
  if (!householdId) {
    throw new Error("A household ID is required.");
  }

  return collection(
    db,
    "households",
    householdId,
    "taskBoards"
  );
}

function getTaskBoardRef(householdId, boardId) {
  return doc(
    getTaskBoardsCollection(householdId),
    boardId
  );
}

// General helpers
function createId() {
  return crypto.randomUUID();
}

function normalizeTags(tags) {
  if (!Array.isArray(tags)) return [];

  return [
    ...new Set(
      tags
        .map((tag) => String(tag).trim().replace(/^#/, ""))
        .filter(Boolean)
    ),
  ];
}

// Subtasks only store their own name and completion status.
// Due dates, priorities, and assignees belong to the parent task.
function normalizeSubtasks(subtasks) {
  if (!Array.isArray(subtasks)) return [];

  return subtasks
    .filter((subtask) => subtask && typeof subtask === "object")
    .map((subtask) => ({
      id: subtask.id || createId(),
      title: String(subtask.title || "").trim(),
      completed: Boolean(subtask.completed),
    }))
    .filter((subtask) => subtask.title);
}

function validateTask(taskData) {
  if (!taskData.title?.trim()) {
    throw new Error("Please enter a task name.");
  }

  if (
    taskData.recurrence &&
    taskData.recurrence !== "none" &&
    !taskData.dueDate
  ) {
    throw new Error("Recurring tasks need a due date.");
  }

  if (taskData.subtasks !== undefined) {
    const subtasks = normalizeSubtasks(taskData.subtasks);

    if (subtasks.length !== taskData.subtasks.length) {
      throw new Error("Every subtask needs a name.");
    }
  }
}

// Initialize boards and migrate existing tasks
export async function initializeTaskBoards(householdId) {
  const boardsCollection = getTaskBoardsCollection(householdId);
  const boardsSnapshot = await getDocs(boardsCollection);

  let boards = boardsSnapshot.docs.map((boardDoc) => ({
    id: boardDoc.id,
    ...boardDoc.data(),
  }));

  // Create the default Inbox board if none exist.
  if (boards.length === 0) {
    const defaultBoardRef = getTaskBoardRef(
      householdId,
      DEFAULT_TASK_BOARD.id
    );

    const defaultBoard = {
      name: DEFAULT_TASK_BOARD.name,
      icon: DEFAULT_TASK_BOARD.icon,
      color: DEFAULT_TASK_BOARD.color,
      sections: DEFAULT_TASK_BOARD.sections,
      order: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    await setDoc(defaultBoardRef, defaultBoard);

    boards = [
      {
        id: DEFAULT_TASK_BOARD.id,
        ...defaultBoard,
        sections: DEFAULT_TASK_BOARD.sections,
      },
    ];
  }

  // Assign existing tasks without a board to the first board.
  const tasksSnapshot = await getDocs(
    getTasksCollection(householdId)
  );

  const firstBoard = [...boards].sort((a, b) => {
    return (a.order || 0) - (b.order || 0);
  })[0];

  const firstSection = [...(firstBoard.sections || [])].sort(
    (a, b) => (a.order || 0) - (b.order || 0)
  )[0];

  const batch = writeBatch(db);
  let migrationCount = 0;

  tasksSnapshot.docs.forEach((taskDoc) => {
    const task = taskDoc.data();

    if (!task.boardId) {
      batch.update(taskDoc.ref, {
        boardId: firstBoard.id,
        sectionId: firstSection?.id || "",
        tags: normalizeTags(task.tags),
        subtasks: normalizeSubtasks(task.subtasks),
        category: deleteField(),
        updatedAt: serverTimestamp(),
      });

      migrationCount += 1;
    }
  });

  if (migrationCount > 0) {
    await batch.commit();
  }

  return boards;
}

// Board subscriptions
export function subscribeToTaskBoards(householdId, callback) {
  return onSnapshot(
    getTaskBoardsCollection(householdId),
    (snapshot) => {
      const boards = snapshot.docs.map((boardDoc) => ({
        id: boardDoc.id,
        ...boardDoc.data(),
        sections: (boardDoc.data().sections || []).sort(
          (a, b) => (a.order || 0) - (b.order || 0)
        ),
      }));

      boards.sort((a, b) => {
        const orderDifference =
          (a.order || 0) - (b.order || 0);

        return orderDifference || a.name.localeCompare(b.name);
      });

      callback(boards);
    }
  );
}

// Create a board
export async function addTaskBoard(householdId, boardData) {
  if (!boardData.name?.trim()) {
    throw new Error("Please enter a board name.");
  }

  const boardRef = doc(getTaskBoardsCollection(householdId));

  const newBoard = {
    name: boardData.name.trim(),
    icon: boardData.icon || "ListTodo",
    color: boardData.color || "sage",
    order: boardData.order ?? 0,
    sections: [
      {
        id: createId(),
        name: "Tasks",
        order: 0,
      },
    ],
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  await setDoc(boardRef, newBoard);

  return boardRef.id;
}

// Update a board
export async function updateTaskBoard(
  householdId,
  boardId,
  boardData
) {
  const updates = {
    ...boardData,
    updatedAt: serverTimestamp(),
  };

  if (typeof updates.name === "string") {
    updates.name = updates.name.trim();

    if (!updates.name) {
      throw new Error("Please enter a board name.");
    }
  }

  delete updates.id;

  await updateDoc(
    getTaskBoardRef(householdId, boardId),
    updates
  );
}

// Delete a board
export async function deleteTaskBoard(
  householdId,
  boardId,
  moveTasksToBoardId = null
) {
  const boardsSnapshot = await getDocs(
    getTaskBoardsCollection(householdId)
  );

  if (boardsSnapshot.size <= 1) {
    throw new Error("You must keep at least one task board.");
  }

  const tasksSnapshot = await getDocs(
    query(
      getTasksCollection(householdId),
      where("boardId", "==", boardId)
    )
  );

  if (tasksSnapshot.size > 0 && !moveTasksToBoardId) {
    throw new Error(
      "Move or delete this board's tasks before deleting the board."
    );
  }

  const batch = writeBatch(db);

  if (tasksSnapshot.size > 0) {
    const targetBoardSnapshot = await getDocs(
      getTaskBoardsCollection(householdId)
    );

    const targetBoard = targetBoardSnapshot.docs.find(
      (boardDoc) => boardDoc.id === moveTasksToBoardId
    );

    if (!targetBoard) {
      throw new Error("The destination board could not be found.");
    }

    const targetSections = targetBoard.data().sections || [];
    const targetSection = targetSections[0];

    tasksSnapshot.docs.forEach((taskDoc) => {
      batch.update(taskDoc.ref, {
        boardId: moveTasksToBoardId,
        sectionId: targetSection?.id || "",
        updatedAt: serverTimestamp(),
      });
    });
  }

  batch.delete(getTaskBoardRef(householdId, boardId));

  await batch.commit();
}

// Add a section to a board
export async function addTaskSection(
  householdId,
  boardId,
  sectionName
) {
  const name = sectionName?.trim();

  if (!name) {
    throw new Error("Please enter a section name.");
  }

  const boardRef = getTaskBoardRef(householdId, boardId);
  const sectionId = createId();

  await runTransaction(db, async (transaction) => {
    const boardSnapshot = await transaction.get(boardRef);

    if (!boardSnapshot.exists()) {
      throw new Error("This board could not be found.");
    }

    const board = boardSnapshot.data();
    const sections = board.sections || [];

    transaction.update(boardRef, {
      sections: [
        ...sections,
        {
          id: sectionId,
          name,
          order: sections.length,
        },
      ],
      updatedAt: serverTimestamp(),
    });
  });

  return sectionId;
}

// Rename a section
export async function updateTaskSection(
  householdId,
  boardId,
  sectionId,
  sectionData
) {
  const boardRef = getTaskBoardRef(householdId, boardId);

  await runTransaction(db, async (transaction) => {
    const boardSnapshot = await transaction.get(boardRef);

    if (!boardSnapshot.exists()) {
      throw new Error("This board could not be found.");
    }

    const sections = boardSnapshot.data().sections || [];

    const updatedSections = sections.map((section) => {
      if (section.id !== sectionId) return section;

      return {
        ...section,
        ...sectionData,
        name:
          typeof sectionData.name === "string"
            ? sectionData.name.trim()
            : section.name,
      };
    });

    if (
      updatedSections.some(
        (section) => !section.name?.trim()
      )
    ) {
      throw new Error("Section names cannot be empty.");
    }

    transaction.update(boardRef, {
      sections: updatedSections,
      updatedAt: serverTimestamp(),
    });
  });
}

// Delete a section and move its tasks to another section
export async function deleteTaskSection(
  householdId,
  boardId,
  sectionId,
  moveTasksToSectionId
) {
  if (!moveTasksToSectionId || moveTasksToSectionId === sectionId) {
    throw new Error("Choose another section for these tasks.");
  }

  const boardRef = getTaskBoardRef(householdId, boardId);
  const tasksQuery = query(
    getTasksCollection(householdId),
    where("boardId", "==", boardId),
    where("sectionId", "==", sectionId)
  );

  const tasksSnapshot = await getDocs(tasksQuery);

  await runTransaction(db, async (transaction) => {
    const boardSnapshot = await transaction.get(boardRef);

    if (!boardSnapshot.exists()) {
      throw new Error("This board could not be found.");
    }

    const sections = boardSnapshot.data().sections || [];

    if (sections.length <= 1) {
      throw new Error("A board must have at least one section.");
    }

    if (!sections.some((section) => section.id === moveTasksToSectionId)) {
      throw new Error("The destination section could not be found.");
    }

    const updatedSections = sections
      .filter((section) => section.id !== sectionId)
      .map((section, index) => ({
        ...section,
        order: index,
      }));

    transaction.update(boardRef, {
      sections: updatedSections,
      updatedAt: serverTimestamp(),
    });

    tasksSnapshot.docs.forEach((taskDoc) => {
      transaction.update(taskDoc.ref, {
        sectionId: moveTasksToSectionId,
        updatedAt: serverTimestamp(),
      });
    });
  });
}

// Reorder sections
export async function reorderTaskSections(
  householdId,
  boardId,
  sectionIds
) {
  const boardRef = getTaskBoardRef(householdId, boardId);

  await runTransaction(db, async (transaction) => {
    const boardSnapshot = await transaction.get(boardRef);

    if (!boardSnapshot.exists()) {
      throw new Error("This board could not be found.");
    }

    const sections = boardSnapshot.data().sections || [];
    const sectionMap = new Map(
      sections.map((section) => [section.id, section])
    );

    const reorderedSections = sectionIds
      .map((id, index) => {
        const section = sectionMap.get(id);

        return section
          ? { ...section, order: index }
          : null;
      })
      .filter(Boolean);

    sections.forEach((section) => {
      if (!sectionIds.includes(section.id)) {
        reorderedSections.push({
          ...section,
          order: reorderedSections.length,
        });
      }
    });

    transaction.update(boardRef, {
      sections: reorderedSections,
      updatedAt: serverTimestamp(),
    });
  });
}

// Task subscriptions
export function subscribeToTasks(householdId, callback) {
  return onSnapshot(
    getTasksCollection(householdId),
    (snapshot) => {
      const tasks = snapshot.docs.map((taskDoc) => ({
        id: taskDoc.id,
        ...taskDoc.data(),
        tags: normalizeTags(taskDoc.data().tags),
        subtasks: normalizeSubtasks(taskDoc.data().subtasks),
      }));

      tasks.sort((a, b) => {
        if (!a.dueDate && !b.dueDate) return 0;
        if (!a.dueDate) return 1;
        if (!b.dueDate) return -1;
        return a.dueDate.localeCompare(b.dueDate);
      });

      callback(tasks);
    }
  );
}

// Add a task
export async function addTask(householdId, taskData) {
  validateTask(taskData);

  const taskRef = doc(getTasksCollection(householdId));

  const recurringSeriesId =
    taskData.recurrence && taskData.recurrence !== "none"
      ? taskRef.id
      : null;

  const newTask = {
    ...taskData,
    title: taskData.title.trim(),
    tags: normalizeTags(taskData.tags),
    subtasks: normalizeSubtasks(taskData.subtasks),
    recurringSeriesId,
    status: taskData.status || "To do",
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    completedAt: null,
  };

  delete newTask.category;

  await setDoc(taskRef, newTask);

  return taskRef.id;
}

// Calculate the next recurring due date
function getNextDueDate(dueDate, recurrence) {
  if (!dueDate) return null;

  const [year, month, day] = dueDate.split("-").map(Number);

  let nextDate;

  switch (recurrence) {
    case "daily":
      nextDate = new Date(Date.UTC(year, month - 1, day + 1));
      break;

    case "weekly":
      nextDate = new Date(Date.UTC(year, month - 1, day + 7));
      break;

    case "monthly": {
      const nextMonth = new Date(Date.UTC(year, month, 1));

      const lastDay = new Date(
        Date.UTC(
          nextMonth.getUTCFullYear(),
          nextMonth.getUTCMonth() + 1,
          0
        )
      ).getUTCDate();

      nextDate = new Date(
        Date.UTC(
          nextMonth.getUTCFullYear(),
          nextMonth.getUTCMonth(),
          Math.min(day, lastDay)
        )
      );
      break;
    }

    case "yearly": {
      const nextYear = year + 1;

      const lastDay = new Date(
        Date.UTC(nextYear, month, 0)
      ).getUTCDate();

      nextDate = new Date(
        Date.UTC(
          nextYear,
          month - 1,
          Math.min(day, lastDay)
        )
      );
      break;
    }

    default:
      return null;
  }

  return nextDate.toISOString().slice(0, 10);
}

// Update a task and handle recurring tasks
export async function updateTask(householdId, taskId, taskData) {
  const taskRef = doc(
    db,
    "households",
    householdId,
    "tasks",
    taskId
  );

  await runTransaction(db, async (transaction) => {
    const taskSnapshot = await transaction.get(taskRef);

    if (!taskSnapshot.exists()) {
      throw new Error("This task could not be found.");
    }

    const existingTask = taskSnapshot.data();

    const updatedTask = {
      ...existingTask,
      ...taskData,
    };

    validateTask(updatedTask);

    const isBeingCompleted =
      existingTask.status !== "Completed" &&
      updatedTask.status === "Completed";

    const isBeingReopened =
      existingTask.status === "Completed" &&
      updatedTask.status !== "Completed";

    let nextTaskRef = null;
    let nextTaskExists = false;
    let nextDueDate = null;

    if (
      isBeingCompleted &&
      updatedTask.recurrence &&
      updatedTask.recurrence !== "none" &&
      updatedTask.dueDate
    ) {
      nextDueDate = getNextDueDate(
        updatedTask.dueDate,
        updatedTask.recurrence
      );

      if (nextDueDate) {
        const seriesId =
          updatedTask.recurringSeriesId || taskId;

        nextTaskRef = doc(
          getTasksCollection(householdId),
          `${seriesId}_${nextDueDate}`
        );

        const nextTaskSnapshot = await transaction.get(
          nextTaskRef
        );

        nextTaskExists = nextTaskSnapshot.exists();
      }
    }

    const updateData = {
      ...taskData,
      ...(taskData.title !== undefined
        ? { title: taskData.title.trim() }
        : {}),
      ...(taskData.tags !== undefined
        ? { tags: normalizeTags(taskData.tags) }
        : {}),
      ...(taskData.subtasks !== undefined
        ? { subtasks: normalizeSubtasks(taskData.subtasks) }
        : {}),
      ...(isBeingCompleted
        ? { completedAt: serverTimestamp() }
        : {}),
      ...(isBeingReopened
        ? { completedAt: null }
        : {}),
      updatedAt: serverTimestamp(),
    };

    delete updateData.category;

    transaction.update(taskRef, updateData);

    if (nextTaskRef && !nextTaskExists) {
      const {
        completedAt,
        createdAt,
        updatedAt,
        category,
        ...taskDetails
      } = updatedTask;

      // The next occurrence starts with all subtasks incomplete.
      const resetSubtasks = normalizeSubtasks(
        taskDetails.subtasks
      ).map((subtask) => ({
        ...subtask,
        completed: false,
      }));

      transaction.set(nextTaskRef, {
        ...taskDetails,
        tags: normalizeTags(taskDetails.tags),
        subtasks: resetSubtasks,
        dueDate: nextDueDate,
        status: "To do",
        recurringSeriesId:
          updatedTask.recurringSeriesId || taskId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        completedAt: null,
      });
    }
  });
}

// Delete a task
export async function deleteTask(householdId, taskId) {
  const taskRef = doc(
    db,
    "households",
    householdId,
    "tasks",
    taskId
  );

  await deleteDoc(taskRef);
}

// Complete a task
export async function completeTask(householdId, taskId) {
  await updateTask(householdId, taskId, {
    status: "Completed",
  });
}
