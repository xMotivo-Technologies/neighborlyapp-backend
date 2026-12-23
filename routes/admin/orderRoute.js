const express = require("express");
const { verifyAdmin } = require("../../middleware/auth");
const { adminCancelOrder } = require("../../controller/admin/orderModeration");

const router = express.Router();

router.put("/orders/:id/cancel", verifyAdmin, adminCancelOrder);

module.exports = router;
