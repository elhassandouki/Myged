/**
 * Contenu des pages « Assistance » et « À propos ».
 * Il décrit uniquement les fonctions présentes dans MYGED. Les coordonnées de
 * l'établissement sont des exemples à remplacer par les vraies informations.
 */
export interface HelpGuide {
  key: string;
  title: string;
  summary: string;
  steps: string[];
  link: { label: string; to: string };
}

export interface HelpContent {
  title: string;
  subtitle: string;
  searchPlaceholder: string;
  guidesTitle: string;
  faqTitle: string;
  rolesTitle: string;
  rolesIntro: string;
  noResult: string;
  contactTitle: string;
  contactText: string;
  contactButton: string;
  guides: HelpGuide[];
  faq: { q: string; a: string }[];
  roles: { name: string; can: string }[];
  levels: { name: string; can: string }[];
  levelsTitle: string;
}

const fr: HelpContent = {
  title: "Assistance",
  subtitle:
    "Guides pas à pas et réponses aux questions fréquentes sur E-docyra.",
  searchPlaceholder: "Rechercher : partager, mot de passe, étiquette…",
  guidesTitle: "Guides rapides",
  faqTitle: "Questions fréquentes",
  rolesTitle: "Qui peut faire quoi ?",
  rolesIntro:
    "Vos droits dépendent de votre rôle, puis des partages que vous recevez.",
  levelsTitle: "Niveaux d'un partage",
  noResult: "Aucun guide ni aucune question ne correspond à votre recherche.",
  contactTitle: "Vous ne trouvez pas la réponse ?",
  contactText:
    "Contactez le support de la plateforme ; joignez la référence du document concerné (ex. DOC-2026-000012).",
  contactButton: "Voir les contacts",
  guides: [
    {
      key: "upload",
      title: "Déposer un document",
      summary: "Ajouter un fichier, le classer et lui donner des étiquettes.",
      steps: [
        "Ouvrez Documents puis « Ajouter un élément ».",
        "Saisissez le titre, choisissez le dossier, la catégorie et la confidentialité.",
        "Ajoutez des étiquettes proposées ou tapez un nom puis Entrée pour créer la vôtre.",
        "Choisissez le fichier : PDF, Office, OpenDocument, texte, CSV, PNG ou JPG. La taille maximale est indiquée sous le champ.",
        "Cliquez sur « Créer » : le document reçoit une référence (DOC-AAAA-NNNNNN).",
      ],
      link: { label: "Aller aux documents", to: "/documents" },
    },
    {
      key: "search",
      title: "Retrouver un document",
      summary: "Recherche par référence, mots du titre ou étiquette.",
      steps: [
        "Tapez dans la barre de recherche en haut de l'écran puis Entrée.",
        "Quelques lettres suffisent : « calen » trouve « Calendrier ».",
        "Le nom d'une étiquette fonctionne aussi.",
        "Affinez avec les filtres : statut, catégorie, dossier, étiquette.",
        "Dans la fiche, « Ajouter aux favoris » le place dans la page Favoris.",
      ],
      link: { label: "Rechercher", to: "/documents" },
    },
    {
      key: "share",
      title: "Partager avec des collègues",
      summary: "Une ou plusieurs personnes, ou un service entier, en une fois.",
      steps: [
        "Ouvrez la fiche du document puis « Partager ».",
        "Cherchez et ajoutez une ou plusieurs personnes ou services.",
        "Choisissez le niveau : Lecture, Téléchargement ou Modification.",
        "Choisissez la durée : sans limite, ou jusqu'à une date du calendrier.",
        "Pour changer le niveau plus tard, utilisez la liste à côté du nom dans « Partages internes ».",
      ],
      link: { label: "Documents partagés", to: "/shares" },
    },
    {
      key: "link",
      title: "Envoyer un lien public",
      summary: "Pour une personne qui n'a pas de compte.",
      steps: [
        "Dans la fiche du document, cliquez sur « Créer un lien public ».",
        "Choisissez Lecture (consultation seule) ou Téléchargement.",
        "Ajoutez si besoin un mot de passe, une date de fin et un nombre maximal d'ouvertures.",
        "Copiez le lien et envoyez-le ; communiquez le mot de passe par un autre moyen.",
        "Le destinataire saisit le mot de passe sur la page du lien avant de voir le document.",
      ],
      link: { label: "Liens publics", to: "/share-links" },
    },
    {
      key: "access",
      title: "Demander l'accès",
      summary: "Pour un document que vous ne pouvez pas ouvrir.",
      steps: [
        "Ouvrez Demandes d'accès puis « Demander l'accès ».",
        "Tapez la référence ou quelques lettres du titre et choisissez le document dans la liste.",
        "Un document confidentiel n'apparaît qu'avec sa référence exacte.",
        "Indiquez le niveau souhaité et le motif, puis validez.",
        "Vous êtes prévenu par une notification quand la demande est traitée.",
      ],
      link: { label: "Demandes d'accès", to: "/access-requests" },
    },
    {
      key: "versions",
      title: "Versions et commentaires",
      summary: "Mettre à jour un fichier et en discuter.",
      steps: [
        "Dans la fiche, « Déposer une nouvelle version » garde l'historique des versions précédentes.",
        "Ajoutez une note pour expliquer ce qui change.",
        "Écrivez un commentaire en bas de la fiche ; « Répondre » ouvre un fil de discussion.",
        "L'auteur d'un commentaire est prévenu quand on lui répond.",
      ],
      link: { label: "Mes documents", to: "/documents" },
    },
    {
      key: "folders",
      title: "Organiser les dossiers",
      summary: "Créer des dossiers et sous-dossiers pour ranger les documents.",
      steps: [
        "Ouvrez Dossiers puis « Ajouter » ; choisissez un dossier parent pour un sous-dossier.",
        "Ouvrez un dossier pour voir son contenu et y créer des sous-dossiers.",
        "Un dossier peut être partagé : ses documents le sont aussi.",
        "Chaque dossier existe également sur le serveur, avec les fichiers qu'il contient.",
      ],
      link: { label: "Dossiers", to: "/folders" },
    },
    {
      key: "notifications",
      title: "Notifications",
      summary:
        "Partages reçus, demandes traitées, réponses à vos commentaires.",
      steps: [
        "La cloche en haut de l'écran affiche les dernières notifications.",
        "Cliquez sur une notification pour ouvrir le document concerné.",
        "« Tout marquer comme lu » vide le compteur.",
      ],
      link: { label: "Notifications", to: "/notifications" },
    },
  ],
  faq: [
    {
      q: "Pourquoi je ne vois pas un document ?",
      a: "Un document est visible par son propriétaire, par son service s'il est interne, par tous s'il est public, ou par les personnes avec qui il est partagé. Sinon, faites une demande d'accès.",
    },
    {
      q: "Quelle différence entre Lecture, Téléchargement et Modification ?",
      a: "Lecture : consulter à l'écran. Téléchargement : consulter et enregistrer le fichier. Modification : en plus, changer les informations et déposer de nouvelles versions.",
    },
    {
      q: "Mon fichier est refusé à l'envoi",
      a: "Vérifiez le format (PDF, Word, Excel, PowerPoint, OpenDocument, texte, CSV, PNG, JPG) et la taille maximale affichée sous le champ. Pour un fichier plus lourd, compressez-le ou contactez l'administrateur.",
    },
    {
      q: "Étiquette personnelle ou étiquette globale ?",
      a: "Les étiquettes globales sont créées par l'administration et proposées à tous. Celles que vous créez depuis le formulaire d'un document ne sont visibles que par vous.",
    },
    {
      q: "Comment arrêter un partage ?",
      a: "Dans la fiche du document, cliquez sur la corbeille à côté du nom dans « Partages internes ». Un partage avec une date de fin s'arrête seul à la fin de ce jour.",
    },
    {
      q: "Le lien public ne fonctionne plus",
      a: "Il a pu expirer, atteindre son nombre maximal d'ouvertures, être désactivé, ou le document a été mis à la corbeille. Demandez un nouveau lien à l'expéditeur.",
    },
    {
      q: "J'ai supprimé un document par erreur",
      a: "Il est dans la corbeille : sur la page Documents, cliquez sur « Voir la corbeille » puis « Restaurer ». La suppression définitive est réservée à certains rôles.",
    },
    {
      q: "Que se passe-t-il quand un document est archivé ?",
      a: "Il reste consultable mais ne peut plus être modifié. Un archiviste ou un administrateur peut le restaurer.",
    },
    {
      q: "Comment modifier mon profil, ma photo ou mon mot de passe ?",
      a: "Menu en haut à droite → « Modifier le profil ».",
    },
    {
      q: "J'ai oublié mon mot de passe",
      a: "Sur la page de connexion, cliquez sur « Mot de passe oublié ? », saisissez votre e-mail puis le code à 5 chiffres reçu par e-mail (valable 15 minutes) et choisissez un nouveau mot de passe. Vous pouvez aussi demander à l'administrateur, qui peut définir un nouveau mot de passe depuis la page Utilisateurs.",
    },
    {
      q: "Comment changer la langue ou passer en thème sombre ?",
      a: "Langue : menu en haut à droite → Langue. Thème : bouton lune / soleil dans l'en-tête.",
    },
    {
      q: "Qui voit mes commentaires ?",
      a: "Toutes les personnes qui ont accès au document.",
    },
  ],
  roles: [
    {
      name: "Administrateur",
      can: "Tous les droits : comptes, rôles, services, catégories, étiquettes globales, tous les documents.",
    },
    {
      name: "Archiviste",
      can: "Gère tous les documents, les dossiers, l'archivage et la restauration.",
    },
    {
      name: "Agent",
      can: "Dépose, modifie et partage ses documents et ceux de son service.",
    },
    {
      name: "Lecteur",
      can: "Consulte et télécharge les documents auxquels il a accès ; peut demander l'accès aux autres.",
    },
  ],
  levels: [
    { name: "Lecture", can: "Consulter à l'écran" },
    { name: "Téléchargement", can: "Consulter et télécharger" },
    {
      name: "Modification",
      can: "Consulter, télécharger, modifier, déposer des versions",
    },
  ],
};

