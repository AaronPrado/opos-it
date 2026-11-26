import { buildCatalog } from './catalog';
import modules from '../../content/modules.json';

const questionFiles = import.meta.glob('../../content/questions/*.json', {
  eager: true,
  import: 'default',
});
const examFiles = import.meta.glob('../../content/exams/*/exam.json', {
  eager: true,
  import: 'default',
});

export const catalog = buildCatalog({
  modules,
  questionFiles: Object.values(questionFiles),
  exams: Object.values(examFiles),
});
