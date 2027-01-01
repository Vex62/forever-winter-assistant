// Compila el APK de publicación (release, firmado, no depurable) con Gradle. Necesita JDK 21 (JAVA_HOME) y el Android SDK (ANDROID_HOME).
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync, mkdirSync, copyFileSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const android = join(raiz, 'android');
if (!existsSync(android)) {
  console.error('No existe la carpeta android/. Ejecuta primero: npx cap add android');
  process.exit(1);
}

const env = { ...process.env };
if (!env.ANDROID_HOME || !existsSync(env.ANDROID_HOME)) {
  console.error('Falta el Android SDK: define ANDROID_HOME.');
  process.exit(1);
}
// local.properties se reescribe en cada compilación con la ruta actual del SDK
writeFileSync(join(android, 'local.properties'), `sdk.dir=${env.ANDROID_HOME.replace(/\\/g, '/')}\n`);

// Sin firma no hay APK: uno de depuración es inspeccionable y no podría actualizarse después.
if (!existsSync(join(raiz, '.firma', 'firma.properties'))) {
  console.error('Falta la configuración de firma.');
  process.exit(1);
}
const args = ['assembleRelease', '--console=plain'];
const [orden, argumentos] =
  process.platform === 'win32' ? ['cmd.exe', ['/d', '/c', join(android, 'gradlew.bat'), ...args]] : ['./gradlew', args];
const r = spawnSync(orden, argumentos, { cwd: android, stdio: 'inherit', env });
if (r.status !== 0) process.exit(r.status ?? 1);

const apk = join(android, 'app', 'build', 'outputs', 'apk', 'release', 'app-release.apk');
if (!existsSync(apk)) {
  console.error('Gradle no ha generado app-release.apk (¿falta la firma?).');
  process.exit(1);
}
const { version } = JSON.parse(readFileSync(join(raiz, 'package.json'), 'utf8'));
const destino = join(raiz, 'apk');
mkdirSync(destino, { recursive: true });
const nombre = `FWAssistant-${version}.apk`;
copyFileSync(apk, join(destino, nombre));
const suma = createHash('sha256').update(readFileSync(apk)).digest('hex');
writeFileSync(join(destino, 'README.txt'), `FOREVER WINTER ASSISTANT ${version}
Unofficial, free, non-profit guide made by fans, for fans.
Not affiliated with or endorsed by Fun Dog Studios.

INSTALL (Android 8 or later)
1. Open ${nombre} on your phone.
2. If Android asks, allow installing apps from that source.
Updates install over the previous version and keep your progress.

----------------------------------------------------------------

Guia no oficial, gratuita y sin animo de lucro, hecha por fans para fans.
Sin relacion con Fun Dog Studios ni respaldada por ellos.

INSTALAR (Android 8 o posterior)
1. Abre ${nombre} en el movil.
2. Si Android lo pide, permite instalar apps de ese origen.
Las actualizaciones se instalan encima y conservan el progreso.

Guide data / Datos: theforeverwinter.wiki.gg, CC BY-SA 4.0
Game images / Imagenes del juego: (c) Fun Dog Studios, loaded from the wiki / se cargan de la wiki
SHA-256: ${suma}
`);
console.log(`\nAPK listo en: ${join(destino, nombre)}\nSHA-256: ${suma}`);
