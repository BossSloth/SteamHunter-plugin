// Compiles the SCSS into a module that the bundle can import, and creates the output folder.
import { mkdirSync, writeFileSync } from 'node:fs';
import * as sass from 'sass-embedded';

const { css } = sass.compile('public/achievements.scss', { style: 'compressed' });
writeFileSync('frontend/generatedStyles.ts', `export default ${JSON.stringify(css)};\n`);
mkdirSync('dist', { recursive: true });
