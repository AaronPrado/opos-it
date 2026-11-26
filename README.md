# opos-it

Aplicación web para estudiar oposiciones y procesos selectivos de informática. El primer perfil
de examen es la **convocatoria 4631 de Navantia (Ferrol): 5 plazas de Empleado/a de Informática
Junior**, cuyo test se celebrará entre el 15 y el 28 de febrero de 2027.

Funciona solo en el navegador: no hay cuentas ni servidor. El progreso se guarda en el propio
navegador (IndexedDB).

## Estado

| Fase | Contenido                                                                      | Estado    |
| ---- | ------------------------------------------------------------------------------ | --------- |
| 1    | Base: modelo de datos, validación, temario, práctica por tema, persistencia    | Hecha     |
| 2    | Lista de falladas y examen de errores, simulacro, repaso espaciado             | Pendiente |
| 3    | Generadores de ejercicios                                                      | Pendiente |
| 4    | Práctica de código (SQL, Java y C++ en modo papel)                             | Pendiente |
| 5    | Estadísticas, plan, revisión de preguntas, importación y exportación, Supabase | Pendiente |
| 6    | PWA, despliegue en GitHub Pages, psicotécnico                                  | Pendiente |

## Uso

Requiere Node 22.

```bash
npm install
npm run dev
```

Atajos de teclado durante un test:

| Tecla     | Acción                            |
| --------- | --------------------------------- |
| 1–4       | Elegir opción                     |
| B         | Dejar en blanco                   |
| S / D / C | Seguridad: seguro, dudo, a ciegas |
| Intro     | Corregir o pasar a la siguiente   |

Las letras A–D no eligen opción porque B, C y D ya se usan para «en blanco» y para la seguridad.

## Contenido

- `content/modules.json`: módulos y temas. Los ids de los módulos coinciden con los de los ciclos
  DAM y DAW (`si`, `bd`, `prog`, `ed`, `ad`, `di`, `psp`, `sge`, `diw`, `dwec`, `dwes`, `desp`)
  más un bloque `extra` (prevención de riesgos laborales y Navantia).
- `content/questions/<moduleId>.json`: preguntas de cada módulo.
- `content/exams/navantia-4631/exam.json`: prioridades, pesos, fecha del examen, escala (sobre 20,
  mínimo 8) y valores por defecto del simulacro. Como no se conocen el número de preguntas, el
  tiempo ni la penalización, todo eso es configurable.

El banco inicial tiene 195 preguntas generadas por IA (25 por módulo de prioridad alta, 15 por
módulo de prioridad media, 10 por módulo de prioridad baja y 10 del bloque `extra`). **Todas
están sin verificar**: revísalas antes de fiarte de ellas.

Antes de hacer commit de contenido:

```bash
npm run validate:content
```

El validador detecta ids duplicados, respuestas fuera de rango, opciones repetidas, campos
vacíos, módulos o temas inexistentes y preguntas de IA marcadas como verificadas sin revisión.

### Formato de una pregunta

```json
{
  "id": "bd-026",
  "moduleId": "bd",
  "topicId": "consultas",
  "stem": "¿Qué cláusula filtra grupos después de `GROUP BY`?",
  "options": ["WHERE", "HAVING", "ORDER BY", "LIMIT"],
  "correct": 1,
  "explanation": "HAVING filtra grupos; WHERE filtra filas antes de agrupar; ...",
  "difficulty": 1,
  "tags": ["sql"],
  "source": { "type": "official", "body": "INAP", "year": 2023, "number": 12 },
  "status": "unverified"
}
```

`source.type` puede ser `official` (con organismo, año y número de pregunta), `own` o `ai`.
`status` puede ser `unverified`, `verified` o `discarded`.

### Añadir preguntas oficiales

Los exámenes de oposiciones públicas son una buena fuente de preguntas reales, por ejemplo los de
TAI (INAP), Ingenieros Técnicos de Arsenales de Informática (Ministerio de Defensa) o Ayudantes
Técnicos de Informática de la Junta de Andalucía. El repositorio no incluye ni descarga ese
material: cada persona aporta sus propios ficheros.

1. Copia las preguntas en el fichero del módulo que corresponda, con `source.type: "official"`,
   el organismo (`body`), el año (`year`) y el número de pregunta (`number`).
2. Escribe una explicación propia.
3. Ejecuta `npm run validate:content`.

En la fase 5 se añadirá `scripts/import-questions.ts`, que convertirá un CSV sencillo
(enunciado, A, B, C, D, correcta, módulo, tema, fuente) al formato JSON, y la importación
desde la propia interfaz.

## Desarrollo

```bash
npm test                 # tests (Vitest)
npm run lint             # ESLint
npm run format           # Prettier
npm run build            # compilación de producción
```

La integración continua (GitHub Actions) ejecuta lint, formato, `validate:content`, tests y build.

### Dependencias

| Paquete                                           | Motivo                                                  |
| ------------------------------------------------- | ------------------------------------------------------- |
| react, react-dom                                  | Interfaz                                                |
| react-router-dom                                  | Rutas de las pantallas                                  |
| dexie, dexie-react-hooks                          | IndexedDB con consultas reactivas                       |
| zod                                               | Esquemas del contenido y de los ajustes                 |
| react-markdown, remark-gfm                        | Enunciados y explicaciones en Markdown (tablas, código) |
| prismjs                                           | Resaltado de sintaxis ligero y sin conexión             |
| tailwindcss, @tailwindcss/vite                    | Estilos                                                 |
| vitest, fake-indexeddb, jsdom, @testing-library/* | Tests                                                   |
| tsx                                               | Ejecutar los scripts en TypeScript                      |
| eslint, prettier                                  | Calidad de código                                       |

## Recursos

Enlaces externos para estudiar. No se copia su contenido.

- [apuntesdam.com](https://apuntesdam.com)
- [Ciclo de Desarrollo de Aplicaciones Multiplataforma en edu.xunta.gal (FP Galicia)](https://www.edu.xunta.gal/fp/)
- [INAP: ejercicios de convocatorias anteriores del Cuerpo de Técnicos Auxiliares de Informática](https://sede.inap.gob.es/)
