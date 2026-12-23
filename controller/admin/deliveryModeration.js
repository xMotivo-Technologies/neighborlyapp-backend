const DeliveryModel = require("../../models/Delivery");
const { getPagination, buildPaginationMeta } = require("../../utils/pagination");

// Minimal admin visibility into deliveries — just enough to find the ones
// that need a human to look at. ?stuck=true specifically surfaces
// deliveries that crossed sweepUnclaimedDeliveries's 30-minute escalation
// and are STILL unclaimed right now (a delivery that got rebroadcast/
// alerted but was then accepted naturally drops off this list, since its
// status/rider no longer match).
const listDeliveries = async (req, res) => {
  try {
    const { page, limit, skip } = getPagination(req.query);
    const { status, stuck } = req.query;

    const filter = {};
    if (status) filter.status = status;
    if (stuck === "true") {
      filter.status = "pending";
      filter.rider = null;
      filter.unclaimedEscalatedAt = { $ne: null };
    }

    const [deliveries, total] = await Promise.all([
      DeliveryModel.find(filter)
        .populate("buyer", "firstName lastName email phoneNumber")
        .populate("vendor", "businessName businessAddress")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      DeliveryModel.countDocuments(filter),
    ]);

    return res.status(200).json({
      data: deliveries,
      pagination: buildPaginationMeta({ page, limit, total }),
    });
  } catch (error) {
    console.error("List deliveries error:", error);
    return res.status(500).json({ message: "Server error" });
  }
};

module.exports = { listDeliveries };
