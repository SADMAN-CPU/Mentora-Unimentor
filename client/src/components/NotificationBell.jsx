
import React, { useEffect, useState } from "react";
import axiosClient from "../api/axiosClient";

const NotificationBell = () => {
  const [notifications, setNotifications] = useState([]);
  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const unreadCount = notifications.filter(
    (notification) => !notification.isRead
  ).length;

  const fetchNotifications = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await axiosClient.get("/notifications");

      const data = response.data;

      setNotifications(
        Array.isArray(data)
          ? data
          : data.notifications || data.data || []
      );
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Failed to load notifications."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchNotifications();
  }, []);

  const handleMarkAsRead = async (notificationId) => {
    try {
      await axiosClient.put(
        `/notifications/${notificationId}/read`
      );

      setNotifications((previous) =>
        previous.map((notification) =>
          notification._id === notificationId
            ? { ...notification, isRead: true }
            : notification
        )
      );
    } catch (err) {
      alert(
        err.response?.data?.message ||
        "Could not mark notification as read."
      );
    }
  };

  return (
    <div className="notification-container">
      <button
        type="button"
        className="notification-bell"
        onClick={() => {
          const nextState = !isOpen;
          setIsOpen(nextState);

          if (nextState) {
            fetchNotifications();
          }
        }}
        aria-label="Notifications"
      >
        🔔

        {unreadCount > 0 && (
          <span className="notification-count">
            {unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="notification-dropdown">
          <div className="notification-header">
            <h3>Notifications</h3>

            <button
              type="button"
              onClick={fetchNotifications}
            >
              Refresh
            </button>
          </div>

          {loading && <p>Loading notifications...</p>}

          {error && <p>{error}</p>}

          {!loading && notifications.length === 0 && (
            <p>No notifications available.</p>
          )}

          <div className="notification-list">
            {notifications.map((notification) => (
              <div
                key={notification._id}
                className={`notification-item ${
                  notification.isRead ? "read" : "unread"
                }`}
              >
                <p>
                  {notification.message ||
                    notification.title ||
                    "You have a new notification."}
                </p>

                {notification.createdAt && (
                  <small>
                    {new Date(
                      notification.createdAt
                    ).toLocaleString()}
                  </small>
                )}

                {!notification.isRead && (
                  <button
                    type="button"
                    onClick={() =>
                      handleMarkAsRead(notification._id)
                    }
                  >
                    Mark as Read
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default NotificationBell;
