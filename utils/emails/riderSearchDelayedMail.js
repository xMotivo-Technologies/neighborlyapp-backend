const resend = require("./resendClient");

const riderSearchDelayedMail = async ({ email, firstName }) => {
  await resend.emails.send({
    from: process.env.RESEND_FROM_EMAIL,
    to: email,
    subject: "Still finding you a rider",
    html: `<p>Hi ${firstName || "there"},</p><p>It's taking a little longer than usual to find a rider for your delivery. We're still actively looking and will notify you the moment one accepts.</p><p>If this doesn't resolve soon, our team may reach out, or you can cancel the order from the app for a full refund.</p>`,
  });
};

module.exports = riderSearchDelayedMail;
