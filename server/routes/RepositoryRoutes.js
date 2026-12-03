const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authMiddleware");
const upload = require("../middleware/uploadMiddleware");
const { storeUploadsInCloud } = require("../services/cloudStorage");
const {
    uploadFile,
    getAllFiles,
    deleteFile,
    updateFile,
    searchFiles,
    filterBySession,
} = require("../controllers/RepositoryController");

router.post(
    "/upload",
    authMiddleware,
    upload.single("file"),
    storeUploadsInCloud,
    uploadFile
);

router.get("/search", authMiddleware, searchFiles);
router.get("/filter/session", authMiddleware, filterBySession);
router.get("/", authMiddleware, getAllFiles);
router.delete("/:id", authMiddleware, deleteFile);
router.put("/:id", authMiddleware, updateFile);
module.exports = router;