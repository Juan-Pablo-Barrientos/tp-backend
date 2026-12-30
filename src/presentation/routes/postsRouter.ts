import express from "express";
import { authorizeRoles } from "../../auth/middlewares/authorize.middleware";
import * as postsControllers from "../controllers/postsControllers";
const router = express.Router();
import multer from "multer";
// memoryStorage: el disco de serverless es read-only (mkdir public/images tiraba EROFS al importar).
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fieldSize: 50 * 1024 * 1024 },
});
const multerConfig = upload.fields([{ name: "myImage", maxCount: 1 }]);

// Escrituras: JWT (publicReads ya autenticó) + rol Autor/Admin. La
// propiedad (owner o Admin) se chequea en el controller.
router.post("/", authorizeRoles(["Author", "Admin"]), multerConfig, postsControllers.addPosts);
router.get("/mostClicked", postsControllers.getMostClickedPosts);
router.get("/:id", postsControllers.getPostsById);
router.get("/", postsControllers.getAllPosts);
// P=IdParams explicito: sin el generico, Express infiere ParamsDictionary
// (sin `id` requerido) y el handler tipado no compila (TS2769, era el error
// de tsc que marcaba la auditoria). Ver contracts/common/id_param.ts.
router.put<{ id: string }>("/:id", authorizeRoles(["Author", "Admin"]), multerConfig, postsControllers.updatePosts);
router.delete<{ id: string }>("/:id", authorizeRoles(["Author", "Admin"]), postsControllers.deletePosts);
router.get("/:id/autor", postsControllers.getPostsByIdWithAuthor);
// Vista explicita (POST publico, excepcion en publicReads): suma un click.
// El GET de detalle ya no incrementa el contador al leer.
router.post("/:id/view", postsControllers.registerPostView);
export default router;
