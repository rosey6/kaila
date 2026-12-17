# Kaïra, version aérée

> Variante de la version `Kaira` (laissée intacte pour comparer) : fonds clairs teintés par saveur, nom de la saveur en filigrane derrière la canette, et **une canette qui se coupe à chaque saveur** pour montrer ses ingrédients à l'intérieur : en 2 pour un ingrédient, en 3 pour deux. Voir `makeCan`, `arrange`, `PARTS`, `CUTS` et le calendrier `dec` dans `js/scene.js`. Chaque saveur occupe 1,7 écran de défilement (`.panel` dans `css/05-accueil-saveurs.css`).

Site de la marque de boissons Kaïra : six saveurs en canette, avec caisse à composer, panier et commande envoyée sur WhatsApp.

**Pour l'ouvrir : double-cliquer sur `index.html`** (Chrome ou Edge). Aucun serveur, aucune installation, aucune donnée envoyée tant que le client n'appuie pas sur « Envoyer sur WhatsApp ».

## Rangement

```
Kaira/
├── index.html              La page. Générée : ne pas la modifier à la main (voir « Modifier le site »).
│
├── css/                    Feuilles de style, chargées dans l'ordre de leur numéro.
│   ├── 01-base.css             couleurs, polices, remise à zéro
│   ├── 02-introduction.css     animation du logo à l'ouverture
│   ├── 03-decor.css            fond coloré, nom géant, ingrédients
│   ├── 04-navigation.css       logo, boutons, menu plein écran
│   ├── 05-accueil-saveurs.css  accueil, boutons d'achat, une section par saveur
│   ├── 06-caisse.css           caisse de 6 ou 12 à composer
│   ├── 07-histoire.css         paysage « Une table pour tous »
│   ├── 08-panier.css           panier et formulaire de commande
│   ├── 09-interactions.css     réponses au toucher et au clic
│   ├── 10-responsive.css       tablette, téléphone, mouvement réduit
│   ├── 11-pied-de-page.css     pied de page
│   └── 12-histoire-mobile.css  paysage sur écran vertical
│
├── js/
│   ├── scene.js            canettes 3D, ronde, défilement des saveurs, menu, introduction
│   ├── boutique.js         prix, caisse, panier, code promo, message WhatsApp
│   ├── paysage.js          eau, feuillages et hibiscus animés
│   ├── donnees/            fichiers générés :
│   │       donnees.js              logo et liste des ingrédients
│   │       textures.js             étiquettes et noms pour la 3D
│   │       paysage.js              paysage, écran large (chargé à l'approche)
│   │       paysage-portrait.js     paysage, écran vertical (idem)
│   └── vendor/             three.min.js (Three.js r128, licence MIT)
│
├── assets/
│   ├── favicon.png, logo.svg
│   ├── ingredients/        fruits et fleurs détourés, 4 par saveur
│   └── paysage/            les deux dessins (écran large et écran vertical)
│       └── animation/          masques et découpes (fabrication seulement)
│
└── sources/                Ce qui sert à fabriquer le site. Inutile à mettre en ligne.
    ├── gabarit.html            le HTML à modifier
    ├── construire.py           fabrique index.html, js/donnees/ et les images dérivées
    ├── masques.py              zones animées du paysage
    ├── generer-images.py       étiquettes, ingrédients, paysage large (Codex CLI)
    ├── generer-lettrages.py    noms des saveurs (Codex CLI)
    ├── images/                 images originales
    ├── travail/                copies intermédiaires, recréées à chaque construction
    └── prompts/                texte des demandes d'images
```

Pour la mise en ligne, envoyer `index.html`, `css/`, `js/` et `assets/` (le dossier `assets/paysage/animation/` peut rester chez vous).

## Modifier le site

| Ce que je veux changer | Où | Reconstruire ? |
|---|---|---|
| Prix, livraison, code promo | en haut de `js/boutique.js` (`UNIT`, `BOX`, `SHIP_COST`, `FREE_SHIP`, `PROMO`) | non |
| Numéro qui reçoit les commandes | `WHATSAPP` en haut de `js/boutique.js` **et** les liens `wa.me` du gabarit | oui |
| Textes, pied de page, contacts | `sources/gabarit.html` | oui |
| Description d'une saveur, ses couleurs | liste `F` au début de `js/scene.js` | non |
| Apparence | le fichier CSS de la section | non |
| Vitesse du paysage | `PACE` dans `js/paysage.js` (plus petit = plus lent) | non |
| Ce qui bouge dans le paysage | `sources/masques.py` | oui |

Reconstruire, depuis le dossier `Kaira` :

```powershell
python sources/construire.py
```

Il faut Python 3 avec `numpy`, `opencv-python` et `pillow`. La reconstruction prend environ une minute (découpe des fleurs).

## Ce qui garde le site léger

- Les images sont en **WebP**. Environ 5 Mo à l'ouverture.
- Le paysage se prépare quand la page est immobile (ou à l'approche), et seulement celui de l'orientation de l'écran.
- **Ne rien faire qui oblige à recalculer la page pendant le défilement** : les couleurs de fond et les noms géants sont préparés d'avance et changent par opacité.
- Sur un appareil qui peine, la 3D est dessinée un peu moins fin.
- La 3D se prépare en petites étapes derrière l'animation du logo, puis s'arrête dès qu'on a dépassé les saveurs.
- Sur téléphone, les étiquettes sont calculées en plus petit. Le paysage est dessiné 30 fois par seconde.

Pour ne pas l'alourdir : toujours passer par `sources/construire.py` quand une image change.

## Prix actuels

| Article | Prix |
|---|---|
| Canette de 33 cl | 600 FCFA |
| Caisse composée de 6 | 3 600 FCFA |
| Caisse composée de 12 | 6 900 FCFA |
| Livraison | 1 000 FCFA, offerte dès 10 000 FCFA |
| Code promo `KAIRA10` | 10 % de réduction |

## À faire avant la mise en ligne

- [ ] Remplacer les contacts, tous inventés : **+225 07 00 00 00 00**, bonjour@kaira.example, « Cocody, Abidjan », horaires, comptes sociaux.
- [ ] Retirer le code `KAIRA10` s'il n'est pas voulu.
- [ ] Vérifier les prix.
- [ ] Ajouter la composition des boissons, les conditions de retour et les mentions légales.
- [ ] Vérifier que le nom « Kaïra » est disponible comme marque.
- [ ] Tester sur un vrai téléphone.

## Origine des éléments

Le logo et son animation sont propres au projet. Les étiquettes, les noms des saveurs, les ingrédients et les paysages ont été générés avec Codex. La seule bibliothèque extérieure est Three.js.
