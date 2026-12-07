# opos-it

Aplicación web para estudiar oposiciones y procesos selectivos de informática. Materia basada en contenidos de
DAM y DAW

Funciona en el navegador: el progreso se guarda en el propio navegador (IndexedDB) y no hace
falta ninguna cuenta. De forma opcional, varias personas pueden compartir las revisiones y las
preguntas importadas con Supabase (ver «Sincronización compartida»).

## Estado

| Fase | Contenido                                                                      | Estado |
| ---- | ------------------------------------------------------------------------------ | ------ |
| 1    | Base: modelo de datos, validación, temario, práctica por tema, persistencia    | Hecha  |
| 2    | Lista de falladas y examen de errores, simulacro, repaso espaciado             | Hecha  |
| 3    | Generadores de ejercicios                                                      | Hecha  |
| 4    | Práctica de código (SQL, Java y C++ en modo papel)                             | Hecha  |
| 5    | Estadísticas, plan, revisión de preguntas, importación y exportación, Supabase | Hecha  |
| 6    | PWA, despliegue en GitHub Pages, psicotécnico                                  | Hecha  |

## Uso

Requiere Node 22.

```bash
npm install
npm run dev
```

Atajos de teclado durante un test:

| Tecla     | Práctica, repaso y examen de errores con corrección inmediata | Simulacro y corrección al final |
| --------- | ------------------------------------------------------------- | ------------------------------- |
| 1–4       | Elegir opción (se puede cambiar antes de corregir)            | Elegir opción                   |
| S / D / C | Seguridad: seguro, dudo, a ciegas                             | Igual                           |
| Intro     | Corregir; otra vez para pasar a la siguiente                  | Siguiente pregunta              |
| B         | No la sé: muestra la respuesta y cuenta como en blanco        | Quitar la respuesta elegida     |
| ←         | —                                                             | Pregunta anterior               |

En corrección inmediata, primero eliges (y marcas tu seguridad) y después corriges, para que el
marcador de seguridad refleje lo que pensabas antes de ver la solución. En el simulacro, la
barra de números permite saltar a cualquier pregunta y «Entregar examen» termina y corrige; las
preguntas sin responder cuentan como en blanco.

Las letras A–D no eligen opción porque B, C y D ya se usan para otras acciones.

## Modos de estudio

- **Práctica por tema:** corrección y explicación después de cada respuesta.
- **Simulacro:** número de preguntas, tiempo, opciones (3 o 4) y penalización configurables
  (sin penalización, `aciertos − errores / (n − 1)` o un valor fijo por fallo). Las preguntas se
  reparten por módulo según los pesos de las prioridades. Resultado sobre 10 y sobre 20, aviso
  del mínimo, tiempos y **estrategia en blanco**: la nota que habrías sacado dejando en blanco
  las respuestas marcadas como «a ciegas» o como «dudo».
- **Lista de falladas:** toda pregunta fallada en cualquier modo entra en la lista; si ya estaba,
  aumenta su contador. Las respuestas en blanco no cuentan como fallo salvo que se active en
  Ajustes.
- **Examen de errores:** solo preguntas de la lista, en orden aleatorio y con las opciones
  barajadas. Una pregunta sale de la lista al acertarla dos veces seguidas en este examen (el
  número se cambia en Ajustes); si se falla, la racha vuelve a 0. Solo los aciertos en el
  examen de errores cuentan para salir; una respuesta en blanco no altera la racha.
- **Repaso espaciado (Leitner, 5 cajas, intervalos de 1, 2, 4, 8 y 16 días):** entran las
  preguntas falladas, en blanco o marcadas como «dudo» o «a ciegas». En el repaso, un acierto
  seguro sube una caja y un fallo o una duda devuelve a la caja 1; al acertar en la caja 5, la
  pregunta sale del sistema.

## Ejercicios generados

Ejercicios infinitos y deterministas (sin IA), cada uno con su solución paso a paso. Cada
ejercicio muestra su semilla, y la misma semilla genera exactamente el mismo enunciado.

