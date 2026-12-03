const Repository = require("../models/Repository");
const Notification = require("../models/Notification");
const Faculty = require("../models/Faculty");
const { deleteFromCloud } = require("../services/cloudStorage");
const ReferenceCounter = require("../models/ReferenceCounter");

// Same reference format as Student Forum documents, e.g. IT/SF/2026/119
const getDepartmentCode = (department = "") => {
    const normalized = department.trim().toLowerCase();

    if (normalized === "information technology" || normalized === "it") {
        return "IT";
    }

    if (normalized === "computer science" || normalized === "cs") {
        return "CS";
    }

    return normalized
        .split(/\s+/)
        .map((word) => word[0])
        .join("")
        .toUpperCase();
};

const generateReferenceNumber = async (userId, department) => {
    const year = new Date().getFullYear();

    const counter = await ReferenceCounter.findOneAndUpdate(
        { faculty: userId, year },
        { $inc: { sequence: 1 } },
        { new: true, upsert: true }
    );

    return `${getDepartmentCode(department)}/SF/${year}/${String(
        counter.sequence
    ).padStart(3, "0")}`;
};

// "even" / "EVEN" -> "Even", as the Repository model expects
const normalizeTerm = (term = "") => {
    const value = String(term).trim().toLowerCase();
    return value.charAt(0).toUpperCase() + value.slice(1);
};

// So symbols like "(" in a search are matched as plain text
const escapeRegex = (text = "") =>
    String(text).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const uploadFile = async (req, res) => {
    try {
        const {
            title,
            description,
            subject,
            department,
            session,
            term,
            category,
        } = req.body;

        if (!req.file) {
            return res.status(400).json({
                message: "No file uploaded",
            });
        }

        const faculty = await Faculty.findById(req.user.id).select(
            "name department"
        );

        const finalDepartment = faculty?.department || department;

        const referenceNumber = await generateReferenceNumber(
            req.user.id,
            finalDepartment
        );

        const repository = await Repository.create({
            title,
            description,
            subject,
            department: finalDepartment,
            session,
            term: normalizeTerm(term),
            category: category || "Other",
            referenceNumber,
            fileName: req.file.filename,
            fileUrl: req.file.path,
            fileType: req.file.mimetype,
            uploadedBy: req.user.id,
        });
if (req.user.role === "faculty") {
    const notification = await Notification.create({
        title: "New Document Uploaded",
        message: `${faculty?.name || "Faculty"} uploaded "${title}" — Session ${session}, Term ${term}`,
        type: "Document Upload",
        documentId: repository._id,
        recipientRole: "admin",
    });

    console.log("ADMIN NOTIFICATION CREATED:", notification._id);
}
        res.status(201).json({
            message: "File uploaded successfully",
            repository,
        });

    } catch (error) {
        res.status(500).json({
            message: error.message,
        });
    }
};

const getAllFiles = async (req, res) => {
    try {
        const filter = {};

        // Faculty can only see their own documents
        if (req.user.role === "faculty") {
            filter.uploadedBy = req.user.id;
        }

        const files = await Repository.find(filter)
            .populate("uploadedBy", "name email department")
            .sort({ createdAt: -1 });

        res.status(200).json(files);

    } catch (error) {
        res.status(500).json({
            message: error.message,
        });
    }
};

const deleteFile = async (req, res) => {
    try {
        const repository = await Repository.findById(req.params.id);

        if (!repository) {
            return res.status(404).json({
                message: "File not found",
            });
        }

        // Faculty can only delete their own documents
        if (
            req.user.role === "faculty" &&
            String(repository.uploadedBy) !== String(req.user.id)
        ) {
            return res.status(403).json({
                message: "You are not authorized to delete this document",
            });
        }

        const fs = require("fs");

        if (fs.existsSync(repository.fileUrl)) {
            fs.unlinkSync(repository.fileUrl);
        }

        // Also remove the permanent copy
        await deleteFromCloud(repository.fileUrl);

        await repository.deleteOne();

        res.status(200).json({
            message: "File deleted successfully",
        });

    } catch (error) {
        res.status(500).json({
            message: error.message,
        });
    }
};

const updateFile = async (req, res) => {
    try {
        const {
            title,
            description,
            subject,
            department,
            session,
            term,
            category,
        } = req.body;

        const repository = await Repository.findById(req.params.id);

        if (!repository) {
            return res.status(404).json({
                message: "File not found",
            });
        }

        // Faculty can only update their own documents
        if (
            req.user.role === "faculty" &&
            String(repository.uploadedBy) !== String(req.user.id)
        ) {
            return res.status(403).json({
                message: "You are not authorized to update this document",
            });
        }

        repository.title = title || repository.title;
        repository.description = description || repository.description;
        repository.subject = subject || repository.subject;
        repository.department = department || repository.department;
        repository.session = session || repository.session;
        repository.term = term || repository.term;
        repository.category = category || repository.category;

        await repository.save();

        res.status(200).json({
            message: "Repository updated successfully",
            repository,
        });

    } catch (error) {
        res.status(500).json({
            message: error.message,
        });
    }
};

const searchFiles = async (req, res) => {
    try {
        const { title } = req.query;

        const filter = {
            title: {
                $regex: escapeRegex(title),
                $options: "i",
            },
        };

        // Faculty can only search their own documents
        if (req.user.role === "faculty") {
            filter.uploadedBy = req.user.id;
        }

        const files = await Repository.find(filter)
            .populate("uploadedBy", "name email");

        res.status(200).json(files);

    } catch (error) {
        res.status(500).json({
            message: error.message,
        });
    }
};

const filterBySession = async (req, res) => {
    try {
        const { session, term } = req.query;

        const filter = {};

        if (session) {
            filter.session = session;
        }

        if (term) {
            filter.term = term;
        }

        // Faculty can only see their own documents
        if (req.user.role === "faculty") {
            filter.uploadedBy = req.user.id;
        }

        const files = await Repository.find(filter)
            .populate("uploadedBy", "name email");

        res.status(200).json(files);

    } catch (error) {
        res.status(500).json({
            message: error.message,
        });
    }
};

module.exports = {
    uploadFile,
    getAllFiles,
    deleteFile,
    updateFile,
    searchFiles,
    filterBySession,
};