
import { useState } from "react";
import { Leaf, ArrowRight } from "lucide-react";
import { useAuth } from "../../contexts/AuthContext";
import { createHousehold } from "../../services/firebase/household";
import "./household.css";

export default function HouseholdSetup({ onCreated }) {
  const { user } = useAuth();
  const [householdName, setHouseholdName] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const householdId = await createHousehold(user, householdName);
      onCreated(householdId);
    } catch (err) {
      console.error("Household creation failed:", err);
      setError(err.message || "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="household-setup-page">
      <div className="household-setup-card">
        <div className="household-setup-icon">
          <Leaf size={30} />
        </div>

        <span className="section-eyebrow">A FRESH LITTLE START</span>
        <h1>Let's make this yours.</h1>
        <p className="household-setup-description">
          Every household needs a home. Give yours a name and we'll
          get your little corner of Cloverfolio ready.
        </p>

        <form onSubmit={handleSubmit}>
          <label htmlFor="householdName">What should we call your household?</label>
          <input
            id="householdName"
            type="text"
            placeholder="The Bergan Household"
            value={householdName}
            onChange={(e) => setHouseholdName(e.target.value)}
            maxLength={50}
            required
          />

          {error && <p className="household-setup-error">{error}</p>}

          <button type="submit" disabled={loading}>
            {loading ? "Creating your household..." : "Create our household"}
            {!loading && <ArrowRight size={17} />}
          </button>
        </form>

        <span className="household-setup-note">
          You can change the name later in Settings.
        </span>
      </div>
    </div>
  );
}
