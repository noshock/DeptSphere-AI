// Permanent file storage on Cloudinary.
//
// Files are still saved to the local "uploads" folder first (so nothing else
// in the app changes), then copied to Cloudinary under the same name, e.g.
//   uploads/1796211840678-672556977.pdf -> docmitra/1796211840678-672556977.pdf
//   uploads/profile/profile-<id>.jpg    -> docmitra/profile/profile-<id>.jpg
//
// When the local copy is missing (Render wipes its disk on restart), the
// /uploads route fetches the file back from Cloudinary.
//
// Turned on only when the Cloudinary keys are set; without them the app
// works exactly as before (local files only).

require("dotenv").config(); // this file loads before config/db.js
const fs = require("fs");
const path = require("path");
const cloudinary = require("cloudinary").v2;

const FOLDER = "docmitra";
const UPLOADS_DIR = path.join(__dirname, "..", "uploads");

const isEnabled = Boolean(
    process.env.CLOUDINARY_URL ||
        (process.env.CLOUDINARY_CLOUD_NAME &&
            process.env.CLOUDINARY_API_KEY &&
            process.env.CLOUDINARY_API_SECRET)
);

if (isEnabled && !process.env.CLOUDINARY_URL) {
    cloudinary.config({
        cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
        api_key: process.env.CLOUDINARY_API_KEY,
        api_secret: process.env.CLOUDINARY_API_SECRET,
        secure: true,
    });
}

// "uploads/a.pdf", "uploads\\a.pdf", "/uploads/profile/b.jpg" -> "a.pdf", "profile/b.jpg"
const toRelativePath = (filePath = "") =>
    String(filePath)
        .replace(/\\/g, "/")
        .replace(/^.*?uploads\//, "")
        .replace(/^\/+/, "");

// Stored as "raw" so PDFs, Word files and images are kept byte-for-byte
const toPublicId = (relativePath) => `${FOLDER}/${relativePath}`;

const uploadToCloud = async (localPath) => {
    if (!isEnabled) return null;

    const relativePath = toRelativePath(
        path.relative(UPLOADS_DIR, path.resolve(localPath))
    );

    return cloudinary.uploader.upload(localPath, {
        resource_type: "raw",
        public_id: toPublicId(relativePath),
        overwrite: true,
        invalidate: true,
    });
};

const deleteFromCloud = async (filePath) => {
    if (!isEnabled) return;

    try {
        await cloudinary.uploader.destroy(
            toPublicId(toRelativePath(filePath)),
            { resource_type: "raw", invalidate: true }
        );
    } catch (error) {
        console.error("Cloudinary delete failed:", error.message);
    }
};

// Signed download link: free Cloudinary accounts block normal public
// delivery of PDF files, but the server can always fetch its own files this way.
const getCloudUrl = (relativePath) =>
    cloudinary.utils.private_download_url(toPublicId(relativePath), "", {
        resource_type: "raw",
        type: "upload",
    });

// Express middleware: run after multer to copy the uploaded file(s) to Cloudinary
const storeUploadsInCloud = async (req, res, next) => {
    if (!isEnabled) return next();

    const files = [
        ...(req.file ? [req.file] : []),
        ...Object.values(req.files || {}).flat(),
    ];

    try {
        await Promise.all(files.map((file) => uploadToCloud(file.path)));
        next();
    } catch (error) {
        console.error("Cloudinary upload failed:", error.message);
        res.status(500).json({
            message: "Could not store the file. Please try again.",
        });
    }
};

const CONTENT_TYPES = {
    ".pdf": "application/pdf",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".webp": "image/webp",
    ".txt": "text/plain; charset=utf-8",
    ".doc": "application/msword",
    ".docx":
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ".ppt": "application/vnd.ms-powerpoint",
    ".pptx":
        "application/vnd.openxmlformats-officedocument.presentationml.presentation",
};

// Express handler for /uploads/... when the file isn't on the local disk
const serveFromCloud = async (req, res, next) => {
    if (!isEnabled || req.method !== "GET") return next();

    const relativePath = toRelativePath(decodeURIComponent(req.path));

    if (!relativePath || relativePath.includes("..")) return next();

    try {
        const response = await fetch(getCloudUrl(relativePath));

        if (!response.ok) return next();

        const extension = path.extname(relativePath).toLowerCase();

        res.setHeader(
            "Content-Type",
            CONTENT_TYPES[extension] || "application/octet-stream"
        );
        res.setHeader("Content-Disposition", "inline");
        res.setHeader("Cache-Control", "no-cache");

        const file = Buffer.from(await response.arrayBuffer());

        // Keep a local copy so the next request is served straight from disk
        try {
            const localPath = path.join(UPLOADS_DIR, relativePath);
            fs.mkdirSync(path.dirname(localPath), { recursive: true });
            fs.writeFileSync(localPath, file);
        } catch (error) {
            console.error("Could not cache file locally:", error.message);
        }

        res.send(file);
    } catch (error) {
        console.error("Cloudinary fetch failed:", error.message);
        next();
    }
};

module.exports = {
    isEnabled,
    uploadToCloud,
    deleteFromCloud,
    storeUploadsInCloud,
    serveFromCloud,
    toRelativePath,
};
