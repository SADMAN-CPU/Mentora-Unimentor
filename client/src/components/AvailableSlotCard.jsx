
import React from "react";

const AvailableSlotCard = ({
  slot,
  onBook,
  disabled = false
}) => {
  const formatTime = (dateValue) => {
    if (!dateValue) return "Not specified";

    return new Date(dateValue).toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: true
    });
  };

  if (!slot) return null;

  return (
    <div className="available-slot-card">
      <div className="slot-information">
        <h4>Available Session</h4>

        <p>
          <strong>Start:</strong>{" "}
          {formatTime(slot.startsAt)}
        </p>

        <p>
          <strong>End:</strong>{" "}
          {formatTime(slot.endsAt)}
        </p>
      </div>

      <button
        type="button"
        onClick={() => onBook(slot)}
        disabled={disabled || slot.status === "booked"}
      >
        {disabled ? "Booking..." : "Book Session"}
      </button>
    </div>
  );
};

export default AvailableSlotCard;
