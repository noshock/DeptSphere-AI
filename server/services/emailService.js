// Sends emails (password reset OTP).
//
// Render's free plan blocks the normal email ports (SMTP), so when a
// BREVO_API_KEY is set the email goes through Brevo's HTTPS API instead.
// Without that key it uses Gmail SMTP as before (works on a laptop).

require("dotenv").config();
const nodemailer = require("nodemailer");

const TIMEOUT_MS = 15000; // give up after 15 seconds instead of loading forever
const SENDER_NAME = "DOCMitra AI";

const gmailTransporter = nodemailer.createTransport({
    service: "gmail",
    auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS,
    },
    connectionTimeout: TIMEOUT_MS,
    greetingTimeout: TIMEOUT_MS,
    socketTimeout: TIMEOUT_MS,
});

const sendWithBrevo = async ({ to, subject, html }) => {
    const response = await fetch("https://api.brevo.com/v3/smtp/email", {
        method: "POST",
        headers: {
            "api-key": process.env.BREVO_API_KEY,
            "Content-Type": "application/json",
            Accept: "application/json",
        },
        body: JSON.stringify({
            sender: {
                name: SENDER_NAME,
                // must be a sender verified in Brevo
                email: process.env.BREVO_SENDER || process.env.EMAIL_USER,
            },
            to: [{ email: to }],
            subject,
            htmlContent: html,
        }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
    });

    if (!response.ok) {
        throw new Error(
            `Brevo error ${response.status}: ${await response.text()}`
        );
    }
};

const sendEmail = async ({ to, subject, html }) => {
    if (process.env.BREVO_API_KEY) {
        return sendWithBrevo({ to, subject, html });
    }

    return gmailTransporter.sendMail({
        from: `"${SENDER_NAME}" <${process.env.EMAIL_USER}>`,
        to,
        subject,
        html,
    });
};

module.exports = { sendEmail };
