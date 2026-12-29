import express from "express";
import { authorizeRoles } from "../../auth/middlewares/authorize.middleware";
import * as poll_valuesController from "../controllers/poll_valuesControllers";
const router = express.Router();

router.get("/:id", poll_valuesController.getPollValuesById);
router.get("/", poll_valuesController.getAllPollValues);
router.post("/", authorizeRoles(["Admin"]), poll_valuesController.addPollValues);
router.put<{ id: string }>("/:id", authorizeRoles(["Admin"]), poll_valuesController.updatePollValues);
router.delete<{ id: string }>("/:id", authorizeRoles(["Admin"]), poll_valuesController.deletePollValues);
export default router;