const en: HelpContent = {
  ...fr,
  title: "Help",
  subtitle:
    "Step-by-step guides and answers to common questions about E-docyra.",
  searchPlaceholder: "Search: share, password, tag…",
  guidesTitle: "Quick guides",
  faqTitle: "Frequently asked questions",
  rolesTitle: "Who can do what?",
  rolesIntro:
    "Your rights depend on your role, then on the shares you receive.",
  levelsTitle: "Share levels",
  noResult: "No guide or question matches your search.",
  contactTitle: "Can't find the answer?",
  contactText:
    "Contact the platform support and include the document reference (e.g. DOC-2026-000012).",
  contactButton: "See contacts",
};

export interface AboutContent {
  title: string;
  subtitle: string;
  orgName: string;
  /** Logo de l'établissement (dossier public/), affiché à côté du nom. */
  orgLogo?: string;
  orgLogoAlt?: string;
  orgTagline: string;
  mission: string;
  contactTitle: string;
  contacts: {
    label: string;
    value: string;
    href?: string;
    icon: "map" | "call" | "mail" | "clock" | "globe";
  }[];
  servicesTitle: string;
  services: { name: string; detail?: string; phone?: string; email?: string }[];
  platformTitle: string;
  platform: { label: string; value: string }[];
  figuresTitle: string;
  figures: { value: string; label: string }[];
  /** Petite note sous la page (facultative). */
  note?: string;
}

