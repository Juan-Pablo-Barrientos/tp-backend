import express from "express";
import * as postsControllers from "../controllers/postsControllers";
const router = express.Router();
import multer from "multer";
// memoryStorage: el disco de serverless es read-only (mkdir public/images tiraba EROFS al importar).
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fieldSize: 50 * 1024 * 1024 },
});
const multerConfig = upload.fields([{ name: "myImage", maxCount: 1 }]);

router.post("/", multerConfig, postsControllers.addPosts);
router.get("/mostClicked", postsControllers.getMostClickedPosts);
router.get("/:id", postsControllers.getPostsById);
router.get("/", postsControllers.getAllPosts);
// as any: Express 5 tipa params como ParamsDictionary y choca con Request<IdParams> del controller
router.put("/:id", multerConfig, postsControllers.updatePosts as any);
router.delete("/:id", postsControllers.deletePosts);
router.get("/:id/autor", postsControllers.getPostsByIdWithAuthor);
export default router;
