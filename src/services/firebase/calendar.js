
import {
    collection,
    deleteDoc,
    doc,
    onSnapshot,
    serverTimestamp,
    setDoc,
    updateDoc,
} from "firebase/firestore";

import { db } from "./firebase";

export const CALENDAR_CATEGORIES = [
    "Household",
    "Appointment",
    "Birthday",
    "Holiday",
    "Wedding",
    "Work",
    "Personal",
    "Other",
];

function getEventsCollection(householdId) {
    return collection(db, "households", householdId, "events");
}

function validateEvent(eventData) {
    if (!eventData.title?.trim()) {
        throw new Error("Please enter an event name.");
    }

    if (!eventData.date) {
        throw new Error("Please select a date for this event.");
    }

    if (
        !eventData.allDay &&
        eventData.startTime &&
        eventData.endTime &&
        eventData.endTime < eventData.startTime
    ) {
        throw new Error("The end time must be after the start time.");
    }
}

function sortEvents(events) {
    return events.sort((a, b) => {
        const dateComparison = (a.date || "").localeCompare(b.date || "");

        if (dateComparison !== 0) {
            return dateComparison;
        }

        if (a.allDay && !b.allDay) return -1;
        if (!a.allDay && b.allDay) return 1;

        return (a.startTime || "").localeCompare(b.startTime || "");
    });
}

export function subscribeToEvents(householdId, callback, onError) {
    return onSnapshot(
        getEventsCollection(householdId),
        (snapshot) => {
            const events = snapshot.docs.map((eventDoc) => ({
                id: eventDoc.id,
                ...eventDoc.data(),
            }));

            callback(sortEvents(events));
        },
        (error) => {
            console.error("Could not load calendar events:", error);

            if (onError) {
                onError(error);
            }
        }
    );
}

export async function addEvent(householdId, eventData) {
    validateEvent(eventData);

    const eventRef = doc(getEventsCollection(householdId));

    await setDoc(eventRef, {
        ...eventData,
        title: eventData.title.trim(),
        category: eventData.category || "Other",
        allDay: Boolean(eventData.allDay),
        startTime: eventData.allDay ? "" : eventData.startTime || "",
        endTime: eventData.allDay ? "" : eventData.endTime || "",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
    });

    return eventRef.id;
}

export async function updateEvent(householdId, eventId, eventData) {
    validateEvent(eventData);

    const eventRef = doc(
        db,
        "households",
        householdId,
        "events",
        eventId
    );

    await updateDoc(eventRef, {
        ...eventData,
        title: eventData.title.trim(),
        category: eventData.category || "Other",
        allDay: Boolean(eventData.allDay),
        startTime: eventData.allDay ? "" : eventData.startTime || "",
        endTime: eventData.allDay ? "" : eventData.endTime || "",
        updatedAt: serverTimestamp(),
    });
}

export async function deleteEvent(householdId, eventId) {
    const eventRef = doc(
        db,
        "households",
        householdId,
        "events",
        eventId
    );

    await deleteDoc(eventRef);
}
