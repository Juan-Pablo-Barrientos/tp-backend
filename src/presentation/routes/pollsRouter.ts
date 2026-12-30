import express from "express";
import { authorizeRoles } from "../../auth/middlewares/authorize.middleware";
import * as pollsControllers from "../controllers/pollsControllers";
const router = express.Router();

// Lecturas públicas (publicReads en routes/index, igual que posts);
// escrituras solo Admin (los administradores cargan las encuestas).
router.post("/", authorizeRoles(["Admin"]), pollsControllers.addPolls);
router.get("/:id", pollsControllers.getPollsById);
router.get("/today/poll", pollsControllers.getTodaysPoll);
router.get("/", pollsControllers.getAllPolls);
router.put<{ id: string }>("/:id", authorizeRoles(["Admin"]), pollsControllers.updatePolls);
router.delete<{ id: string }>("/:id", authorizeRoles(["Admin"]), pollsControllers.deletePolls);
export default router;
