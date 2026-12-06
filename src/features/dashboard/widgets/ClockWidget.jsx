
import { useEffect, useState } from "react";
import {
  Clock,
  Timer,
  Play,
  Pause,
  RotateCcw,
} from "lucide-react";

function ClockWidget() {
  const [now, setNow] = useState(new Date());
  const [mode, setMode] = useState("clock");

  const [duration, setDuration] = useState(25);
  const [inputDuration, setInputDuration] = useState("25");
  const [remaining, setRemaining] = useState(25 * 60);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    const interval = setInterval(() => {
      setNow(new Date());
    }, 1000);

    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (!running) return;

    const interval = setInterval(() => {
      setRemaining((current) => {
        if (current <= 1) {
          setRunning(false);
          return 0;
        }

        return current - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [running]);

  const formattedTime = now.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
  });

  const formattedDate = now.toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });

  function formatDuration(seconds) {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;

    if (hours > 0) {
      return `${hours}:${String(minutes).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
    }

    return `${String(minutes).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }

  function updateDuration(value) {
    setInputDuration(value);

    const minutes = Number(value);

    if (!Number.isInteger(minutes) || minutes < 1 || minutes > 1440) {
      return;
    }

    setDuration(minutes);
    setRemaining(minutes * 60);
    setRunning(false);
  }

  function resetTimer() {
    setRunning(false);
    setInputDuration(String(duration));
    setRemaining(duration * 60);
  }

  return (
    <section className="clock-widget">
      <div className="clock-widget-header">
        <div className="clock-widget-tabs">
          <button
            className={mode === "clock" ? "active" : ""}
            onClick={() => setMode("clock")}
          >
            <Clock size={15} />
            Clock
          </button>

          <button
            className={mode === "timer" ? "active" : ""}
            onClick={() => setMode("timer")}
          >
            <Timer size={15} />
            Timer
          </button>
        </div>
      </div>

      {mode === "clock" ? (
        <div className="clock-widget-display">
          <div className="clock-widget-time">
            {formattedTime}
          </div>

          <div className="clock-widget-date">
            {formattedDate}
          </div>
        </div>
      ) : (
        <div className="clock-widget-timer">
          <div className="clock-widget-timer-display">
            {formatDuration(remaining)}
          </div>

          <div className="clock-widget-duration">
            <input
              type="number"
              min="1"
              max="1440"
              value={inputDuration}
              disabled={running}
              onChange={(event) => updateDuration(event.target.value)}
              aria-label="Timer duration in minutes"
            />
            <span>minutes</span>
          </div>

          <div className="clock-widget-controls">
            <button
              onClick={() => setRunning(!running)}
              disabled={remaining === 0}
              aria-label={running ? "Pause timer" : "Start timer"}
            >
              {running ? <Pause size={18} /> : <Play size={18} />}
              {running ? "Pause" : "Start"}
            </button>

            <button
              onClick={resetTimer}
              aria-label="Reset timer"
            >
              <RotateCcw size={17} />
              Reset
            </button>
          </div>

          {remaining === 0 && (
            <div className="clock-widget-finished">
              Timer finished!
            </div>
          )}
        </div>
      )}
    </section>
  );
}

export default ClockWidget;
