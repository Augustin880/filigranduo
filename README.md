# Filigran Duo — site statique et Pages CMS

Le site ne nécessite plus PHP, de base de données, de compte administrateur local ni de compilation pour modifier le contenu. Les fichiers JSON sont lus par le navigateur. Les images sont servies directement depuis `img/`. La feuille Tailwind compilée est locale ; les polices Google et les miniatures YouTube restent des ressources externes. Le design et les textes anglais du site fourni ont été conservés, sans inventer de concerts ou de contenu de galerie.

## 1. Avant de remplacer l'ancien site : récupérer ses données

Le ZIP GitHub d'origine ne contenait pas `data/`, `admin/img/` ni `img/photos/` : ces dossiers étaient ignorés par Git. **Ne pas supprimer l'ancien site avant d'avoir sauvegardé son contenu.**

Depuis le gestionnaire de fichiers de l'hébergeur ou SFTP, télécharger dans un dossier de sauvegarde (hors du nouveau dépôt) au minimum :

```text
ancien-site/
  data/
    performances.json
    gallery.json
  admin/
    img/
      ...
  img/
    photos/
      ...
```

Il est encore préférable de sauvegarder tout l'ancien site, ainsi que sa configuration privée, sans les publier sur GitHub.

Dans le dossier de la nouvelle version, avec Python 3.10+ installé, exécuter **avant le premier déploiement** :

```bash
python tools/migrate_legacy.py "/chemin/vers/ancien-site"
```

Sous Windows, `py tools/migrate_legacy.py "C:\chemin\vers\ancien-site"` fonctionne également.

Le script importe les anciennes listes, conserve les intitulés et liens, convertit les dates anglaises connues en `yyyy-MM-dd`, copie les images utilisées et déplace les références `/admin/img/...` vers `/img/performances/...`. Les dates non reconnues restent dans un champ de texte éditable ; les images manquantes sont signalées. Le script ne modifie pas la sauvegarde et refuse d'écraser des listes déjà remplies sans l'option `--replace`. Examiner les avertissements et vérifier les nouveaux JSON et images avant de publier. Les vidéos sont des liens YouTube comme dans l'ancienne version, pas des fichiers vidéo téléversés sur GitHub.

Si aucune sauvegarde n'est disponible, les concerts et la galerie resteront vides jusqu'à leur saisie dans le CMS. Les huit images incluses dans le ZIP initial sont conservées. Les exemples « Lorem ipsum » de la chronologie d'origine sont encore présents : les remplacer ou désactiver la chronologie dans le CMS.

`tools/` est volontairement ignoré par Git : il sert uniquement à l'import local. Le script est livré dans le ZIP et ne doit pas être déployé.

## 2. Déployer la nouvelle version

1. Sauvegarder l'ancien hébergement comme indiqué ci-dessus, puis faire une sauvegarde ou une branche Git de l'ancienne version.
2. Remplacer les fichiers du dépôt existant par le contenu de ce dossier. Conserver `.git` si le dépôt a déjà été cloné. Inclure les fichiers cachés `.pages.yml`, `.nojekyll` et `.gitignore`.
3. **Supprimer entièrement le dossier `admin/` de l'ancien dépôt ET de l'ancien hébergement**, après la migration. Les fichiers `components/navigation.html` et `components/footer.html` ne servent plus : leur structure est intégrée à `index.html`. Supprimer également ces deux anciens fichiers. Attention : une simple copie par-dessus l'ancien site ne supprime pas automatiquement les PHP.
4. Vérifier que les fichiers `data/*.json` et les nouvelles images ne sont plus ignorés. Exécuter `git status`, puis `git add -A`, vérifier `git diff --cached --stat`, commiter et pousser vers GitHub.
5. Déployer la racine du dépôt comme site statique (le dossier contenant `index.html`).

**GitHub Pages** : Settings → Pages → Deploy from a branch → `main` / `(root)` (ou la branche voulue). Pas de commande de build.

**Cloudflare Pages** : connecter le dépôt GitHub, choisir la branche de production, aucun framework, aucune commande de build, répertoire de sortie `.` (la racine). Chaque commit de contenu doit déclencher un nouveau déploiement.

**Hébergement web existant** : possible aussi, mais Pages CMS enregistre les changements dans GitHub, pas directement sur le serveur FTP. Il faut configurer un déploiement automatique de la branche vers cet hébergement ou utiliser un hébergement statique lié à GitHub. Sans cela les modifications ne seront pas publiées automatiquement. Vérifier que les anciennes URL PHP ne répondent plus et désactiver PHP si l'hébergement le permet.

Si l'ancien système de connexion utilisait un mot de passe réutilisé ailleurs, le remplacer. Ne jamais déposer de fichier `private/config.php`, de mot de passe, de token ou de sauvegarde privée dans le dépôt public.

## 3. Activer Pages CMS

