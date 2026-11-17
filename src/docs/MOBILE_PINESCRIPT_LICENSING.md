# Documentation Technique & Légale : Restriction de PineTS sur Mobile iOS

## Contexte et Justification de la Restriction

Le présent document expose les fondements juridiques et techniques de la restriction de l'exécution et de l'affichage de PineScript sur mobile (notamment iOS/iPhone), pilotée par la variable d'environnement `MOBILE_PINESCRIPT_ENABLED` et les autorisations administrateur individuelles (`allow_mobile_pinescript`).

---

## 1. Contraintes de Licence des Bibliothèques Graphiques

L'architecture de rendu graphique de **theHiFly** repose sur deux composants majeurs de la suite Vela (LuxAlgo) :

1. **`@luxalgo/vela`** :
   - Moteur principal de graphisme financier haute performance (WebGL, Canvas, barres de prix, outils de dessin, indicateurs natifs SMA/EMA/RSI/MACD/Volume).
   - Distribué sous licence open-source permissive **Apache-2.0**.
   - Cette licence permet l'intégration dans des applications propriétaires et fermées sans imposer la publication du code source de l'application hôte.

2. **`@luxalgo/vela-pinets`** (et le runtime sous-jacent `pinets`) :
   - Moteur de transpilation et d'exécution dynamique de scripts Pine Script v5/v6.
   - Distribué sous licence **GNU Affero General Public License v3.0 (AGPL-3.0-only)**.
   - La licence AGPL-3.0 impose la clause de réciprocité "copyleft" : toute application distribuant, intégrant ou liant ce composant doit rendre l'intégralité du code source de l'application disponible sous licence AGPL-3.0 libre et gratuite.
   - Une utilisation dans un produit propriétaire ou à code source fermé (closed-source commercial) nécessite obligatoirement l'acquisition préalable d'une **licence commerciale payante auprès de Vela / LuxAlgo**.

---

## 2. Incompatibilité Légale avec les Accords de Distribution Apple iOS (App Store)

La distribution d'applications natives sur iPhone et l'écosystème iOS via l'Apple App Store est strictement régie par deux accords juridiques obligatoires :
- Le **Apple Developer Program License Agreement (DPLA)**,
- Les **App Store Review Guidelines**,
- Les conditions du **Standard Apple EULA** (Contrat de Licence Utilisateur Final).

### Incompatibilité entre l'AGPLv3 et les conditions Apple :
- **Restrictions de distribution et DRM** : Apple applique des systèmes de gestion des droits numériques (FairPlay DRM), des signatures cryptographiques obligatoires de binaires, et des restrictions sur le partage et la modification des exécutables installés sur iPhone.
- **Section 6 et 10 de l'AGPLv3** : L'AGPLv3 interdit formellement d'imposer toute restriction supplémentaire (« further restrictions ») sur l'exercice des droits accordés par la licence (droit de recompiler, redistribuer ou auditer le code binaire).
- De jurisprudence et doctrine constante en droit du logiciel libre (Free Software Foundation), les conditions imposées par l'App Store d'Apple sont **juridiquement incompatibles avec l'AGPLv3** si l'application est distribuée sans licence commerciale dédiée.
- Par ailleurs, pour une application mobile commerciale distribuée sous forme de binaire fermé sur l'App Store, intégrer `@luxalgo/vela-pinets` sans licence payante commerciale constituerait une violation directe des droits d'auteur de LuxAlgo.

---

## 3. Mécanisme de Bascule & Dérogation Administrateur

Afin de garantir une conformité légale absolue lors du déploiement mobile tout en permettant des tests ou une activation contrôlée :

1. **Variable d'environnement globale (`MOBILE_PINESCRIPT_ENABLED`)** :
   - Valeur par défaut : `false`.
   - Tant qu'elle est désactivée, aucun script PineScript n'est exécuté sur mobile et l'éditeur PineScript demeure totalement masqué pour préserver l'espace et éviter toute infraction de licence.
   - Si une licence commerciale Vela/PineTS est acquise pour l'application mobile, la variable peut être basculée à `true` (ou `1`).

2. **Dérogation ciblée par utilisateur (`allow_mobile_pinescript`)** :
   - Configurable directement depuis la **Console d'Administration** dans la table des utilisateurs via le commutateur dédié `PineScript Mobile`.
   - Permet aux administrateurs, testeurs internes ou clients bénéficiant d'accords spécifiques d'exécuter des scripts PineScript sur leur mobile, même lorsque la variable globale est désactivée.

---

## 4. Pourquoi la variable est-elle définie côté Backend et non Frontend ?

La variable `MOBILE_PINESCRIPT_ENABLED` est gérée côté serveur (chargée par exemple depuis le `.env` du serveur API) et transmise dynamiquement aux clients via le point de terminaison `/api/auth/config`.

### Raisons architecturales et opérationnelles :
1. **Éviter le cycle de recompilation et validation App Store** :
   - Sur une application mobile compilée (iOS / Expo EAS / React Native), toute variable d'environnement frontend (type `REACT_APP_*` ou `EXPO_PUBLIC_*`) est "inlined" (figée en dur) dans le bundle au moment du build.
   - Si la variable était dans le frontend, modifier son état nécessiterait une recompilation complète de l'application, un nouveau build `.ipa`, et une nouvelle soumission avec délai d'attente auprès des équipes de revue Apple App Store.
   - En définissant la variable côté serveur, un changement de valeur dans les variables d'environnement serveur prend effet **immédiatement à chaud pour l'ensemble des utilisateurs mobiles**, sans aucune mise à jour requise sur les appareils des utilisateurs.
2. **Cohérence avec la base de données utilisateurs** :
   - La décision d'autorisation combine le flag global et les exceptions individuelles (`allow_mobile_pinescript`) stockées en base de données. L'API sert de garant unique de la logique de permission.

### Configuration dans l'environnement de l'API :
Vous pouvez définir la variable directement dans la configuration de votre API :
```env
# Configuration API
MOBILE_PINESCRIPT_ENABLED=false
```
Pour activer l'accès général sur mobile (après régularisation de la licence commerciale) :
```env
# Configuration API
MOBILE_PINESCRIPT_ENABLED=true
```
*(L'API FastAPI charge automatiquement la configuration au démarrage).*
