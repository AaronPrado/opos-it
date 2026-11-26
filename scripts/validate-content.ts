import { validateContent } from '../src/content/validate';
import { loadContentFiles } from './content-files';

const input = loadContentFiles();
const report = validateContent(input);

for (const w of report.warnings) console.warn(`aviso: ${w}`);
for (const e of report.errors) console.error(`error: ${e}`);

console.log(
  `\n${input.questionFiles.length} ficheros de preguntas, ${report.questionCount} preguntas, ` +
    `${input.exams.length} perfiles de examen. ${report.errors.length} errores, ${report.warnings.length} avisos.`,
);
process.exit(report.errors.length ? 1 : 0);
