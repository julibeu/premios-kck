# Premios Kaos Cine Klub 🎬

App web para la ceremonia de premiación del club de cine: cada miembro vota en secreto desde su celular, **una categoría a la vez**, y el ganador se revela en vivo en todas las pantallas (con cuenta regresiva de cine) cuando el anfitrión cierra la votación.

Es una sola página (`index.html`), sin dependencias ni paso de compilación.

## ⚠️ Importante: dónde funciona

La votación compartida usa la base de datos y el sistema de usuarios de los **artifacts de Claude** (`claude.use("db")` y `claude.use("user")`). Por eso:

- **Publicada como artifact en claude.ai: funciona completa.**
- **Alojada en GitHub Pages u otro hosting: se abre, pero no se puede votar** (muestra el aviso de que hay que abrirla con la cuenta de Claude), porque ahí no existen esas funciones.

Este repositorio sirve como respaldo, control de versiones y base para modificar la app. Para que funcione fuera de Claude hay que reemplazar el almacenamiento por un backend propio (por ejemplo Firebase o Supabase); ver "Migrar a un backend propio".

## Cómo publicarla como artifact en Claude

1. Pedile a Claude que publique `index.html` como artifact.
2. Al publicar, declarar estas capacidades:

```json
{
  "db": {
    "rules": [
      { "path": "ceremony", "read": "view",     "write": "admin" },
      { "path": "results",  "read": "view",     "write": "admin" },
      { "path": "votes",    "read": "admin",    "write": "self" },
      { "path": "votes/{self}", "read": "interact", "write": "interact" }
    ]
  },
  "user": {}
}
```

3. Compartir el link con nivel **Contributor** para que los miembros puedan votar. Cada miembro debe abrirlo con su cuenta de Claude.
4. Cargar el documento `ceremony/main` con las categorías (o editarlas desde el panel del anfitrión), con esta forma:

```json
{
  "active": null,
  "cats": [
    { "id": "c1", "name": "Mejor película del año", "noms": ["Película A", "Película B", "Película C"] }
  ]
}
```

## Cómo se usa

- **Miembros:** pestaña **Votar**. Eligen un nominado y tocan "Enviar mi voto". Pueden cambiarlo hasta que se cierre la votación.
- **Resultados (proyector):** pestaña **Resultados**, en la computadora conectada al proyector.
- **Anfitrión (dueño del artifact):** engranaje ⚙️ arriba a la derecha. Pide una contraseña (`estoescine`, editable en la función `vLock` de `index.html`). Desde ahí:
  1. Edita categorías y nominados (una por línea: `Categoría: Nominado 1 | Nominado 2`).
  2. Abre la votación de un premio.
  3. Cierra la votación y revela el ganador: todas las pantallas pasan a Resultados, cuenta regresiva de 5 segundos y aparece el ganador.
  4. Repite con el siguiente premio.

La contraseña es solo un candado de comodidad: está en el código de la página. La protección real son las reglas de la base de datos, que solo permiten escribir categorías y resultados al dueño.

## Estructura de datos

| Ruta | Contenido | Quién lee | Quién escribe |
|------|-----------|-----------|---------------|
| `ceremony/main` | `cats` y `active` (categoría en votación) | todos | dueño |
| `results/{idCategoría}` | ganador, conteos, nominados, hora | todos | dueño |
| `votes/{idUsuario}` | `picks` con el voto por categoría | dueño | cada usuario, solo el suyo |

El voto es secreto entre miembros, pero el dueño puede leer los votos individuales porque es quien hace el conteo. Los votos enviados no se pueden borrar desde la app.

## Subir a GitHub

```bash
git init
git add .
git commit -m "Premios Kaos Cine Klub"
git branch -M main
git remote add origin https://github.com/TU-USUARIO/kaos-cine-klub-premios.git
git push -u origin main
```

O desde la web: crear el repositorio, "Add file → Upload files" y arrastrar `index.html`, `README.md` y `.gitignore`.

## Migrar a un backend propio

Para usarla en GitHub Pages hay que reemplazar, en `index.html`:

- `claude.use('db')` por un cliente de tu backend (documentos `ceremony/main`, `results/*`, `votes/*` con lectura en tiempo real).
- `claude.use('user')` por un inicio de sesión propio (para `uid` y para saber quién es el anfitrión).
- Las reglas de acceso de la tabla anterior por reglas de seguridad del backend (en Firebase, Firestore Security Rules).

El resto de la interfaz (votación, cuenta regresiva, resultados, panel) no cambia.

## Créditos

Tipografías: [Bungee](https://fonts.google.com/specimen/Bungee) y [Space Grotesk](https://fonts.google.com/specimen/Space+Grotesk) (Google Fonts, licencia OFL). Logo de Kaos Cine Klub.
