# Mettre TatLight en ligne sur PythonAnywhere (compte gratuit)

Le site React et l'API Django tournent à **la même adresse**
(`https://votre-pseudo.pythonanywhere.com`) : Django sert le site compilé
(`frontend/dist`) et répond sous `/api/`. Il n'y a donc ni CORS ni deuxième hébergeur.

Dans ce guide, remplacez `votre-pseudo` par votre nom d'utilisateur PythonAnywhere.

---

## 0. Ce qu'il faut savoir sur le compte gratuit

- **Accès Internet sortant limité** à une liste de sites autorisés. FedaPay
  (`api.fedapay.com` et `sandbox-api.fedapay.com`) en fait partie, donc le paiement fonctionne.
- **E-mails :** passez par Gmail (`smtp.gmail.com` avec un mot de passe
  d'application). Sans SMTP configuré, les e-mails s'affichent seulement dans les logs.
- **Le site s'arrête s'il n'est pas prolongé.** Dans l'onglet **Web**, cliquez
  régulièrement sur le bouton « Run until … from today ». PythonAnywhere envoie un
  e-mail de rappel avant l'arrêt.
- **Espace disque : 512 Mo.** C'est largement suffisant pour la démo (base SQLite incluse).

---

## 1. Compiler le site React (sur votre PC)

Le serveur gratuit n'est pas fait pour lancer `npm`. On compile en local :

```bash
cd tatlight/frontend
npm ci
npm run build          # utilise .env.production → l'API est sur /api
cd dist && zip -r ../dist.zip . && cd ..
```

Vous obtenez `frontend/dist.zip`, que vous enverrez à l'étape 3.

---

## 2. Récupérer le code sur PythonAnywhere

Ouvrez **Consoles → Bash** :

```bash
git clone https://github.com/Ars98-dji/tatlight.git
# Dépôt privé : GitHub demande un « personal access token » à la place du mot de passe.

cd ~/tatlight/backend
python3.13 -m venv venv          # Django 6 exige Python 3.12 ou plus récent
source venv/bin/activate
pip install -r requirements.txt
```

---

## 3. Déposer le site compilé

Dans l'onglet **Files**, allez dans `/home/votre-pseudo/tatlight/frontend/`, cliquez
sur **Upload a file** et choisissez `dist.zip`. Puis, dans la console Bash :

```bash
cd ~/tatlight/frontend
rm -rf dist && mkdir dist && unzip -q dist.zip -d dist && rm dist.zip
```

---

## 4. Le fichier `.env`

```bash
cd ~/tatlight/backend
cp .env.example .env
python -c "from django.core.management.utils import get_random_secret_key; print(get_random_secret_key())"
nano .env
```

Valeurs à mettre (collez la clé générée juste au-dessus dans `SECRET_KEY`) :

```
SECRET_KEY=la-cle-generee
DEBUG=False
ALLOWED_HOSTS=votre-pseudo.pythonanywhere.com
CSRF_TRUSTED_ORIGINS=https://votre-pseudo.pythonanywhere.com
CORS_ALLOWED_ORIGINS=https://votre-pseudo.pythonanywhere.com
FRONTEND_URL=https://votre-pseudo.pythonanywhere.com
DATABASE_URL=

FEDAPAY_API_KEY=votre-cle-sandbox
FEDAPAY_ENVIRONMENT=sandbox
FEDAPAY_WEBHOOK_SECRET=

EMAIL_BACKEND=django.core.mail.backends.smtp.EmailBackend
EMAIL_HOST_USER=votre-adresse@gmail.com
EMAIL_HOST_PASSWORD=mot-de-passe-d-application-gmail
DEFAULT_FROM_EMAIL=TatLight <votre-adresse@gmail.com>

DEMO_ENABLED=True
```

`DATABASE_URL` vide = SQLite, ce qui suffit pour la démo. Pour MySQL (onglet
**Databases**), mettez
`mysql://votre-pseudo:motdepasse@votre-pseudo.mysql.pythonanywhere-services.com/votre-pseudo$tatlight`
et lancez `pip install mysqlclient`.

---

## 5. Base de données, fichiers statiques, démo

```bash
cd ~/tatlight/backend && source venv/bin/activate
python manage.py migrate
python manage.py collectstatic --noinput
python manage.py seed_demo          # catalogue de démo + comptes démo
python manage.py createsuperuser    # votre compte admin personnel
python manage.py check --deploy     # doit afficher « no issues »
```

---

## 6. Créer l'application web

Onglet **Web → Add a new web app** → **Manual configuration** (pas « Django ») →
la même version de Python que le venv (3.13).

Puis, sur la page de l'application :

**Virtualenv :** `/home/votre-pseudo/tatlight/backend/venv`

**WSGI configuration file :** cliquez sur le lien, effacez tout et collez :

```python
import os
import sys

path = '/home/votre-pseudo/tatlight/backend'
if path not in sys.path:
    sys.path.insert(0, path)

os.environ['DJANGO_SETTINGS_MODULE'] = 'tatlight.settings'

from django.core.wsgi import get_wsgi_application
application = get_wsgi_application()
```

**Static files** (deux lignes à ajouter) :

| URL | Directory |
|---|---|
| `/static/` | `/home/votre-pseudo/tatlight/backend/staticfiles` |
| `/media/` | `/home/votre-pseudo/tatlight/backend/media` |

> ⚠️ N'ajoutez **jamais** de ligne pour `private_media` : ce dossier contient
> les fichiers payants, que Django ne remet qu'aux acheteurs.

**Security :** activez **Force HTTPS**.

Cliquez sur **Reload**, puis ouvrez `https://votre-pseudo.pythonanywhere.com`.

---

## 7. Vérifier

- `https://votre-pseudo.pythonanywhere.com/api/health/` affiche `"status": "ok"`.
- L'accueil montre les produits de démo, et le bouton FR/EN change la langue.
- La page de connexion propose les comptes démo (client et admin en lecture seule).
- Le paiement en sandbox redirige vers FedaPay, puis revient sur `/paiement/retour`.
- En cas d'erreur, regardez l'**error log** (lien sur l'onglet Web).

**Webhook FedaPay** (recommandé) : dans le tableau de bord FedaPay, ajoutez l'URL
`https://votre-pseudo.pythonanywhere.com/api/orders/fedapay-webhook/` et copiez son
secret dans `FEDAPAY_WEBHOOK_SECRET`, puis cliquez sur **Reload**.

---

## Mettre à jour le site plus tard

```bash
# Sur votre PC : si le front a changé, recompilez et renvoyez dist.zip (étapes 1 et 3)
# Sur PythonAnywhere :
cd ~/tatlight && git pull
cd backend && source venv/bin/activate
pip install -r requirements.txt
python manage.py migrate
python manage.py collectstatic --noinput
```

Puis cliquez sur **Reload** dans l'onglet Web.

Les comptes démo se remettent à zéro tout seuls, au plus une fois par jour, à la
première connexion. Il n'y a pas de tâche planifiée à créer.
