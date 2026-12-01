
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
} from "firebase/firestore";

import { db } from "./firebase";

export const TASK_CATEGORIES = [
  "Household",
  "Cleaning",
  "Errands",
  "Finance",
  "Pets",
  "Personal",
  "Other",
];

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

function getTasksCollection(householdId) {
  return collection(db, "households", householdId, "tasks");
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
}

export function subscribeToTasks(householdId, callback) {
  return onSnapshot(
    getTasksCollection(householdId),
    (snapshot) => {
      const tasks = snapshot.docs.map((taskDoc) => ({
        id: taskDoc.id,
        ...taskDoc.data(),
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

export async function addTask(householdId, taskData) {
  validateTask(taskData);

  const taskRef = doc(getTasksCollection(householdId));

  const recurringSeriesId =
    taskData.recurrence && taskData.recurrence !== "none"
      ? taskRef.id
      : null;

  await setDoc(taskRef, {
    ...taskData,
    title: taskData.title.trim(),
    recurringSeriesId,
    status: taskData.status || "To do",
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    completedAt: null,
  });

  return taskRef.id;
}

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

export async function updateTask(householdId, taskId, taskData) {
  const taskRef = doc(
    db,
    "households",
    householdId,
    "tasks",
    taskId
  );

  await runTransaction(db, async (transaction) => {
    // First, read the existing task.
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

    // Read the next occurrence before making any transaction writes.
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

    // All reads are complete. Now make the writes.
    transaction.update(taskRef, {
      ...taskData,
      ...(taskData.title !== undefined
        ? { title: taskData.title.trim() }
        : {}),
      ...(isBeingCompleted
        ? { completedAt: serverTimestamp() }
        : {}),
      ...(isBeingReopened
        ? { completedAt: null }
        : {}),
      updatedAt: serverTimestamp(),
    });

    // Create the next recurring occurrence if one doesn't exist.
    if (nextTaskRef && !nextTaskExists) {
      const {
        completedAt,
        createdAt,
        updatedAt,
        ...taskDetails
      } = updatedTask;

      transaction.set(nextTaskRef, {
        ...taskDetails,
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

export async function completeTask(householdId, taskId) {
  await updateTask(householdId, taskId, {
    status: "Completed",
  });
}