const aboutFr: AboutContent = {
  title: "À propos",
  subtitle:
    "L'établissement et la plateforme de gestion électronique des documents.",
  orgName: "ESTA",
  orgLogo: "/images/esta/logo-esta.jpg",
  orgLogoAlt: "Logo de l'École supérieure de technologie d'Agadir",
  orgTagline: "École supérieure de technologie d'Agadir — Université Ibn Zohr",
  mission:
    "L'École supérieure de technologie d'Agadir (EST Agadir) est un établissement public d'enseignement supérieur à finalité professionnelle. Elle prépare au DUT et au Bachelor en technologie dans cinq départements. La plateforme E-docyra centralise les documents de l'école : procès-verbaux, notes de service, factures, calendriers et dossiers étudiants, avec un accès maîtrisé selon le rôle de chacun. Les personnes et les documents présents dans la plateforme sont fictifs (données de démonstration).",
  contactTitle: "Coordonnées",
  contacts: [
    {
      label: "Adresse",
      value:
        "École supérieure de technologie d'Agadir, B.P. 33/S, Agadir, Maroc",
      icon: "map",
    },
    {
      label: "Téléphone",
      value: "+212 5 28 23 25 83",
      href: "tel:+212528232583",
      icon: "call",
    },
    {
      label: "Site web",
      value: "www.esta.ac.ma",
      href: "https://www.esta.ac.ma",
      icon: "globe",
    },
  ],
  servicesTitle: "Départements pédagogiques",
  services: [
    {
      name: "Génie bio-industriel (GBI)",
      detail: "DUT Génie bio-industriel",
    },
    {
      name: "Génie électrique (GE)",
      detail:
        "DUT Génie électrique et maintenance, Génie électrique et systèmes automatisés, Systèmes réseaux et télécommunications",
    },
    {
      name: "Génie informatique (GI)",
      detail: "DUT Génie informatique",
    },
    {
      name: "Techniques de communication et de commercialisation (TCC)",
      detail: "DUT Techniques de communication et de commercialisation",
    },
    {
      name: "Techniques de management (TM)",
      detail: "DUT Techniques de management",
    },
  ],
  platformTitle: "La plateforme",
  platform: [
    { label: "Nom", value: "E-docyra" },
    { label: "Version", value: "1.2 — décembre 2026" },
    {
      label: "Fonctions",
      value:
        "Dépôt et versions, dossiers, étiquettes, partages, liens publics protégés, demandes d'accès, commentaires, notifications, journal d'activité",
    },
    { label: "Technologies", value: "Laravel (API), React (interface), MySQL" },
  ],
  figuresTitle: "En chiffres",
  figures: [
    { value: "5", label: "départements" },
    { value: "7", label: "filières DUT" },
    { value: "8", label: "filières Bachelor" },
    { value: "12", label: "services sur E-docyra (démo)" },
  ],
};

