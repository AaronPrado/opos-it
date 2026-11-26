# opos-it

Aplicación web para preparar oposiciones y procesos selectivos de informática. Funciona solo en
el navegador: el contenido es JSON dentro del repositorio y el progreso se guarda en IndexedDB.
El primer perfil de examen es Navantia 4631 (Informática Junior, Ferrol).

## Convenciones

- Interfaz y documentación en castellano de España. Código, identificadores y commits en inglés.
- Diseño funcional y sencillo: sin emojis, sin iconos decorativos, sin librerías de componentes.
  Tailwind con las clases de `src/index.css` (`btn`, `card`, `input`, `muted`, `kbd`).
- TypeScript estricto. La lógica va en funciones puras en `src/domain/` y se prueba con Vitest;
  los componentes solo orquestan.
- Toda respuesta a una pregunta de test, en cualquier modo, se guarda con `recordAnswer`
  (`src/data/progress.ts`). Es el punto único donde se engancharán la lista de falladas y el
  repaso espaciado.
- En los manejadores de eventos, lee `e.target.value` antes de cualquier llamada asíncrona
  (los `select` controlados se reinician antes de que se ejecute el callback).
- Cada dependencia nueva se justifica en una línea en el commit o en el README.
- Un generador nuevo implementa `Generator` (`src/generators/types.ts`), se registra en
  `src/generators/index.ts` y lleva tests que comprueben la respuesta con un cálculo
  independiente. Debe ser determinista: misma semilla, mismo ejercicio.
- Las tablas de Dexie se añaden con una nueva `version()` en `src/data/db.ts`; nunca se
  modifica una versión ya publicada.

## Comandos

```bash
npm run dev               # servidor de desarrollo
npm test                  # Vitest
npm run lint              # ESLint
npm run format            # Prettier
npm run validate:content  # valida content/ (también en CI)
npm run build             # tsc -b && vite build
```

## Estructura

```
content/modules.json               módulos y temas (reutilizables entre perfiles)
content/questions/<moduleId>.json  banco de preguntas por módulo
content/exams/<examId>/exam.json   perfil: prioridades, pesos, fecha, escala, valores del simulacro
content/code/                      práctica de código: esquemas y ejercicios SQL, ejercicios en papel (Java, C++)
scripts/                           validación de contenido (tsx)
src/schemas/                       esquemas Zod (compartidos por la app y los scripts)
src/content/                       validación y carga del catálogo
src/domain/                        lógica pura: azar, selección, sesión de test, nota, falladas, Leitner, simulacro
src/generators/                    generadores deterministas de ejercicios (semilla -> enunciado, respuesta y solución)
src/data/                          Dexie (IndexedDB), ajustes y progreso
src/components/                    QuizRunner, QuizReview, Markdown con resaltado (Prism)
src/features/                      pantallas
```

## Añadir contenido

- Una pregunta: añádela al fichero de su módulo con un id `<moduleId>-<nnn>` que no exista.
  `correct` es el índice (desde 0) de la opción correcta. `explanation` debe explicar por qué
  es correcta y por qué fallan las demás, sin referirse a letras (las opciones se barajan).
- Las preguntas generadas por IA llevan `source: { "type": "ai" }` y `status: "unverified"`.
  Solo pueden pasar a `verified` con un campo `review` (`by`, `at`) tras revisión humana.
- Si una pregunta depende de una versión concreta (Java 8+, PHP 8…), indícalo en el enunciado.
- Evita opciones del tipo «todas las anteriores»: dependen del orden y las opciones se barajan.
- Un tema nuevo: añádelo en `content/modules.json`. Un perfil nuevo: crea
  `content/exams/<examId>/exam.json`.
- Un ejercicio SQL nuevo va en `content/code/sql/exercises.json`; su solución debe ejecutarse en
  SQLite y devolver filas. Si pide «el máximo» con `LIMIT 1`, asegúrate de que no hay empates.
- Ejecuta `npm run validate:content` antes de hacer commit.
