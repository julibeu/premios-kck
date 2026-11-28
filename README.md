# Premios Kaos Cine Klub

Web estática en HTML, CSS y JavaScript puro para GitHub Pages, conectada a **Supabase** (plan gratis) con actualización en tiempo real.

## Estructura del proyecto

```text
/
├── index.html          # Web de votantes (ingreso, 3 etapas, revelación en vivo y cierre)
├── admin.html          # Panel de organizadoras (botones de 1 clic para cada etapa)
├── css/
│   └── styles.css      # Estilos base de gala (variables de color y tipografía editables)
├── js/
│   └── app.js          # Configuración de Supabase + lógica de la app
├── assets/
│   └── logo.png        # Logo y favicon del club
├── supabase/
│   └── setup.sql       # Script único para crear tablas, seguridad, integrantes y funciones
└── README.md
```

---

## Integrantes y códigos

| Integrante | Código |
| --- | --- |
| Lali | `LALI14` |
| Juanfra | `JUAN37` |
| Juliana | `JULIA52` |
| Julian | `JULI89` |
| Memé | `MEME23` |
| Munir | `MUNI64` |
| Korla | `KORL41` |
| Coco | `COCO78` |
| Carmona | `CARM95` |
| Barroso | `BARR19` |
| Urtado | `URTA63` |
| Mari | `MARI84` |

---

## Puesta en marcha (3 minutos)

1. Creá un proyecto gratis en [supabase.com](https://supabase.com).
2. En el menú izquierdo abrí **SQL Editor → New query**, pegá todo el contenido de [`supabase/setup.sql`](supabase/setup.sql) y hacé clic en **Run**.
   - *(Opcional)* Cambiá `'estoescine'` por la clave admin que quieras antes de ejecutarlo (o después desde **Table Editor → `config_privada`**).
3. En **Project Settings → API / API Keys**, copiá:
   - `Project URL`
   - `Publishable key` (`sb_publishable_...`, antes llamada `anon public`) — **nunca** uses la `Secret key` en el frontend.
4. Pegalos en `SUPABASE_URL` y `SUPABASE_ANON_KEY` arriba de todo en [`js/app.js`](js/app.js).
5. Subí el repo a GitHub y activá **Settings → Pages → `main` / `(root)`**.

---

## Cómo se usa durante todo el evento

Todo se maneja con botones desde `admin.html` (no hace falta tocar tablas ni Excel):

1. **1 semana antes (`fase1`):** los 12 votan 12 categorías de las 20 propuestas (podés editar los nombres antes desde `admin.html → 1. Categorías`). Al cerrar, tocás **"Cerrar Etapa 1 y elegir Top 12"**.
2. **3 días antes (`fase2`):** votan 3 nominados por cada una de las 12 categorías. Al cerrar, tocás **"Cerrar Etapa 2 y fijar Top 3"**.
3. **Día de la gala (`votacion` / `revelando` / `finalizada`):** abrís cada terna con un clic (los 3 nominados quedan bloqueados y votan los otros 9), ves quién falta votar en vivo, tocás **"Cerrar votación y revelar ganador"** y al final **"Finalizar gala"**.
