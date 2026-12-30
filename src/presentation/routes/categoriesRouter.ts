import express from "express";
import { authorizeRoles } from "../../auth/middlewares/authorize.middleware";
import * as categoriesController from "../controllers/categoriesController";
const router = express.Router();

// Lecturas públicas (publicReads en routes/index); escrituras solo Admin.
router.get("/:id", categoriesController.getCategoriesById);
router.get("/", categoriesController.getAllCategories);
router.post("/", authorizeRoles(["Admin"]), categoriesController.addCategories);
router.delete<{ id: string }>("/:id", authorizeRoles(["Admin"]), categoriesController.deleteCategories);
router.put<{ id: string }>("/:id", authorizeRoles(["Admin"]), categoriesController.updateCategories);
export default router;
