from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('accounts', '0002_user_welcome_email_sent'),
    ]

    operations = [
        migrations.AddField(
            model_name='user',
            name='pending_email',
            field=models.EmailField(
                blank=True,
                null=True,
                verbose_name='Nouvelle adresse en attente',
            ),
        ),
    ]
