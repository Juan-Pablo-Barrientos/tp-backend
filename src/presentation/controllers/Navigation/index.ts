import { Request, Response } from "express";

/**
 * Frontend SSR (EJS) dentro de este repo — Punto B5.
 *
 * Estos handlers NO leen la base de datos: solo entregan el shell HTML.
 * Los datos los pide el navegador a la propia API REST:
 *   - Listado:  GET /api/posts            (ver body/index.ejs)
 *   - Detalle:  GET /api/posts/:id/autor  (ver body/show.ejs)
 *   - Alta:     POST /api/posts          (ver body/create.ejs)
 *   - Edición:  PUT /api/posts/:id       (ver body/edit.ejs)
 *   - Baja:     DELETE /api/posts/:id    (ver body/show.ejs)
 */

const homeRender = async (req: Request, res: Response) => {
  return res.render("body/index");
};

const create = async (req: Request, res: Response) => {
  return res.render("body/create");
};

const postsShow = async (req: Request, res: Response) => {
  // Solo viaja el id: el detalle lo trae el navegador desde la API.
  return res.render("body/show", { id: req.params.id });
};

const postsEdit = async (req: Request, res: Response) => {
  // Solo viaja el id: la vista precarga el post desde la API.
  return res.render("body/edit", { id: req.params.id });
};

export { create, homeRender, postsEdit, postsShow };
