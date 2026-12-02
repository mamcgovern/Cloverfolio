
import { useEffect, useMemo, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  CalendarDays,
  Settings2,
  X,
  Trash2,
  Upload,
  FileSpreadsheet,
} from "lucide-react";

import {
  CALENDAR_COLORS,
  subscribeToCalendars,
  subscribeToCalendarEvents,
  addCalendar,
  updateCalendarEvent,
  addCalendarEvent,
  deleteCalendarEvent,
  setCalendarVisibility,
  getCalendarVisibility,
} from "../../services/firebase/calendar";

import "../../styles/calendar.css";

function getDateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function parseDate(dateKey) {
  const [year, month, day] = dateKey.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function getMonthName(date) {
  return date.toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });
}

function getCalendarDays(date) {
  const year = date.getFullYear();
  const month = date.getMonth();
  const firstDay = new Date(year, month, 1);
  const startOffset = firstDay.getDay();
  const totalDays = new Date(year, month + 1, 0).getDate();
  const days = [];

  for (let i = 0; i < startOffset; i++) {
    days.push(new Date(year, month, 1 - (startOffset - i)));
  }

  for (let day = 1; day <= totalDays; day++) {
    days.push(new Date(year, month, day));
  }

  while (days.length < 42) {
    const nextDay = days.length - startOffset - totalDays + 1;
    days.push(new Date(year, month + 1, nextDay));
  }

  return days;
}

function getDefaultEventForm(date, calendarId = "") {
  const dateKey = getDateKey(date);

  return {
    title: "",
    calendarId,
    startDate: dateKey,
    endDate: dateKey,
    startTime: "09:00",
    endTime: "10:00",
    allDay: false,
    location: "",
    description: "",
    recurrenceFrequency: "none",
    recurrenceInterval: 1,
    recurrenceUnit: "weekly",
    recurrenceEndType: "never",
    recurrenceEndDate: dateKey,
    recurrenceCount: 10,
  };
}

function addDays(dateKey, amount) {
  const date = parseDate(dateKey);
  date.setDate(date.getDate() + amount);
  return getDateKey(date);
}

function addMonths(dateKey, amount) {
  const date = parseDate(dateKey);
  const originalDay = date.getDate();

  date.setDate(1);
  date.setMonth(date.getMonth() + amount);

  const lastDay = new Date(
    date.getFullYear(),
    date.getMonth() + 1,
    0
  ).getDate();

  date.setDate(Math.min(originalDay, lastDay));
  return getDateKey(date);
}

function addYears(dateKey, amount) {
  const date = parseDate(dateKey);
  const originalMonth = date.getMonth();
  const originalDay = date.getDate();

  date.setDate(1);
  date.setFullYear(date.getFullYear() + amount);
  date.setMonth(originalMonth);

  const lastDay = new Date(
    date.getFullYear(),
    date.getMonth() + 1,
    0
  ).getDate();

  date.setDate(Math.min(originalDay, lastDay));
  return getDateKey(date);
}

function getEventDuration(event) {
  const start = parseDate(event.startDate);
  const end = parseDate(event.endDate || event.startDate);

  return Math.max(0, Math.round((end - start) / 86400000));
}

function getNextOccurrenceDate(dateKey, frequency, interval) {
  switch (frequency) {
    case "daily":
      return addDays(dateKey, interval);
    case "weekly":
      return addDays(dateKey, interval * 7);
    case "monthly":
      return addMonths(dateKey, interval);
    case "yearly":
      return addYears(dateKey, interval);
    default:
      return null;
  }
}

function getEventOccurrences(event, rangeStart, rangeEnd) {
  const recurrence = event.recurrence;

  if (!recurrence || !recurrence.frequency) {
    const startDate = event.startDate;
    const endDate = event.endDate || startDate;

    if (endDate < rangeStart || startDate > rangeEnd) {
      return [];
    }

    return [{
      ...event,
      occurrenceStartDate: startDate,
      occurrenceEndDate: endDate,
      occurrenceKey: `${event.id}-${startDate}`,
      seriesEvent: event,
    }];
  }

  const frequency = recurrence.frequency;
  const interval = Math.max(1, Number(recurrence.interval) || 1);
  const endType = recurrence.endType || "never";
  const endDate = recurrence.endDate || "";
  const count = Math.max(1, Number(recurrence.count) || 1);
  const duration = getEventDuration(event);

  const occurrences = [];
  let occurrenceDate = event.startDate;
  let occurrenceNumber = 1;
  let iterations = 0;

  while (occurrenceDate <= rangeEnd && iterations < 10000) {
    iterations += 1;

    if (endType === "date" && endDate && occurrenceDate > endDate) break;
    if (endType === "count" && occurrenceNumber > count) break;

    const occurrenceEndDate = addDays(occurrenceDate, duration);

    if (occurrenceEndDate >= rangeStart) {
      occurrences.push({
        ...event,
        occurrenceStartDate: occurrenceDate,
        occurrenceEndDate,
        occurrenceKey: `${event.id}-${occurrenceDate}`,
        seriesEvent: event,
      });
    }

    const nextDate = getNextOccurrenceDate(
      occurrenceDate,
      frequency,
      interval
    );

    if (!nextDate || nextDate <= occurrenceDate) break;

    occurrenceDate = nextDate;
    occurrenceNumber += 1;
  }

  return occurrences;
}

