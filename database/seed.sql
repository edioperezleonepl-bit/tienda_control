-- ============================================================================
-- Datos iniciales (Seed) para tienda de abarrotes / comercio variado
-- Idempotente: puede ejecutarse sin duplicar registros si la base está vacía.
-- ============================================================================

INSERT INTO users (name, role) VALUES
    ('Dueño', 'dueno'),
    ('Caja 1', 'vendedor'),
    ('Repositor', 'encargado')
ON CONFLICT (name) DO NOTHING;

INSERT INTO categories (name, icon, color, sort_order) VALUES
    ('Lácteos', '🥛', '#0284C7', 1),
    ('Bebidas', '🥤', '#DC2626', 2),
    ('Panadería', '🥖', '#D97706', 3),
    ('Abarrotes', '🛒', '#0F766E', 4),
    ('Limpieza', '🧼', '#2563EB', 5),
    ('Calzado / Chinelas', '🩴', '#7C3AED', 6),
    ('Varios', '📦', '#475569', 7)
ON CONFLICT (name) DO NOTHING;

-- Insertar productos iniciales solo si aún no hay productos
INSERT INTO products (name, category_id, current_price, unit, brand, updated_by)
SELECT v.name, c.id, v.price, v.unit, v.brand, u.id
FROM (
    VALUES
        ('Leche entera 1L', 'Lácteos', 1.35, 'litro', 'Pil / La Serenísima'),
        ('Yogurt bebible 1L', 'Lácteos', 2.10, 'botella', 'Gloria'),
        ('Queso fresco por kilo', 'Lácteos', 6.50, 'kg', 'Artesanal'),
        ('Pan marraqueta / bollo', 'Panadería', 0.25, 'unidad', 'Horno del día'),
        ('Pan de molde blanco', 'Panadería', 2.20, 'bolsa', 'Bimbo'),
        ('Coca-Cola 2L retornable', 'Bebidas', 2.40, 'botella', 'Coca-Cola'),
        ('Agua mineral sin gas 2L', 'Bebidas', 1.10, 'botella', 'Vital'),
        ('Cerveza rubia lata 355ml', 'Bebidas', 1.50, 'lata', 'Paceña / Quilmes'),
        ('Harina de trigo 000 1kg', 'Abarrotes', 1.25, 'paquete', 'Blanca Flor'),
        ('Azúcar blanca 1kg', 'Abarrotes', 1.30, 'bolsa', 'Guabirá'),
        ('Aceite vegetal 1L', 'Abarrotes', 2.65, 'botella', 'Fino'),
        ('Huevos frescos maple x30', 'Abarrotes', 5.20, 'maple', 'Granja'),
        ('Detergente en polvo 800g', 'Limpieza', 2.30, 'bolsa', 'OMO'),
        ('Chinelas goma clásicas', 'Calzado / Chinelas', 4.50, 'par', 'Havaianas / Genérica')
) AS v(name, cat_name, price, unit, brand)
JOIN categories c ON c.name = v.cat_name
JOIN users u ON u.name = 'Dueño'
WHERE NOT EXISTS (SELECT 1 FROM products LIMIT 1);

-- Faltantes de ejemplo solo si la tabla shortages está vacía
INSERT INTO shortages (product_id, status, urgency, suggested_qty, note, reported_by, updated_by)
SELECT p.id, v.status, v.urgency, v.qty, v.note, u.id, u.id
FROM (
    VALUES
        ('Leche entera 1L', 'pendiente', 'urgente', '24 unidades (2 cajas)', 'Quedan solo 2 cajas en heladera', 'Caja 1'),
        ('Pan marraqueta / bollo', 'pendiente', 'urgente', '60 unidades', 'Pedir refuerzo de la tarde', 'Caja 1'),
        ('Chinelas goma clásicas', 'pendiente', 'alta', '6 pares', 'Talla 38/39 y 40/41 negro/azul', 'Repositor'),
        ('Harina de trigo 000 1kg', 'pendiente', 'normal', '1 fardo x10', 'Pedir al proveedor del jueves', 'Repositor'),
        ('Coca-Cola 2L retornable', 'pedido', 'alta', '3 cajones', 'Confirmado con preventista, llega mañana', 'Dueño')
) AS v(prod_name, status, urgency, qty, note, user_name)
JOIN products p ON p.name = v.prod_name
JOIN users u ON u.name = v.user_name
WHERE NOT EXISTS (SELECT 1 FROM shortages LIMIT 1);

-- Historial y notificación inicial de ejemplo
WITH inserted_hist AS (
    INSERT INTO price_history (product_id, old_price, new_price, reason, changed_by)
    SELECT p.id, 1.20, 1.35, 'Suba de proveedor lácteo', u.id
    FROM products p
    JOIN users u ON u.name = 'Dueño'
    WHERE p.name = 'Leche entera 1L'
      AND NOT EXISTS (SELECT 1 FROM price_history LIMIT 1)
    RETURNING id, product_id, old_price, new_price, changed_by
)
INSERT INTO notifications (type, product_id, price_history_id, title, body, metadata, created_by)
SELECT
    'price_changed',
    ih.product_id,
    ih.id,
    'Precio actualizado: Leche entera 1L',
    'Cambió de $1.20 a $1.35 (Suba de proveedor lácteo)',
    jsonb_build_object(
        'product_name', 'Leche entera 1L',
        'old_price', ih.old_price,
        'new_price', ih.new_price,
        'changed_by_name', 'Dueño'
    ),
    ih.changed_by
FROM inserted_hist ih;
