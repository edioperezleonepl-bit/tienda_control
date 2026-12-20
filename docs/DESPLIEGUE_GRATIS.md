# Guía de Despliegue Gratuito en la Nube (Para probar con los 9 teléfonos)

Esta guía te permite subir el sistema **gratis** (sin necesidad de tarjeta para probar) y tener **un único link HTTPS** (ej. `https://tienda-agil.onrender.com`) para abrirlo e instalarlo en todos los teléfonos de la tienda, tanto con Wi-Fi como con datos móviles.

---

## ¿Para qué sirve cada servicio? (Explicación sencilla)

Para que tu sistema funcione en los 9 teléfonos **sin tener que dejar tu PC prendida** y **sin crear un APK**, el trabajo se divide en 4 piezas gratuitas, cada una especializada en una cosa:

| Servicio | Qué es en palabras simples | Para qué se usa en tu tienda |
| :--- | :--- | :--- |
| **GitHub** | El **almacén de tu código** en la nube. | Guarda las carpetas `backend/` y `frontend/`. Render lee tu código desde aquí para publicarlo (y si mañana haces una mejora, la subes a GitHub y Render se actualiza solo). |
| **Render** | El **motor / servidor** que está encendido en internet. | Ejecuta tu programa (`backend` + página web `frontend`) y te da el **link único** (`https://tu-tienda.onrender.com`) que abren todos los celulares. |
| **Neon** | La **base de datos (PostgreSQL)** en la nube. | Guarda todos los **textos y números** de forma segura: productos, precios vigentes, historial de cambios de precio, lista de faltantes, usuarios y alertas. **No guarda fotos**, solo los enlaces a ellas. |
| **Cloudinary** | El **álbum de fotos** en la nube. | Guarda las **imágenes** que sacan con la cámara del celular. Se usa porque el plan gratuito de Render borra los archivos de su disco cada vez que se reinicia; en Cloudinary las fotos **no se pierden nunca**. |

```mermaid
flowchart LR
    CEL["📱 Los 9 Celulares<br/>(abren el link de Render)"] -->|Entran a la web y envían cambios| RENDER["⚙️ Render<br/>(Backend + Frontend)"]
    GITHUB["📦 GitHub<br/>(Código fuente)"] -.->|Descarga y publica| RENDER
    RENDER -->|Guarda precios, faltantes y alertas| NEON[("🗄️ Neon<br/>(PostgreSQL)")]
    RENDER -->|Sube y guarda fotos permanentes| CLOUD["🖼️ Cloudinary<br/>(Imágenes)"]
```

---

## Qué servicios gratuitos usar

1. **Base de datos PostgreSQL gratis:** **[Neon](https://neon.tech)** (plan Free permanente, se crea en 1 minuto).
2. **Servidor web + API juntos (1 solo proyecto):** **[Render](https://render.com)** (plan Free Web Service).
3. **Fotos permanentes gratis (opcional pero recomendado):** **[Cloudinary](https://cloudinary.com)** (plan Free).
   - *Por qué:* En el plan gratuito de Render, cada vez que el servidor se reinicia o se "duerme", el disco local se limpia. Si configuras Cloudinary, las fotos de productos que saquen con el celular se guardan en la nube y **no se borran nunca**. Si no lo configuras aún, igual puedes probar todo el sistema normalmente.

---

## Paso 1: Subir el proyecto a GitHub
1. Crea un repositorio en [GitHub](https://github.com) (puede ser **Privado**).
2. Sube esta carpeta completa (`backend/`, `frontend/`, `database/`, `package.json`, `render.yaml`).

---

## Paso 2: Crear la base de datos en Neon (1 minuto)
1. Entra a [neon.tech](https://neon.tech) y regístrate gratis (con tu cuenta de GitHub o Google).
2. Crea un proyecto nuevo llamado `tienda-abarrotes`.
3. Copia el **Connection String** (empieza por `postgresql://neondb_owner:...`). Guárdalo para el paso 3.

---

## Paso 3: Subir la app en Render (2 minutos)
1. Entra a [render.com](https://render.com) e inicia sesión con tu cuenta de GitHub.
2. Haz clic en **New +** → **Web Service** y selecciona tu repositorio.
3. Configura estos campos:
   - **Runtime:** `Node`
   - **Build Command:** `npm run build`
   - **Start Command:** `npm start`
   - **Instance Type:** `Free`
4. En **Environment Variables**, agrega:
   - `DATABASE_URL` = *(pega la cadena de conexión que copiaste de Neon)*
   - `AUTO_INIT_DB` = `true` *(crea las tablas y productos iniciales automáticamente al arrancar)*
   - `STORE_NAME` = `Mi Tienda de Abarrotes` *(o el nombre real de tu negocio)*
   - `CURRENCY_SYMBOL` = `$` *(o `Bs`, `S/`, etc.)*
   - *(Opcional para fotos permanentes)* `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` (los encuentras en el Dashboard de Cloudinary).
5. Haz clic en **Deploy Web Service**. En ~2-3 minutos te dará tu link `https://tu-tienda.onrender.com`.

---

## Paso 4: Instalarlo en los 9 teléfonos (sin APK)
1. Envía el link `https://tu-tienda.onrender.com` al grupo de WhatsApp de la tienda.
2. En cada teléfono:
   - **Android (Chrome):** abre el link → menú `⋮` → **"Instalar aplicación"** o **"Añadir a pantalla de inicio"**.
   - **iPhone (Safari):** abre el link → botón compartir `□↑` → **"Agregar a inicio"**.
3. Cada persona elige su nombre arriba (o pueden crear un usuario por empleado si quieren) y **todos verán los mismos faltantes, precios y alertas en tiempo real**.

> **Nota sobre el plan gratuito de Render:** si pasan 15 minutos sin que nadie abra la app, Render "duerme" el servidor y la primera vez que alguien entra después de un rato tarda ~30 segundos en despertar. Si tras el mes de prueba les funciona bien y quieren que responda al instante 24/7 sin dormirse, el plan de pago más básico cuesta \$7/mes en Render (o \$5/mes en Railway / un VPS).
