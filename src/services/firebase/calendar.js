
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore";

import { db } from "./firebase";

export const CALENDAR_COLORS = [
  { name: "Sage", value: "#879B7A" },
  { name: "Forest", value: "#526B50" },
  { name: "Blush", value: "#D69D98" },
  { name: "Terracotta", value: "#C5826C" },
  { name: "Butter", value: "#D5BC70" },
  { name: "Blue", value: "#86A9B8" },
  { name: "Lavender", value: "#A99ABF" },
  { name: "Slate", value: "#7D8796" },
];

function getCalendarsCollection(householdId) {
  return collection(
    db,
    "households",
    householdId,
    "calendars"
  );
}

function getEventsCollection(householdId) {
  return collection(
    db,
    "households",
    householdId,
    "calendarEvents"
  );
}

function validateCalendar(calendarData) {
  if (!calendarData.name?.trim()) {
    throw new Error("Please enter a calendar name.");
  }

  if (!calendarData.color) {
    throw new Error("Please choose a calendar color.");
  }
}

function validateEvent(eventData) {
  if (!eventData.title?.trim()) {
    throw new Error("Please enter an event name.");
  }

  if (!eventData.calendarId) {
    throw new Error("Please choose a calendar.");
  }

  if (!eventData.startDate) {
    throw new Error("Please choose a start date.");
  }

  const endDate = eventData.endDate || eventData.startDate;

  if (endDate < eventData.startDate) {
    throw new Error("The end date cannot be before the start date.");
  }

  if (
    !eventData.allDay &&
    eventData.startTime &&
    eventData.endTime &&
    endDate === eventData.startDate &&
    eventData.endTime < eventData.startTime
  ) {
    throw new Error("The end time cannot be before the start time.");
  }

  if (eventData.recurrence) {
    const { frequency, interval, endType, endDate: recurrenceEndDate, count } =
      eventData.recurrence;

    const validFrequencies = [
      "daily",
      "weekly",
      "monthly",
      "yearly",
    ];

    if (!validFrequencies.includes(frequency)) {
      throw new Error("Please choose a valid recurrence frequency.");
    }

    if (
      !Number.isInteger(Number(interval)) ||
      Number(interval) < 1
    ) {
      throw new Error("The recurrence interval must be at least 1.");
    }

    if (!["never", "date", "count"].includes(endType)) {
      throw new Error("Please choose a valid recurrence end option.");
    }

    if (
      endType === "date" &&
      (!recurrenceEndDate || recurrenceEndDate < eventData.startDate)
    ) {
      throw new Error(
        "The recurrence end date cannot be before the event starts."
      );
    }

    if (
      endType === "count" &&
      (!Number.isInteger(Number(count)) || Number(count) < 1)
    ) {
      throw new Error("The recurrence count must be at least 1.");
    }
  }
}

function getEventData(eventData) {
  return {
    title: eventData.title.trim(),
    calendarId: eventData.calendarId,
    startDate: eventData.startDate,
    endDate: eventData.endDate || eventData.startDate,
    startTime: eventData.allDay
      ? ""
      : eventData.startTime || "",
    endTime: eventData.allDay
      ? ""
      : eventData.endTime || "",
    allDay: Boolean(eventData.allDay),
    description: eventData.description?.trim() || "",
    location: eventData.location?.trim() || "",
    recurrence: eventData.recurrence
      ? {
          frequency: eventData.recurrence.frequency,
          interval: Number(eventData.recurrence.interval) || 1,
          endType: eventData.recurrence.endType || "never",
          ...(eventData.recurrence.endType === "date"
            ? { endDate: eventData.recurrence.endDate }
            : {}),
          ...(eventData.recurrence.endType === "count"
            ? { count: Number(eventData.recurrence.count) || 1 }
            : {}),
        }
      : null,
  };
}

// ========================================
// CALENDARS
// ========================================

