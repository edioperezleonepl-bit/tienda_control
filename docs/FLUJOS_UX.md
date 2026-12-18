# Flujos de Pantallas y Experiencia de Usuario (UX)

**Objetivo de diseño:** Cualquier empleado atendiendo en mostrador o caminando por los pasillos debe completar una acción en **menos de 5 segundos**, usando una sola mano en móvil o pocos clics en PC, sin menús profundos ni formularios largos.

---

## 1. Mapa de Navegación (3 Vistas Únicas)

En lugar de menús complejos, toda la app se resume en **3 pestañas principales** (barra inferior fija en celular, barra superior limpia en mostrador):

| Pestaña | Propósito | Acción Principal (1 toque) |
| :--- | :--- | :--- |
| **1. Faltantes** (Inicio) | Ver qué falta y qué pedir hoy. | Botón gigante **"+ Añadir faltante"** + **"Lista WhatsApp"**. |
| **2. Precios / Catálogo** | Consultar precios al instante con fotos y actualizar precios. | Buscador auto-enfocado + botones **"Cambiar precio"** y **"+ Faltante"**. |
| **3. Alertas** | Ver novedades de precios cambiados por el equipo. | Campana con contador rojo + botón **"Marcar todas leídas"**. |

En el encabezado siempre está visible el **selector rápido de usuario** (`Dueño`, `Caja 1`, `Repositor`) para registrar quién reportó el faltante o cambió el precio sin fricción de contraseñas complejas en mostrador.

---

## 2. Flujo 1: Registrar un Faltante al Instante (< 5 seg)

```mermaid
flowchart LR
    A["1. Toque en '+ Añadir faltante'<br/>(Botón principal siempre visible)"] --> B["2. Escribir 2-3 letras<br/>ej. 'lec' o 'chin'"]
    B --> C{¿Existe el producto?}
    C -->|Sí - 90% de casos| D["3. Tocar producto de la lista<br/>(con foto y precio visible)"]
    C -->|No - Producto nuevo| E["3b. Tocar 'Crear producto nuevo'<br/>Nombre + Categoría + Precio opc. + Foto"]
    D --> F["4. Opcional: Chip cantidad/urgencia<br/>o nota ('talla 38/39')"]
    E --> F
    F --> G["5. Guardar -> Aparece en Pendientes<br/>y sincroniza con todo el equipo"]
```

### Detalles UX clave en mostrador:
- **Campos opcionales por defecto:** Si alguien tiene prisa, solo selecciona el producto y toca **"Guardar faltante"** (urgencia `Normal` por defecto).
- **Chips táctiles de 1 toque:** En lugar de escribir mucho en el celular, botones rápidos para urgencia (`Normal`, `Alta`, `Urgente`) y cantidades típicas (`1 caja`, `1 bulto`, `6 u.`, `12 u.`, `Surtido`).
- **Creación al vuelo sin perder el flujo:** Si el producto no está en el catálogo (ej. llegó un modelo nuevo de chinelas), se crea ahí mismo dentro del modal sin salir de la pantalla de faltantes.

---

## 3. Flujo 2: Lista de Pedidos y Envío por WhatsApp

```mermaid
flowchart TD
    P["Vista 'Faltantes' -> Pestaña 'Pendientes'"] --> A["Revisar tarjetas:<br/>Foto + Nombre + Urgencia + Cantidad + Nota"]
    A --> B["Botón 'Lista WhatsApp'"]
    B --> C["Vista previa limpia agrupada por urgencia:<br/>🔴 URGENTE / 🟠 ALTA / ⚪ NORMAL"]
    C --> D["1 toque: 'Copiar lista' o 'Abrir en WhatsApp'"]
    A --> E["Al confirmar pedido al proveedor:<br/>Toque en 'Marcar pedido'"]
    E --> F["Pasa a pestaña 'Pedidos'"]
    F --> G["Cuando llega la mercadería:<br/>Toque en 'Reabastecido ✓'"]
    G --> H["Pasa a 'Resueltos' (historial del día)"]
```

---

## 4. Flujo 3: Consultar Precio y Actualizar con Notificación

```mermaid
flowchart LR
    S["Pestaña 'Precios'<br/>Buscador instantáneo"] --> F["Filtrar por texto o chip de categoría<br/>(Lácteos, Bebidas, Chinelas...)"]
    F --> C["Tarjeta Visual:<br/>Foto grande + Nombre + Precio en negrita"]
    C --> U["Toque en 'Cambiar precio'"]
    U --> M["Modal Ágil:<br/>Precio actual -> Nuevo precio<br/>+ Muestra diferencia ($ / %) + Motivo opc."]
    M --> G["Guardar -> Actualiza catálogo<br/>+ Guarda historial<br/>+ Alerta Toast en tiempo real a Caja/Repositor"]
```

### Detalles UX para evitar errores de cobro:
- **Números tabulares grandes** en las tarjetas de catálogo para leer el precio a distancia desde el mostrador.
- **Aviso inmediato no intrusivo (`Toast`):** Cuando el Dueño cambia un precio, a `Caja 1` le aparece una tarjeta destacada arriba: *"Precio actualizado: Leche entera 1L — $1.20 → $1.35"* y la campana sube su contador.
- **Historial transparente:** Al abrir "Cambiar precio" se muestran los últimos cambios del producto (fecha, usuario y motivo) para evitar dudas sobre cuándo subió un artículo.
