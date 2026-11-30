# Validación de requerimientos del CRM

Sitio web estático para presentar a la gerencia el avance de la validación de requerimientos del CRM (COFIN S.A. y CREDIBANJO S.A.). Corte: 27 de noviembre de 2026.

## Contenido del sitio

- **Resumen:** anillo de avance real (sin duplicados), indicadores clave y datos destacados.
- **Análisis:** gráficos interactivos (pendientes por grupo, campos por área, avance por área) y mapa de datos compartidos. Al tocar una barra o segmento se filtra la lista.
- **Por área:** detalle de Archivo, RTBF, Oficialía de Cumplimiento, Administración de Fincas y Facturación.
- **Lista definitiva:** campos unificados con filtros por estado, grupo y área, y búsqueda.
- **Prioridades**, **aclaraciones**, **temas por definir** y **glosario**.
- Descarga del reporte en Word y de la lista definitiva en Excel (incluye la **versión 2 COFINSA**, mapeada al CRM).
- **Propuesta CRM** (`propuesta/`): prototipo navegable con la misma estructura del CRM (Lovable) y los campos que faltan ya incorporados. Cada campo se marca como Existente, Renombrar, Nuevo o Por confirmar, y enlaza con su requerimiento de la lista definitiva. Incluye un **Resumen para Savvy** imprimible.

## Estructura

```
index.html                 Página principal
assets/styles.css          Estilos
assets/app.js              Lógica (lee data/crm.json)
data/crm.json              Todos los datos del sitio
data/propuesta.json        Formularios de la propuesta (módulos, pasos y campos)
propuesta/                 Módulo Propuesta CRM (index.html, propuesta.css, propuesta.js)
assets/img/                Logos de CrediBanJo y COFINSA
descargas/                 Reporte Word y lista Excel
render.yaml                Configuración de Render
```

Para actualizar cifras o campos basta con editar `data/crm.json` y volver a subir el cambio: Render publica automáticamente.

Para cambiar la propuesta se edita `data/propuesta.json`. Cada campo lleva `l` (nombre), `t` (tipo: text, select, date, number, money, textarea, yesno, file, parties, readonly, calc), `s` (estado: `e` existente, `r` renombrar, `n` nuevo, `c` por confirmar), `req` (nombre exacto del campo en la lista definitiva), y opcionalmente `from` (nombre actual en el CRM), `note`, `opts` y `ph`.

## Publicar

1. Crear un repositorio en GitHub (se recomienda **privado**) y subir el contenido de esta carpeta a la raíz.
   - Desde la web: *Add file → Upload files*, arrastrar todos los archivos y carpetas, *Commit changes*.
   - Desde la terminal:
     ```bash
     git init && git add . && git commit -m "Sitio validación CRM"
     git branch -M main
     git remote add origin https://github.com/<usuario>/<repo>.git
     git push -u origin main
     ```
2. En Render: **New → Blueprint**, conectar el repositorio y aceptar. Render lee `render.yaml` y crea el sitio estático.
   - Alternativa: **New → Static Site**, elegir el repo, *Build command* vacío y *Publish directory* `.`.
3. Render entrega una URL `https://<nombre>.onrender.com` para compartir.

> **Importante:** un sitio estático de Render es público para cualquiera que tenga el enlace (el sitio pide a buscadores no indexarlo, pero no tiene contraseña). Si la información no debe quedar abierta, compartir el enlace solo internamente o proteger el acceso (por ejemplo, con Cloudflare Access delante del dominio).

## Ver localmente

```bash
python3 -m http.server 8000
```
y abrir http://localhost:8000 (abrir `index.html` directamente no carga los datos).
