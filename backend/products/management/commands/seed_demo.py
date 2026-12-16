from django.core.management.base import BaseCommand
from django.db import transaction

from orders.models import Order
from products.demo.catalogue import CATEGORIES, PRODUCTS
from products.demo.seed import seed_all
from products.models import Category, Product


class Command(BaseCommand):
    help = 'Creates the public demo: catalogue, demo accounts, orders, reviews.'

    def add_arguments(self, parser):
        parser.add_argument(
            '--fresh', action='store_true',
            help='Also delete every product, category and order that is not part of the demo.',
        )

    def handle(self, *args, fresh=False, **options):
        if fresh:
            with transaction.atomic():
                Order.objects.all().delete()
                Product.objects.exclude(slug__in=[p[0] for p in PRODUCTS]).delete()
                Category.objects.exclude(slug__in=[c[0] for c in CATEGORIES]).delete()
        client = seed_all()
        self.stdout.write(self.style.SUCCESS(
            f'Demo ready: {Product.objects.filter(is_active=True).count()} products. '
            f'Client login: {client.email} / demo2026'
        ))
