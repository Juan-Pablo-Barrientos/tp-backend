/* eslint-disable @typescript-eslint/no-require-imports, no-undef */
// tsc no copia .ejs ni estáticos a dist/: sin este paso, el servidor
// compilado solo encuentra las vistas si src/ acompaña a dist/ en deploy.
const fs = require("fs");
const path = require("path");

const srcViews = path.resolve(__dirname, "..", "src", "core", "views");
const distViews = path.resolve(__dirname, "..", "dist", "core", "views");

if (!fs.existsSync(srcViews)) {
  console.error(`No existe ${srcViews}; ¿falta compilar o correr desde la raíz del repo?`);
  process.exit(1);
}
fs.mkdirSync(distViews, { recursive: true });
fs.cpSync(srcViews, distViews, { recursive: true });
console.log(`Assets copiados: ${srcViews} -> ${distViews}`);
