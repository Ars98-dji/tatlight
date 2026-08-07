# ============================================================
# Tatlight — Déploiement en production
# ============================================================

# ------------------------------------------------------------
# 1. PRÉPARATION DU CODE
# ------------------------------------------------------------
# Construire le frontend
cd frontend
npm ci
npm run build
cd ..

# Installer les dépendances Python
cd backend
python3 -m venv venv
venv/bin/pip install -r requirements.txt

# Configuration
cp .env.example .env
#  Éditer .env : SECRET_KEY, DEBUG=False, ALLOWED_HOSTS,
#  DATABASE_URL=postgres://..., emails SMTP, FRONTEND_URL.

# Base de données
venv/bin/python manage.py migrate
venv/bin/python manage.py collectstatic --noinput
venv/bin/python manage.py createsuperuser

# ------------------------------------------------------------
# 2. SERVICES
# ------------------------------------------------------------
# PostgreSQL :
#   sudo apt install postgresql
#   sudo -u postgres createuser --pwprompt tatlight
#   sudo -u postgres createdb -O tatlight tatlight

# Gunicorn (systemd) :
sudo cp deploy/gunicorn.service /etc/systemd/system/tatlight.service
sudo mkdir -p /var/log/tatlight
sudo systemctl daemon-reload
sudo systemctl enable --now tatlight
sudo systemctl status tatlight

# ------------------------------------------------------------
# 3. NGINX + HTTPS
# ------------------------------------------------------------
# Nginx :
#   sudo apt install nginx
#   sudo ln -s /etc/nginx/sites-available/tatlight /etc/nginx/sites-enabled/
#   sudo nginx -t && sudo systemctl reload nginx
# HTTPS (Let's Encrypt) :
#   sudo apt install certbot python3-certbot-nginx
#   sudo certbot --nginx -d www.votre-domaine.com

# ------------------------------------------------------------
# 4. SÉCURITÉ — fichiers produits payants
# ------------------------------------------------------------
# Le bloc nginx suivant refuse l'accès direct aux fichiers
# (ebooks, templates). Seul l'API authentifiée les délivre :
#   location /media/products/files/ { deny all; return 403; }

# ------------------------------------------------------------
# 5. RAPPELS DE MAINTENANCE
# ------------------------------------------------------------
# Après chaque mise à jour du code :
#   cd frontend && npm run build
#   cd ../backend && venv/bin/python manage.py migrate && venv/bin/python manage.py collectstatic --noinput
#   sudo systemctl reload tatlight
