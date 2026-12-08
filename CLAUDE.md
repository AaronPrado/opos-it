# opos-it

Aplicación web para preparar oposiciones y procesos selectivos de informática. Funciona solo en
el navegador: el contenido es JSON dentro del repositorio y el progreso se guarda en IndexedDB.
El primer perfil de examen es Navantia 4631 (Informática Junior, Ferrol).

## Convenciones

- Interfaz y documentación en castellano de España. Código, identificadores y commits en inglés.
- Diseño funcional y sencillo: sin emojis, sin iconos decorativos, sin librerías de componentes.
  Tailwind con los tokens y clases de `src/index.css`:
  - color de marca `brand-*` para acciones, foco y selección; esmeralda y rosa solo para
    acierto y error; ámbar para avisos (insignia «Sin verificar»);
  - `page-title`, `page-lead` y `section-title` para las cabeceras; `eyebrow` para etiquetas;
  - `btn`, `btn-primary`, `btn-ghost`, `btn-lg`; `card` y `card-link` (tarjeta entera clicable);
  - `input`, `badge` (`badge-brand`, `badge-success`, `badge-danger`, `badge-warning`),
    `stat-value` y `num` (cifras de ancho fijo), `link`, `muted`, `kbd`;
  - las tablas dentro de `main` y los `legend` ya tienen estilo global.
    Los resultados de una ronda usan `ResultSummary`; la navegación está en `AppShell`.
    Comprueba el contraste (AA, 4,5:1) si añades combinaciones de color nuevas.
- TypeScript estricto. La lógica va en funciones puras en `src/domain/` y se prueba con Vitest;
  los componentes solo orquestan.
- Los componentes obtienen las preguntas con `useCatalog()`: incluye las preguntas importadas y
  aplica las revisiones. El `catalog` estático de `appCatalog.ts` solo sirve para módulos y
  perfiles, o para saber qué hay en el repositorio.
- El backend (Supabase) es opcional y solo guarda contenido compartido (revisiones, preguntas
  importadas y los PDF de los apuntes en el almacén privado `apuntes`, que nunca van en la web
  pública). El progreso personal nunca sale del navegador. Sin `VITE_SUPABASE_*` la app debe
  funcionar igual.
- Toda respuesta a una pregunta de test, en cualquier modo, se guarda con `recordAnswer`
  (`src/data/progress.ts`). Es el punto único donde se engancharán la lista de falladas y el
  repaso espaciado.
- En los manejadores de eventos, lee `e.target.value` antes de cualquier llamada asíncrona
  (los `select` controlados se reinician antes de que se ejecute el callback).
- Cada dependencia nueva se justifica en una línea en el commit o en el README.
- Un generador nuevo implementa `Generator` (`src/generators/types.ts`), se registra en
  `src/generators/index.ts` y lleva tests que comprueben la respuesta con un cálculo
  independiente. Debe ser determinista: misma semilla, mismo ejercicio.
- Los tests con corrección al final (simulacro, examen de errores) guardan su estado en
  `localStorage` con `quizStorage` (`src/data/quizStorage.ts`, lógica en `src/domain/quizPersistence.ts`) y se pueden reanudar tras
  una recarga; el modo papel guarda su borrador igual. Un modo nuevo de ese tipo debe hacer lo
  mismo con `initialState` y `onStateChange` de `QuizRunner`.
- Piezas reutilizables, en lugar de reimplementarlas:
  - `CountdownTimer` para cualquier cuenta atrás (`formatClock` en `src/domain/dates.ts`);
  - `browserStorage` (`src/data/browserStorage.ts`) para `localStorage`, que puede fallar en
    modo privado; nunca accedas a `localStorage` directamente;
  - `useLatest` para llamar al callback más reciente desde un efecto sin añadirlo a las
    dependencias (no uses `eslint-disable` de `exhaustive-deps`);
  - las piezas del test están en `src/components/quiz/`; la lógica de estado, en
    `src/domain/quizSession.ts` (incluidos `primaryActionLabel` y `unansweredCount`).
- Los hooks que derivan arrays de una consulta los memorizan (`useMemo`) y los valores por
  defecto de `useLiveQuery` son constantes, para no invalidar memorizaciones en cada render.
