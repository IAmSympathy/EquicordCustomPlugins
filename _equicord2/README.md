# Plugins personnels pour Equicord-2 (Discord Phoenix)

Portés et testés contre Equicord-2 `49b9d61` (22 décembre 2026).

## Installation

Il faut Windows avec Git, Rust, just, Node 22.18 ou plus récent, pnpm et les outils de compilation MSVC.

1. Clone `https://github.com/Equicord/Equicord-2`, puis lance `just setup`.
2. Copie tout le contenu du dossier `plugins/` d'ici (y compris `userShared`) dans le dossier `plugins/` du clone.
3. Lance `just build`, ferme Phoenix, puis lance `just inject`.
4. Les cinq plugins du style TNSSL sont déjà activés. Active StreamWatchers et CustomPluginsUpdateNotifier dans Settings, Equicord, Plugins si tu les veux.

Le nom du dossier `_equicord2` commence par `_` exprès : l'ancien Equicord ignore ces dossiers dans `userplugins`, sinon sa compilation échouerait.

## Style TNSSL sans configuration

ChannelBackgrounds, CustomServerBanners, LocalBoostPerks, BotMessageStyle et ServerTagHider remplacent ensemble « The Not So Serious Cord ». Leurs valeurs par défaut contiennent les fonds de salons, le fond de la liste des salons, la bannière, les dégradés de rôles, les couleurs de Netricsa et Klodovik, l'image de leurs embeds et les tags cachés.

Phoenix télécharge les images depuis `botRoleColor/assets/` sur la branche `main` de `IAmSympathy/EquicordCustomPlugins`, à l'adresse `IMAGES_URL` écrite dans `plugins/userShared/tnssl.ts`. Le dépôt doit être public, et ce dossier doit rester en place même si l'ancien plugin est retiré. Remplacer une image dans le dépôt en gardant son nom la change pour tout le monde sans recompiler (le cache peut retarder le changement).

Les salons, les rôles et les bots se modifient dans `tnssl.ts`, puis il faut recompiler. Quelqu'un qui a modifié lui-même sa liste de bots ou de dégradés garde la sienne et ne reçoit pas les nouvelles valeurs de cette liste.

Les erreurs sont écrites dans `equicord.log`, dans le dossier Equicord.

### Sans recompiler à chaque changement

Un loader compilé avec `cargo build --release -p equicord-loader --features dev` lit aussi les fichiers `.js` de `%LOCALAPPDATA%\Equicord\plugins` et les recharge quand ils changent. Copie alors dans ce dossier les fichiers des sept plugins depuis `dist/plugins`, ou ceux de `prebuilt/` dans le zip. Une version normale d'Equicord-2 ignore ce dossier.

## Correspondance

| Ancien | Nouveau | Réglages |
| --- | --- | --- |
| DynamicChannelBackground | ChannelBackgrounds | image par défaut, couleur et opacité du voile (salon, appel, liste des salons), ajustement, fonds et saison TNSSL, bannière Discord derrière la liste des salons, liste des fonds |
| Custom Server Banners | CustomServerBanners | assombrissement, bannière TNSSL, liste des bannières |
| Fake Server Boost Level 2 | LocalBoostPerks | fonctions débloquées, niveau 3, avantages perdus conservés, dégradés de rôles |
| The Not So Serious Cord (botRoleColor) | BotMessageStyle | intensité, couleur de base, image des embeds, liste des bots |
| The Not So Serious Cord (botRoleColor) | ServerTagHider | tag APP, tag de serveur, icône de boost, serveurs visés |
| StreamWatcherIndicator | StreamWatchers | liste des membres, bouton, couleur de l'œil |
| CustomPluginsUpdater | CustomPluginsUpdateNotifier | dépôt, branche, vérification au démarrage, fréquence |

Les fonds, bannières et bots s'ajoutent par clic droit sur un salon, un serveur ou un bot. Tout ce qui est propre à TNSSL est dans `userShared/tnssl.ts`.

## Pas portés

- **screenShareDevices** : Equicord-2 ne donne pas accès à la liste des sources du partage d'écran.
- **bannersEverywhereFocusPause** : BannersEverywhere et USRBG ne sont que des coquilles vides dans Equicord-2, il n'y a donc rien à mettre en pause.
- **userPfpServerAvatarFix** : UserPFP n'y applique pas encore d'avatars, il n'y a donc rien à corriger.

## Fonctions perdues

- Les images doivent être en `https://`. Les fichiers locaux ne marchent plus, et le flou et la luminosité sont remplacés par le voile de couleur.
- Phoenix ne gère pas les animations CSS, les étoiles et gemmes, les lueurs, l'étirement des images ni le thème transparent.
- Les avatars ne sont plus assombris dans le panneau vocal.
- CustomPluginsUpdateNotifier prévient et montre les changements, mais ne peut pas lancer le script PowerShell.

## À vérifier dans Phoenix

Les tests automatiques ne montrent pas l'écran. Regarde surtout :

- la place des images dans les appels (`#call-view`) et en haut de la liste des salons (`#guild-header`) ;
- le tag APP (`#app-tag`) et les tags de serveur ;
- la couleur du texte des bots, qui peut aussi teinter les liens et les mentions ;
- le fond des embeds de bots (`#embed-article-...`) ;
- les fonctions de boost débloquées, que Phoenix pourrait ignorer, et les dégradés dans les serveurs qu'il charge depuis son cache ;
- la liste des spectateurs pendant un vrai stream (`viewer_ids`).
