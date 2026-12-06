import { useEffect, useState } from "react";
import {
  CalendarDays,
  Clock3,
  MapPin,
  ArrowUpRight,
} from "lucide-react";

import {
  subscribeToCalendarEvents,
} from "../../../services/firebase/calendar";

function formatDate(dateString) {
  if (!dateString) return "";

  const date = new Date(`${dateString}T00:00:00`);

  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

function formatTime(timeString) {
  if (!timeString) return "";

  const [hours, minutes] = timeString.split(":");
  const date = new Date();

  date.setHours(Number(hours), Number(minutes), 0, 0);

  return date.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
}

function CalendarWidget({ householdId, onNavigate }) {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const now = new Date();

  const today = [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0"),
  ].join("-");

  const weekday = now.toLocaleDateString("en-US", {
    weekday: "long",
  });

  const month = now.toLocaleDateString("en-US", {
    month: "long",
  });

  const year = now.getFullYear();
  const day = now.getDate();

  useEffect(() => {
    if (!householdId) {
      setLoading(false);
      return;
    }

    const unsubscribe = subscribeToCalendarEvents(
      householdId,
      (updatedEvents) => {
        setEvents(updatedEvents);
        setLoading(false);
        setError(false);
      }
    );

    return unsubscribe;
  }, [householdId]);

  const upcomingEvents = events
    .filter((event) => {
      const endDate = event.endDate || event.startDate;
      return endDate >= today;
    })
    .sort((a, b) => {
      if (a.startDate !== b.startDate) {
        return a.startDate.localeCompare(b.startDate);
      }

      if (a.allDay !== b.allDay) {
        return a.allDay ? -1 : 1;
      }

      return (a.startTime || "").localeCompare(
        b.startTime || ""
      );
    })
    .slice(0, 3);

  return (
    <section className="calendar-widget">
      <div className="calendar-widget-header">
        <div>
          <span>Today</span>
          <div className="calendar-widget-heading">
            <CalendarDays size={16} />
            Your calendar
          </div>
        </div>

        <button
          onClick={() => onNavigate("Calendar")}
          aria-label="Open calendar"
          title="Open calendar"
        >
          <ArrowUpRight size={17} />
        </button>
      </div>

      <div className="calendar-widget-date">
        <div className="calendar-widget-day">
          {day}
        </div>

        <div className="calendar-widget-date-details">
          <strong>{weekday}</strong>
          <span>{month} {year}</span>
        </div>
      </div>

      <div className="calendar-widget-events">
        <div className="calendar-widget-events-heading">
          Upcoming events
        </div>

        {loading ? (
          <div className="calendar-widget-message">
            Loading events...
          </div>
        ) : error ? (
          <div className="calendar-widget-message">
            Couldn't load calendar events.
          </div>
        ) : upcomingEvents.length === 0 ? (
          <div className="calendar-widget-message">
            Nothing on the calendar yet.
          </div>
        ) : (
          <div className="calendar-widget-event-list">
            {upcomingEvents.map((event) => (
              <div
                className="calendar-widget-event"
                key={event.id}
              >
                <div className="calendar-widget-event-date">
                  {event.startDate === today
                    ? "Today"
                    : formatDate(event.startDate)}
                </div>

                <div className="calendar-widget-event-info">
                  <strong>{event.title}</strong>

                  <span>
                    {event.allDay ? (
                      "All day"
                    ) : event.startTime ? (
                      <>
                        <Clock3 size={12} />
                        {formatTime(event.startTime)}
                      </>
                    ) : (
                      "Event"
                    )}
                  </span>

                  {event.location && (
                    <span>
                      <MapPin size={12} />
                      {event.location}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

export default CalendarWidget;