| Generador            | Tipos                                                                                                                        |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Subnetting IPv4      | Datos de una subred (máscara, red, broadcast, primer y último host, nº de hosts), prefijo según número de hosts, VLSM básico |
| Conversión de bases  | Entre binario, octal, decimal y hexadecimal                                                                                  |
| Complemento a dos    | Decimal a complemento a dos con N bits, al revés y rango                                                                     |
| Permisos Unix        | Simbólico a octal, octal a simbólico, efecto de `umask`                                                                      |
| Normalización        | Forma normal más alta (1FN, 2FN, 3FN, FNBC) dadas las dependencias funcionales                                               |
| ¿Qué imprime? (Java) | Bucles, división entera, incrementos, concatenación, `switch`, polimorfismo, paso por valor, excepciones, `static`           |

Las respuestas libres aceptan formas equivalentes: ceros a la izquierda en IP, prefijos `0x`,
permisos con el carácter de tipo de fichero, etc.

## Práctica de código

Pensada para la prueba práctica de la fase 2.

- **SQL ejecutable en el navegador** con SQLite (sql.js), sobre tres esquemas con datos
  (`empresa`, `tienda` y `biblioteca`) y 15 ejercicios. Cada ejecución parte de una copia limpia
  del esquema. La corrección compara el resultado de tu consulta con el de la solución: no importan
  los nombres de las columnas ni, salvo que el enunciado lo pida, el orden de las filas.
- **Java y C++ en modo papel**: 10 ejercicios de Java (POO, colecciones, ficheros, excepciones,
  JDBC, streams) y 5 de C++ (clases, punteros, STL). Editor sin autocompletado ni ejecución y con
  temporizador. Al terminar se muestran la solución modelo, las claves de la corrección y una
  rúbrica de autoevaluación (de 0 a 10) que puntúas tú.

El contenido está en `content/code/`: `sql/schemas/*.sql`, `sql/exercises.json` y
`paper/{java,cpp}.json`. `npm run validate:content` ejecuta todas las soluciones SQL.

## Contenido

- `content/modules.json`: módulos y temas. Los ids de los módulos coinciden con los de los ciclos
  DAM y DAW (`si`, `bd`, `prog`, `ed`, `ad`, `di`, `psp`, `sge`, `diw`, `dwec`, `dwes`, `desp`),
  los del índice de contenidos de la convocatoria.
- `content/questions/<moduleId>.json`: preguntas de cada módulo.
- `content/exams/navantia-4631/exam.json`: prioridades, pesos, fecha del examen, escala (sobre 20,
  mínimo 8) y valores por defecto del simulacro. Como no se conocen el número de preguntas, el
  tiempo ni la penalización, todo eso es configurable.

El banco tiene 443 preguntas sin autoría. 209 están verificadas con los apuntes (`status:
"verified"` con `review.by: "Apuntes"`). Sin verificar quedan 34 de la primera tanda, sobre temas
del índice que los apuntes no cubren (complemento a dos, complejidad de algoritmos y detalles
sueltos), y 200 de las 230 añadidas el 07/12/2026: las de SI ya están contrastadas (3 no coinciden
del todo con los apuntes) y las de los demás módulos, todavía no.

Antes de hacer commit de contenido:

```bash
npm run validate:content
```

El validador detecta ids duplicados, respuestas fuera de rango, opciones repetidas, campos
vacíos, módulos o temas inexistentes y preguntas de IA marcadas como verificadas sin revisión
(`source` es opcional: las preguntas del banco no lo llevan).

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

`source` es opcional; si se indica, `source.type` puede ser `official` (con organismo, año y
número de pregunta), `own` o `ai`.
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

También puedes partir de un **CSV** con las columnas `enunciado, A, B, C, D, correcta, módulo,
tema, fuente, explicación` (la D vacía para preguntas de 3 opciones; `correcta` es A–D; `fuente`
es `ia`, `propia` u `ORGANISMO AÑO NÚMERO`, por ejemplo `INAP 2019 12`). Admite comas o punto y
coma y campos entre comillas.

```bash
npm run import:questions -- preguntas.csv           # muestra el JSON resultante
```

```bash
npm run import:questions -- preguntas.csv --write   # lo añade a content/questions/<módulo>.json
```

