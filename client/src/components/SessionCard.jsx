
import React, { useState } from "react";

const SessionCard = ({
  session,
  onCancel,
  onSaveMeetingLink,
  showMeetingLinkInput = false
}) => {
  const [meetingLink, setMeetingLink] = useState(
    session?.meetingLink || ""
  );

  if (!session) return null;

  const formatDate = (dateValue) => {
    if (!dateValue) return "Not specified";

    return new Date(dateValue).toLocaleString("en-US", {
      dateStyle: "medium",
      timeStyle: "short"
    });
  };

  const handleSaveLink = () => {
    if (!meetingLink.trim()) {
      alert("Please enter a meeting link.");
      return;
    }

    onSaveMeetingLink(session._id, meetingLink.trim());
  };

  return (
    <div className="session-card">
      <div className="session-card-header">
        <h3>
          {session.mentor?.name ||
            session.mentee?.name ||
            "Mentorship Session"}
        </h3>

        <span className={`session-status ${session.status}`}>
          {session.status}
        </span>
      </div>

      <div className="session-details">
        <p>
          <strong>Date:</strong>{" "}
          {formatDate(session.date || session.startsAt)}
        </p>

        {session.startsAt && (
          <p>
            <strong>Start:</strong>{" "}
            {formatDate(session.startsAt)}
          </p>
        )}

        {session.endsAt && (
          <p>
            <strong>End:</strong>{" "}
            {formatDate(session.endsAt)}
          </p>
        )}

        {session.mentor?.name && (
          <p>
            <strong>Mentor:</strong> {session.mentor.name}
          </p>
        )}

        {session.mentee?.name && (
          <p>
            <strong>Mentee:</strong> {session.mentee.name}
          </p>
        )}
      </div>

      {session.meetingLink && (
        <p>
          <strong>Meeting Link:</strong>{" "}
          <a
            href={session.meetingLink}
            target="_blank"
            rel="noopener noreferrer"
          >
            Join Meeting
          </a>
        </p>
      )}

      {showMeetingLinkInput && session.status === "confirmed" && (
        <div className="meeting-link-form">
          <input
            type="url"
            placeholder="Enter online meeting link"
            value={meetingLink}
            onChange={(e) => setMeetingLink(e.target.value)}
          />

          <button type="button" onClick={handleSaveLink}>
            Save Meeting Link
          </button>
        </div>
      )}

      {session.status === "confirmed" && onCancel && (
        <button
          type="button"
          className="cancel-session-button"
          onClick={() => onCancel(session._id)}
        >
          Cancel Session
        </button>
      )}
    </div>
  );
};

export default SessionCard;
