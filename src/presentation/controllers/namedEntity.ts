// Alta compartida de entidades con nombre unico (categories/provinces):
// recorta el nombre, exige no vacio (400), rechaza el duplicado exacto ya
// recortado (409) y persiste con el nombre recortado. El controller solo
// mapea el resultado a `res`; los errores de DB propagan para que el catch
// del controller responda el 500 canonico.
export type NamedEntityResult<Instance> =
  | { ok: true; instance: Instance }
  | { ok: false; status: 400 | 409; message: string };

interface NamedModel<Instance> {
  findOne(options: { where: { name: string } }): Promise<unknown>;
  build(values: Record<string, unknown>): Instance & { save(): Promise<unknown> };
}

export const createNamedEntity = async <Instance>(
  model: NamedModel<Instance>,
  body: object,
  duplicateMessage: string,
): Promise<NamedEntityResult<Instance>> => {
  const values = (body ?? {}) as { name?: unknown } & Record<string, unknown>;
  const name =
    typeof values.name === "string" ? values.name.trim() : values.name;
  if (!name) {
    return { ok: false, status: 400, message: "name field is required." };
  }
  const existing = await model.findOne({ where: { name: name as string } });
  if (existing) {
    return { ok: false, status: 409, message: duplicateMessage };
  }
  const instance = model.build({ ...values, name: name as string });
  await instance.save();
  return { ok: true, instance };
};
