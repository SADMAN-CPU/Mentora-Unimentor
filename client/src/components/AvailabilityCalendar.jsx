
import React from "react";

const AvailabilityCalendar = ({
  slots = [],
  selectedDate,
  onDateSelect
}) => {
  const availableDates = [
    ...new Set(
      slots
        .filter((slot) => slot.status !== "booked")
        .map((slot) => {
          if (typeof slot.date === "string") {
            return slot.date.slice(0, 10);
          }

          return new Date(slot.date).toISOString().slice(0, 10);
        })
    )
  ].sort();

  const formatDate = (dateString) => {
    return new Date(`${dateString}T00:00:00`).toLocaleDateString(
      "en-US",
      {
        weekday: "short",
        day: "numeric",
        month: "short",
        year: "numeric"
      }
    );
  };

  return (
    <div className="availability-calendar">
      <h3>Available Dates</h3>

      {availableDates.length === 0 ? (
        <p>No available dates at the moment.</p>
      ) : (
        <div className="availability-date-list">
          {availableDates.map((date) => (
            <button
              type="button"
              key={date}
              className={`availability-date ${
                selectedDate === date ? "selected" : ""
              }`}
              onClick={() => onDateSelect(date)}
            >
              {formatDate(date)}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

export default AvailabilityCalendar;
