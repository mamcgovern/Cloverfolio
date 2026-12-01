
import { useEffect, useMemo, useState } from "react";
import {
    Plus,
    ChevronLeft,
    ChevronRight,
    X,
    CalendarDays,
    Clock3,
    Trash2,
} from "lucide-react";

import {
    CALENDAR_CATEGORIES,
    subscribeToEvents,
    addEvent,
    updateEvent,
    deleteEvent,
} from "../../services/firebase/calendar";

import "./calendar.css";

const emptyForm = {
    title: "",
    description: "",
    date: "",
    startTime: "",
    endTime: "",
    allDay: true,
    category: "Other",
    location: "",
};

const categoryColors = {
    Household: "sage",
    Appointment: "blue",
    Birthday: "pink",
    Holiday: "yellow",
    Wedding: "pink",
    Work: "blue",
    Personal: "lavender",
    Other: "gray",
};

function getLocalDateString(date = new Date()) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
}

function getMonthLabel(date) {
    return date.toLocaleDateString("en-US", {
        month: "long",
        year: "numeric",
    });
}

function formatTime(time) {
    if (!time) return "";

    const [hours, minutes] = time.split(":").map(Number);
    const date = new Date();

    date.setHours(hours, minutes, 0, 0);

    return date.toLocaleTimeString("en-US", {
        hour: "numeric",
        minute: "2-digit",
    });
}

function formatEventTime(event) {
    if (event.allDay) return "All day";

    if (event.startTime && event.endTime) {
        return `${formatTime(event.startTime)} - ${formatTime(event.endTime)}`;
    }

    if (event.startTime) {
        return formatTime(event.startTime);
    }

    return "Time not set";
}

function getCalendarDays(date) {
    const year = date.getFullYear();
    const month = date.getMonth();

    const firstDay = new Date(year, month, 1);
    const startDay = firstDay.getDay();

    const gridStart = new Date(year, month, 1 - startDay);

    return Array.from({ length: 42 }, (_, index) => {
        const day = new Date(gridStart);
        day.setDate(gridStart.getDate() + index);

        return day;
    });
}

