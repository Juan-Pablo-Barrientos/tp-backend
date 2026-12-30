import express from "express";
import * as authorsControllers from "../controllers/authorsControllers";
const router = express.Router();

// Detalle de Autor (B4, lectura pública vía publicReads en routes/index):
// recurso sin ABMC propio, por eso no coincide con ningún ABMC creado.
router.get("/:id/detail", authorsControllers.getAuthorDetail);
export default router;
