
import { useCallback, useEffect, useState } from "react";
import axiosClient, { getErrorMessage } from "../api/axiosClient";

function MySessions() {
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const fetchSessions = useCallback(() =>
    axiosClient.get("/sessions/my-bookings").then(({ data }) => {
      setSessions(data.sessions || data.bookings || []);
      setError("");
    }).catch(err => {
      setError(getErrorMessage(err, "Unable to load sessions"));
    }).finally(() => {
      setLoading(false);
    }), []);

  useEffect(() => {
    fetchSessions();
  }, [fetchSessions]);

  const cancelSession = async (sessionId) => {
    const confirmed = window.confirm(
      "Are you sure you want to cancel this session?"
    );

    if (!confirmed) return;

    try {
      await axiosClient.put(
        `/sessions/${sessionId}/cancel`
      );

      setMessage("Session cancelled successfully.");
      setError("");

      setLoading(true);
      await fetchSessions();

    } catch (err) {
      setError(getErrorMessage(err, "Unable to cancel session"));
    }
  };

  if (loading) return <p>Loading your sessions...</p>;

  return (
    <div className="container">
      <h2>My Mentorship Sessions</h2>

      {message && (
        <p style={{ color: "green" }}>{message}</p>
      )}

      {error && (
        <p style={{ color: "red" }}>{error}</p>
      )}

      {sessions.length === 0 ? (
        <p>You have no booked sessions yet.</p>
      ) : (
        sessions.map((session) => {
          const linkAvailableAt = new Date(
            new Date(session.startsAt).getTime() -
            15 * 60 * 1000
          );

          const canShowLink =
            session.status === "confirmed" &&
            new Date() >= linkAvailableAt &&
            Boolean(session.meetingLink);

          const waitingForLink =
            session.status === "confirmed" &&
            new Date() < linkAvailableAt;

          return (
            <div
              key={session._id}
              style={{
                border: "1px solid #ddd",
                borderRadius: "10px",
                padding: "18px",
                marginBottom: "15px"
              }}
            >
              <h3>
                Mentor: {session.mentor?.name || "Mentor"}
              </h3>

              <p>
                Date:{" "}
                {new Date(session.sessionDate || session.date)
                  .toLocaleDateString()}
              </p>

              <p>
                Time: {session.startTime} - {session.endTime}
              </p>

              <p>
                Status: <strong>{session.status}</strong>
              </p>

              {canShowLink && (
                <p>
                  <a
                    href={session.meetingLink}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Join Online Meeting
                  </a>
                </p>
              )}

              {waitingForLink && (
                <p style={{ color: "#d97706" }}>
                  Meeting link will be available 15 minutes
                  before the session.
                </p>
              )}

              {session.status === "confirmed" &&
                !waitingForLink &&
                !canShowLink && (
                  <p style={{ color: "#666" }}>
                    Meeting link is not available yet.
                  </p>
                )}

              {session.status === "confirmed" && (
                <button
                  onClick={() => cancelSession(session._id)}
                  style={{
                    background: "#dc2626",
                    color: "white",
                    padding: "8px 14px",
                    border: "none",
                    borderRadius: "5px",
                    cursor: "pointer"
                  }}
                >
                  Cancel Session
                </button>
              )}
            </div>
          );
        })
      )}
    </div>
  );
}

export default MySessions;