- Guardar varias respuestas a la vez se hace con `recordAnswers`, en una sola transacción.
- La PWA está en modo «prompt» (`src/pwa.ts`): una versión nueva nunca recarga la página sola;
  `AppNotices` avisa de la actualización y de los errores de guardado.
- Todas las pantallas salvo la portada se cargan con `lazy()` en `src/App.tsx`; una pantalla
  nueva debe seguir el mismo patrón.
- Cada flujo de usuario tiene tests E2E en `e2e/` (Playwright, contra `vite preview`). Si cambias
  un flujo o un texto de botón, actualiza su test; si añades uno, añade su test. Los tests
  responden bien o mal a propósito buscando la pregunta en `content/` (`e2e/fixtures.ts`), y
  usan el reloj simulado de Playwright para los temporizadores y el repaso.
- Las tablas de Dexie se añaden con una nueva `version()` en `src/data/db.ts`; nunca se
  modifica una versión ya publicada.

## Comandos

```bash
npm run dev               # servidor de desarrollo
npm test                  # Vitest
npm run lint              # ESLint
npm run format            # Prettier
npm run validate:content  # valida content/ (también en CI)
npm run e2e               # tests E2E con Playwright sobre el build (escritorio y móvil)
npm run build             # tsc -b && vite build
npm run import:questions -- f.csv [--write]   # CSV -> preguntas
npm run apply:review -- revisiones.json       # aplica revisiones exportadas desde la app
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
src/data/                          Dexie (IndexedDB), ajustes, progreso, copia de seguridad y sincronización
supabase/migrations/               esquema y políticas RLS del backend opcional
src/components/                    QuizRunner (y sus piezas en quiz/), AppShell, CountdownTimer, Markdown (Prism)
src/features/                      pantallas
```

## Añadir contenido

- Una pregunta: añádela al fichero de su módulo con un id `<moduleId>-<nnn>` que no exista.
  `correct` es el índice (desde 0) de la opción correcta. `explanation` debe explicar por qué
  es correcta y por qué fallan las demás, sin referirse a letras (las opciones se barajan).
- Las preguntas del banco no llevan autoría (`source` es opcional). Una pregunta nueva entra con
  `status: "unverified"` y solo pasa a `verified` con un campo `review` (`by`, `at`): tras una
  revisión humana o, si coincide con los apuntes del usuario, con `by: "Apuntes"`.
- El temario es solo el índice de contenidos de la convocatoria (los módulos de DAM y DAW). Los
  cursos a valorar (méritos) y los cometidos del puesto no se examinan: no añadas preguntas
  sobre ellos (C++, Qt, PLC, Go, Unity, PRL, Navantia…).
- Si una pregunta depende de una versión concreta (Java 8+, PHP 8…), indícalo en el enunciado.
- Evita opciones del tipo «todas las anteriores»: dependen del orden y las opciones se barajan.
- Las opciones deben tener una extensión y un nivel de detalle parecidos: si la correcta es la más
  larga o la más precisa, se aprende el patrón y no el contenido. Deja la correcta escueta (el
  matiz va en `explanation`) y da a los distractores la misma concreción. `validate:content`
  avisa si la correcta es un 30 % y 15 caracteres más larga que todas las demás.
- Un tema nuevo: añádelo en `content/modules.json`. Un perfil nuevo: crea
  `content/exams/<examId>/exam.json`.
- Un ejercicio SQL nuevo va en `content/code/sql/exercises.json`; su solución debe ejecutarse en
  SQLite y devolver filas. Si pide «el máximo» con `LIMIT 1`, asegúrate de que no hay empates.
- Ejecuta `npm run validate:content` antes de hacer commit.

## Punto actual (03/12/2026)

- Publicada en GitHub Pages: https://aaronprado.github.io/opos-it/ (se despliega con cada push
  a `main`). El entorno `github-pages` permite desplegar desde `main`.
- El trabajo se hace en la rama que asigna cada sesión; para publicarlo, el usuario la pasa a
  `main` (`git checkout main && git pull origin <rama> && git push`).
- Supabase configurado y funcionando: inicio de sesión, permisos y envío de revisiones probados
  por el usuario. Sin comprobar todavía la descarga en un segundo dispositivo (basta otro
  navegador o una ventana privada con el mismo correo). Los problemas de la puesta en marcha
  están en el README («Problemas frecuentes»).
