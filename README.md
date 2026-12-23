# BioPulse Diario

**Bitácora diaria automatizada de bioelectrónica, ingeniería biomédica, tesis universitarias y lecturas fundamentales para entrar en BioTech.**

Cada día a las **11:23 UTC** (con ventana de respaldo a las **14:41 UTC** por si GitHub Actions retrasa u omite el primer disparo), un workflow de GitHub Actions recopila contenido abierto desde fuentes reales sin necesidad de claves API ni servidores externos, actualiza el archivo histórico en `data/archive.json` y publica la interfaz interactiva en **GitHub Pages**.

## Fuentes abiertas incluidas

| Pilar | Fuente | Contenido |
|---|---|---|
| **Noticias BioTech** | IEEE Spectrum (Biomedical RSS) | Avances clínicos, implantes, neurotecnología y wearables |
| **Preprints** | arXiv API | Investigaciones recientes en EEG, BCI, biosensores y electrónica médica (con enlace directo a PDF) |
| **Papers Open Access** | Europe PMC REST API | Artículos revisados por pares de acceso abierto |
| **Tesis Universitarias** | Crossref Dissertations API | Tesis doctorales y de maestría rotando por 12 subtemas de bioelectrónica |
| **Ruta «Into BioTech»** | `data/starter_curriculum.json` | 12 lecturas verificadas (DOI/PMC) con tipo de acceso y seguimiento de progreso |

## Estructura del proyecto

```text
.
├── .github/workflows/actualizar-bitacora.yml  # Cron diario (11:23 UTC + respaldo 14:41 UTC) y ejecución manual
├── scripts/fetch_daily.py                     # Recopilador en Python estándar (0 dependencias)
├── data/
│   ├── archive.json                           # Historial acumulado (hasta 365 ediciones)
│   ├── latest.json                            # Última edición del día
│   └── starter_curriculum.json                # Ruta curada de inicio en BioTech
├── index.html                                 # Sitio web estático para GitHub Pages
├── styles.css                                 # Sistema visual editorial (tema oscuro)
├── liquid-glass.css                           # Vidrio líquido (niveles, malla ambiental), motion y lectura expandible
├── liquid-glass.js                            # Refracción del vidrio (solo Chromium; resto usa blur)
└── app.js                                     # Buscador, filtros, tarjetas expandibles, lista de lectura y progreso
```

## Cómo publicarlo en GitHub Pages

1. Sube este proyecto a un repositorio nuevo en tu cuenta de GitHub (por ejemplo `biopulse-diario`).
2. Entra a **Settings → Pages**:
   - En **Source**, selecciona **Deploy from a branch**.
   - Elige la rama `main` y la carpeta `/ (root)`, luego haz clic en **Save**.
3. Entra a **Actions → Actualizar Bitácora BioPulse** y pulsa **Run workflow** para hacer tu primera actualización en vivo.
4. *(Opcional)* El workflow calcula automáticamente tu correo noreply (`<actor_id>+<usuario>@users.noreply.github.com`). Si prefieres definir uno específico, crea las variables `GIT_USER_NAME` y `GIT_USER_EMAIL` en **Settings → Secrets and variables → Actions → Variables**.

## Ejecutar localmente

```bash
# Actualizar datos manualmente
python3 scripts/fetch_daily.py

# Reaplicar etiquetas, acceso y foco al archivo existente (sin red)
python3 scripts/fetch_daily.py --reprocess

# Levantar vista local
python3 -m http.server 8080
```