function getRecurrenceFormValues(recurrence, startDate) {
  if (!recurrence) {
    return {
      recurrenceFrequency: "none",
      recurrenceInterval: 1,
      recurrenceUnit: "weekly",
      recurrenceEndType: "never",
      recurrenceEndDate: startDate,
      recurrenceCount: 10,
    };
  }

  return {
    recurrenceFrequency: recurrence.frequency || "none",
    recurrenceInterval: recurrence.interval || 1,
    recurrenceUnit: recurrence.frequency || "weekly",
    recurrenceEndType: recurrence.endType || "never",
    recurrenceEndDate: recurrence.endDate || startDate,
    recurrenceCount: recurrence.count || 10,
  };
}

// ========================================
// CSV IMPORT HELPERS
// ========================================

function parseCsvText(text) {
  const firstLine = text.split(/\r?\n/)[0] || "";
  const commaCount = (firstLine.match(/,/g) || []).length;
  const semicolonCount = (firstLine.match(/;/g) || []).length;
  const tabCount = (firstLine.match(/\t/g) || []).length;

  const delimiter =
    tabCount > commaCount && tabCount > semicolonCount
      ? "\t"
      : semicolonCount > commaCount
        ? ";"
        : ",";

  const rows = [];
  let row = [];
  let value = "";
  let insideQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const character = text[i];
    const nextCharacter = text[i + 1];

    if (character === '"' && insideQuotes && nextCharacter === '"') {
      value += '"';
      i += 1;
    } else if (character === '"') {
      insideQuotes = !insideQuotes;
    } else if (character === delimiter && !insideQuotes) {
      row.push(value);
      value = "";
    } else if (
      (character === "\n" || character === "\r") &&
      !insideQuotes
    ) {
      if (character === "\r" && nextCharacter === "\n") i += 1;
      row.push(value);

      if (row.some((cell) => cell.trim() !== "")) {
        rows.push(row);
      }

      row = [];
      value = "";
    } else {
      value += character;
    }
  }

  row.push(value);

  if (row.some((cell) => cell.trim() !== "")) {
    rows.push(row);
  }

  if (rows.length < 2) {
    throw new Error("The CSV file does not contain any event rows.");
  }

  const headers = rows[0].map((header) =>
    header.replace(/^\uFEFF/, "").trim()
  );

  return rows.slice(1).map((values, index) => {
    const record = {};

    headers.forEach((header, columnIndex) => {
      record[header] = (values[columnIndex] || "").trim();
    });

    return {
      record,
      rowNumber: index + 2,
    };
  });
}

function normalizeHeader(header) {
  return header.toLowerCase().replace(/[^a-z0-9]/g, "");
}

function getCsvValue(record, aliases) {
  const entries = Object.entries(record);

  for (const alias of aliases) {
    const match = entries.find(
      ([header]) => normalizeHeader(header) === alias
    );

    if (match && match[1] !== "") {
      return match[1];
    }
  }

  return "";
}

function normalizeCsvDate(value) {
  if (!value) return "";

  const trimmed = value.trim();

  const isoMatch = trimmed.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);

  if (isoMatch) {
    const [, year, month, day] = isoMatch;
    return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  }

  const usMatch = trimmed.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);

  if (usMatch) {
    const [, month, day, year] = usMatch;
    return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  }

  const parsed = new Date(trimmed);

  if (Number.isNaN(parsed.getTime())) return "";

  return getDateKey(parsed);
}

function normalizeCsvTime(value) {
  if (!value) return "";

  const trimmed = value.trim();
  const twelveHour = trimmed.match(
    /^(\d{1,2}):(\d{2})(?::\d{2})?\s*(AM|PM)$/i
  );

  if (twelveHour) {
    let hours = Number(twelveHour[1]);
    const minutes = twelveHour[2];
    const period = twelveHour[3].toUpperCase();

    if (hours === 12) hours = 0;
    if (period === "PM") hours += 12;

    return `${String(hours).padStart(2, "0")}:${minutes}`;
  }

  const twentyFourHour = trimmed.match(/^(\d{1,2}):(\d{2})/);

  if (twentyFourHour) {
    return `${String(Number(twentyFourHour[1])).padStart(2, "0")}:${twentyFourHour[2]}`;
  }

  return "";
}

