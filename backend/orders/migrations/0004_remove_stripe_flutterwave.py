from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('orders', '0003_add_fedapay_fields'),
    ]

    operations = [
        migrations.AlterField(
            model_name='order',
            name='payment_method',
            field=models.CharField(
                choices=[('fedapay', 'Mobile Money (FedaPay)'), ('free', 'Gratuit')],
                default='fedapay',
                max_length=20,
                verbose_name='Moyen de paiement',
            ),
        ),
        migrations.RemoveField(
            model_name='order',
            name='stripe_payment_intent_id',
        ),
        migrations.RemoveField(
            model_name='order',
            name='flutterwave_transaction_id',
        ),
    ]
