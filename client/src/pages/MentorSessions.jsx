
import { useCallback, useEffect, useState } from "react";
import axiosClient, { getErrorMessage } from "../api/axiosClient";

function MentorSessions() {
  const [sessions, setSessions] = useState([]);
  const [meetingLinks, setMeetingLinks] = useState({});
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState("");
  const [deletingId, setDeletingId] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const fetchSessions = useCallback(() =>
    axiosClient.get("/sessions/mentor-bookings").then(({ data }) => {
      const list = data.sessions || data.bookings || [];

      setSessions(list);

      const links = {};

      list.forEach((session) => {
        links[session._id] = session.meetingLink || "";
      });

      setMeetingLinks(links);
      setError("");

    }).catch(err => {
      setError(getErrorMessage(err, "Unable to load bookings"));
    }).finally(() => {
      setLoading(false);
    }), []);

  useEffect(() => {
    fetchSessions();
  }, [fetchSessions]);

  const handleLinkChange = (id, value) => {
    setMeetingLinks((previous) => ({
      ...previous,
      [id]: value
    }));
  };


  // SAVE MEETING LINK
  const saveMeetingLink = async (sessionId) => {
    const meetingLink = meetingLinks[sessionId]?.trim();

    if (!meetingLink) {
      setError("Please enter a meeting link.");
      return;
    }

    try {
      new URL(meetingLink);
    } catch {
      setError("Please enter a valid meeting URL.");
      return;
    }

    try {
      setSavingId(sessionId);
      setError("");
      setMessage("");

      await axiosClient.put(
        `/sessions/${sessionId}/meeting-link`,
        { meetingLink }
      );

      setMessage("Meeting link saved successfully!");

      setLoading(true);
      await fetchSessions();

    } catch (err) {
      setError(getErrorMessage(err, "Unable to save meeting link"));
    } finally {
      setSavingId("");
    }
  };


  // DELETE MEETING LINK
  const deleteMeetingLink = async (sessionId) => {
    const confirmed = window.confirm(
      "Are you sure you want to delete this meeting link?"
    );

    if (!confirmed) return;

    try {
      setDeletingId(sessionId);
      setError("");
      setMessage("");

      await axiosClient.delete(
        `/sessions/${sessionId}/meeting-link`
      );

      // Clear link from input immediately.
      setMeetingLinks((previous) => ({
        ...previous,
        [sessionId]: ""
      }));

      setMessage("Meeting link deleted successfully!");

      setLoading(true);
      await fetchSessions();

    } catch (err) {
      setError(
        getErrorMessage(err, "Unable to delete meeting link")
      );
    } finally {
      setDeletingId("");
    }
  };


  if (loading) return <p>Loading sessions...</p>;

  return (
    <div className="container">
      <h2>My Mentorship Sessions</h2>

      <p>
        Manage your mentee bookings and online meeting links.
      </p>

      {message && (
        <p style={{ color: "green" }}>{message}</p>
      )}

      {error && (
        <p style={{ color: "red" }}>{error}</p>
      )}

      {sessions.length === 0 ? (
        <p>You have no booked sessions yet.</p>
      ) : (
        sessions.map((session) => (
          <div
            key={session._id}
            style={{
              border: "1px solid #ddd",
              padding: "18px",
              borderRadius: "10px",
              marginBottom: "15px"
            }}
          >
            <h3>
              Mentee: {session.mentee?.name || "Junior Student"}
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

            {session.status === "confirmed" && (
              <>
                <label>Online Meeting Link</label>

                <input
                  type="url"
                  placeholder="https://meet.google.com/..."
                  value={meetingLinks[session._id] || ""}
                  onChange={(e) =>
                    handleLinkChange(
                      session._id,
                      e.target.value
                    )
                  }
                  style={{
                    display: "block",
                    width: "100%",
                    padding: "10px",
                    margin: "10px 0",
                    boxSizing: "border-box"
                  }}
                />

                <button
                  onClick={() => saveMeetingLink(session._id)}
                  disabled={
                    savingId === session._id ||
                    deletingId === session._id
                  }
                >
                  {savingId === session._id
                    ? "Saving..."
                    : "Save Meeting Link"}
                </button>

                {session.meetingLink && (
                  <button
                    onClick={() => deleteMeetingLink(session._id)}
                    disabled={
                      deletingId === session._id ||
                      savingId === session._id
                    }
                    style={{
                      background: "#dc2626",
                      color: "white",
                      padding: "8px 14px",
                      border: "none",
                      borderRadius: "5px",
                      cursor: "pointer",
                      marginLeft: "10px"
                    }}
                  >
                    {deletingId === session._id
                      ? "Deleting..."
                      : "Delete Meeting Link"}
                  </button>
                )}
              </>
            )}

            {session.meetingLink && (
              <p>
                <a
                  href={session.meetingLink}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Open Meeting Link
                </a>
              </p>
            )}
          </div>
        ))
      )}
    </div>
  );
}

export default MentorSessions;
