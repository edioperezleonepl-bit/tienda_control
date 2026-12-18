# Tienda Ágil — Faltantes y Precios en Tiempo Real

Sistema ligero, rápido y táctil diseñado **exclusivamente** para gestionar **productos faltantes (lista de pedidos)** y **consulta/actualización de precios con notificaciones al equipo** en tiendas de abarrotes y comercios variados (alimentos, bebidas, artículos de limpieza, chinelas, varios).

---

## Estructura del Proyecto (Monorepo API-First)

```text
├── docs/
│   ├── ARQUITECTURA.md      # Arquitectura API-First (Backend + PostgreSQL + Frontend React) y diagramas
│   └── FLUJOS_UX.md         # Flujos de pantallas (< 5 seg por acción) para mostrador y celular
├── database/
│   ├── schema.sql           # Modelo relacional PostgreSQL (pg_trgm, unaccent, triggers, índices)
│   └── seed.sql             # Usuarios, categorías, productos variados, faltantes y alerta de ejemplo
├── scripts/
│   └── setup-db.ps1         # Script PowerShell para crear BD y aplicar esquema + seed
├── backend/                 # API REST + SSE + subida de fotos (Node.js + TypeScript + pg)
└── frontend/                # Frontend único en React PWA (mostrador web y celular)
```

---

## Guía Paso a Paso para Arrancar y Probar

### Requisitos previos
- **Node.js 20+**
- **PostgreSQL 13+** activo en tu equipo o servidor (este proyecto usa `pg_trgm` y `unaccent`).

### 1. Crear la base de datos en PostgreSQL
En Windows PowerShell (desde la raíz del repositorio):
```powershell
# Si tu usuario postgres tiene contraseña, define PGPASSWORD en la sesión o usa -DbUser
.\scripts\setup-db.ps1

```
O manualmente con `psql`:
```bash
createdb -U postgres tienda_abarrotes
psql -U postgres -d tienda_abarrotes -f database/schema.sql
psql -U postgres -d tienda_abarrotes -f database/seed.sql
```

### 2. Configurar y levantar el Backend API
```powershell
cd backend
Copy-Item .env.example .env
# Edita backend/.env con tu DATABASE_URL real (usuario/contraseña de PostgreSQL)
npm install
npm run db:init
npm run dev
```
El backend quedará escuchando en `http://localhost:3001` (y en tu red local `0.0.0.0:3001`).

### 3. Levantar el Frontend React PWA (Mostrador y Celular)
En otra terminal:
```powershell
cd frontend
npm install
npm run dev
```
- **En la PC del mostrador:** abre `http://localhost:5173`.
- **En tu celular (misma red Wi-Fi):** Vite mostrará una dirección tipo `http://192.168.1.X:5173`. Ábrela desde Chrome/Safari en el celular y elige **"Añadir a pantalla de inicio"** para usarla como app instalada y tomar fotos directo con la cámara.

### 4. Probar las notificaciones de cambio de precio en tiempo real
1. Abre la app en dos ventanas o dispositivos (por ejemplo, PC como **Dueño** y celular como **Caja 1**).
2. Desde **Dueño**, ve a **Precios**, cambia el precio de *Leche entera 1L* y guarda.
3. En **Caja 1** aparecerá al instante el aviso flotante con el precio anterior → precio nuevo y subirá el contador de la campana **Alertas**.

---

## Entregables Incluidos
1. **Arquitectura completa:** [`docs/ARQUITECTURA.md`](docs/ARQUITECTURA.md)
2. **Esquema PostgreSQL con índices y triggers:** [`database/schema.sql`](database/schema.sql) y [`database/seed.sql`](database/seed.sql)
3. **Flujos de pantallas y experiencia de usuario:** [`docs/FLUJOS_UX.md`](docs/FLUJOS_UX.md)
4. **Guía de hosting gratuito (Neon + Render + Cloudinary):** [`docs/DESPLIEGUE_GRATIS.md`](docs/DESPLIEGUE_GRATIS.md)
5. **Código base funcional:**
   - Backend API: [`backend/`](backend/)
   - Frontend React PWA: [`frontend/`](frontend/)
