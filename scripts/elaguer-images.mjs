// Élagage des images que personne ne demande.
//
// Astro produit, pour chaque visuel, une famille de fichiers : les tailles
// réclamées par les pages, mais aussi l'original intact et quelques versions
// pleine largeur que son pipeline fabrique puis abandonne. Ces fichiers-là
// ne sont cités nulle part : aucun visiteur ne les télécharge, et ils
// repartent pourtant à chaque mise en ligne, où ils s'accumulent.
//
// Ce script passe après la construction, lit TOUT ce que le site contient de
// texte — pages, scripts, feuilles de style, sitemap, flux — et ne garde que
// les images dont le nom y apparaît. Il ne touche ni aux scripts ni aux
// feuilles de style : une image non citée est sûrement inutile, un script
// peut être appelé par un nom reconstruit à la volée.
import { readdir, readFile, stat, unlink } from 'node:fs/promises';
import { join, extname, basename } from 'node:path';

const DIST = 'dist';
const IMAGES = new Set(['.jpg', '.jpeg', '.png', '.webp', '.avif', '.gif', '.svg']);
const BINAIRES = new Set([...IMAGES, '.woff', '.woff2', '.ico', '.mp4', '.webm', '.zip', '.pdf']);

async function parcourir(dossier) {
  const sortie = [];
  for (const entree of await readdir(dossier, { withFileTypes: true })) {
    const chemin = join(dossier, entree.name);
    if (entree.isDirectory()) sortie.push(...(await parcourir(chemin)));
    else sortie.push(chemin);
  }
  return sortie;
}

const fichiers = await parcourir(DIST);

// Tout nom de fichier cité dans un fichier texte du site.
const cites = new Set();
for (const f of fichiers) {
  if (BINAIRES.has(extname(f).toLowerCase())) continue;
  const texte = await readFile(f, 'utf8').catch(() => '');
  for (const nom of texte.match(/[A-Za-z0-9._-]+\.(?:jpg|jpeg|png|webp|avif|gif|svg)/g) ?? []) {
    cites.add(nom);
  }
}

let nombre = 0;
let poids = 0;
for (const f of fichiers) {
  if (!IMAGES.has(extname(f).toLowerCase())) continue;
  if (cites.has(basename(f))) continue;
  poids += (await stat(f)).size;
  await unlink(f);
  nombre += 1;
}

const mo = (poids / 1e6).toFixed(1);
console.log(
  nombre === 0
    ? 'Élagage : aucune image inutile.'
    : `Élagage : ${nombre} images que personne ne demande, ${mo} Mo retirés du build.`
);
