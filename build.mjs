import { mkdir, copyFile, cp } from 'node:fs/promises';
const output = new URL('./public/', import.meta.url);
await mkdir(output, { recursive: true });
for (const name of ['index.html', 'app.js', 'style.css']) {
  await copyFile(new URL('./' + name, import.meta.url), new URL(name, output));
}
await cp(new URL('./assets/ranks/', import.meta.url), new URL('assets/ranks/', output), { recursive: true });
console.log('Static files built in public/');
