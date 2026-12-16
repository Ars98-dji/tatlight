# ✅ Check-list de mise en ligne — Tatlight

Suivez cette liste **dans l'ordre** avant le lancement. Chaque étape est vérifiable.

---

## 1. Choisir le domaine

| Où | Valeur à remplacer |
|---|---|
| `frontend/index.html` | `https://tatlight.com` (déjà en place — gardez-le ou remplacez par votre domaine réel, y compris les balises `canonical`, `og:url`, `og:image` et le JSON-LD) |
| `frontend/public/robots.txt` | `Sitemap: https://tatlight.com/sitemap.xml` |
| `backend/.env` → `FRONTEND_URL` | `https://tatlight.com` (utilisé dans les emails + callback FedaPay) |
| `backend/.env` → `ALLOWED_HOSTS` | `api.tatlight.com` (ou votre sous-domaine API) |
| `backend/.env` → `CORS_ALLOWED_ORIGINS` | `https://tatlight.com` |
| `backend/.env` → `CSRF_TRUSTED_ORIGINS` | `https://tatlight.com` |
| `deploy/nginx.conf` | `server_name` + chemins `ssl_certificate` (votre domaine) |

> ⚠️ Le commentaire « À FAIRE AVANT LA MISE EN LIGNE » dans `frontend/index.html` liste exactement ce point.

---

## 2. FedaPay : sandbox → LIVE

1. Créez votre compte sur **https://fedapay.com** (ou le dashboard de votre région).
2. Récupérez la **clé API live** (Production).
3. Configurez un **webhook** dans le dashboard FedaPay :
   - URL : `https://votre-api.com/api/orders/fedapay-webhook/`
   - Événement : `transaction.approved`
   - Récupérez le **secret du webhook**.
4. Dans `backend/.env` :
   ```
   FEDAPAY_API_KEY=clé-live
   FEDAPAY_ENVIRONMENT=live
   FEDAPAY_WEBHOOK_SECRET=secret-du-webhook
   ```
5. **Test payant** : passez une petite commande réelle (ex : produit à 1 €) et vérifiez :
   - le retour vers `/paiement/retour` fonctionne,
   - l'email de confirmation part,
   - la commande passe à « Terminée » dans l'admin.

> 🔁 En sandbox, le callback de test est `https://sandbox.fedapay.com` — en live, c'est votre domaine qui reçoit le retour.

---

## 3. Emails SMTP (liens de vérification, commandes, admin)

Dans `backend/.env` :
```
EMAIL_BACKEND=django.core.mail.backends.smtp.EmailBackend
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_USE_TLS=True
EMAIL_HOST_USER=votre-email@gmail.com
EMAIL_HOST_PASSWORD=votre-mot-de-passe-d-application
DEFAULT_FROM_EMAIL=Tatlight <noreply@votre-domaine.com>
```
**Test** : inscrivez un utilisateur de test → vérifiez que l'email de vérification arrive. En production, préférez un vrai domaine d'envoi (Gmail Apps / Amazon SES / Brevo) pour éviter le spam.

---

## 4. Base de données + migrations

```bash
cd backend
venv/bin/pip install -r requirements.txt
# PostgreSQL :
#   sudo -u postgres createuser --pwprompt tatlight
#   sudo -u postgres createdb -O tatlight tatlight
# .env : DATABASE_URL=postgres://tatlight:motdepasse@127.0.0.1:5432/tatlight
venv/bin/python manage.py migrate
venv/bin/python manage.py collectstatic --noinput
venv/bin/python manage.py createsuperuser
```

---

## 5. Frontend : build + Netlify

```bash
cd frontend
npm ci
npm run build
```
- Publiez le dossier `dist/` sur **Netlify** (ou votre hébergeur).
- Le fichier `public/_redirects` (`/* → /index.html 200`) est **obligatoire** : il garantit que les URLs directes (`/produit/x`, `/panier`) ne renvoient pas 404.
- Vérifiez que `https://tatlight.com/sitemap.xml` pointe vers votre backend (ou proxiez-le via Netlify).

---

## 6. Nginx + HTTPS (si backend sur serveur)

```bash
sudo ln -s /etc/nginx/sites-available/tatlight /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d tatlight.com -d api.tatlight.com
```

Le bloc `location /media/products/files/ { deny all; }` de `deploy/nginx.conf` protège les fichiers payants : seul l'API authentifiée les délivre.

---

## 7. Vérifications finales (à ne pas sauter)

- [ ] `DEBUG=False` dans `.env` (active HTTPS forcé, HSTS, cookies sécurisés)
- [ ] `SECRET_KEY` forte (le serveur refuse de démarrer avec la clé par défaut)
- [ ] `ADMIN_NOTIFICATION_EMAILS=contact@votre-domaine.com` (notification à chaque commande)
- [ ] Une commande de test réelle (MTN/Moov/Celtiis/carte) jusqu'au téléchargement
- [ ] Test d'inscription → vérification → connexion
- [ ] Test mot de passe oublié → email reçu
- [ ] Test changement d'email → lien de confirmation
- [ ] `https://votre-domaine.com/sitemap.xml` répond
- [ ] Google Search Console : soumettez le sitemap

---

## Maintenance courante

```bash
cd frontend && npm run build
cd ../backend && venv/bin/python manage.py migrate && venv/bin/python manage.py collectstatic --noinput
sudo systemctl reload tatlight
```
