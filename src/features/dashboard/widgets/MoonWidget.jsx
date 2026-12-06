
import { useEffect, useState } from "react";

const SYNODIC_MONTH = 29.530588853;
const KNOWN_NEW_MOON = new Date("2000-01-06T18:14:00Z");

const MOON_PHASES = [
  { name: "New Moon", description: "A fresh start and a chance to set intentions." },
  { name: "Waxing Crescent", description: "A time for growth, momentum, and new ideas." },
  { name: "First Quarter", description: "A good time to take action and make decisions." },
  { name: "Waxing Gibbous", description: "Keep building toward the things you want." },
  { name: "Full Moon", description: "A time for reflection, celebration, and release." },
  { name: "Waning Gibbous", description: "Slow down and appreciate how far you've come." },
  { name: "Last Quarter", description: "A chance to reset and let go of what isn't working." },
  { name: "Waning Crescent", description: "Rest, recharge, and prepare for a new cycle." },
];

function getMoonData(date) {
  const elapsed =
    (date.getTime() - KNOWN_NEW_MOON.getTime()) / 86400000;

  const age = ((elapsed % SYNODIC_MONTH) + SYNODIC_MONTH) % SYNODIC_MONTH;
  const phase = age / SYNODIC_MONTH;

  const illumination =
    (1 - Math.cos(2 * Math.PI * phase)) / 2;

  const phaseIndex = Math.round(phase * 8) % 8;

  return {
    age,
    illumination: Math.round(illumination * 100),
    ...MOON_PHASES[phaseIndex],
  };
}

function MoonWidget() {
  const [now, setNow] = useState(new Date());

  useEffect(() => {
    const interval = setInterval(() => {
      setNow(new Date());
    }, 60000);

    return () => clearInterval(interval);
  }, []);

  const moon = getMoonData(now);

  return (
    <section className="moon-widget">
      <div className="moon-widget-header">
        <span>Tonight's sky</span>
        <span className="moon-widget-label">Lunar cycle</span>
      </div>

      <div className="moon-widget-content">
        <div className="moon-widget-visual">
          <div className="moon-widget-circle">
            <div
              className="moon-widget-shadow"
              style={{
                opacity: moon.illumination / 100,
                clipPath: `inset(0 ${Math.max(
                  0,
                  100 - moon.illumination
                )}% 0 0)`,
              }}
            />
          </div>
        </div>

        <div className="moon-widget-info">
          <h3>{moon.name}</h3>

          <strong>{moon.illumination}% illuminated</strong>

          <p>{moon.description}</p>

          <span>
            Moon age: {moon.age.toFixed(1)} days
          </span>
        </div>
      </div>
    </section>
  );
}

export default MoonWidget;