function parseCsvEvents(text) {
  const rows = parseCsvText(text);

  return rows.map(({ record, rowNumber }) => {
    const title = getCsvValue(record, [
      "title",
      "subject",
      "event",
      "eventtitle",
      "summary",
      "name",
    ]);

    const startDate = normalizeCsvDate(
      getCsvValue(record, [
        "startdate",
        "start",
        "date",
        "eventdate",
        "begins",
      ])
    );

    const endDate =
      normalizeCsvDate(
        getCsvValue(record, [
          "enddate",
          "end",
          "eventenddate",
          "ends",
        ])
      ) || startDate;

    const startTime = normalizeCsvTime(
      getCsvValue(record, ["starttime", "time", "begintime"])
    );

    const endTime = normalizeCsvTime(
      getCsvValue(record, ["endtime", "finishtime"])
    );

    const allDayValue = getCsvValue(record, [
      "allday",
      "alldayevent",
      "isall day",
    ]).toLowerCase();

    const allDay = [
      "true",
      "yes",
      "1",
      "all day",
    ].includes(allDayValue);

    const location = getCsvValue(record, [
      "location",
      "place",
      "venue",
    ]);

    const description = getCsvValue(record, [
      "description",
      "details",
      "notes",
      "body",
    ]);

    let error = "";

    if (!title) {
      error = "Missing event title";
    } else if (!startDate) {
      error = "Missing or invalid start date";
    } else if (endDate < startDate) {
      error = "End date is before start date";
    } else if (
      !allDay &&
      startDate === endDate &&
      startTime &&
      endTime &&
      endTime <= startTime
    ) {
      error = "End time must be later than start time";
    }

    return {
      rowNumber,
      title,
      startDate,
      endDate,
      startTime: allDay ? "" : startTime,
      endTime: allDay ? "" : endTime,
      allDay,
      location,
      description,
      error,
    };
  });
}

