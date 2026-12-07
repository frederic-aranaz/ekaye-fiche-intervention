/* Service worker de la fiche d'intervention EKAYE.
 *
 * But : la page s'ouvre chez un client sans réseau. Ses propres fichiers (FICHIERS : page,
 * manifeste, icônes) sont servis depuis le cache d'abord ; rien d'autre n'est intercepté ni
 * mis en cache — en particulier les appels à l'application Apps Script (/exec, sur
 * script.google.com) : une fiche part ou reste dans la file d'attente de la page.
 *
 * Le nom du cache porte la version de la page (VERSION_PAGE de index.html) : à chaque
 * publication, monter les deux ensemble, sinon le téléphone garde l'ancienne page.
 */
'use strict';

var CACHE = 'fiche-v13';
var FICHIERS = ['./', 'index.html', 'manifest.webmanifest', 'icone.svg', 'apple-touch-icon.png',
  'icone-192.png', 'icone-512.png', 'banniere.jpg'];

// Chemins absolus des fichiers de la page (« ./ » = la racine du site).
var CHEMINS = FICHIERS.map(function (f) { return new URL(f, self.location).pathname; });

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) {
    // cache: 'reload' : relus au serveur, pas dans le cache HTTP du navigateur (sinon une
    // nouvelle version du SW pourrait remettre en cache l'ancienne page).
    return c.addAll(FICHIERS.map(function (f) { return new Request(f, { cache: 'reload' }); }));
  }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (noms) {
    return Promise.all(noms.filter(function (n) { return n !== CACHE; }).map(function (n) { return caches.delete(n); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  // Réseau seul (le service worker s'efface) pour tout ce qui n'est pas une lecture d'un
  // des FICHIERS de la page — donc l'API /exec, en POST comme en GET.
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin || CHEMINS.indexOf(url.pathname) < 0) return;

  e.respondWith(caches.open(CACHE).then(function (c) {
    // ignoreSearch : l'écran d'accueil peut ouvrir « ./?source=… ».
    return c.match(req, { ignoreSearch: true }).then(function (trouve) {
      return trouve || fetch(req);
    });
  }));
});
