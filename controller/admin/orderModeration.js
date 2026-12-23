const OrderModel = require("../../models/Order");
const { CANCELLABLE_STATUSES, performOrderCancellation } = require("../order/orderController");
const { sendTemplateMail } = require("../../utils/emails/sendTemplateMail");
const orderCancelledByAdminMail = require("../../utils/emails/orderCancelledByAdminMail");

const DEFAULT_REASON = "No rider was available to complete this delivery";

// Admin override cancellation — for situations a buyer can't resolve on
// their own, most importantly a delivery nobody ever accepted. Reuses the
// exact same refund/delivery-cancel/notify logic as the buyer's own
// cancelOrder, just reachable by an admin on any order rather than only
// its own buyer, and defaults the reason to the scenario this exists for.
const adminCancelOrder = async (req, res) => {
  const { id } = req.params;
  const { reason } = req.body;

  try {
    const order = await OrderModel.findById(id);

    if (!order) {
      return res.status(404).json({ message: "Order not found" });
    }

    if (!CANCELLABLE_STATUSES.includes(order.status)) {
      return res.status(400).json({ message: `Order can no longer be cancelled (status: ${order.status})` });
    }

    const effectiveReason = reason || DEFAULT_REASON;
    await performOrderCancellation(order, { reason: effectiveReason });

    // performOrderCancellation already sent the generic push notification
    // (shared with the buyer's own self-cancel path) — this adds the email
    // specifically for the admin-initiated case, explaining why and stating
    // the true refund outcome (refundAmount is legitimately unset if the
    // order was never paid, or if the Paystack refund call itself failed —
    // see refundError — so this must never claim success it didn't achieve).
    sendTemplateMail({
      recipientId: order.buyer,
      mailFn: orderCancelledByAdminMail,
      orderId: order._id.toString(),
      reason: effectiveReason,
      refundAmount: order.refundAmount,
      refundError: order.refundError,
      paymentWasCaptured: order.paymentStatus === "success",
    });

    const responseMessage =
      typeof order.refundAmount === "number"
        ? "Order cancelled and refunded"
        : order.paymentStatus === "success"
          ? "Order cancelled — refund attempt failed, see refundError"
          : "Order cancelled (no payment had been captured, nothing to refund)";

    return res.status(200).json({ message: responseMessage, order });
  } catch (error) {
    console.error("Admin cancel order error:", error);
    return res.status(500).json({ message: "Server error" });
  }
};

module.exports = { adminCancelOrder };
