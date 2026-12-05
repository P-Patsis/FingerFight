import {readFile, writeFile} from 'node:fs/promises';

export async function disableDevelopmentTools(root) {
  await writeFile(new URL('js/dev-tools.js', root),
    'export const DEVELOPMENT_TOOLS = false;\nexport const PLAYTEST_UNLOCKS = false;\n');

  const main = new URL('js/main.js', root);
  const source = await readFile(main, 'utf8');
  if (!source.includes('const SIM = DEVELOPMENT_TOOLS') || !source.includes('{ HandCam, SimCam }')) {
    throw new Error('Update the release export to match the simulator entry point');
  }
  await writeFile(main, source
    .replace(/^const SIM = DEVELOPMENT_TOOLS.*$/m, 'const SIM = false;')
    .replace('{ HandCam, SimCam }', '{ HandCam }')
    .replaceAll(/SIM\s*\?\s*new SimCam\(\)\s*:\s*/g, ''));

  const hands = new URL('js/hands.js', root);
  const tracker = await readFile(hands, 'utf8');
  const simulator = tracker.indexOf('/** Stand-in for the camera:');
  if (simulator < 0 || !tracker.slice(simulator).includes('export class SimCam')) {
    throw new Error('Update the release export to match the simulator implementation');
  }
  await writeFile(hands, tracker.slice(0, simulator)
    .replace('statesFromCount, ', '')
    .replace(/^\/\/ Camera \+ hand tracking,.*$/m, '// Camera and hand tracking.'));
}
