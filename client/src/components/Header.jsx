import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../services/api";
import { API_ORIGIN } from "../config";

const Header = () => {
    const [showProfile, setShowProfile] = useState(false);
    const [showNotifications, setShowNotifications] = useState(false);
    const [reminders, setReminders] = useState([]);
    const [faculty, setFaculty] = useState(null);

    const fetchNotifications = async () => {
        try {
            if (faculty?.role === "admin") {
                const response = await api.get("/notifications");
    
                setReminders(response.data.notifications || []);
            } else {
                const response = await api.get("/reminders");
    
                setReminders(response.data.reminders || []);
            }
        } catch (error) {
            console.error("Failed to fetch notifications:", error);
        }
    };

    useEffect(() => {
        const fetchProfile = async () => {
            try {
                const response = await api.get("/faculty/profile");
                setFaculty(response.data);
            } catch (error) {
                console.error("Failed to fetch profile:", error);
            }
        };
    
        fetchProfile();
    }, []);

  useEffect(() => {

    if (!faculty) return;

    fetchNotifications();

    const interval = setInterval(() => {
        fetchNotifications();
    }, 3000);

    return () => clearInterval(interval);

}, [faculty]);

    const unreadCount = reminders.filter(
        (item) => !item.isRead
    ).length;

    const profilePhotoUrl = faculty?.profilePhoto
        ? `${API_ORIGIN}${faculty.profilePhoto}`
        : null;

const markAllNotificationsRead = async () => {
    try {
        if (faculty?.role === "admin") {
            await Promise.all(
                reminders
                    .filter((item) => !item.isRead)
                    .map((item) =>
                        api.put(`/notifications/${item._id}/read`)
                    )
            );
        } else {
            await Promise.all(
                reminders
                    .filter((item) => !item.isRead)
                    .map((item) =>
                        api.put(`/reminders/${item._id}/read`)
                    )
            );
        }

        await fetchNotifications();
    } catch (error) {
        console.error("Failed to mark all notifications as read:", error);
    }
};

    return (
        <header className="top-header">

            {/* LOGO */}

            <div className="logo-section">
                <h2>DOCMitra AI</h2>
            </div>


            {/* HEADER ACTIONS */}

            <div className="header-actions">

                {/* NOTIFICATIONS */}

                <div
                    className="notification-wrapper"
                    onClick={() =>
                        setShowNotifications(!showNotifications)
                    }
                >
                    <span className="notification-icon">
                        🔔
                    </span>

                    {unreadCount > 0 && (
                        <span className="notification-badge">
                            {unreadCount}
                        </span>
                    )}
                </div>


                {/* PROFILE */}

                <div
                    className="profile"
                    onClick={() =>
                        setShowProfile(!showProfile)
                    }
                >
                    <span>
                        Welcome {faculty?.role === "admin" ? "ADMIN" : faculty?.name?.toUpperCase()}
                    </span>

                    <span className="profile-avatar">
                        {profilePhotoUrl ? (
                            <img src={profilePhotoUrl} alt="Profile" />
                        ) : (
                            "👤"
                        )}
                    </span>

                    <span>▼</span>
                </div>


                {/* NOTIFICATION DROPDOWN */}

{showNotifications && (
    <div className="notification-dropdown">

            <div className="notification-dropdown-header">
                <strong>Notifications</strong>
            
                <div className="notification-header-actions">
                    <button
                        type="button"
                        className="mark-all-read-button"
                        onClick={markAllNotificationsRead}
                    >
                        Mark all as read
                    </button>
            
                    <button
                        type="button"
                        className="notification-close-button"
                        onClick={() => setShowNotifications(false)}
                    >
                        ✕
                    </button>
                </div>
            </div>

        {faculty?.role === "admin" ? (

            /* ================= ADMIN NOTIFICATIONS ================= */

            reminders.length === 0 ? (
                <div className="empty-notifications">
                    <div>✓</div>
                    <p>No notifications</p>
                    <span>You're all caught up.</span>
                </div>
            ) : (
                <div className="notification-list">

                    {reminders
                        .slice(0, 5)
                        .map((notification) => (
                            <div
                                className={`notification-item ${
                                    !notification.isRead
                                        ? "unread"
                                        : ""
                                }`}
                                key={notification._id}
                                onClick={async () => {
                                    try {
                                        await api.put(
                                            `/notifications/${notification._id}/read`
                                        );

                                        fetchNotifications();
                                    } catch (error) {
                                        console.error(
                                            "Failed to mark notification as read:",
                                            error
                                        );
                                    }
                                }}
                            >

                                <div className="notification-item-icon">
                                    🔔
                                </div>

                                <div className="notification-item-content">

                                    <strong>
                                        {notification.title}
                                    </strong>

                                    <span>
                                        {notification.message}
                                    </span>

                                    <small>
                                        {new Date(
                                            notification.createdAt
                                        ).toLocaleString("en-IN", {
                                            day: "numeric",
                                            month: "short",
                                            year: "numeric",
                                            hour: "numeric",
                                            minute: "2-digit",
                                        })}
                                    </small>

                                </div>

                                {!notification.isRead && (
                                    <span className="unread-dot"></span>
                                )}

                            </div>
                        ))}

                </div>
            )

        ) : (

            /* ================= FACULTY REMINDERS ================= */

            reminders.filter(
                (reminder) =>
                    reminder.status !== "Completed"
            ).length === 0 ? (
                <div className="empty-notifications">
                    <div>✓</div>
                    <p>No notifications</p>
                    <span>You're all caught up.</span>
                </div>
            ) : (
                <div className="notification-list">

                    {reminders
                        .filter(
                            (reminder) =>
                                reminder.status !== "Completed"
                        )
                        .slice(0, 5)
                        .map((reminder) => (
                            <div
                                className={`notification-item ${
                                    !reminder.isRead
                                        ? "unread"
                                        : ""
                                }`}
                                key={reminder._id}
                                onClick={async () => {
                                    try {
                                        await api.put(
                                            `/reminders/${reminder._id}/read`
                                        );

                                        fetchNotifications();
                                    } catch (error) {
                                        console.error(
                                            "Failed to mark reminder as read:",
                                            error
                                        );
                                    }
                                }}
                            >

                                <div className="notification-item-icon">
                                    🔔
                                </div>

                                <div className="notification-item-content">

                                    <strong>
                                        {reminder.title}
                                    </strong>

                                    <span>
                                        Due{" "}
                                        {new Date(
                                            reminder.dueDate
                                        ).toLocaleDateString(
                                            "en-IN",
                                            {
                                                day: "numeric",
                                                month: "short",
                                                year: "numeric",
                                            }
                                        )}
                                    </span>

                                </div>

                                {!reminder.isRead && (
                                    <span className="unread-dot"></span>
                                )}

                            </div>
                        ))}

                </div>
            )

        )}

    </div>
)}


                    {/* PROFILE DROPDOWN */}
                    
                    {showProfile && (
                        <div className="profile-dropdown">
                    
                            <div className="profile-dropdown-header">
                    
                                <div className="profile-dropdown-avatar">
                                    {profilePhotoUrl ? (
                                        <img src={profilePhotoUrl} alt="Profile" />
                                    ) : (
                                        "👤"
                                    )}
                                </div>
                    
                                <div>
                                    <strong>
                                        {faculty?.name?.toUpperCase() || "USER"}
                                    </strong>
                                    
                                    <span>
                                        {faculty?.role === "admin"
                                            ? "Administrator"
                                            : faculty?.designation || "Faculty"}
                                    </span>
                                </div>
                    
                            </div>
                    
                    
                            <Link
                                to="/profile"
                                className="profile-dropdown-item"
                                onClick={() => setShowProfile(false)}
                            >
                                👤
                    
                                <div>
                                    <strong>My Profile</strong>
                    
                                    <span>
                                        View your profile
                                    </span>
                                </div>
                            </Link>
                    
                    
                            <Link
                                to="/change-password"
                                className="profile-dropdown-item"
                                onClick={() => setShowProfile(false)}
                            >
                                🔐
                    
                                <div>
                                    <strong>Change Password</strong>
                    
                                    <span>
                                        Update your password
                                    </span>
                                </div>
                            </Link>
                    
                    
                            <button
                                className="logout-button"
                                onClick={() => {
                                    localStorage.removeItem("token");
                                    localStorage.removeItem("user");
                                    window.location.href = "/";
                                }}
                            >
                                Log Out
                            </button>
                    
                        </div>
                    )}

            </div>

        </header>
    );
};

export default Header;