export default function Calendar({ householdId }) {
    const [events, setEvents] = useState([]);
    const [currentMonth, setCurrentMonth] = useState(() => {
        const today = new Date();
        return new Date(today.getFullYear(), today.getMonth(), 1);
    });
    const [selectedDate, setSelectedDate] = useState(getLocalDateString());
    const [showForm, setShowForm] = useState(false);
    const [editingEventId, setEditingEventId] = useState(null);
    const [form, setForm] = useState(emptyForm);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (!householdId) return;

        setLoading(true);

        const unsubscribe = subscribeToEvents(
            householdId,
            (newEvents) => {
                setEvents(newEvents);
                setLoading(false);
            },
            () => {
                setError("We couldn't load your calendar. Please try again.");
                setLoading(false);
            }
        );

        return unsubscribe;
    }, [householdId]);

    const calendarDays = useMemo(
        () => getCalendarDays(currentMonth),
        [currentMonth]
    );

    const today = getLocalDateString();

    const selectedDateEvents = events.filter(
        (event) => event.date === selectedDate
    );

    const upcomingEvents = events
        .filter((event) => event.date >= today)
        .slice(0, 5);

    function updateForm(field, value) {
        setForm((current) => ({
            ...current,
            [field]: value,
        }));
    }

    function changeMonth(amount) {
        setCurrentMonth((current) => {
            return new Date(
                current.getFullYear(),
                current.getMonth() + amount,
                1
            );
        });
    }

    function goToToday() {
        const now = new Date();

        setCurrentMonth(new Date(now.getFullYear(), now.getMonth(), 1));
        setSelectedDate(getLocalDateString(now));
    }

    function openAddForm(date = selectedDate) {
        setForm({
            ...emptyForm,
            date,
        });

        setEditingEventId(null);
        setError("");
        setShowForm(true);
    }

    function openEditForm(event) {
        setForm({
            title: event.title || "",
            description: event.description || "",
            date: event.date || selectedDate,
            startTime: event.startTime || "",
            endTime: event.endTime || "",
            allDay: Boolean(event.allDay),
            category: event.category || "Other",
            location: event.location || "",
        });

        setEditingEventId(event.id);
        setError("");
        setShowForm(true);
    }

    function closeForm() {
        setShowForm(false);
        setEditingEventId(null);
        setForm(emptyForm);
        setError("");
    }

    async function handleSubmit(event) {
        event.preventDefault();
        setError("");

        if (!form.title.trim()) {
            setError("Please enter an event name.");
            return;
        }

        if (!form.date) {
            setError("Please choose a date.");
            return;
        }

        setSaving(true);

        const eventData = {
            ...form,
            title: form.title.trim(),
            description: form.description.trim(),
            location: form.location.trim(),
            startTime: form.allDay ? "" : form.startTime,
            endTime: form.allDay ? "" : form.endTime,
        };

        try {
            if (editingEventId) {
                await updateEvent(householdId, editingEventId, eventData);
            } else {
                await addEvent(householdId, eventData);
            }

            setSelectedDate(form.date);
            const [year, month] = form.date.split("-").map(Number);
            setCurrentMonth(new Date(year, month - 1, 1));

            closeForm();
        } catch (err) {
            console.error("Could not save calendar event:", err);
            setError(err.message || "We couldn't save that event. Please try again.");
        } finally {
            setSaving(false);
        }
    }

    async function handleDelete(eventId) {
        const confirmed = window.confirm(
            "Are you sure you want to delete this event?"
        );

        if (!confirmed) return;

        try {
            await deleteEvent(householdId, eventId);
            closeForm();
        } catch (err) {
            console.error("Could not delete calendar event:", err);
            setError("We couldn't delete that event. Please try again.");
        }
    }

    return (
        <div className="calendar-page">
            <div className="calendar-heading">
                <div>
                    <span className="section-eyebrow">OUR SHARED SCHEDULE</span>
                    <h1>Calendar</h1>
                    <p>All the little and big things on our calendar.</p>
                </div>

                <button
                    className="add-calendar-event-button"
                    onClick={() => openAddForm()}
                >
                    <Plus size={17} />
                    Add event
                </button>
            </div>

            <div className="calendar-layout">
                <section className="calendar-main">
                    <div className="calendar-month-toolbar">
                        <div className="calendar-month-navigation">
                            <button onClick={() => changeMonth(-1)} aria-label="Previous month">
                                <ChevronLeft size={20} />
                            </button>

                            <h2>{getMonthLabel(currentMonth)}</h2>

                            <button onClick={() => changeMonth(1)} aria-label="Next month">
                                <ChevronRight size={20} />
                            </button>
                        </div>

                        <button className="calendar-today-button" onClick={goToToday}>
                            Today
                        </button>
                    </div>

                    <div className="calendar-grid">
                        {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map(
                            (day) => (
                                <div className="calendar-weekday" key={day}>
                                    {day}
                                </div>
                            )
                        )}

                        {calendarDays.map((day) => {
                            const dateString = getLocalDateString(day);
                            const isCurrentMonth =
                                day.getMonth() === currentMonth.getMonth();
                            const isToday = dateString === today;
                            const isSelected = dateString === selectedDate;

                            const dayEvents = events.filter(
                                (event) => event.date === dateString
                            );

                            return (
                                <button
                                    key={dateString}
                                    className={[
                                        "calendar-day",
                                        !isCurrentMonth ? "outside-month" : "",
                                        isToday ? "today" : "",
                                        isSelected ? "selected" : "",
                                    ]
                                        .filter(Boolean)
                                        .join(" ")}
                                    onClick={() => setSelectedDate(dateString)}
                                    onDoubleClick={() => openAddForm(dateString)}
                                >
                                    <span className="calendar-day-number">
                                        {day.getDate()}
                                    </span>

                                    <div className="calendar-day-events">
                                        {dayEvents.slice(0, 3).map((event) => (
                                            <span
                                                key={event.id}
                                                className={`calendar-event-dot ${categoryColors[event.category] || "gray"}`}
                                                title={event.title}
                                            >
                                                {event.title}
                                            </span>
                                        ))}

                                        {dayEvents.length > 3 && (
                                            <span className="calendar-more-events">
                                                +{dayEvents.length - 3} more
                                            </span>
                                        )}
                                    </div>
                                </button>
                            );
                        })}
                    </div>

                    <p className="calendar-hint">
                        Select a date to see its events. Double-click a date to add an event.
                    </p>
                </section>

                <aside className="calendar-sidebar">
                    <div className="calendar-selected-date">
                        <div className="calendar-sidebar-heading">
                            <div>
                                <span className="section-eyebrow">SELECTED DAY</span>
                                <h2>
                                    {new Date(`${selectedDate}T12:00:00`).toLocaleDateString(
                                        "en-US",
                                        {
                                            weekday: "long",
                                            month: "long",
                                            day: "numeric",
                                        }
                                    )}
                                </h2>
                            </div>
                            <CalendarDays size={22} />
                        </div>

                        <button
                            className="calendar-add-day-button"
                            onClick={() => openAddForm(selectedDate)}
                        >
                            <Plus size={16} />
                            Add an event
                        </button>

                        <div className="calendar-event-list">
                            {selectedDateEvents.length === 0 ? (
                                <p className="calendar-no-events">
                                    Nothing planned for this day yet.
                                </p>
                            ) : (
                                selectedDateEvents.map((event) => (
                                    <button
                                        key={event.id}
                                        className="calendar-event-item"
                                        onClick={() => openEditForm(event)}
                                    >
                                        <span
                                            className={`calendar-event-color ${categoryColors[event.category] || "gray"}`}
                                        />
                                        <span className="calendar-event-item-content">
                                            <strong>{event.title}</strong>
                                            <span>{formatEventTime(event)}</span>
                                            {event.location && (
                                                <span>{event.location}</span>
                                            )}
                                        </span>
                                    </button>
                                ))
                            )}
                        </div>
                    </div>

                    <div className="calendar-upcoming">
                        <span className="section-eyebrow">COMING UP</span>
                        <h2>Upcoming events</h2>

                        {upcomingEvents.length === 0 ? (
                            <p className="calendar-no-events">
                                No upcoming events yet.
                            </p>
                        ) : (
                            <div className="calendar-upcoming-list">
                                {upcomingEvents.map((event) => (
                                    <button
                                        key={event.id}
                                        className="calendar-upcoming-item"
                                        onClick={() => {
                                            setSelectedDate(event.date);
                                            const [year, month] = event.date
                                                .split("-")
                                                .map(Number);
                                            setCurrentMonth(
                                                new Date(year, month - 1, 1)
                                            );
                                        }}
                                    >
                                        <span className="calendar-upcoming-date">
                                            <strong>
                                                {new Date(
                                                    `${event.date}T12:00:00`
                                                ).getDate()}
                                            </strong>
                                            <span>
                                                {new Date(
                                                    `${event.date}T12:00:00`
                                                ).toLocaleDateString("en-US", {
                                                    month: "short",
                                                })}
                                            </span>
                                        </span>
                                        <span className="calendar-upcoming-info">
                                            <strong>{event.title}</strong>
                                            <span>{event.category}</span>
                                        </span>
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>
                </aside>
            </div>

            {loading && (
                <p className="calendar-loading">Loading your shared calendar...</p>
            )}

            {error && !showForm && (
                <p className="calendar-error">{error}</p>
            )}

            {showForm && (
                <div className="calendar-modal-backdrop">
                    <div className="calendar-modal">
                        <div className="calendar-modal-heading">
                            <div>
                                <span className="section-eyebrow">
                                    {editingEventId ? "UPDATE OUR SCHEDULE" : "ADD TO OUR SCHEDULE"}
                                </span>
                                <h2>{editingEventId ? "Edit event" : "New event"}</h2>
                            </div>

                            <button onClick={closeForm} aria-label="Close form">
                                <X size={20} />
                            </button>
                        </div>

                        <form onSubmit={handleSubmit}>
                            <div className="calendar-form-grid">
                                <label className="full-width">
                                    Event name *
                                    <input
                                        value={form.title}
                                        onChange={(event) =>
                                            updateForm("title", event.target.value)
                                        }
                                        placeholder="What's happening?"
                                        required
                                    />
                                </label>

                                <label>
                                    Date *
                                    <input
                                        type="date"
                                        value={form.date}
                                        onChange={(event) =>
                                            updateForm("date", event.target.value)
                                        }
                                        required
                                    />
                                </label>

                                <label>
                                    Category
                                    <select
                                        value={form.category}
                                        onChange={(event) =>
                                            updateForm("category", event.target.value)
                                        }
                                    >
                                        {CALENDAR_CATEGORIES.map((category) => (
                                            <option key={category}>{category}</option>
                                        ))}
                                    </select>
                                </label>

                                <label className="calendar-all-day-toggle full-width">
                                    <input
                                        type="checkbox"
                                        checked={form.allDay}
                                        onChange={(event) =>
                                            updateForm("allDay", event.target.checked)
                                        }
                                    />
                                    All-day event
                                </label>

                                {!form.allDay && (
                                    <>
                                        <label>
                                            Start time
                                            <input
                                                type="time"
                                                value={form.startTime}
                                                onChange={(event) =>
                                                    updateForm("startTime", event.target.value)
                                                }
                                            />
                                        </label>

                                        <label>
                                            End time
                                            <input
                                                type="time"
                                                value={form.endTime}
                                                onChange={(event) =>
                                                    updateForm("endTime", event.target.value)
                                                }
                                            />
                                        </label>
                                    </>
                                )}

                                <label className="full-width">
                                    Location
                                    <input
                                        value={form.location}
                                        onChange={(event) =>
                                            updateForm("location", event.target.value)
                                        }
                                        placeholder="Where is it?"
                                    />
                                </label>

                                <label className="full-width">
                                    Description
                                    <textarea
                                        value={form.description}
                                        onChange={(event) =>
                                            updateForm("description", event.target.value)
                                        }
                                        placeholder="Any details to remember..."
                                        rows="3"
                                    />
                                </label>
                            </div>

                            {error && <p className="calendar-error">{error}</p>}

                            <div className="calendar-form-actions">
                                {editingEventId && (
                                    <button
                                        type="button"
                                        className="calendar-delete-button"
                                        onClick={() => handleDelete(editingEventId)}
                                    >
                                        <Trash2 size={15} />
                                        Delete
                                    </button>
                                )}

                                <div className="calendar-form-actions-right">
                                    <button
                                        type="button"
                                        className="calendar-cancel-button"
                                        onClick={closeForm}
                                    >
                                        Cancel
                                    </button>

                                    <button
                                        type="submit"
                                        className="add-calendar-event-button"
                                        disabled={saving}
                                    >
                                        {saving
                                            ? "Saving..."
                                            : editingEventId
                                                ? "Save changes"
                                                : "Add event"}
                                    </button>
                                </div>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
