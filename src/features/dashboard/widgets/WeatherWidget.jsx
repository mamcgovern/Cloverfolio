
import { useEffect, useState } from "react";
import {
  Sun,
  Moon,
  Cloud,
  CloudSun,
  CloudMoon,
  Cloudy,
  CloudDrizzle,
  CloudRain,
  CloudSnow,
  CloudLightning,
  CloudFog,
  Wind,
  MapPin,
  RefreshCw,
  Droplets,
} from "lucide-react";

const WEATHER_CODES = {
  0: { label: "Clear sky", icon: Sun },
  1: { label: "Mainly clear", icon: CloudSun },
  2: { label: "Partly cloudy", icon: CloudSun },
  3: { label: "Overcast", icon: Cloud },
  45: { label: "Foggy", icon: CloudFog },
  48: { label: "Rime fog", icon: CloudFog },
  51: { label: "Light drizzle", icon: CloudDrizzle },
  53: { label: "Drizzle", icon: CloudDrizzle },
  55: { label: "Heavy drizzle", icon: CloudDrizzle },
  56: { label: "Freezing drizzle", icon: CloudDrizzle },
  57: { label: "Freezing drizzle", icon: CloudDrizzle },
  61: { label: "Light rain", icon: CloudRain },
  63: { label: "Rain", icon: CloudRain },
  65: { label: "Heavy rain", icon: CloudRain },
  66: { label: "Freezing rain", icon: CloudRain },
  67: { label: "Heavy freezing rain", icon: CloudRain },
  71: { label: "Light snow", icon: CloudSnow },
  73: { label: "Snow", icon: CloudSnow },
  75: { label: "Heavy snow", icon: CloudSnow },
  77: { label: "Snow grains", icon: CloudSnow },
  80: { label: "Rain showers", icon: CloudRain },
  81: { label: "Rain showers", icon: CloudRain },
  82: { label: "Heavy rain showers", icon: CloudRain },
  85: { label: "Snow showers", icon: CloudSnow },
  86: { label: "Heavy snow showers", icon: CloudSnow },
  95: { label: "Thunderstorm", icon: CloudLightning },
  96: { label: "Thunderstorm with hail", icon: CloudLightning },
  99: { label: "Severe thunderstorm", icon: CloudLightning },
};

function WeatherWidget({ location = "Ames, Iowa" }) {
  const [weather, setWeather] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    async function loadWeather() {
      setLoading(true);
      setError(false);

      try {
        const locationResponse = await fetch(
          `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
            location
          )}&count=1&language=en&format=json`,
          { signal: controller.signal }
        );

        if (!locationResponse.ok) {
          throw new Error("Could not find location.");
        }

        const locationData = await locationResponse.json();
        const place = locationData.results?.[0];

        if (!place) {
          throw new Error("Location not found.");
        }

        const params = new URLSearchParams({
          latitude: place.latitude,
          longitude: place.longitude,
          current:
            "temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,wind_speed_10m",
          daily: "weather_code,temperature_2m_max,temperature_2m_min",
          temperature_unit: "fahrenheit",
          wind_speed_unit: "mph",
          precipitation_unit: "inch",
          timezone: "auto",
          forecast_days: "1",
        });

        const weatherResponse = await fetch(
          `https://api.open-meteo.com/v1/forecast?${params}`,
          { signal: controller.signal }
        );

        if (!weatherResponse.ok) {
          throw new Error("Could not load weather.");
        }

        const weatherData = await weatherResponse.json();

        setWeather({
          place: `${place.name}, ${place.admin1 || place.country}`,
          current: weatherData.current,
          daily: weatherData.daily,
        });
      } catch (err) {
        if (err.name !== "AbortError") {
          console.error("Could not load weather:", err);
          setError(true);
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    }

    loadWeather();

    return () => controller.abort();
  }, [location, refreshKey]);

  function refreshWeather() {
    setRefreshing(true);
    setRefreshKey((current) => current + 1);
  }

  if (loading) {
    return (
      <section className="weather-widget">
        <div className="weather-widget-header">
          <span>Weather</span>
          <MapPin size={16} />
        </div>
        <div className="weather-widget-message">
          Loading weather...
        </div>
      </section>
    );
  }

  if (error || !weather) {
    return (
      <section className="weather-widget">
        <div className="weather-widget-header">
          <span>Weather</span>
          <button
            onClick={refreshWeather}
            aria-label="Retry loading weather"
          >
            <RefreshCw size={15} />
          </button>
        </div>
        <div className="weather-widget-message">
          Couldn't load the weather.
          <button onClick={refreshWeather}>
            Try again
          </button>
        </div>
      </section>
    );
  }

  const current = weather.current;
  const daily = weather.daily;
  const condition =
    WEATHER_CODES[current.weather_code] || {
      label: "Current conditions",
      icon: Cloud,
    };

  const WeatherIcon =
    current.is_day
      ? condition.icon
      : current.weather_code === 0
        ? Moon
        : current.weather_code === 1 || current.weather_code === 2
          ? CloudMoon
          : condition.icon;

  return (
    <section className="weather-widget">
      <div className="weather-widget-header">
        <div>
          <span>Weather</span>
          <div className="weather-widget-location">
            <MapPin size={12} />
            {weather.place}
          </div>
        </div>

        <button
          onClick={refreshWeather}
          disabled={refreshing}
          aria-label="Refresh weather"
          title="Refresh weather"
        >
          <RefreshCw
            size={15}
            className={refreshing ? "weather-refreshing" : ""}
          />
        </button>
      </div>

      <div className="weather-widget-current">
        <WeatherIcon size={46} strokeWidth={1.4} />

        <div className="weather-widget-temperature">
          <strong>
            {Math.round(current.temperature_2m)}°
          </strong>
          <span>{condition.label}</span>
        </div>
      </div>

      <div className="weather-widget-details">
        <div>
          <span>H</span>
          <strong>
            {Math.round(daily.temperature_2m_max[0])}°
          </strong>
        </div>

        <div>
          <span>L</span>
          <strong>
            {Math.round(daily.temperature_2m_min[0])}°
          </strong>
        </div>

        <div>
          <span>Feels like</span>
          <strong>
            {Math.round(current.apparent_temperature)}°
          </strong>
        </div>

        <div>
          <Wind size={14} />
          <strong>
            {Math.round(current.wind_speed_10m)} mph
          </strong>
        </div>
      </div>
    </section>
  );
}

export default WeatherWidget;