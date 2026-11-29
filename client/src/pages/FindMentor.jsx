import { useEffect, useState } from "react";
import axiosClient from "../api/axiosClient";
import { Link } from "react-router-dom";

function FindMentor() {
  const [mentors, setMentors] = useState([]);
  const [selectedMentor, setSelectedMentor] = useState("");
  const [reason, setReason] = useState("");
  const [goalStatement, setGoalStatement] = useState("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const fetchMentors = async () => {
      try {
        const response = await axiosClient.get(
          "/mentorship-requests/mentors"
        );

        setMentors(response.data.mentors || []);
      } catch (err) {
        setError(
          err.response?.data?.message ||
          "Unable to load mentors."
        );
      } finally {
        setLoading(false);
      }
    };

    fetchMentors();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();

    setMessage("");
    setError("");
    setSaving(true);

    try {
      const response = await axiosClient.post(
        "/mentorship-requests",
        {
          mentor: selectedMentor,
          reason,
          goalStatement
        }
      );

      setMessage(response.data.message);

      setReason("");
      setGoalStatement("");
      setSelectedMentor("");

    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Failed to send request."
      );
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <p className="loading-message">Loading mentors...</p>;
  }

  return (
    <div className="auth-card">
      <h1>Mentora</h1>
      <h2>Find Your Mentor</h2>

      <p>
        Choose a mentor and send a mentorship request.
      </p>

      {message && (
        <p style={{ color: "green" }}>{message}</p>
      )}

      {error && (
        <p className="error">{error}</p>
      )}

      {mentors.length === 0 ? (
        <p>No verified mentors available.</p>
      ) : (
        <form onSubmit={handleSubmit}>
          <label>Select Mentor</label>

          <select
            value={selectedMentor}
            onChange={(e) => setSelectedMentor(e.target.value)}
            required
          >
            <option value="">Choose a mentor</option>

            {mentors.map((mentor) => (
              <option key={mentor._id} value={mentor._id}>
                {mentor.name} - {mentor.department}
              </option>
            ))}
          </select>

          <label>Why do you need mentorship?</label>

          <textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Explain why you need mentorship..."
            required
            maxLength={1000}
          />

          <label>Your Goal Statement</label>

          <textarea
            value={goalStatement}
            onChange={(e) =>
              setGoalStatement(e.target.value)
            }
            placeholder="Describe your career or learning goal..."
            required
            maxLength={1000}
          />

          <button type="submit" disabled={saving}>
            {saving ? "Sending..." : "Send Request"}
          </button>
        </form>
      )}

      <p>
        <Link to="/my-requests">View My Requests</Link>
      </p>

      <p>
        <Link to="/dashboard">Back to Dashboard</Link>
      </p>
    </div>
  );
}

export default FindMentor;