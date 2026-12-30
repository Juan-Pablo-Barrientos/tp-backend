import { Request, Response } from "express";
import { MessageResponse } from "../../auth/responses/Message.response";
import { IdParams } from "../../contracts/common/id_param";
import { ErrorHelper } from "../../core/helpers/error.helper";
import * as models from "../../models/index";

// B4 (nota adicional): detalle de Autor. "Autor" es un recurso sin ABMC
// propio (no hay CRUD /authors): es una vista sobre User+Posts que devuelve
// más que cualquier listado — el autor sin datos sensibles, estadísticas y
// desglose de sus notas por categoría y provincia. El :id se obtiene de un
// elemento del listado de notas (user.id / userId), igual que el Detalle 1.
const publicUserAttributes = { exclude: ["password", "email", "phoneNumber"] };

interface AuthorPostRow {
  clicks: number | null;
  categoryId: number;
  provinceId: number;
  category?: { id: number; name: string } | null;
  province?: { id: number; name: string } | null;
}

const getAuthorDetail = async (req: Request<IdParams>, res: Response<MessageResponse<unknown>>) => {
  try {
    const author = await models.User.findByPk(req.params.id, { attributes: publicUserAttributes });
    if (!author) {
      return res.status(404).json(MessageResponse.Error("Author not found"));
    }
    const role = author.getDataValue("role") as string;
    if (role !== "Author" && role !== "Admin") {
      return res.status(404).json(MessageResponse.Error("Author not found"));
    }

    const posts = await models.Posts.findAll({
      where: { userId: author.getDataValue("id") as number },
      include: [
        { model: models.Categories, attributes: ["id", "name"] },
        { model: models.Provinces, attributes: ["id", "name"] },
      ],
      order: [["postDate", "DESC"]],
      limit: 50,
    });
    const rows = posts.map((post: { toJSON(): unknown }) => post.toJSON()) as unknown as AuthorPostRow[];

    const totalClicks = rows.reduce((acc, p) => acc + (p.clicks ?? 0), 0);
    const dates = rows
      .map((p) => (p as unknown as { postDate: string | Date | null }).postDate)
      .filter((d): d is string | Date => d != null)
      .sort((a, b) => new Date(a).getTime() - new Date(b).getTime());

    const breakdown = (
      pick: (p: AuthorPostRow) => { id: number; name: string } | null | undefined,
    ) => {
      const byId = new Map<number, { id: number; name: string; postsCount: number; totalClicks: number }>();
      for (const row of rows) {
        const entity = pick(row);
        if (!entity) continue;
        const current = byId.get(entity.id) ?? { id: entity.id, name: entity.name, postsCount: 0, totalClicks: 0 };
        current.postsCount += 1;
        current.totalClicks += row.clicks ?? 0;
        byId.set(entity.id, current);
      }
      return [...byId.values()].sort((a, b) => b.postsCount - a.postsCount);
    };

    const categories = breakdown((p) => p.category ?? null);
    const provinces = breakdown((p) => p.province ?? null);

    return res.status(200).json(MessageResponse.Ok({
      author: author.toJSON(),
      stats: {
        totalPosts: rows.length,
        totalClicks,
        categoriesCount: categories.length,
        provincesCount: provinces.length,
        firstPostDate: dates[0] ?? null,
        lastPostDate: dates[dates.length - 1] ?? null,
      },
      posts,
      categories,
      provinces,
    }));
  } catch (error) {
    return res.status(500).json(ErrorHelper.Handle(error));
  }
};

export { getAuthorDetail };
