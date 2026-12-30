-- Datos de los seeders Sequelize (src/infrastructure/seeders/01..09), mismos ids y valores.
-- Idempotente: ON CONFLICT DO NOTHING (user_votes no tiene PK/unique: guarda NOT EXISTS).
-- Requiere schema.sql aplicado antes.

INSERT INTO users (id, email, name, surname, "postPermission", username, password, role, "phoneNumber", subscribed, path_img, bio) VALUES
  (1, 'admin@fakenews.local', 'Admin', 'Principal', true, 'admin', 'admin123', 'Admin', '+540000000001', true, 'https://picsum.photos/seed/user-admin/400/300', 'Administrador del sistema.'),
  (2, 'author@fakenews.local', 'Ana', 'Redactora', true, 'author', 'author123', 'Author', '+540000000002', true, 'https://picsum.photos/seed/user-author/400/300', 'Periodista enfocada en tecnologia y actualidad.'),
  (3, 'client@fakenews.local', 'Carlos', 'Lector', false, 'client', 'client123', 'Client', '+540000000003', false, 'https://picsum.photos/seed/user-client/400/300', NULL)
ON CONFLICT (id) DO NOTHING;

INSERT INTO categories (id, name) VALUES
  (1, 'Politica'), (2, 'Economia'), (3, 'Tecnologia'), (4, 'Deportes')
ON CONFLICT (id) DO NOTHING;

INSERT INTO provinces (id, name) VALUES
  (1, 'Buenos Aires'), (2, 'Cordoba'), (3, 'Santa Fe')
ON CONFLICT (id) DO NOTHING;

INSERT INTO "Cities" (id, name, "provinceId") VALUES
  (1, 'La Plata', 1), (2, 'Mar del Plata', 1), (3, 'Cordoba Capital', 2), (4, 'Rosario', 3)
ON CONFLICT (id) DO NOTHING;

INSERT INTO subscriptions_prices ("effectiveDate", price) VALUES
  ('2026-01-01 00:00:00', 1999.99),
  ('2026-06-01 00:00:00', 2499.99)
ON CONFLICT ("effectiveDate") DO NOTHING;

INSERT INTO "Polls" (id, description, "pollDate", "categoryId") VALUES
  (1, 'Te gusta leer noticias tecnologicas?', '2026-04-10', 3),
  (2, 'Crees que la economia mejorara este ano?', '2026-04-11', 2)
ON CONFLICT (id) DO NOTHING;

INSERT INTO poll_values (id, description, "PollId") VALUES
  (1, 'Si', 1), (2, 'No', 1), (3, 'A veces', 1),
  (4, 'Si', 2), (5, 'No', 2), (6, 'No se', 2)
ON CONFLICT (id) DO NOTHING;

INSERT INTO "Posts" (id, title, body, "requiresSubscription", path_img, clicks, "postDate", "provinceId", "categoryId", "userId") VALUES
  (1, 'Nuevas regulaciones para plataformas digitales', 'El congreso debate un nuevo marco para plataformas digitales en el pais.', false, 'https://picsum.photos/seed/post-1/900/500', 120, '2026-04-10 09:00:00', 1, 1, 2),
  (2, 'Inflacion mensual por debajo de lo esperado', 'Los ultimos datos mostraron una desaceleracion en los precios minoristas.', true, 'https://picsum.photos/seed/post-2/900/500', 240, '2026-04-11 11:15:00', 2, 2, 2),
  (3, 'Empresas locales aceleran proyectos de IA', 'El ecosistema de software local suma inversiones en inteligencia artificial.', false, 'https://picsum.photos/seed/post-3/900/500', 310, '2026-04-11 14:30:00', 3, 3, 2),
  (4, 'Resumen deportivo del fin de semana', 'Resultados destacados de los principales torneos nacionales.', false, 'https://picsum.photos/seed/post-4/900/500', 95, '2026-04-12 08:45:00', 1, 4, 1)
ON CONFLICT (id) DO NOTHING;

INSERT INTO user_votes ("pollId", "pollValueId", "userId")
SELECT v."pollId", v."pollValueId", v."userId" FROM (VALUES
  (1, 1, 1), (1, 2, 2), (1, 1, 3), (2, 4, 1), (2, 5, 2)
) AS v("pollId", "pollValueId", "userId")
WHERE NOT EXISTS (
  SELECT 1 FROM user_votes u
  WHERE u."pollId" = v."pollId" AND u."pollValueId" = v."pollValueId" AND u."userId" = v."userId"
);

-- Tras insertar ids explicitos, avanzar las secuencias IDENTITY.
SELECT setval(pg_get_serial_sequence('users', 'id'), COALESCE((SELECT MAX(id) FROM users), 1));
SELECT setval(pg_get_serial_sequence('categories', 'id'), COALESCE((SELECT MAX(id) FROM categories), 1));
SELECT setval(pg_get_serial_sequence('provinces', 'id'), COALESCE((SELECT MAX(id) FROM provinces), 1));
SELECT setval(pg_get_serial_sequence('"Cities"', 'id'), COALESCE((SELECT MAX(id) FROM "Cities"), 1));
SELECT setval(pg_get_serial_sequence('"Polls"', 'id'), COALESCE((SELECT MAX(id) FROM "Polls"), 1));
SELECT setval(pg_get_serial_sequence('poll_values', 'id'), COALESCE((SELECT MAX(id) FROM poll_values), 1));
SELECT setval(pg_get_serial_sequence('"Posts"', 'id'), COALESCE((SELECT MAX(id) FROM "Posts"), 1));
