export const stagingName='fingerfight-stage';
export const stagingOrigin='https://fingerfight-stage.fingerfight-ppatsis.workers.dev';

export async function configureStagingClient(root){
  const {writeFile}=await import('node:fs/promises');
  await writeFile(new URL('js/service-config.js',root),
    'export const API_URL = '+JSON.stringify(stagingOrigin)+';\nexport const ACCOUNTS_ENABLED = true;\nexport const STAGING = true;\n');
}
