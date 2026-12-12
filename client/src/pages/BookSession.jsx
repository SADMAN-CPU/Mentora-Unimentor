
import { useCallback, useEffect, useState } from "react";
import axiosClient, { getErrorMessage } from "../api/axiosClient";

function BookSession() {
  const [mentors, setMentors] = useState([]);
  const [selectedMentor, setSelectedMentor] = useState("");
  const [slots, setSlots] = useState([]);
  const [selectedSlot, setSelectedSlot] = useState("");
  const [loading, setLoading] = useState(true);
  const [booking, setBooking] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const fetchMentors = useCallback(() =>
    axiosClient.get("/mentorship-requests/mentors").then(({ data }) => {
      const list = data.mentors || data;
      setMentors(Array.isArray(list) ? list : []);
      setError("");
    }).catch(err => {
      setError(getErrorMessage(err, "Unable to load mentors"));
    }).finally(() => {
      setLoading(false);
    }), []);

  useEffect(() => {
    fetchMentors();
  }, [fetchMentors]);

  const fetchSlots = async (mentorId) => {
    setSelectedMentor(mentorId);
    setSelectedSlot("");
    setSlots([]);
    setMessage("");
    setError("");

    if (!mentorId) return;

    try {
      setLoading(true);

      const { data } = await axiosClient.get(
        `/availability/${mentorId}`
      );

      setSlots(data.slots || []);
    } catch (err) {
      setError(getErrorMessage(err, "Unable to load available slots"));
    } finally {
      setLoading(false);
    }
  };

  const handleBooking = async () => {
    if (!selectedMentor || !selectedSlot) {
      setError("Please select a mentor and available slot.");
      return;
    }

    try {
      setBooking(true);
      setError("");
      setMessage("");

      await axiosClient.post("/sessions/book", {
        slotId: selectedSlot
      });

      setSlots(previous => previous.filter(slot => slot._id !== selectedSlot));
      setSelectedSlot("");
      setMessage("Session booked successfully!");
    } catch (err) {
      setError(getErrorMessage(err, "Session booking failed"));
    } finally {
      setBooking(false);
    }
  };

  return (
    <div className="booking-page">

      <div className="booking-header">
        <span className="booking-tag">MENTORA SESSIONS</span>
        <h1>Book a Mentorship Session</h1>
        <p>
          Connect with experienced mentors and schedule
          a session to support your learning journey.
        </p>
      </div>

      {error && (
        <div className="booking-alert booking-alert-error">
          {error}
        </div>
      )}

      {message && (
        <div className="booking-alert booking-alert-success">
          {message}
        </div>
      )}

      <div className="booking-card">

        <div className="booking-section-heading">
          <span className="booking-step">01</span>
          <div>
            <h3>Select Your Mentor</h3>
            <p>Choose an experienced mentor.</p>
          </div>
        </div>

        <label className="booking-label">
          Available Mentors
        </label>

        <select
          className="booking-select"
          value={selectedMentor}
          disabled={loading || booking}
          onChange={(e) => fetchSlots(e.target.value)}
        >
          <option value="">Choose a mentor</option>

          {mentors.map((mentor) => (
            <option key={mentor._id} value={mentor._id}>
              {mentor.name} - {mentor.role}
            </option>
          ))}
        </select>

        {loading && (
          <p className="booking-loading">Loading...</p>
        )}

        <div className="booking-divider"></div>

        <div className="booking-section-heading">
          <span className="booking-step">02</span>
          <div>
            <h3>Choose Available Time</h3>
            <p>Select a suitable session date and time.</p>
          </div>
        </div>

        {!selectedMentor && (
          <div className="booking-empty">
            <p>Please select a mentor first.</p>
          </div>
        )}

        {selectedMentor && !loading && !error && slots.length === 0 && (
          <div className="booking-empty">
            <p>No available slots found.</p>
            <span>Please check another mentor.</span>
          </div>
        )}

        {selectedMentor && slots.length > 0 && (
          <div className="booking-slot-list">
            {slots.map((slot) => (
              <label
                key={slot._id}
                className={`booking-slot ${
                  selectedSlot === slot._id ? "selected" : ""
                }`}
              >
                <input
                  type="radio"
                  name="slot"
                  value={slot._id}
                  checked={selectedSlot === slot._id}
                  disabled={booking}
                  onChange={(e) => setSelectedSlot(e.target.value)}
                />

                <div className="booking-slot-info">
                  <strong>
                    {new Date(slot.date).toLocaleDateString()}
                  </strong>

                  <span>
                    {slot.startTime} - {slot.endTime}
                  </span>
                </div>

                <span className="booking-slot-status">
                  Available
                </span>
              </label>
            ))}
          </div>
        )}

        <div className="booking-divider"></div>

        <div className="booking-section-heading">
          <span className="booking-step">03</span>
          <div>
            <h3>Confirm Your Booking</h3>
            <p>Review your selection and confirm.</p>
          </div>
        </div>

        <button
          className="booking-confirm-btn"
          type="button"
          onClick={handleBooking}
          disabled={!selectedSlot || booking}
        >
          {booking ? "Booking..." : "Confirm Booking"}
        </button>

      </div>
    </div>
  );
}

export default BookSession;
