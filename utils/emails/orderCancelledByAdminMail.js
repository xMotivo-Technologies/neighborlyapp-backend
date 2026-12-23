const resend = require("./resendClient");

// Specifically for controller/admin/orderModeration.js's adminCancelOrder —
// distinct from a buyer's own self-cancellation (which has no email today,
// only a push) because this one needs to explain why Neighborly's own team
// stepped in and cancelled it on the buyer's behalf, and state the true
// refund outcome rather than always claiming success. refundOrderPayment can
// legitimately leave refundAmount unset — either because the order was never
// actually paid (CANCELLABLE_STATUSES includes "pending_payment"), or
// because the Paystack refund call itself failed (see refundError) — and
// this must never tell a buyer they were refunded when they weren't.
const orderCancelledByAdminMail = async ({ email, firstName, orderId, reason, refundAmount, refundError, paymentWasCaptured }) => {
  let subject;
  let refundSentence;

  if (typeof refundAmount === "number") {
    subject = "Your order was cancelled and refunded";
    refundSentence = `A refund of ₦${refundAmount.toLocaleString()} has been issued to your original payment method.`;
  } else if (!paymentWasCaptured) {
    subject = "Your order was cancelled";
    refundSentence = "No payment had been collected for this order, so there's nothing to refund.";
  } else {
    subject = "Your order was cancelled — refund in progress";
    refundSentence =
      "We attempted to refund your payment but ran into an issue on our end. Our team has been notified and will process your refund shortly — no action needed from you.";
  }

  await resend.emails.send({
    from: process.env.RESEND_FROM_EMAIL,
    to: email,
    subject,
    html: `<p>Hi ${firstName || "there"},</p><p>Your order (${orderId}) has been cancelled by our team: ${reason}.</p><p>${refundSentence}</p><p>We're sorry for the inconvenience — contact support if you have any questions.</p>`,
  });
};

module.exports = orderCancelledByAdminMail;
