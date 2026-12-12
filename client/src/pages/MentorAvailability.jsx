
import { useCallback, useEffect, useState } from "react";
import axiosClient, { getErrorMessage } from "../api/axiosClient";

function MentorAvailability() {
  const [form, setForm] = useState({
    date: "",
    startTime: "10:00",
    endTime: "11:00"
  });

  const [slots, setSlots] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const fetchSlots = useCallback(() =>
    axiosClient.get("/availability/my").then(({ data }) => {
      setSlots(data.slots || []);
      setError("");
    }).catch(err => {
      setError(getErrorMessage(err, "Unable to load availability"));
    }).finally(() => {
      setLoading(false);
    }), []);

  useEffect(() => {
    fetchSlots();
  }, [fetchSlots]);

  const handleChange = (e) => {
    setForm({
      ...form,
      [e.target.name]: e.target.value
    });
  };

  const createSlot = async (e) => {
    e.preventDefault();

    setMessage("");
    setError("");

    if (form.startTime >= form.endTime) {
      setError("End time must be later than start time.");
      return;
    }

    try {
      setSaving(true);

      await axiosClient.post("/availability", form);

      setMessage("Availability slot created successfully!");

      setForm({
        date: "",
        startTime: "10:00",
        endTime: "11:00"
      });

      setLoading(true);
      await fetchSlots();
    } catch (err) {
      setError(getErrorMessage(err, "Unable to create slot"));
    } finally {
      setSaving(false);
    }
  };

  const deleteSlot = async (id) => {
    if (!window.confirm("Delete this availability slot?")) {
      return;
    }

    try {
      await axiosClient.delete(`/availability/${id}`);

      setMessage("Availability slot deleted.");
      setError("");

      setLoading(true);
      await fetchSlots();
    } catch (err) {
      setError(getErrorMessage(err, "Unable to delete slot"));
    }
  };

  return (
    <div className="container">
      <h2>Manage My Availability</h2>

      <p>Add your available dates and times for mentorship sessions.</p>

      {message && <p style={{ color: "green" }}>{message}</p>}
      {error && <p style={{ color: "red" }}>{error}</p>}

      <form onSubmit={createSlot}>
        <div>
          <label>Available Date</label>
          <input
            type="date"
            name="date"
            value={form.date}
            min={new Date().toLocaleDateString("en-CA")}
            onChange={handleChange}
            required
          />
        </div>

        <div>
          <label>Start Time</label>
          <input
            type="time"
            name="startTime"
            value={form.startTime}
            onChange={handleChange}
            required
          />
        </div>

        <div>
          <label>End Time</label>
          <input
            type="time"
            name="endTime"
            value={form.endTime}
            onChange={handleChange}
            required
          />
        </div>

        <button type="submit" disabled={saving}>
          {saving ? "Saving..." : "Add Available Slot"}
        </button>
      </form>

      <hr />

      <h3>My Available Slots</h3>

      {loading ? (
        <p>Loading...</p>
      ) : slots.length === 0 ? (
        <p>No availability slots added yet.</p>
      ) : (
        slots.map((slot) => (
          <div
            key={slot._id}
            style={{
              border: "1px solid #ddd",
              borderRadius: "8px",
              padding: "12px",
              marginBottom: "10px"
            }}
          >
            <p>
              Date: {new Date(slot.date).toLocaleDateString()}
            </p>

            <p>
              Time: {slot.startTime} - {slot.endTime}
            </p>

            <p>Status: {slot.status}</p>

            {slot.status === "available" && (
              <button
                type="button"
                onClick={() => deleteSlot(slot._id)}
                style={{
                  background: "#dc2626",
                  color: "white",
                  border: "none",
                  padding: "7px 12px",
                  borderRadius: "5px",
                  cursor: "pointer"
                }}
              >
                Delete Slot
              </button>
            )}
          </div>
        ))
      )}
    </div>
  );
}

export default MentorAvailability;
