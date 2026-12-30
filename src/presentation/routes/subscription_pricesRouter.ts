import express from "express";
import { authorizeRoles } from "../../auth/middlewares/authorize.middleware";
import * as subscription_pricesControllers from "../controllers/subscription_pricesControllers";
const router = express.Router();

router.get("/", subscription_pricesControllers.getAllPrice);
router.get("/:effectiveDate", subscription_pricesControllers.getPriceByDate);
router.post("/", authorizeRoles(["Admin"]), subscription_pricesControllers.addPrice);
router.put<{ effectiveDate: string }>("/:effectiveDate", authorizeRoles(["Admin"]), subscription_pricesControllers.updatePrice);
router.delete("/:effectiveDate", authorizeRoles(["Admin"]), subscription_pricesControllers.deletePrice);
export default router;