const aboutEn: AboutContent = {
  ...aboutFr,
  title: "About",
  subtitle: "The school and its electronic document management platform.",
  contactTitle: "Contact details",
  platformTitle: "The platform",
  figuresTitle: "Key figures",
  orgTagline: "Higher School of Technology of Agadir — Ibn Zohr University",
  orgLogoAlt: "Logo of the Higher School of Technology of Agadir",
  contacts: [
    { ...aboutFr.contacts[0], label: "Address" },
    { ...aboutFr.contacts[1], label: "Phone" },
    { ...aboutFr.contacts[2], label: "Website" },
  ],
  mission:
    "The Higher School of Technology of Agadir (EST Agadir) is a public, career-oriented higher education school. It prepares students for the DUT and the Bachelor of Technology in five departments. The E-docyra platform brings together the school's documents (minutes, internal notices, invoices, calendars and student files) with access controlled by each person's role. The people and documents in the platform are fictitious (demo data).",
  servicesTitle: "Academic departments",
  figures: [
    { value: "5", label: "departments" },
    { value: "7", label: "DUT programmes" },
    { value: "8", label: "Bachelor programmes" },
    { value: "12", label: "services on E-docyra (demo)" },
  ],
};

export const helpContent = (locale: string): HelpContent =>
  locale === "en" ? en : fr;
export const aboutContent = (locale: string): AboutContent =>
  locale === "en" ? aboutEn : aboutFr;