export function subscribeToCalendars(householdId, callback) {
  return onSnapshot(
    getCalendarsCollection(householdId),
    (snapshot) => {
      const calendars = snapshot.docs.map((calendarDoc) => ({
        id: calendarDoc.id,
        ...calendarDoc.data(),
      }));

      calendars.sort((a, b) =>
        a.name.localeCompare(b.name)
      );

      callback(calendars);
    }
  );
}

export async function addCalendar(householdId, calendarData) {
  validateCalendar(calendarData);

  const calendarRef = doc(
    getCalendarsCollection(householdId)
  );

  await setDoc(calendarRef, {
    name: calendarData.name.trim(),
    color: calendarData.color,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  return calendarRef.id;
}

export async function updateCalendar(
  householdId,
  calendarId,
  calendarData
) {
  validateCalendar(calendarData);

  const calendarRef = doc(
    db,
    "households",
    householdId,
    "calendars",
    calendarId
  );

  await updateDoc(calendarRef, {
    name: calendarData.name.trim(),
    color: calendarData.color,
    updatedAt: serverTimestamp(),
  });
}

export async function deleteCalendar(householdId, calendarId) {
  const eventsQuery = query(
    getEventsCollection(householdId),
    where("calendarId", "==", calendarId)
  );

  const eventsSnapshot = await getDocs(eventsQuery);
  const eventDocs = eventsSnapshot.docs;

  for (let i = 0; i < eventDocs.length; i += 450) {
    const batch = writeBatch(db);
    const currentBatch = eventDocs.slice(i, i + 450);

    currentBatch.forEach((eventDoc) => {
      batch.delete(eventDoc.ref);
    });

    await batch.commit();
  }

  const calendarRef = doc(
    db,
    "households",
    householdId,
    "calendars",
    calendarId
  );

  await deleteDoc(calendarRef);
}

// ========================================
// EVENTS
// ========================================

export function subscribeToCalendarEvents(
  householdId,
  callback
) {
  return onSnapshot(
    getEventsCollection(householdId),
    (snapshot) => {
      const events = snapshot.docs.map((eventDoc) => ({
        id: eventDoc.id,
        ...eventDoc.data(),
      }));

      events.sort((a, b) => {
        const dateDifference = (a.startDate || "").localeCompare(
          b.startDate || ""
        );

        if (dateDifference !== 0) {
          return dateDifference;
        }

        return (a.startTime || "").localeCompare(
          b.startTime || ""
        );
      });

      callback(events);
    }
  );
}

export async function addCalendarEvent(
  householdId,
  eventData
) {
  validateEvent(eventData);

  const eventRef = doc(
    getEventsCollection(householdId)
  );

  await setDoc(eventRef, {
    ...getEventData(eventData),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  return eventRef.id;
}

export async function updateCalendarEvent(
  householdId,
  eventId,
  eventData
) {
  validateEvent(eventData);

  const eventRef = doc(
    db,
    "households",
    householdId,
    "calendarEvents",
    eventId
  );

  await updateDoc(eventRef, {
    ...getEventData(eventData),
    updatedAt: serverTimestamp(),
  });
}

export async function deleteCalendarEvent(
  householdId,
  eventId
) {
  const eventRef = doc(
    db,
    "households",
    householdId,
    "calendarEvents",
    eventId
  );

  await deleteDoc(eventRef);
}

// ========================================
// PER-USER CALENDAR VISIBILITY
// ========================================

function getCalendarPreferencesRef(userId) {
  return doc(
    db,
    "users",
    userId,
    "calendarPreferences",
    "settings"
  );
}

export async function getCalendarVisibility(userId) {
  const preferencesRef = getCalendarPreferencesRef(userId);
  const snapshot = await getDoc(preferencesRef);

  if (!snapshot.exists()) {
    return {};
  }

  return snapshot.data().visibility || {};
}

export async function setCalendarVisibility(
  userId,
  calendarId,
  visible
) {
  const preferencesRef = getCalendarPreferencesRef(userId);

  await setDoc(
    preferencesRef,
    {
      visibility: {
        [calendarId]: Boolean(visible),
      },
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );
}
