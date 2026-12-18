# Propuesta de Arquitectura — Tienda Ágil (Faltantes y Precios)

## 1. Visión General y Principio Arquitectónico

El sistema adopta una arquitectura **API-First limpia (Monorepo)** donde **toda la lógica de negocio, validaciones, transacciones e historial viven en `backend/` + PostgreSQL**, y el cliente único en **React PWA (`frontend/`)** actúa como capa de presentación táctil y rápida para mostrador y celular. Al estar desacoplado por REST + SSE, la misma API permite sumar otros clientes en el futuro si el negocio lo requiere.

> **Regla de oro:** Un cambio de precio, una creación de producto al vuelo o una transición de estado de faltante ejecuta todas sus validaciones, historial y notificaciones en el backend de forma atómica.

```mermaid
flowchart TD
    subgraph Frontend["Frontend Único (Solo UI + Estado Local)"]
        R["React PWA (frontend/)<br/>Mostrador web + Celular Wi-Fi/4G"]
    end

    subgraph Backend["Backend API (Node.js + TypeScript + Express)"]
        REST["REST API (/api/*)<br/>Validación Zod + Reglas de Negocio"]
        UPLOAD["Multer Upload<br/>Imágenes (/uploads)"]
        SSE["SSE Hub (/api/events/stream)<br/>Push en tiempo real en app"]
    end

    subgraph Data["Persistencia PostgreSQL"]
        PG[("PostgreSQL 13+<br/>pg_trgm + unaccent<br/>Transacciones ACID")]
        DISK[("Disco Local /uploads<br/>(Migrable a S3 / Cloudflare R2)")]
    end

    R -->|HTTPS + Fetch| REST
    R -->|EventSource| SSE

    REST --> PG
    REST --> SSE
    UPLOAD --> DISK
```

---

## 2. Distribución de Responsabilidades (Cero Lógica Duplicada)

| Capa | Responsabilidad Exclusiva | Qué NO hace |
| :--- | :--- | :--- |
| **PostgreSQL** | Integridad referencial, transacciones ACID, búsqueda tolerante a acentos/errores (`unaccent` + `pg_trgm`), triggers de búsqueda y marcas de tiempo (`ordered_at`, `resolved_at`), historial inmutable de precios. | No envía notificaciones ni formatea mensajes para WhatsApp. |
| **Backend API (`backend/`)** | Reglas de negocio (ej. transacción atómica al cambiar precio -> insertar `price_history` -> crear `notifications` -> emitir SSE), formateo limpio para WhatsApp, validación de entrada (`zod`), manejo de fotos (`multer`). | No renderiza UI ni guarda estado de sesión complejo. |
| **React PWA (`frontend/`)** | Experiencia táctil rápida (< 5 seg), captura desde cámara, búsqueda instantánea con debounce, reproducción de alertas en tiempo real, compartir a WhatsApp. | No calcula reglas de historial, no genera notificaciones propias, no accede directo a SQL. |

---

## 3. ¿Por qué React PWA como único frontend?

Para una tienda con alto movimiento diario y **sin software previo**, mantener un único frontend en **React PWA (`frontend/`)** da la máxima velocidad de entrega y mínimo mantenimiento:
- **Un solo código para PC y celular:** se despliega en minutos y funciona en el navegador del mostrador y en cualquier celular Android/iPhone (instalable como PWA en la pantalla de inicio, sin aprobar tiendas de apps).
- **Capacidades nativas cubiertas:** acceso directo a cámara con `<input capture="environment">`, copiar/abrir WhatsApp con un toque, y alertas en tiempo real vía SSE mientras la app está abierta.
- **Extensible a futuro sin reescribir:** al estar separada la API (`/api/*`), si algún día hiciera falta una app móvil nativa para notificaciones con pantalla bloqueada (`users.fcm_token` ya existe en el esquema PostgreSQL), se conectaría al mismo backend.

---

## 4. Flujo Técnico de Notificación de Cambio de Precio

Cuando un usuario (ej. `Dueño`) actualiza el precio de *Leche entera 1L* de `$1.20` a `$1.35`:

```mermaid
sequenceDiagram
    actor Dueno as Dueño (Mostrador/Móvil)
    participant API as Backend API
    participant DB as PostgreSQL
    participant SSE as SSE Hub
    actor Caja as Caja 1 / Repositor

    Dueno->>API: PATCH /api/products/:id/price { new_price: 1.35, reason }
    API->>DB: BEGIN TRANSACTION
    DB-->>API: SELECT current_price (1.20) FOR UPDATE
    API->>DB: UPDATE products SET current_price = 1.35
    API->>DB: INSERT INTO price_history (1.20 -> 1.35)
    API->>DB: INSERT INTO notifications (type='price_changed', metadata)
    API->>DB: COMMIT
    API->>SSE: broadcast('price_changed', payload)
    API-->>Dueno: 200 OK (producto + historial actualizado)
    SSE-->>Caja: Evento SSE en tiempo real -> Toast + Campana (+1)
    Note over Caja: Si usa Flutter (Fase 3), el backend<br/>también envía push a users.fcm_token
```

---

## 5. Gestión de Imágenes y Escalabilidad

- **MVP (Costo $0):** Las fotos tomadas desde el celular o mostrador se suben vía `multipart/form-data` al backend, se validan por tipo MIME (`jpeg`, `png`, `webp`, `gif`) y tamaño (máx. 5 MB), se guardan en `backend/uploads/` y se sirven estáticamente bajo `/uploads/<archivo>`.
- **Migración a la nube sin tocar clientes:** Como en PostgreSQL solo se almacena `products.image_url` (ej. `/uploads/abc.jpg` o `https://cdn.mitienda.com/abc.jpg`), migrar a **Cloudflare R2** o **AWS S3** solo requiere cambiar el adaptador de almacenamiento en `backend/src/middleware/upload.ts`.
