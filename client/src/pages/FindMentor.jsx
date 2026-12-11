
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import axiosClient from "../api/axiosClient";

const EMPTY_FILTERS = {
  department: "",
  skill: "",
  company: "",
  careerTrack: "",
  mentorType: "",
  availabilityDay: "",
  availabilityStartTime: "",
  availabilityEndTime: ""
};

const WEEKDAYS = [
  "Saturday", "Sunday", "Monday", "Tuesday",
  "Wednesday", "Thursday", "Friday"
];

function readFiltersFromUrl(searchParams) {
  return Object.keys(EMPTY_FILTERS).reduce((filters, key) => {
    filters[key] = searchParams.get(key) || "";
    return filters;
  }, {});
}

function MentorSearchForm({ initialFilters, loading, onSearch, onClear }) {
  const [filters, setFilters] = useState(() => ({ ...initialFilters }));

  const handleChange = (event) => {
    const { name, value } = event.target;
    setFilters(previous => ({ ...previous, [name]: value }));
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    onSearch(filters);
  };

  return (
    <section style={{ marginBottom: "24px" }}>
      <h3>Search Filters</h3>

      <form onSubmit={handleSubmit}>
        <div style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
          gap: "12px"
        }}>
          <div>
            <label htmlFor="filter-department">Department</label>
            <input
              id="filter-department"
              name="department"
              value={filters.department}
              onChange={handleChange}
              placeholder="e.g. Software Engineering"
            />
          </div>

          <div>
            <label htmlFor="filter-skill">Skills</label>
            <input
              id="filter-skill"
              name="skill"
              value={filters.skill}
              onChange={handleChange}
              placeholder="e.g. React, Node.js"
            />
            <small>Comma-separated skills; any matching skill is accepted.</small>
          </div>

          <div>
            <label htmlFor="filter-company">Company</label>
            <input
              id="filter-company"
              name="company"
              value={filters.company}
              onChange={handleChange}
              placeholder="e.g. Google"
            />
          </div>

          <div>
            <label htmlFor="filter-career-track">Career Track</label>
            <input
              id="filter-career-track"
              name="careerTrack"
              value={filters.careerTrack}
              onChange={handleChange}
              placeholder="e.g. Software Development"
            />
          </div>

          <div>
            <label htmlFor="filter-mentor-type">Mentor Type</label>
            <select
              id="filter-mentor-type"
              name="mentorType"
              value={filters.mentorType}
              onChange={handleChange}
            >
              <option value="">All Mentor Types</option>
              <option value="Senior Student">Senior Student</option>
              <option value="Alumni">Alumni</option>
              <option value="Industry Expert">Industry Expert</option>
            </select>
          </div>

          <div>
            <label htmlFor="filter-availability-day">Available Day</label>
            <select
              id="filter-availability-day"
              name="availabilityDay"
              value={filters.availabilityDay}
              onChange={handleChange}
            >
              <option value="">Any Day</option>
              {WEEKDAYS.map(day => (
                <option key={day} value={day}>{day}</option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="filter-availability-start">Available From</label>
            <input
              id="filter-availability-start"
              type="time"
              name="availabilityStartTime"
              value={filters.availabilityStartTime}
              onChange={handleChange}
            />
          </div>

          <div>
            <label htmlFor="filter-availability-end">Available Until</label>
            <input
              id="filter-availability-end"
              type="time"
              name="availabilityEndTime"
              value={filters.availabilityEndTime}
              onChange={handleChange}
            />
          </div>
        </div>

        <div style={{
          display: "flex",
          gap: "10px",
          marginTop: "16px",
          flexWrap: "wrap"
        }}>
          <button type="submit" disabled={loading}>
            {loading ? "Searching..." : "Search Mentors"}
          </button>

          <button type="button" onClick={onClear} disabled={loading}>
            Clear Filters
          </button>
        </div>
      </form>
    </section>
  );
}

function MentorCard({ mentor, selected, onSelect }) {
  const availability = (mentor.weeklyAvailability || [])
    .map(slot => `${slot.day}: ${slot.startTime}–${slot.endTime}`)
    .join(" | ");

  return (
    <article style={{
      border: selected ? "2px solid #2563eb" : "1px solid #d1d5db",
      borderRadius: "10px",
      padding: "16px",
      marginBottom: "12px",
      background: selected ? "#eff6ff" : "#ffffff"
    }}>
      <div style={{
        display: "flex",
        justifyContent: "space-between",
        gap: "12px",
        flexWrap: "wrap"
      }}>
        <div>
          <h3 style={{ margin: "0 0 6px" }}>{mentor.name}</h3>
          <p><strong>Mentor Type:</strong> {mentor.role}</p>
          <p><strong>Department:</strong> {mentor.department || "Not provided"}</p>
        </div>

        <span style={{
          color: "#15803d",
          fontWeight: 600,
          fontSize: "13px"
        }}>
          Verified Mentor
        </span>
      </div>

      <p><strong>Skills:</strong> {mentor.skills?.length ? mentor.skills.join(", ") : "Not provided"}</p>
      <p><strong>Company:</strong> {mentor.company || "Not provided"}</p>
      <p><strong>Expertise:</strong> {mentor.expertise || "Not provided"}</p>
      <p><strong>Career Track:</strong> {mentor.careerTrack || "Not provided"}</p>
      <p><strong>Availability:</strong> {availability || "Not provided"}</p>

      <button type="button" onClick={() => onSelect(mentor._id)}>
        {selected ? "Selected" : "Select This Mentor"}
      </button>
    </article>
  );
}

function FindMentor() {
  const [searchParams, setSearchParams] = useSearchParams();

  const filtersFromUrl = useMemo(
    () => readFiltersFromUrl(searchParams),
    [searchParams]
  );

  const [formVersion, setFormVersion] = useState(0);
  const [mentors, setMentors] = useState([]);
  const [selectedMentor, setSelectedMentor] = useState("");
  const [reason, setReason] = useState("");
  const [goalStatement, setGoalStatement] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const fetchMentors = useCallback(async (filterValues = {}) => {
    setLoading(true);

    try {
      const params = Object.fromEntries(
        Object.entries(filterValues).filter(
          ([, value]) => typeof value === "string" && value.trim() !== ""
        )
      );

      const response = await axiosClient.get(
        "/mentorship-requests/mentors",
        { params }
      );

      setMentors(response.data.mentors || []);
      setError("");
    } catch (err) {
      setMentors([]);
      setError(
        err.response?.data?.message ||
        "Unable to load mentors. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  // Restore results from URL after refresh.
  useEffect(() => {
    let cancelled = false;

    const params = Object.fromEntries(
      Object.entries(filtersFromUrl).filter(
        ([, value]) => value.trim() !== ""
      )
    );

    axiosClient.get("/mentorship-requests/mentors", { params })
      .then(response => {
        if (!cancelled) {
          setMentors(response.data.mentors || []);
          setError("");
        }
      })
      .catch(err => {
        if (!cancelled) {
          setMentors([]);
          setError(
            err.response?.data?.message ||
            "Unable to load mentors. Please try again."
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [filtersFromUrl]);

  const handleSearch = (newFilters) => {
    setError("");
    setMessage("");
    setSelectedMentor("");

    const hasStart = Boolean(newFilters.availabilityStartTime);
    const hasEnd = Boolean(newFilters.availabilityEndTime);

    if (hasStart !== hasEnd) {
      setError("Please provide both availability start and end time.");
      return;
    }

    if ((hasStart || hasEnd) && !newFilters.availabilityDay) {
      setError("Please select an available day when filtering by time.");
      return;
    }

    if (
      hasStart &&
      newFilters.availabilityStartTime >= newFilters.availabilityEndTime
    ) {
      setError("End time must be later than start time.");
      return;
    }

    const params = Object.fromEntries(
      Object.entries(newFilters).filter(
        ([, value]) => value.trim() !== ""
      )
    );

    const nextQuery = new URLSearchParams(params).toString();

    setLoading(true);

    if (nextQuery === searchParams.toString()) {
      fetchMentors(params);
    } else {
      setSearchParams(params);
    }
  };

  const handleClearFilters = () => {
    setSelectedMentor("");
    setMessage("");
    setError("");
    setLoading(true);
    setFormVersion(version => version + 1);

    if (!searchParams.toString()) {
      fetchMentors({});
    } else {
      setSearchParams({});
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setMessage("");
    setError("");

    if (!selectedMentor) {
      setError("Please select a mentor first.");
      return;
    }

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

      setMessage(
        response.data.message ||
        "Mentorship request sent successfully."
      );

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

  return (
    <div className="auth-card wide">
      <h1>Mentora</h1>
      <h2>Find Your Mentor</h2>
      <p>Search verified mentors using the filters below.</p>

      {message && (
        <p style={{ color: "green" }} role="status">{message}</p>
      )}

      {error && (
        <p className="error" role="alert">{error}</p>
      )}

      <MentorSearchForm
        key={`${searchParams.toString()}-${formVersion}`}
        initialFilters={filtersFromUrl}
        loading={loading}
        onSearch={handleSearch}
        onClear={handleClearFilters}
      />

      <section>
        <h3>Search Results ({mentors.length})</h3>

        {loading ? (
          <p className="loading-message">Loading mentors...</p>
        ) : mentors.length === 0 ? (
          <p>
            No verified mentors match your filters.
            Try changing or clearing the filters.
          </p>
        ) : (
          mentors.map(mentor => (
            <MentorCard
              key={mentor._id}
              mentor={mentor}
              selected={selectedMentor === mentor._id}
              onSelect={setSelectedMentor}
            />
          ))
        )}
      </section>

      {!loading && mentors.length > 0 && (
        <section style={{ marginTop: "24px" }}>
          <h3>Send Mentorship Request</h3>

          <form onSubmit={handleSubmit}>
            <label htmlFor="selected-mentor">Selected Mentor</label>

            <select
              id="selected-mentor"
              value={selectedMentor}
              onChange={event => setSelectedMentor(event.target.value)}
              required
            >
              <option value="">Choose a mentor</option>

              {mentors.map(mentor => (
                <option key={mentor._id} value={mentor._id}>
                  {mentor.name} — {mentor.role} — {mentor.department || "Department not provided"}
                </option>
              ))}
            </select>

            <label htmlFor="request-reason">
              Why do you need mentorship?
            </label>

            <textarea
              id="request-reason"
              value={reason}
              onChange={event => setReason(event.target.value)}
              placeholder="Explain why you need mentorship..."
              required
              maxLength={1000}
            />

            <label htmlFor="request-goal">Your Goal Statement</label>

            <textarea
              id="request-goal"
              value={goalStatement}
              onChange={event => setGoalStatement(event.target.value)}
              placeholder="Describe your career or learning goal..."
              required
              maxLength={1000}
            />

            <button
              type="submit"
              disabled={saving || !selectedMentor}
            >
              {saving ? "Sending..." : "Send Request"}
            </button>
          </form>
        </section>
      )}

      <p><Link to="/my-requests">View My Requests</Link></p>
      <p><Link to="/dashboard">Back to Dashboard</Link></p>
    </div>
  );
}

export default FindMentor;
