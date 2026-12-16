"""Builds the public demo: catalogue, customers, reviews, orders, loyalty.

Idempotent: products are matched by slug, demo people by e-mail. Paid files are
small generated PDFs, so the "download after purchase" flow works end to end.
"""
from datetime import timedelta
from decimal import Decimal
from pathlib import Path
import random

from django.conf import settings
from django.core.files.base import ContentFile
from django.db import transaction
from django.utils import timezone

from accounts.models import User
from loyalty.models import LoyaltyRedemption, LoyaltyReward, LoyaltyTransaction
from orders.models import Order, OrderItem
from products.models import Category, Product, ProductReview

from .catalogue import CATEGORIES, PRODUCTS, REVIEWERS, REVIEWS

COVERS = Path(__file__).parent / 'covers'
REVIEWER_DOMAIN = 'clients.demo.tatlight.app'


def _pdf(title: str) -> bytes:
    """A minimal valid one-page PDF standing in for the real product."""
    text = f'{title} - Tatlight demo file'.encode('latin-1', 'replace')
    stream = b'BT /F1 18 Tf 72 720 Td (' + text.replace(b'(', b'[').replace(b')', b']') + b') Tj ET'
    objects = [
        b'<< /Type /Catalog /Pages 2 0 R >>',
        b'<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
        b'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
        b'<< /Length ' + str(len(stream)).encode() + b' >>\nstream\n' + stream + b'\nendstream',
        b'<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    ]
    out, offsets = b'%PDF-1.4\n', []
    for i, body in enumerate(objects, 1):
        offsets.append(len(out))
        out += f'{i} 0 obj\n'.encode() + body + b'\nendobj\n'
    xref = len(out)
    out += f'xref\n0 {len(objects) + 1}\n0000000000 65535 f \n'.encode()
    out += b''.join(f'{o:010d} 00000 n \n'.encode() for o in offsets)
    out += f'trailer\n<< /Size {len(objects) + 1} /Root 1 0 R >>\nstartxref\n{xref}\n%%EOF\n'.encode()
    return out


def seed_catalogue() -> dict:
    categories = {}
    for order, (slug, _type, name, name_en, desc, desc_en) in enumerate(CATEGORIES):
        cat, _ = Category.objects.update_or_create(slug=slug, defaults={
            'name': name, 'name_en': name_en, 'description': desc, 'description_en': desc_en,
            'is_active': True, 'order': order,
        })
        categories[_type] = cat

    for (slug, kind, _palette, title, title_en, short, short_en, desc, desc_en,
         features, features_en, price, compare, fmt, size, featured) in PRODUCTS:
        product = Product.objects.filter(slug=slug).first() or Product(slug=slug)
        product.category = categories[kind]
        product.type = kind
        product.title, product.title_en = title, title_en
        product.short_description, product.short_description_en = short, short_en
        product.description, product.description_en = desc, desc_en
        product.features, product.features_en = features, features_en
        product.price = Decimal(price)
        product.compare_price = Decimal(compare) if compare else None
        product.format, product.file_size = fmt, size
        product.is_featured, product.is_active, product.is_digital = featured, True, True
        if not product.image:
            product.image.save(f'{slug}.jpg', ContentFile((COVERS / f'{slug}.jpg').read_bytes()), save=False)
        if not product.file:
            product.file.save(f'{slug}.pdf', ContentFile(_pdf(title)), save=False)
        product.save()

    rewards = [
        ('Réduction de 5 €', 'Valable sur tout le catalogue.', 300),
        ('Un template offert', 'Au choix parmi les templates.', 600),
        ('Formation offerte', 'Au choix parmi les formations.', 1200),
    ]
    for name, desc, points in rewards:
        LoyaltyReward.objects.update_or_create(name=name, defaults={
            'description': desc, 'points_required': points, 'is_active': True,
        })
    return categories


def _user(email, first, last, **extra):
    user = User.objects.filter(email=email).first()
    if user is None:
        user = User.objects.create_user(email=email, password=settings.DEMO_PASSWORD)
    user.first_name, user.last_name = first, last
    user.is_verified, user.is_active = True, True
    user.welcome_email_sent = True
    user.country = 'Bénin'
    user.city = extra.pop('city', 'Cotonou')
    for key, value in extra.items():
        setattr(user, key, value)
    user.set_password(settings.DEMO_PASSWORD)
    user.save()
    return user


def _paid_order(user, products, when):
    total = sum((p.price for p in products), Decimal('0'))
    order = Order.objects.create(
        user=user, status='completed', total_amount=total, payment_method='fedapay',
        billing_name=user.full_name, billing_email=user.email,
        fedapay_transaction_id=f'demo-{random.randint(100000, 999999)}',
    )
    for p in products:
        OrderItem.objects.create(order=order, product=p, product_title=p.title, product_price=p.price, quantity=1)
    Order.objects.filter(pk=order.pk).update(created_at=when, updated_at=when)
    points = int(total * 10)
    LoyaltyTransaction.objects.create(
        user=user, points=points, transaction_type='earned',
        description=f'Points pour la commande {order.order_number}', reference=order.order_number,
    )
    return points


@transaction.atomic
def seed_people_and_activity(rng_seed: int = 2026):
    """(Re)creates demo accounts, reviewers, their orders, reviews and stats."""
    rng = random.Random(rng_seed)
    random.seed(rng_seed)
    products = list(Product.objects.filter(is_active=True, slug__in=[p[0] for p in PRODUCTS]))
    now = timezone.now()

    client = _user(settings.DEMO_CLIENT_EMAIL, 'Aïcha', 'Kpadé', city='Cotonou')
    _user(settings.DEMO_ADMIN_EMAIL, 'Admin', 'Démo', is_staff=True)
    reviewers = [
        _user(f'{first.lower()}.{last.lower()}@{REVIEWER_DOMAIN}', first, last)
        for first, last in REVIEWERS
    ]
    people = [client, *reviewers]

    # Start from a clean slate for demo people only: real customers are untouched.
    Order.objects.filter(user__in=people).delete()
    ProductReview.objects.filter(user__in=people).delete()
    LoyaltyTransaction.objects.filter(user__in=people).delete()
    LoyaltyRedemption.objects.filter(user__in=people).delete()

    by_slug = {p.slug: p for p in products}
    client_points = 0
    for slugs, days in ((['lancer-activite-freelance', 'kit-notion-entreprise'], 40),
                        (['site-vitrine-sans-coder'], 18),
                        (['factures-devis'], 6)):
        client_points += _paid_order(client, [by_slug[s] for s in slugs], now - timedelta(days=days))

    for i, person in enumerate(reviewers):
        bought = rng.sample(products, k=rng.randint(1, 3))
        _paid_order(person, bought, now - timedelta(days=rng.randint(2, 120), hours=rng.randint(0, 23)))
        if i < len(REVIEWS):  # each review text is used once
            rating, comment = REVIEWS[i]
            ProductReview.objects.create(product=bought[0], user=person, rating=rating, comment=comment)

    # Catalogue statistics shown on cards and the home page.
    for product in products:
        stats = ProductReview.objects.filter(product=product)
        count = stats.count()
        product.rating_count = count + rng.randint(4, 30)
        avg = sum(r.rating for r in stats) / count if count else 4.6
        product.rating = Decimal(str(round(min(5, (avg * count + 4.7 * (product.rating_count - count)) / product.rating_count), 2)))
        product.sales_count = rng.randint(40, 380) * (2 if product.is_featured else 1)
        product.save(update_fields=['rating', 'rating_count', 'sales_count'])

    client.loyalty_points = 0
    client.add_loyalty_points(client_points)
    return client


def seed_all():
    seed_catalogue()
    return seed_people_and_activity()
