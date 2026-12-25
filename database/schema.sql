-- ============================================================================
-- Esquema PostgreSQL: Sistema Rápido de Faltantes y Precios para Tienda
-- Compatible con PostgreSQL 13+ (probado para 13 y 17)
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE EXTENSION IF NOT EXISTS unaccent;

-- 1. Usuarios / Operadores de mostrador y móvil
CREATE TABLE IF NOT EXISTS users (
    id          SERIAL PRIMARY KEY,
    name        VARCHAR(80) NOT NULL UNIQUE,
    role        VARCHAR(20) NOT NULL DEFAULT 'vendedor'
                CHECK (role IN ('dueno', 'encargado', 'vendedor')),
    pin_hash    VARCHAR(255),
    fcm_token   TEXT, -- Para notificaciones push nativas en Flutter (Fase 3)
    active      BOOLEAN NOT NULL DEFAULT TRUE,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Categorías flexibles (Alimentos, Bebidas, Chinelas, Limpieza, etc.)
CREATE TABLE IF NOT EXISTS categories (
    id          SERIAL PRIMARY KEY,
    name        VARCHAR(60) NOT NULL UNIQUE,
    icon        VARCHAR(16) NOT NULL DEFAULT '📦',
    color       VARCHAR(20) NOT NULL DEFAULT '#0F766E',
    sort_order  INTEGER NOT NULL DEFAULT 0,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Catálogo visual de productos
CREATE TABLE IF NOT EXISTS products (
    id            SERIAL PRIMARY KEY,
    name          VARCHAR(140) NOT NULL,
    category_id   INTEGER REFERENCES categories(id) ON DELETE SET NULL,
    current_price NUMERIC(10, 2) NOT NULL DEFAULT 0.00
                  CHECK (current_price >= 0),
    box_price     NUMERIC(10, 2)
                  CHECK (box_price IS NULL OR box_price >= 0),
    box_label     VARCHAR(40),
    unit          VARCHAR(40) NOT NULL DEFAULT 'unidad',
    brand         VARCHAR(80),
    image_url      TEXT,
    image_adjusted BOOLEAN NOT NULL DEFAULT FALSE,
    search_text    TEXT NOT NULL DEFAULT '',
    active        BOOLEAN NOT NULL DEFAULT TRUE,
    updated_by    INTEGER REFERENCES users(id) ON DELETE SET NULL,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Trigger para mantener search_text normalizado (sin acentos y en minúsculas)
-- Se usa trigger PL/pgSQL en lugar de columna generada porque unaccent() es STABLE.
CREATE OR REPLACE FUNCTION fn_products_before_write()
RETURNS TRIGGER AS $$
BEGIN
    NEW.search_text := lower(
        unaccent(
            trim(
                COALESCE(NEW.name, '') || ' ' ||
                COALESCE(NEW.brand, '') || ' ' ||
                COALESCE(NEW.unit, '')
            )
        )
    );
    NEW.updated_at := NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_products_search_text ON products;
CREATE TRIGGER trg_products_search_text
    BEFORE INSERT OR UPDATE ON products
    FOR EACH ROW
    EXECUTE FUNCTION fn_products_before_write();

-- Índices para búsqueda instantánea en mostrador/celular
CREATE INDEX IF NOT EXISTS idx_products_search_trgm
    ON products USING GIN (search_text gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_products_active_category
    ON products (active, category_id, name);

-- 4. Lista de faltantes y pedidos
CREATE TABLE IF NOT EXISTS shortages (
    id            SERIAL PRIMARY KEY,
    product_id    INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    status        VARCHAR(20) NOT NULL DEFAULT 'pendiente'
                  CHECK (status IN ('pendiente', 'pedido', 'resuelto')),
    urgency       VARCHAR(16) NOT NULL DEFAULT 'normal'
                  CHECK (urgency IN ('normal', 'alta', 'urgente')),
    suggested_qty VARCHAR(40),
    note          VARCHAR(240),
    reported_by   INTEGER REFERENCES users(id) ON DELETE SET NULL,
    updated_by    INTEGER REFERENCES users(id) ON DELETE SET NULL,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    ordered_at    TIMESTAMPTZ,
    resolved_at   TIMESTAMPTZ,
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE OR REPLACE FUNCTION fn_shortages_timestamps()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at := NOW();

    IF TG_OP = 'INSERT' THEN
        IF NEW.status = 'pedido' AND NEW.ordered_at IS NULL THEN
            NEW.ordered_at := NOW();
        ELSIF NEW.status = 'resuelto' AND NEW.resolved_at IS NULL THEN
            NEW.resolved_at := NOW();
        END IF;
    ELSIF TG_OP = 'UPDATE' AND NEW.status IS DISTINCT FROM OLD.status THEN
        IF NEW.status = 'pedido' THEN
            NEW.ordered_at := COALESCE(NEW.ordered_at, NOW());
        ELSIF NEW.status = 'resuelto' THEN
            NEW.resolved_at := NOW();
        ELSIF NEW.status = 'pendiente' THEN
            NEW.ordered_at := NULL;
            NEW.resolved_at := NULL;
        END IF;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_shortages_timestamps ON shortages;
CREATE TRIGGER trg_shortages_timestamps
    BEFORE INSERT OR UPDATE ON shortages
    FOR EACH ROW
    EXECUTE FUNCTION fn_shortages_timestamps();

CREATE INDEX IF NOT EXISTS idx_shortages_status_created
    ON shortages (status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_shortages_product_status
    ON shortages (product_id, status);

-- 5. Historial inmutable de cambios de precio
CREATE TABLE IF NOT EXISTS price_history (
    id          SERIAL PRIMARY KEY,
    product_id  INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    old_price   NUMERIC(10, 2) NOT NULL,
    new_price   NUMERIC(10, 2) NOT NULL,
    price_type  VARCHAR(16) NOT NULL DEFAULT 'unit'
                CHECK (price_type IN ('unit', 'box')),
    reason      VARCHAR(160),
    changed_by  INTEGER REFERENCES users(id) ON DELETE SET NULL,
    changed_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_price_history_product_date
    ON price_history (product_id, changed_at DESC);

-- 6. Notificaciones para todo el equipo (cambios de precio y alertas)
CREATE TABLE IF NOT EXISTS notifications (
    id               SERIAL PRIMARY KEY,
    type             VARCHAR(24) NOT NULL DEFAULT 'price_changed'
                     CHECK (type IN ('price_changed', 'shortage_urgent', 'system')),
    product_id       INTEGER REFERENCES products(id) ON DELETE CASCADE,
    price_history_id INTEGER REFERENCES price_history(id) ON DELETE CASCADE,
    title            VARCHAR(140) NOT NULL,
    body             VARCHAR(300) NOT NULL,
    metadata         JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_by       INTEGER REFERENCES users(id) ON DELETE SET NULL,
    created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notifications_created_desc
    ON notifications (created_at DESC);

-- 7. Control de lectura de notificaciones por usuario
CREATE TABLE IF NOT EXISTS notification_reads (
    notification_id INTEGER NOT NULL REFERENCES notifications(id) ON DELETE CASCADE,
    user_id         INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    read_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (notification_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_notification_reads_user
    ON notification_reads (user_id, notification_id);

-- 8. Clientes de fiados (cuentas por cobrar simples)
CREATE TABLE IF NOT EXISTS clientes_fiado (
    id         SERIAL PRIMARY KEY,
    nombre     VARCHAR(120) NOT NULL,
    referencia VARCHAR(160),
    creado_en  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_clientes_fiado_nombre_trgm
    ON clientes_fiado USING GIN (lower(nombre) gin_trgm_ops);

-- 9. Registro de fiados (Pendiente o Pagado en 1 toque)
CREATE TABLE IF NOT EXISTS fiados (
    id              SERIAL PRIMARY KEY,
    cliente_id      INTEGER NOT NULL REFERENCES clientes_fiado(id) ON DELETE CASCADE,
    monto_total     NUMERIC(10, 2) NOT NULL CHECK (monto_total > 0),
    saldo_pendiente NUMERIC(10, 2) NOT NULL CHECK (saldo_pendiente >= 0),
    descripcion     TEXT NOT NULL,
    estado          VARCHAR(16) NOT NULL DEFAULT 'PENDIENTE'
                    CHECK (estado IN ('PENDIENTE', 'PAGADO')),
    creado_por      INTEGER REFERENCES users(id) ON DELETE SET NULL,
    pagado_por      INTEGER REFERENCES users(id) ON DELETE SET NULL,
    fecha_fiado     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    fecha_pago      TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_fiados_estado_fecha
    ON fiados (estado, fecha_fiado DESC);
CREATE INDEX IF NOT EXISTS idx_fiados_cliente
    ON fiados (cliente_id, estado);
