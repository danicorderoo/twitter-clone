-- Habilita la extensión trigram para búsqueda parcial eficiente con ILIKE.
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- Habilita unaccent para normalizar acentos en la búsqueda (josé ≡ jose).
CREATE EXTENSION IF NOT EXISTS unaccent;

-- Índice GIN trigram sobre lower(username) para búsqueda parcial insensible a mayúsculas.
CREATE INDEX IF NOT EXISTS "users_username_trgm_idx"
  ON "users" USING GIN (lower(username) gin_trgm_ops);

-- Índice GIN trigram sobre lower(display_name) para búsqueda parcial insensible a mayúsculas.
CREATE INDEX IF NOT EXISTS "users_display_name_trgm_idx"
  ON "users" USING GIN (lower(display_name) gin_trgm_ops);