Los ids se asignan solos a continuación del último de cada módulo. Si una fila no tiene
explicación, el script la añade con la explicación vacía y `validate:content` fallará hasta que
la escribas: no se puede subir una pregunta sin explicación.

### Importar y exportar desde la aplicación

En la página **Datos** se pueden importar preguntas en JSON o CSV sin tocar el código (se guardan
en el navegador y, si hay sincronización, se comparten), exportar el banco en el formato de los
ficheros del repositorio, y descargar o restaurar una copia de seguridad del progreso.

### Revisar preguntas

En la página **Revisión** cada persona revisa preguntas y las marca como verificadas (V),
descartadas (X) o sin verificar (U), con una nota opcional. Las descartadas no salen en ningún
test. Una pregunta de IA solo puede estar verificada si tiene una revisión con autor y fecha.
Para consolidar las revisiones en el repositorio:

```bash
npm run apply:review -- opos-it-revisiones.json
```

## Psicotécnico

Series numéricas (aritméticas, geométricas, de segundo orden, intercaladas, con operaciones
alternas, tipo Fibonacci y de cuadrados o cubos) y de letras (salto fijo, saltos crecientes,
intercaladas y dos saltos alternos, con el alfabeto español de 27 letras). En la página
**Psicotécnico** se responden contra el reloj, y al final se ven los aciertos, el tiempo por
serie y la explicación de los fallos. También están en **Ejercicios** para practicar sin tiempo.

## Instalación en el móvil y uso sin conexión

La aplicación es una PWA: desde el navegador del móvil, «Añadir a pantalla de inicio» (o
«Instalar aplicación»). Después de la primera visita funciona sin conexión, incluida la práctica
de SQL. Cuando se publica una versión nueva, la aplicación no se recarga sola (podría cortar un
simulacro): muestra un aviso y se actualiza al pulsar «Actualizar».

## Plan y estadísticas

- **Plan semanal:** siete días a partir de hoy con el tiempo diario que elijas. Reparte la
  práctica según la prioridad de cada módulo multiplicada por su tasa de fallo, e incluye cada
  día el repaso pendiente, el examen de errores en días alternos y un simulacro el sábado.
- **Estadísticas:** racha de días, actividad de las últimas cuatro semanas, acierto por módulo y
  por tema, evolución de la nota de los simulacros, tiempo medio por pregunta, preguntas
  verificadas frente a pendientes, y resultados de ejercicios, SQL y modo papel.
- **Cuenta atrás** en la portada y en el plan. La fecha del examen se cambia en Ajustes cuando
  se publique la definitiva.

## Sincronización compartida (opcional, Supabase)

