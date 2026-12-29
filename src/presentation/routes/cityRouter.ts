import express from "express";
import { authorizeRoles } from "../../auth/middlewares/authorize.middleware";
import * as cityController from "../controllers/cityController";
const router = express.Router();

router.get("/:id", cityController.getCitiesById);
router.get("/", cityController.getAllCities);
router.post("/", authorizeRoles(["Admin"]), cityController.addCities);
router.put<{ id: string }>("/:id", authorizeRoles(["Admin"]), cityController.updateCities);
router.delete<{ id: string }>("/:id", authorizeRoles(["Admin"]), cityController.deleteCities);
export default router;
