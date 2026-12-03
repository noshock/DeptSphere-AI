const express = require("express");
const cors = require("cors");
const path = require("path");
const fs = require("fs");
const session = require("express-session");
const { serveFromCloud, isEnabled: cloudEnabled } = require("./services/cloudStorage");

const app = express();

// Render sits behind a proxy; this keeps sessions (CAPTCHA, OTP) working over https
app.set("trust proxy", 1);


app.use(
    "/uploads",
    express.static(path.join(__dirname, "uploads"))
);

const connectDB = require("./config/db");
const authRoutes = require("./routes/authRoutes");
const facultyRoutes = require("./routes/facultyRoutes");
const notificationRoutes = require("./routes/notificationRoutes");
const repositoryRoutes = require("./routes/RepositoryRoutes");
const reminderRoutes = require("./routes/reminderRoutes");
console.log("REMINDER ROUTES LOADED");
const aiRoutes = require("./routes/aiRoutes");
const adminAIRoutes = require("./routes/adminAIRoutes");
const aiUploadRoutes = require("./routes/aiUploadRoutes");
const studentForumAIRoutes = require("./routes/studentForumAIRoutes");
const captchaRoutes = require("./routes/captchaRoutes");



app.use(
    cors({
        origin: "http://localhost:5173",
        credentials: true,
    })
);
app.use(express.json());

// Serve uploaded files
app.use(
    "/uploads",
    express.static(path.join(__dirname, "uploads"), {
        setHeaders: (res, filePath) => {
            if (path.extname(filePath).toLowerCase() === ".pdf") {
                res.setHeader("Content-Type", "application/pdf");
                res.setHeader(
                    "Content-Disposition",
                    "inline"
                );
            }
        },
    })
);

// Files missing on this server (Render wipes its disk) come from Cloudinary
app.use("/uploads", serveFromCloud);

app.use(
    session({
        secret: process.env.JWT_SECRET,
        resave: false,
        saveUninitialized: true,
        cookie: {
            maxAge: 5 * 60 * 1000, // 5 minutes
        },
    })
);

app.use("/api/captcha", captchaRoutes);

// Render (and most hosts) give the port in PORT; locally it stays 5000
const PORT = process.env.PORT || 5000;

connectDB();

app.use("/api/auth", authRoutes);
app.use("/api/faculty", facultyRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/repository", repositoryRoutes);
app.use("/api/reminders", reminderRoutes);
app.use("/api/ai", aiRoutes);
app.use("/api/admin-ai", adminAIRoutes);
app.use("/api/ai-upload", aiUploadRoutes);
app.use(
    "/api/student-forum-ai",
    studentForumAIRoutes
);

// When hosted, the built React app (client/dist) is served from here too,
// so the whole project runs from one link.
const clientDist = path.join(__dirname, "..", "client", "dist");

if (fs.existsSync(path.join(clientDist, "index.html"))) {
    app.use(express.static(clientDist));

    // Any other page (e.g. /repository) loads the React app
    app.use((req, res, next) => {
        if (
            req.method !== "GET" ||
            req.path.startsWith("/api") ||
            req.path.startsWith("/uploads")
        ) {
            return next();
        }

        res.sendFile(path.join(clientDist, "index.html"));
    });
} else {
    app.get("/", (req, res) => {
        res.send("Welcome to DeptSphere AI Backend");
    });
}

app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
    console.log(`Cloudinary file storage: ${cloudEnabled ? "ON" : "OFF"}`);
});