function Calendar({ householdId, userId }) {
  const [calendars, setCalendars] = useState([]);
  const [events, setEvents] = useState([]);
  const [visibility, setVisibility] = useState({});
  const [calendarLoading, setCalendarLoading] = useState(true);
  const [eventsLoading, setEventsLoading] = useState(true);
  const [currentDate, setCurrentDate] = useState(() => new Date());

  const [showCalendarForm, setShowCalendarForm] = useState(false);
  const [calendarName, setCalendarName] = useState("");
  const [calendarColor, setCalendarColor] = useState(
    CALENDAR_COLORS[0].value
  );
  const [savingCalendar, setSavingCalendar] = useState(false);
  const [calendarError, setCalendarError] = useState("");

  const [showEventForm, setShowEventForm] = useState(false);
  const [editingEvent, setEditingEvent] = useState(null);
  const [eventForm, setEventForm] = useState(() =>
    getDefaultEventForm(new Date())
  );
  const [savingEvent, setSavingEvent] = useState(false);
  const [eventError, setEventError] = useState("");

  const [showImportModal, setShowImportModal] = useState(false);
  const [importFileName, setImportFileName] = useState("");
  const [importRows, setImportRows] = useState([]);
  const [importCalendarId, setImportCalendarId] = useState("");
  const [importError, setImportError] = useState("");
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState("");

  useEffect(() => {
    if (!householdId) return;

    return subscribeToCalendars(householdId, (updatedCalendars) => {
      setCalendars(updatedCalendars);
      setCalendarLoading(false);
    });
  }, [householdId]);

  useEffect(() => {
    if (!householdId) return;

    return subscribeToCalendarEvents(householdId, (updatedEvents) => {
      setEvents(updatedEvents);
      setEventsLoading(false);
    });
  }, [householdId]);

  useEffect(() => {
    if (!userId) return;

    let cancelled = false;

    async function loadVisibility() {
      try {
        const savedVisibility = await getCalendarVisibility(userId);

        if (!cancelled) {
          setVisibility(savedVisibility);
        }
      } catch (error) {
        console.error("Could not load calendar visibility:", error);
      }
    }

    loadVisibility();

    return () => {
      cancelled = true;
    };
  }, [userId]);

  const visibleCalendars = useMemo(
    () =>
      calendars.filter(
        (calendar) => visibility[calendar.id] !== false
      ),
    [calendars, visibility]
  );

  useEffect(() => {
    if (!eventForm.calendarId && visibleCalendars.length > 0) {
      setEventForm((previous) => ({
        ...previous,
        calendarId: visibleCalendars[0].id,
      }));
    }
  }, [visibleCalendars, eventForm.calendarId]);

  useEffect(() => {
    if (!importCalendarId && visibleCalendars.length > 0) {
      setImportCalendarId(visibleCalendars[0].id);
    }
  }, [visibleCalendars, importCalendarId]);

  const visibleCalendarIds = useMemo(
    () => new Set(visibleCalendars.map((calendar) => calendar.id)),
    [visibleCalendars]
  );

  const monthDays = useMemo(
    () => getCalendarDays(currentDate),
    [currentDate]
  );

  const today = getDateKey(new Date());

  const displayedEvents = useMemo(
    () => events.filter((event) => visibleCalendarIds.has(event.calendarId)),
    [events, visibleCalendarIds]
  );

  const displayedOccurrences = useMemo(() => {
    if (monthDays.length === 0) return [];

    const rangeStart = getDateKey(monthDays[0]);
    const rangeEnd = getDateKey(monthDays[monthDays.length - 1]);

    return displayedEvents.flatMap((event) =>
      getEventOccurrences(event, rangeStart, rangeEnd)
    );
  }, [displayedEvents, monthDays]);

  const validImportRows = importRows.filter((row) => !row.error);
  const invalidImportRows = importRows.filter((row) => row.error);

  function changeMonth(amount) {
    setCurrentDate(
      (previousDate) =>
        new Date(
          previousDate.getFullYear(),
          previousDate.getMonth() + amount,
          1
        )
    );
  }

  function goToToday() {
    setCurrentDate(new Date());
  }

  async function handleVisibilityChange(calendarId, checked) {
    const previousValue = visibility[calendarId] !== false;

    setVisibility((previous) => ({
      ...previous,
      [calendarId]: checked,
    }));

    try {
      await setCalendarVisibility(userId, calendarId, checked);
    } catch (error) {
      console.error("Could not update calendar visibility:", error);

      setVisibility((previous) => ({
        ...previous,
        [calendarId]: previousValue,
      }));
    }
  }

  async function handleAddCalendar(event) {
    event.preventDefault();

    if (!calendarName.trim()) {
      setCalendarError("Please enter a calendar name.");
      return;
    }

    setSavingCalendar(true);
    setCalendarError("");

    try {
      await addCalendar(householdId, {
        name: calendarName,
        color: calendarColor,
      });

      setCalendarName("");
      setCalendarColor(CALENDAR_COLORS[0].value);
      setShowCalendarForm(false);
    } catch (error) {
      setCalendarError(error.message || "Could not create calendar.");
    } finally {
      setSavingCalendar(false);
    }
  }

  function openNewEvent(date = new Date()) {
    setEditingEvent(null);
    setEventError("");
    setEventForm(
      getDefaultEventForm(date, visibleCalendars[0]?.id || "")
    );
    setShowEventForm(true);
  }

  function openEditEvent(event) {
    const originalEvent = event.seriesEvent || event;

    setEditingEvent(originalEvent);
    setEventError("");

    const recurrenceValues = getRecurrenceFormValues(
      originalEvent.recurrence,
      originalEvent.startDate || today
    );

    setEventForm({
      title: originalEvent.title || "",
      calendarId: originalEvent.calendarId || calendars[0]?.id || "",
      startDate: originalEvent.startDate || today,
      endDate: originalEvent.endDate || originalEvent.startDate || today,
      startTime: originalEvent.startTime || "09:00",
      endTime: originalEvent.endTime || "10:00",
      allDay: Boolean(originalEvent.allDay),
      location: originalEvent.location || "",
      description: originalEvent.description || "",
      ...recurrenceValues,
    });

    setShowEventForm(true);
  }

  function closeEventForm() {
    if (savingEvent) return;

    setShowEventForm(false);
    setEditingEvent(null);
    setEventError("");
  }

  function updateEventField(field, value) {
    setEventForm((previous) => ({
      ...previous,
      [field]: value,
      ...(field === "startDate" && previous.endDate < value
        ? {
            endDate: value,
            recurrenceEndDate:
              previous.recurrenceEndDate < value
                ? value
                : previous.recurrenceEndDate,
          }
        : {}),
    }));
  }

  function buildRecurrenceData() {
    if (eventForm.recurrenceFrequency === "none") return null;

    let frequency = eventForm.recurrenceFrequency;
    let interval = 1;

    if (frequency === "biweekly") {
      frequency = "weekly";
      interval = 2;
    } else if (frequency === "custom") {
      frequency = eventForm.recurrenceUnit;
      interval = Math.max(
        1,
        Number(eventForm.recurrenceInterval) || 1
      );
    }

    const recurrence = {
      frequency,
      interval,
      endType: eventForm.recurrenceEndType,
    };

    if (recurrence.endType === "date") {
      recurrence.endDate = eventForm.recurrenceEndDate;
    }

    if (recurrence.endType === "count") {
      recurrence.count = Math.max(
        1,
        Number(eventForm.recurrenceCount) || 1
      );
    }

    return recurrence;
  }

  async function handleSaveEvent(event) {
    event.preventDefault();

    if (!eventForm.title.trim()) {
      setEventError("Please enter an event title.");
      return;
    }

    if (!eventForm.calendarId) {
      setEventError("Please choose a calendar.");
      return;
    }

    if (!eventForm.startDate || !eventForm.endDate) {
      setEventError("Please choose an event date.");
      return;
    }

    if (eventForm.endDate < eventForm.startDate) {
      setEventError("The end date cannot be before the start date.");
      return;
    }

    if (
      !eventForm.allDay &&
      eventForm.startDate === eventForm.endDate &&
      eventForm.endTime <= eventForm.startTime
    ) {
      setEventError("The end time must be later than the start time.");
      return;
    }

    if (
      eventForm.recurrenceFrequency !== "none" &&
      eventForm.recurrenceEndType === "date" &&
      eventForm.recurrenceEndDate < eventForm.startDate
    ) {
      setEventError("The recurrence end date cannot be before the event starts.");
      return;
    }

    if (
      eventForm.recurrenceFrequency !== "none" &&
      eventForm.recurrenceEndType === "count" &&
      Number(eventForm.recurrenceCount) < 1
    ) {
      setEventError("Please enter at least one occurrence.");
      return;
    }

    setSavingEvent(true);
    setEventError("");

    const eventData = {
      title: eventForm.title.trim(),
      calendarId: eventForm.calendarId,
      startDate: eventForm.startDate,
      endDate: eventForm.endDate,
      startTime: eventForm.allDay ? "" : eventForm.startTime,
      endTime: eventForm.allDay ? "" : eventForm.endTime,
      allDay: eventForm.allDay,
      location: eventForm.location.trim(),
      description: eventForm.description.trim(),
      recurrence: buildRecurrenceData(),
    };

    try {
      if (editingEvent) {
        await updateCalendarEvent(
          householdId,
          editingEvent.id,
          eventData
        );
      } else {
        await addCalendarEvent(householdId, eventData);
      }

      setShowEventForm(false);
      setEditingEvent(null);
    } catch (error) {
      setEventError(error.message || "Could not save this event.");
    } finally {
      setSavingEvent(false);
    }
  }

  async function handleDeleteEvent() {
    if (!editingEvent) return;

    const confirmed = window.confirm(
      editingEvent.recurrence
        ? `Delete "${editingEvent.title}" and all its recurring occurrences?`
        : `Delete "${editingEvent.title}"? This cannot be undone.`
    );

    if (!confirmed) return;

    setSavingEvent(true);
    setEventError("");

    try {
      await deleteCalendarEvent(householdId, editingEvent.id);
      setShowEventForm(false);
      setEditingEvent(null);
    } catch (error) {
      setEventError(error.message || "Could not delete this event.");
    } finally {
      setSavingEvent(false);
    }
  }

  function openImportModal() {
    setImportRows([]);
    setImportFileName("");
    setImportError("");
    setImportResult("");
    setImportCalendarId(visibleCalendars[0]?.id || calendars[0]?.id || "");
    setShowImportModal(true);
  }

  function closeImportModal() {
    if (importing) return;

    setShowImportModal(false);
    setImportRows([]);
    setImportFileName("");
    setImportError("");
    setImportResult("");
  }

  async function handleCsvFileChange(event) {
    const file = event.target.files?.[0];

    if (!file) return;

    setImportError("");
    setImportResult("");
    setImportRows([]);
    setImportFileName(file.name);

    if (!file.name.toLowerCase().endsWith(".csv")) {
      setImportError("Please choose a CSV file.");
      event.target.value = "";
      return;
    }

    try {
      const text = await file.text();
      const parsedRows = parseCsvEvents(text);

      if (parsedRows.length === 0) {
        throw new Error("No event rows were found in this file.");
      }

      setImportRows(parsedRows);
    } catch (error) {
      setImportError(error.message || "Could not read this CSV file.");
    }

    event.target.value = "";
  }

  async function handleImportEvents() {
    if (!importCalendarId) {
      setImportError("Please choose a calendar for these events.");
      return;
    }

    if (validImportRows.length === 0) {
      setImportError("There are no valid events to import.");
      return;
    }

    setImporting(true);
    setImportError("");
    setImportResult("");

    let importedCount = 0;
    let failedCount = 0;

    for (const row of validImportRows) {
      try {
        await addCalendarEvent(householdId, {
          title: row.title,
          calendarId: importCalendarId,
          startDate: row.startDate,
          endDate: row.endDate,
          startTime: row.startTime,
          endTime: row.endTime,
          allDay: row.allDay,
          location: row.location,
          description: row.description,
          recurrence: null,
        });

        importedCount += 1;
      } catch (error) {
        console.error("Could not import calendar event:", error);
        failedCount += 1;
      }
    }

    setImporting(false);

    if (failedCount === 0) {
      setImportResult(
        `Successfully imported ${importedCount} event${importedCount === 1 ? "" : "s"}.`
      );
      setImportRows([]);
    } else {
      setImportResult(
        `Imported ${importedCount} event${importedCount === 1 ? "" : "s"}. ${failedCount} could not be imported.`
      );
    }
  }

  function getEventsForDay(date) {
    const dateKey = getDateKey(date);

    return displayedOccurrences
      .filter((event) =>
        event.occurrenceStartDate <= dateKey &&
        event.occurrenceEndDate >= dateKey
      )
      .sort((a, b) => {
        if (a.allDay && !b.allDay) return -1;
        if (!a.allDay && b.allDay) return 1;
        return (a.startTime || "").localeCompare(b.startTime || "");
      });
  }

  const weekdayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  return (
    <div className="calendar-page">
      <div className="calendar-layout">
        <aside className="calendar-sidebar">
          <button
            className="calendar-create-event"
            onClick={() => openNewEvent()}
            disabled={calendars.length === 0}
          >
            <Plus size={17} />
            New event
          </button>

          <button
            className="calendar-add-calendar-link"
            onClick={() => setShowCalendarForm(true)}
          >
            <Plus size={15} />
            New calendar
          </button>

          <button
            className="calendar-add-calendar-link"
            onClick={openImportModal}
            disabled={calendars.length === 0}
          >
            <Upload size={15} />
            Import CSV
          </button>

          <div className="calendar-sidebar-heading">
            <h3>My calendars</h3>
            <Settings2 size={16} />
          </div>

          {calendarLoading ? (
            <p className="calendar-sidebar-message">
              Loading calendars...
            </p>
          ) : calendars.length === 0 ? (
            <p className="calendar-sidebar-message">
              Create your first calendar to get started.
            </p>
          ) : (
            <div className="calendar-list">
              {calendars.map((calendar) => {
                const isVisible = visibility[calendar.id] !== false;

                return (
                  <label className="calendar-list-item" key={calendar.id}>
                    <input
                      type="checkbox"
                      checked={isVisible}
                      onChange={(event) =>
                        handleVisibilityChange(
                          calendar.id,
                          event.target.checked
                        )
                      }
                    />

                    <span
                      className="calendar-color-dot"
                      style={{ backgroundColor: calendar.color }}
                    />

                    <span>{calendar.name}</span>
                  </label>
                );
              })}
            </div>
          )}
        </aside>

        <main className="calendar-main">
          <header className="calendar-toolbar">
            <div className="calendar-toolbar-title">
              <CalendarDays size={23} />
              <h1>Calendar</h1>
            </div>

            <div className="calendar-toolbar-controls">
              <button
                className="calendar-today-button"
                onClick={goToToday}
              >
                Today
              </button>

              <div className="calendar-month-navigation">
                <button
                  onClick={() => changeMonth(-1)}
                  aria-label="Previous month"
                >
                  <ChevronLeft size={19} />
                </button>

                <button
                  onClick={() => changeMonth(1)}
                  aria-label="Next month"
                >
                  <ChevronRight size={19} />
                </button>
              </div>

              <h2>{getMonthName(currentDate)}</h2>
            </div>
          </header>

          <div className="calendar-month-view">
            <div className="calendar-weekdays">
              {weekdayNames.map((day) => (
                <div key={day}>{day}</div>
              ))}
            </div>

            <div className="calendar-month-grid">
              {monthDays.map((date) => {
                const dateKey = getDateKey(date);
                const isCurrentMonth =
                  date.getMonth() === currentDate.getMonth();
                const isToday = dateKey === today;
                const dayEvents = getEventsForDay(date);

                return (
                  <div
                    className={[
                      "calendar-day-cell",
                      !isCurrentMonth ? "outside-month" : "",
                      isToday ? "is-today" : "",
                    ].filter(Boolean).join(" ")}
                    key={dateKey}
                    onClick={() => openNewEvent(date)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        openNewEvent(date);
                      }
                    }}
                  >
                    <span className="calendar-day-number">
                      {date.getDate()}
                    </span>

                    <div className="calendar-day-events">
                      {dayEvents.slice(0, 3).map((calendarEvent) => {
                        const calendar = calendars.find(
                          (item) => item.id === calendarEvent.calendarId
                        );

                        return (
                          <button
                            className="calendar-event"
                            key={calendarEvent.occurrenceKey}
                            style={{
                              backgroundColor: calendar?.color || "#879B7A",
                            }}
                            title={
                              calendarEvent.recurrence
                                ? `${calendarEvent.title} (recurring)`
                                : calendarEvent.title
                            }
                            onClick={(event) => {
                              event.stopPropagation();
                              openEditEvent(calendarEvent);
                            }}
                          >
                            {calendarEvent.allDay
                              ? calendarEvent.title
                              : `${calendarEvent.startTime || ""} ${calendarEvent.title}`}
                          </button>
                        );
                      })}

                      {dayEvents.length > 3 && (
                        <span className="calendar-more-events">
                          +{dayEvents.length - 3} more
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {eventsLoading && (
            <p className="calendar-loading-message">
              Loading events...
            </p>
          )}
        </main>
      </div>

      {showCalendarForm && (
        <div
          className="calendar-modal-backdrop"
          onClick={() => setShowCalendarForm(false)}
        >
          <div
            className="calendar-modal"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="calendar-modal-heading">
              <h2>Create a calendar</h2>
              <button
                type="button"
                onClick={() => setShowCalendarForm(false)}
                aria-label="Close"
              >
                <X size={19} />
              </button>
            </div>

            <form onSubmit={handleAddCalendar}>
              <label className="calendar-form-field">
                Calendar name
                <input
                  type="text"
                  value={calendarName}
                  onChange={(event) => setCalendarName(event.target.value)}
                  placeholder="e.g. Personal, Work, Wedding"
                  autoFocus
                />
              </label>

              <div className="calendar-form-field">
                <span>Calendar color</span>
                <div className="calendar-color-options">
                  {CALENDAR_COLORS.map((color) => (
                    <button
                      type="button"
                      key={color.value}
                      className={[
                        "calendar-color-option",
                        calendarColor === color.value ? "selected" : "",
                      ].filter(Boolean).join(" ")}
                      style={{ backgroundColor: color.value }}
                      onClick={() => setCalendarColor(color.value)}
                      aria-label={color.name}
                      title={color.name}
                    />
                  ))}
                </div>
              </div>

              {calendarError && (
                <p className="calendar-form-error">{calendarError}</p>
              )}

              <div className="calendar-modal-actions">
                <button
                  type="button"
                  className="calendar-cancel-button"
                  onClick={() => setShowCalendarForm(false)}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="calendar-save-button"
                  disabled={savingCalendar}
                >
                  {savingCalendar ? "Creating..." : "Create calendar"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showImportModal && (
        <div
          className="calendar-modal-backdrop"
          onClick={closeImportModal}
        >
          <div
            className="calendar-modal calendar-import-modal"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="calendar-modal-heading">
              <h2>Import calendar events</h2>
              <button
                type="button"
                onClick={closeImportModal}
                aria-label="Close"
              >
                <X size={19} />
              </button>
            </div>

            <div className="calendar-import-content">
              <div className="calendar-import-upload">
                <FileSpreadsheet size={28} />
                <div>
                  <strong>Choose a CSV file</strong>
                  <p>Upload a spreadsheet containing your calendar events.</p>
                </div>
                <label className="calendar-save-button calendar-import-browse">
                  Browse files
                  <input
                    type="file"
                    accept=".csv,text/csv"
                    onChange={handleCsvFileChange}
                    hidden
                  />
                </label>
              </div>

              {importFileName && (
                <p className="calendar-import-filename">
                  Selected file: <strong>{importFileName}</strong>
                </p>
              )}

              {importRows.length > 0 && (
                <>
                  <label className="calendar-form-field">
                    Add events to
                    <select
                      value={importCalendarId}
                      onChange={(event) =>
                        setImportCalendarId(event.target.value)
                      }
                    >
                      {calendars.map((calendar) => (
                        <option key={calendar.id} value={calendar.id}>
                          {calendar.name}
                        </option>
                      ))}
                    </select>
                  </label>

                  <div className="calendar-import-summary">
                    <span>{validImportRows.length} ready to import</span>
                    {invalidImportRows.length > 0 && (
                      <span className="calendar-import-invalid-count">
                        {invalidImportRows.length} need attention
                      </span>
                    )}
                  </div>

                  <div className="calendar-import-preview">
                    <table>
                      <thead>
                        <tr>
                          <th>Event</th>
                          <th>Date</th>
                          <th>Time</th>
                          <th>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {importRows.slice(0, 12).map((row) => (
                          <tr key={row.rowNumber}>
                            <td>{row.title || "Untitled"}</td>
                            <td>{row.startDate || "—"}</td>
                            <td>
                              {row.allDay
                                ? "All day"
                                : row.startTime || "—"}
                            </td>
                            <td>
                              {row.error ? (
                                <span title={row.error}>Invalid</span>
                              ) : (
                                "Ready"
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>

                    {importRows.length > 12 && (
                      <p>
                        Showing the first 12 of {importRows.length} events.
                      </p>
                    )}
                  </div>

                  {invalidImportRows.length > 0 && (
                    <div className="calendar-import-errors">
                      {invalidImportRows.slice(0, 5).map((row) => (
                        <p key={row.rowNumber}>
                          Row {row.rowNumber}: {row.error}
                        </p>
                      ))}
                      {invalidImportRows.length > 5 && (
                        <p>
                          And {invalidImportRows.length - 5} more invalid rows.
                        </p>
                      )}
                    </div>
                  )}
                </>
              )}

              {importError && (
                <p className="calendar-form-error">{importError}</p>
              )}

              {importResult && (
                <p className="calendar-import-result">{importResult}</p>
              )}

              <div className="calendar-modal-actions">
                <button
                  type="button"
                  className="calendar-cancel-button"
                  onClick={closeImportModal}
                  disabled={importing}
                >
                  {importResult ? "Close" : "Cancel"}
                </button>

                <button
                  type="button"
                  className="calendar-save-button"
                  onClick={handleImportEvents}
                  disabled={
                    importing ||
                    validImportRows.length === 0 ||
                    !importCalendarId
                  }
                >
                  {importing
                    ? "Importing..."
                    : `Import ${validImportRows.length} events`}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showEventForm && (
        <div
          className="calendar-modal-backdrop"
          onClick={closeEventForm}
        >
          <div
            className="calendar-modal calendar-event-modal"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="calendar-modal-heading">
              <h2>{editingEvent ? "Edit event" : "New event"}</h2>
              <button
                type="button"
                onClick={closeEventForm}
                aria-label="Close"
              >
                <X size={19} />
              </button>
            </div>

            <form onSubmit={handleSaveEvent}>
              <label className="calendar-form-field">
                Event title
                <input
                  type="text"
                  value={eventForm.title}
                  onChange={(event) =>
                    updateEventField("title", event.target.value)
                  }
                  placeholder="What are we doing?"
                  autoFocus
                />
              </label>

              <label className="calendar-form-field">
                Calendar
                <select
                  value={eventForm.calendarId}
                  onChange={(event) =>
                    updateEventField("calendarId", event.target.value)
                  }
                >
                  {calendars.map((calendar) => (
                    <option key={calendar.id} value={calendar.id}>
                      {calendar.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="calendar-all-day-option">
                <input
                  type="checkbox"
                  checked={eventForm.allDay}
                  onChange={(event) =>
                    updateEventField("allDay", event.target.checked)
                  }
                />
                All day
              </label>

              <div className="calendar-form-row">
                <label className="calendar-form-field">
                  Starts
                  <input
                    type="date"
                    value={eventForm.startDate}
                    onChange={(event) =>
                      updateEventField("startDate", event.target.value)
                    }
                    required
                  />
                </label>

                <label className="calendar-form-field">
                  Ends
                  <input
                    type="date"
                    value={eventForm.endDate}
                    min={eventForm.startDate}
                    onChange={(event) =>
                      updateEventField("endDate", event.target.value)
                    }
                    required
                  />
                </label>
              </div>

              {!eventForm.allDay && (
                <div className="calendar-form-row">
                  <label className="calendar-form-field">
                    Start time
                    <input
                      type="time"
                      value={eventForm.startTime}
                      onChange={(event) =>
                        updateEventField("startTime", event.target.value)
                      }
                      required
                    />
                  </label>

                  <label className="calendar-form-field">
                    End time
                    <input
                      type="time"
                      value={eventForm.endTime}
                      onChange={(event) =>
                        updateEventField("endTime", event.target.value)
                      }
                      required
                    />
                  </label>
                </div>
              )}

              <div className="calendar-form-field">
                <span>Repeat</span>
                <select
                  value={eventForm.recurrenceFrequency}
                  onChange={(event) =>
                    updateEventField("recurrenceFrequency", event.target.value)
                  }
                >
                  <option value="none">Does not repeat</option>
                  <option value="daily">Daily</option>
                  <option value="weekly">Weekly</option>
                  <option value="biweekly">Every 2 weeks</option>
                  <option value="monthly">Monthly</option>
                  <option value="yearly">Yearly</option>
                  <option value="custom">Custom...</option>
                </select>
              </div>

              {eventForm.recurrenceFrequency === "custom" && (
                <div className="calendar-form-row">
                  <label className="calendar-form-field">
                    Repeat every
                    <input
                      type="number"
                      min="1"
                      max="365"
                      value={eventForm.recurrenceInterval}
                      onChange={(event) =>
                        updateEventField("recurrenceInterval", event.target.value)
                      }
                    />
                  </label>

                  <label className="calendar-form-field">
                    Frequency
                    <select
                      value={eventForm.recurrenceUnit}
                      onChange={(event) =>
                        updateEventField("recurrenceUnit", event.target.value)
                      }
                    >
                      <option value="daily">Days</option>
                      <option value="weekly">Weeks</option>
                      <option value="monthly">Months</option>
                      <option value="yearly">Years</option>
                    </select>
                  </label>
                </div>
              )}

              {eventForm.recurrenceFrequency !== "none" && (
                <>
                  <div className="calendar-form-field">
                    <span>Ends</span>
                    <select
                      value={eventForm.recurrenceEndType}
                      onChange={(event) =>
                        updateEventField("recurrenceEndType", event.target.value)
                      }
                    >
                      <option value="never">Never</option>
                      <option value="date">On a date</option>
                      <option value="count">After a number of occurrences</option>
                    </select>
                  </div>

                  {eventForm.recurrenceEndType === "date" && (
                    <label className="calendar-form-field">
                      Repeat until
                      <input
                        type="date"
                        min={eventForm.startDate}
                        value={eventForm.recurrenceEndDate}
                        onChange={(event) =>
                          updateEventField("recurrenceEndDate", event.target.value)
                        }
                      />
                    </label>
                  )}

                  {eventForm.recurrenceEndType === "count" && (
                    <label className="calendar-form-field">
                      Number of occurrences
                      <input
                        type="number"
                        min="1"
                        max="1000"
                        value={eventForm.recurrenceCount}
                        onChange={(event) =>
                          updateEventField("recurrenceCount", event.target.value)
                        }
                      />
                    </label>
                  )}

                  <p className="calendar-recurrence-note">
                    Changes to this event will apply to the entire recurring series.
                  </p>
                </>
              )}

              <label className="calendar-form-field">
                Location
                <input
                  type="text"
                  value={eventForm.location}
                  onChange={(event) =>
                    updateEventField("location", event.target.value)
                  }
                  placeholder="Add a location"
                />
              </label>

              <label className="calendar-form-field">
                Description
                <textarea
                  value={eventForm.description}
                  onChange={(event) =>
                    updateEventField("description", event.target.value)
                  }
                  placeholder="Add any extra details..."
                  rows={3}
                />
              </label>

              {eventError && (
                <p className="calendar-form-error">{eventError}</p>
              )}

              <div className="calendar-modal-actions calendar-event-actions">
                {editingEvent && (
                  <button
                    type="button"
                    className="calendar-delete-button"
                    onClick={handleDeleteEvent}
                    disabled={savingEvent}
                  >
                    <Trash2 size={15} />
                    Delete
                  </button>
                )}

                <button
                  type="button"
                  className="calendar-cancel-button"
                  onClick={closeEventForm}
                  disabled={savingEvent}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="calendar-save-button"
                  disabled={savingEvent || calendars.length === 0}
                >
                  {savingEvent
                    ? "Saving..."
                    : editingEvent
                      ? "Save changes"
                      : "Create event"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default Calendar;
