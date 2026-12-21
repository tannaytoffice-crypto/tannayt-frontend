# TANNAYT V1 — plateforme principale

Application React + Vite + Supabase, prévue pour un déploiement Cloudflare Pages.

## Contenu livré
- Site public : accueil, services, formations et solutions.
- Authentification Supabase (inscription / connexion).
- Espace client : demandes, projets et mises à jour.
- Console PDG : indicateurs issus des données, gestion de base des services/formations, traitement des demandes.
- Formulaire de demande relié à `client_requests`.
- Aucun secret `service_role` dans le navigateur.

## Configuration locale
1. Installer Node.js 20+..
2. Décompresser le projet.
3. Copier `.env.example` vers `.env.local`.
4. Renseigner l'URL Supabase et la clé publishable/anon du projet TANNAYT.
5. Dans un terminal, lancer :
   ```bash
   npm install
   npm run dev
   ```
6. Vérifier la compilation :
   ```bash
   npm run build
   ```

## Déploiement Cloudflare Pages
- Framework preset : Vite
- Build command : `npm run build`
- Build output directory : `dist`
- Ajouter les variables `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY` dans les variables d'environnement Cloudflare.

## Sécurité / vérifications obligatoires avant production
- Vérifier les politiques RLS de chaque table : les visiteurs ne doivent lire que les offres publiées; les clients ne doivent lire/modifier que leurs propres données; le PDG doit avoir les droits d'administration.
- Vérifier que le profil `role='pdg'` est attribué uniquement depuis un contexte de confiance (ne jamais laisser l'inscription publique choisir son rôle).
- Vérifier la fonction/trigger `handle_new_user()` : elle doit créer un profil client par défaut et ne jamais accepter `role` fourni par les métadonnées utilisateur.
- La console PDG s'appuie sur `profiles.role === 'pdg'` pour l'affichage, mais la sécurité réelle doit être assurée par RLS côté base.
- Les statuts des services/formations sont filtrés sur `published` et `active`. Adapter ces valeurs si les valeurs réelles de la base diffèrent.
- La table `notifications` est lue avec la politique RLS appropriée; si les notifications sont ciblées par utilisateur, ajouter le filtre `user_id` selon son schéma exact.
- Le suivi des projets doit être limité côté base aux projets du client connecté. La requête actuelle liste les projets et s'appuie donc sur RLS pour restreindre les lignes.
- L'envoi CRM automatisé est volontairement absent/désactivé. Aucun message n'est envoyé automatiquement.
- Ne jamais ajouter la clé `service_role` à `.env.local` côté client, ni à une variable `VITE_`.

## Limites connues de cette première version
- La création de projet, les devis/factures, les paiements, les contrats, l'édition complète des contenus, les notifications temps réel et l'assistant IA ne sont pas encore inclus.
- La gestion des offres couvre l'ajout et la publication/brouillon; l'édition/suppression avancée sera une mise à jour.
- La structure réelle de `notifications` n'a pas été fournie; la lecture peut nécessiter une adaptation selon les colonnes et les politiques existantes.
- Cette archive est une base de code à installer et tester, pas un déploiement déjà effectué ou une version certifiée en production.
