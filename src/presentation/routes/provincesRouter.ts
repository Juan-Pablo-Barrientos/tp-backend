import express from "express";
import { authorizeRoles } from "../../auth/middlewares/authorize.middleware";
import * as provincesControllers from "../controllers/provincesControllers";
const router = express.Router();

// Lecturas públicas (publicReads en routes/index); escrituras solo Admin.
router.get("/:id", provincesControllers.getProvincesById);
router.get("/", provincesControllers.getAllProvinces);
router.post("/", authorizeRoles(["Admin"]), provincesControllers.addProvinces);
router.put<{ id: string }>("/:id", authorizeRoles(["Admin"]), provincesControllers.updateProvinces);
router.delete<{ id: string }>("/:id", authorizeRoles(["Admin"]), provincesControllers.deleteProvinces);

export default router;