- Banco contrastado con los apuntes (repositorio privado `opos-it-apuntes`): 179 de 213
  verificadas con ellos; ninguna los contradice. Corregidos en los PDF los errores de la 2FN con
  clave simple (`comunes/bdd/02`) y de la Daily Scrum (`comunes/code/01`). Los huecos del índice
  están en `ia/` del repositorio de apuntes (Markdown y PDF con sello «IA»); no sirven para
  verificar preguntas, porque no son una fuente independiente.
- Página «Apuntes» (`/apuntes`): lista los PDF del almacén privado `apuntes` de Supabase con
  enlaces firmados de 4 horas. Migración `0002` aplicada y los 100 PDF subidos con
  `npm run upload:notes` (claves sin tildes; títulos en `index.json` del almacén). Permisos
  comprobados por SQL: solo los correos de `allowed_users` ven los ficheros. El proyecto de
  Supabase es `qwxyzcdeemjsdydmkdxt`; esta sesión tuvo el conector de Supabase y la clave
  secreta guardada en el entorno solo para la subida.
- «Ver en los apuntes» (`NotesExcerpt` en `src/components/quiz/`, tras corregir y en
  `QuizReview`): `fragmentos.json` en la raíz del almacén `apuntes` (fuente en el repositorio de
  apuntes, nunca en este) con el fragmento literal y la página de cada pregunta. Cobertura: 211
  de 213 (170 de apuntes propios, 41 solo de `ia/`); sin fragmento `si-014` (los apuntes no
  enumeran las condiciones de Coffman) y `psp-008`, que contradice `dam/psp/01`, página 13
  (dice «entre 101 y 200» para 100 incrementos; el mínimo real es 2: el error está en el PDF).
  Se valida y sube con `npm run upload:notes -- <carpeta> --only-fragments` (`--check` solo
  valida). Desde una sesión en la nube, Node necesita `NODE_USE_ENV_PROXY=1` para usar el proxy.
- Acciones de GitHub actualizadas a las versiones con Node.js 24 (checkout, setup-node y
  upload-artifact v7, upload-pages-artifact y deploy-pages v5).
- Banco ampliado a 443 preguntas (07/12/2026): 230 nuevas, repartidas por todos los módulos con
  más peso en SI, BD y Programación, todas `unverified` y sin fragmento en `fragmentos.json`. Los
  fragmentos de código Java y JavaScript se comprobaron ejecutándolos.
- Contrastadas con los apuntes las 33 nuevas de SI (`si-038` a `si-070`): 30 verificadas y las
  33 con fragmento (244 en total en `fragmentos.json`). Siguen sin verificar `si-040` (los apuntes
  no relacionan el ancho del bus de direcciones con la memoria direccionable), `si-053` (no dicen
  que `ps aux` muestre los procesos de todos los usuarios) y `si-067` (solo nombran el saludo en
  tres pasos, sin SYN, SYN-ACK y ACK). `fragmentos.json` está actualizado en el repositorio de
  apuntes (rama `claude/epic-cray-zskivc`) y subido al almacén.
- Opciones reequilibradas (08/12/2026): la correcta era la más larga en el 57 % de las preguntas;
  tras reescribir 186, lo es en el 25 % (lo esperable por azar con 4 opciones) y la más corta en
  el 17 %. Solo cambió la redacción de las opciones, no cuál es la correcta. En una segunda
  revisión se corrigieron dos preguntas en las que el reordenado había movido la correcta
  (`ed-032` y `diw-018`) y 15 recortes que dejaban la respuesta incompleta o inexacta (por
  ejemplo `bd-009`, 3FN sin «atributo no primo», y `dwec-023`, `Promise.all`). Al reescribir
  opciones, comprueba que la correcta sigue en su índice y que no pierde ningún matiz necesario.
- Pendiente: contrastar con los apuntes las 197 nuevas de los demás módulos y añadir sus
  fragmentos; las 34 antiguas sin verificar, con el uso normal.
- Ojo con el empaquetado: `prismjs` no puede ir en un grupo de `advancedChunks` (sus plugins
  dependen de la variable global `Prism` y el orden se rompe: «Prism is not defined»).