Sin configurar nada, la aplicación funciona entera en el navegador. Si queréis compartir entre
varias personas las **revisiones** y las **preguntas importadas**, podéis usar un proyecto
gratuito de [Supabase](https://supabase.com) (PostgreSQL gestionado). El progreso personal
(respuestas, falladas, simulacros…) nunca se envía.

1. Crea un proyecto en Supabase. En «Data access», deja activada la _Data API_, desactivada la
   opción de dar acceso automático a las tablas nuevas y activado RLS automático: la migración
   concede solo los permisos necesarios.
2. En _SQL Editor_, ejecuta **entera** la versión actual de
   `supabase/migrations/0001_shared_content.sql` y después añade los correos reales de las
   personas que pueden usarlo, escritos exactamente como en _Authentication → Users_:

   ```sql
   insert into public.allowed_users (email) values ('persona1@example.com'), ('persona2@example.com');
   ```

3. En _Authentication → Users_, **invita** a esas mismas personas. La app solo envía enlaces de
   acceso a usuarios ya existentes, así que nadie más puede registrarse.
4. En _Authentication → URL Configuration_, pon como **Site URL** la dirección publicada
   (`https://<usuario>.github.io/opos-it/`, con la barra final) y añádela también en **Redirect
   URLs**, junto con `http://localhost:5173/` para desarrollo.
5. Copia la **Project URL** (`https://<id-del-proyecto>.supabase.co`; el id aparece en la
   dirección del panel y en _Project Settings → General_) y la clave pública (_Publishable key_
   o _anon key_, en _Project Settings → API Keys_; nunca la _secret_ ni la _service_role_).
   Guárdalas como _secrets_ del repositorio y vuelve a desplegar:

   ```bash
   gh secret set VITE_SUPABASE_URL --body "https://<id-del-proyecto>.supabase.co"
   gh secret set VITE_SUPABASE_ANON_KEY
   gh workflow run "Deploy to GitHub Pages" --ref main
   ```

   Para desarrollo local, los mismos dos valores en un fichero `.env.local` (no se sube al
   repositorio).

6. En la página **Datos**, introduce tu correo, abre el enlace que recibes **en el mismo
   navegador** y pulsa «Sincronizar ahora». Las revisiones se envían también automáticamente al
   hacerlas.

#### Apuntes privados

La página **Apuntes** muestra los PDF de los apuntes, ordenados como el temario. Están en un
almacén privado de Supabase (_Storage_) que solo pueden leer los correos de `allowed_users`
después de iniciar sesión; la web pública no los contiene.

1. En _SQL Editor_, ejecuta `supabase/migrations/0002_notes_storage.sql`. Crea el almacén
   privado `apuntes` y la política de lectura.
2. Sube los apuntes con el script, desde tu ordenador. Usa la clave **secreta** del proyecto
   (_Project Settings → API Keys_, la que empieza por `sb_secret_`), solo en la terminal y nunca
   en la app ni en el repositorio:

   ```bash
   SUPABASE_URL=https://<id-del-proyecto>.supabase.co SUPABASE_SECRET_KEY=sb_secret_… npm run upload:notes -- ruta/a/apuntes
   ```

   Sube todos los PDF de la carpeta conservando su estructura (`comunes/bdd/…`, `dam/…`,
   `daw/…`, `ia/…`) y sustituye los que ya existan. Supabase no admite tildes en los nombres,
   así que el script las quita de los nombres y guarda los títulos originales en `index.json`,
   que la app usa para mostrarlos. Los nombres de las carpetas indican el módulo
   (`comunes/bdd` es Bases de datos, `dam/acda` Acceso a datos…; `ia` va al final con la
   insignia «IA»).

3. Para añadir o cambiar un apunte, ponlo en la carpeta y vuelve a ejecutar el script: el
   índice se regenera con todos los ficheros de la carpeta. La app toma la lista de apuntes
   del índice (así carga en dos peticiones), de modo que un PDF subido a mano desde el panel
   no aparece hasta que se vuelve a ejecutar el script.

Los enlaces de cada PDF son temporales (4 horas) y personales: no sirven para compartirlos.

##### Ver en los apuntes

En las preguntas de test, después de corregir (o en la revisión al terminar un test), el
botón «Ver en los apuntes» despliega el fragmento de los apuntes que explica la respuesta, con
el título del PDF y el enlace «Abrir el PDF (página N)». Solo aparece con la sesión iniciada y si
la pregunta tiene fragmento; la página va también en el texto porque algunos visores del móvil
ignoran el `#page=` del enlace.

Los fragmentos están en `fragmentos.json`, en la raíz de la carpeta de apuntes (el repositorio
privado de apuntes), nunca en este repositorio:

```json
{
  "version": 1,
  "fragments": {
    "bd-001": [{ "path": "comunes/bdd/03-Modelo relacional….pdf", "page": 4, "excerpt": "…" }]
  }
}
```

- `path`: ruta del PDF relativa a la carpeta, con sus tildes (el script la convierte en la clave
  del almacén).
- `page`: página del PDF, desde 1.
- `excerpt`: texto literal de esa página, sin parafrasear, de 300 a 900 caracteres, con los
  guiones y saltos de línea unidos: el pasaje que justifica la respuesta correcta.
- Como mucho 2 fragmentos por pregunta. Los de `ia/` llevan la insignia «IA» y no sirven para
  verificar preguntas.

Para regenerarlo, extrae el texto de cada página (`pdftotext -layout -f N -l N fichero.pdf -`),
busca el pasaje de cada pregunta y copia el texto tal cual. Después compruébalo y súbelo; con
`--only-fragments` no se vuelven a subir los PDF:

```bash
npm run upload:notes -- ruta/a/apuntes --check
```

```bash
SUPABASE_URL=https://<id-del-proyecto>.supabase.co SUPABASE_SECRET_KEY=sb_secret_… npm run upload:notes -- ruta/a/apuntes --only-fragments
```

El script valida que cada pregunta exista en `content/questions`, que cada PDF esté en la
carpeta, que la página sea válida y que el fragmento no esté vacío ni pase de 900 caracteres.
Con errores no sube nada y termina con código 1. Sin `--only-fragments`, sube los PDF, el
índice y los fragmentos.

#### Problemas frecuentes

| Mensaje o síntoma                               | Causa y solución                                                                                                                                                                                                                                     |
| ----------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| «email rate limit exceeded»                     | El correo gratuito de Supabase envía muy pocos emails por hora (las invitaciones también cuentan). Espera una hora o configura un SMTP propio en _Authentication → Emails_. Una vez dentro, la sesión se mantiene y no hace falta pedir más enlaces. |
| El enlace del correo lleva a `localhost`        | La _Site URL_ o las _Redirect URLs_ del paso 4 no están bien. Corrígelas; para no pedir otro correo, cambia en la barra de direcciones `http://localhost:3000/` por la dirección de la app, conservando el `?code=…`.                                |
| Al otro no le llega ningún correo               | El correo gratuito solo envía a miembros del equipo del proyecto: invítalo a la organización de Supabase o configura un SMTP propio.                                                                                                                 |
| «permission denied for table …»                 | La migración se ejecutó sin el bloque final de permisos (`grant …`). Ejecuta ese bloque.                                                                                                                                                             |
| «new row violates row-level security policy»    | El correo con el que has entrado no está en `allowed_users` o está escrito distinto. Compara `select email from public.allowed_users;` con `select email from auth.users;`.                                                                          |
| La página Apuntes sale vacía                    | No se han subido los PDF al almacén `apuntes`, o el correo no está en `allowed_users`. Comprueba las dos cosas en el panel.                                                                                                                          |
| «Invalid key» al subir un apunte desde el panel | El nombre tiene tildes o eñes, que Supabase no admite. Súbelo con `npm run upload:notes`, que las quita.                                                                                                                                             |

La clave _anon_ es pública por diseño: lo que protege los datos son las políticas RLS de la
migración, que solo dejan leer y escribir a los correos de `allowed_users`. El plan gratuito
pausa el proyecto tras unos días sin uso; se reactiva desde el panel y, mientras tanto, la app
sigue funcionando en local.

## Desarrollo

```bash
npm test                 # tests unitarios (Vitest)
npm run e2e              # tests E2E en navegador (Playwright): compila y prueba todos los flujos
npm run lint             # ESLint
npm run format           # Prettier
npm run build            # compilación de producción
```

La integración continua (GitHub Actions) ejecuta lint, formato, `validate:content`, tests,
build y los tests E2E. Estos últimos recorren en el navegador la práctica, el simulacro (nota,
navegación, reanudación y tiempo agotado), la lista de falladas y el examen de errores (salida
tras dos aciertos), el repaso espaciado, los ejercicios, SQL y modo papel, el psicotécnico, la
importación, la revisión, la copia de seguridad, la navegación, el uso sin conexión y la vista
de móvil.

### Despliegue en GitHub Pages

El workflow `.github/workflows/deploy.yml` publica la aplicación en
`https://<usuario>.github.io/opos-it/` en cada push a `main` (o a mano, desde la pestaña Actions).
Antes de la primera vez, en _Settings → Pages_ del repositorio, elige **GitHub Actions** como
origen. Si usáis la sincronización, añade los _secrets_ `VITE_SUPABASE_URL` y
`VITE_SUPABASE_ANON_KEY`; sin ellos la app se publica igual, solo en modo local.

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

## Apuntes

Los apuntes de estudio están en la página **Apuntes** de la aplicación, en privado (ver
«Apuntes privados» en la sección de Supabase). Los de la carpeta `ia` están escritos por IA y
llevan esa insignia.