1. Ouvrir https://app.pagescms.org/ et se connecter avec le compte GitHub ayant les droits sur le dépôt.
2. Autoriser l'application Pages CMS pour ce dépôt (sélectionner uniquement le dépôt Filigran Duo si possible).
3. Ouvrir le dépôt puis la branche déployée (`main` en général). Le fichier `.pages.yml` définit les formulaires.
4. Essayer de modifier un texte et enregistrer. Vérifier le commit GitHub, puis le déploiement et le site public. Restaurer le texte si nécessaire.
5. Pour donner l'accès aux musiciens, utiliser **Collaborators → Invite collaborator**, avec leurs adresses e-mail. Ils peuvent gérer le contenu et les médias exposés par la configuration sans devoir modifier le code. L'application doit être connectée au dépôt et autorisée par son propriétaire.

Chaque sauvegarde crée un commit. Pages CMS ne déploie pas le site lui-même : la publication dépend de l'hébergeur connecté au dépôt. L'ancien `/admin` n'est plus utilisé. Le contenu étant public, ne pas y stocker d'informations confidentielles.

## 4. Contenu éditable

| Rubrique CMS | Contenu |
| --- | --- |
| General & navigation | Nom du duo (titre, logo textuel, footer et onglet du navigateur), images d'accueil desktop et mobile, description de l'image, libellés de navigation |
| About & musicians | Introduction, titre, ajout/suppression de musiciens, nom, instrument, portrait, description du portrait, paragraphes de biographie |
| Performances | Ajout/suppression de concerts, titre, date, heure, lieu, ville, pays, programme, description, photo, lien de réservation et libellés de la section |
| Journey & philosophy | Afficher/masquer la chronologie, étapes et descriptions, citation, philosophie, libellé du bouton |
| Media gallery | Ajout/suppression de photos, liens de vidéos YouTube, titre, texte, filtres et message si vide |
| Footer & contact | Email partagé entre l'icône et le lien de contact, liens Instagram/YouTube, titres et libellés, copyright, liens légaux facultatifs |
| Media library | Ajouter, remplacer et supprimer des images (JPG, JPEG, PNG, WebP, GIF, AVIF) |

Les concerts à venir sont triés du plus proche au plus éloigné ; les concerts passés, du plus récent au plus ancien. Un concert sans date précise reste dans Upcoming. Les vidéos sont ouvertes sur YouTube, comme auparavant ; les liens YouTube standard, courts, Shorts et Live sont acceptés. Les photos s'ouvrent dans une visionneuse avec navigation clavier et boutons.

Les liens Privacy Policy et Terms of Service sont masqués tant que leur adresse n'est pas renseignée : il n'y avait pas de page juridique correspondante dans le ZIP d'origine. Les libellés sont éditables. La chronologie contient toujours les textes de démonstration originaux, à remplacer ou masquer.

Pour remplacer une image, téléverser/sélectionner la nouvelle image dans le champ concerné. Supprimer un fichier dans la médiathèque uniquement après avoir retiré toutes ses références (une suppression de fichier peut casser un autre emplacement). Les liens publics doivent être des URL HTTP(S) complètes.

## 5. Prévisualiser localement

Depuis la racine du nouveau site :

```bash
python -m http.server 8000
```

Ouvrir http://localhost:8000/ dans le navigateur. Ne pas ouvrir directement `index.html` par double-clic : le navigateur peut bloquer la lecture des JSON en `file://`. Aucun serveur PHP ou processus Node n'est nécessaire.

## 6. Structure et contrôles

```text
.pages.yml                 Configuration Pages CMS
.nojekyll                  Compatibilité GitHub Pages
index.html                 Structure et styles spécifiques
assets/site.js             Lecture des JSON, concerts et galerie
assets/tailwind.css        CSS Tailwind compilé, déjà prêt
components/                Styles du header/footer et menu mobile
data/                      Six fichiers JSON éditables
img/                       Images du site et futurs uploads
```

Le site utilise des chemins relatifs pour fonctionner également sous un sous-dossier GitHub Pages. Les données textuelles sont injectées comme texte ou échappées, les URL de réservation et de réseaux sont limitées à HTTP(S), les images proviennent du dossier `img/` et les vidéos de YouTube. Une politique de sécurité du contenu interdit les scripts externes ; elle autorise les feuilles de polices Google, leurs polices et les miniatures YouTube. Les styles inline déjà nécessaires au site restent autorisés. Ce n'est pas un audit de sécurité complet.

Contrôles effectués : syntaxe JavaScript et Python, correspondance entre le YAML et les fichiers JSON, références d'images et ancres, absence de PHP, tests unitaires des dates et des URL, import de données fictives en copie temporaire. Le test visuel Chromium a été bloqué par l'environnement d'exécution. Il reste donc à vérifier le rendu sur ordinateur/téléphone et à faire une sauvegarde réelle dans Pages CMS après connexion au dépôt. Le déploiement et l'import des données de production n'ont pas été effectués ici.

Documentation : https://pagescms.org/docs/ ; https://pagescms.org/docs/guides/collaborators/ ; https://pagescms.org/docs/how-it-works/.
