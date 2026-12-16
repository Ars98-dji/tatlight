export default {
  fr: {
    seoTitle: 'Sécurité',
    seoDescription: 'Paiements, chiffrement, comptes et fichiers : comment Tatlight protège vos achats.',
    eyebrow: 'Tatlight · Sécurité', titleStart: 'Votre', titleAccent: 'sécurité',
    subtitle: 'Votre sécurité est notre priorité',
    sections: [
      {
        title: 'Paiements sécurisés',
        text: ['Tous les paiements effectués sur Tatlight sont traités via **FedaPay**, une plateforme de paiement agréée qui prend en charge le **Mobile Money (MTN MoMo, Moov Money, Celtiis)** et les **cartes bancaires**. FedaPay est certifié **PCI DSS niveau 1**, le plus haut niveau de certification en matière de sécurité des paiements. Vos informations bancaires ne sont jamais stockées sur nos serveurs.'],
      },
      {
        title: 'Chiffrement des données',
        text: ['Notre plateforme utilise le protocole **HTTPS** avec chiffrement SSL/TLS de bout en bout. Toutes les données échangées entre votre navigateur et nos serveurs sont cryptées, garantissant que vos informations personnelles restent confidentielles pendant la transmission.'],
      },
      {
        title: 'Protection des comptes',
        text: ['Nous mettons en place plusieurs mesures pour protéger votre compte :'],
        items: [
          'Authentification sécurisée par jetons JWT',
          'Protection contre les attaques par force brute',
          'Session sécurisée avec expiration automatique',
          'Validation des emails pour les inscriptions',
        ],
      },
      {
        title: 'Sécurité des fichiers',
        text: ['Les fichiers que vous téléchargez depuis Tatlight sont hébergés sur des serveurs sécurisés avec un accès restreint. Chaque fichier est associé à votre compte et ne peut être téléchargé que par vous après authentification. Nous surveillons en permanence les accès non autorisés.'],
      },
      {
        title: 'Bonnes pratiques recommandées',
        text: ['Pour renforcer votre sécurité, nous vous recommandons de :'],
        items: [
          'Utiliser un mot de passe unique et complexe pour votre compte',
          'Ne pas partager vos identifiants de connexion',
          'Vous déconnecter après chaque session sur un appareil partagé',
          "Maintenir votre navigateur et système d'exploitation à jour",
        ],
      },
      {
        title: "Signalement d'un problème",
        text: ['Si vous découvrez une vulnérabilité de sécurité ou suspectez une activité frauduleuse sur votre compte, veuillez nous contacter immédiatement à : **contact@tatlight.com**. Nous traitons chaque signalement avec la plus grande urgence.'],
      },
    ],
  },
  en: {
    seoTitle: 'Security',
    seoDescription: 'Payments, encryption, accounts and files: how Tatlight protects your purchases.',
    eyebrow: 'Tatlight · Security', titleStart: 'Your', titleAccent: 'security',
    subtitle: 'Your security is our priority',
    sections: [
      {
        title: 'Secure payments',
        text: ['All payments made on Tatlight are processed through **FedaPay**, an approved payment platform that supports **Mobile Money (MTN MoMo, Moov Money, Celtiis)** and **bank cards**. FedaPay is certified **PCI DSS level 1**, the highest level of certification for payment security. Your banking information is never stored on our servers.'],
      },
      {
        title: 'Data encryption',
        text: ['Our platform uses the **HTTPS** protocol with end-to-end SSL/TLS encryption. All data exchanged between your browser and our servers is encrypted, ensuring that your personal information remains confidential during transmission.'],
      },
      {
        title: 'Account protection',
        text: ['We put several measures in place to protect your account:'],
        items: [
          'Secure authentication with JWT tokens',
          'Protection against brute-force attacks',
          'Secure session with automatic expiry',
          'Email verification for new registrations',
        ],
      },
      {
        title: 'File security',
        text: ['The files you download from Tatlight are hosted on secure servers with restricted access. Each file is linked to your account and can only be downloaded by you after authentication. We continuously monitor for unauthorised access.'],
      },
      {
        title: 'Recommended good practices',
        text: ['To strengthen your security, we recommend that you:'],
        items: [
          'Use a unique, complex password for your account',
          'Do not share your login credentials',
          'Log out after each session on a shared device',
          'Keep your browser and operating system up to date',
        ],
      },
      {
        title: 'Reporting a problem',
        text: ['If you discover a security vulnerability or suspect fraudulent activity on your account, please contact us immediately at: **contact@tatlight.com**. We handle every report with the utmost urgency.'],
      },
    ],
  },
}
