const express = require("express");
const { verifyAdmin } = require("../../middleware/auth");
const { listDeliveries } = require("../../controller/admin/deliveryModeration");

const router = express.Router();

router.get("/deliveries", verifyAdmin, listDeliveries);

module.exports = router;
