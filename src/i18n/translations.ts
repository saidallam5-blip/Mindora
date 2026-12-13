export type Language = 'en' | 'fr' | 'ar';
export type ArabicNumerals = 'western' | 'eastern';

export const DIFFICULTY_LABELS: Record<Language, string[]> = {
  en: ['Beginner', 'Easy', 'Intermediate', 'Advanced', 'Expert', 'Genius'],
  fr: ['Débutant', 'Facile', 'Intermédiaire', 'Avancé', 'Expert', 'Génie'],
  ar: ['مبتدئ', 'سهل', 'متوسط', 'متقدم', 'خبير', 'عبقري'],
};

const EASTERN_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];

export function formatLocalizedNumber(
  value: number | string,
  lang: Language,
  numerals: ArabicNumerals,
  isEquation = false,
): string {
  const str = String(value);
  if (isEquation || lang !== 'ar' || numerals !== 'eastern') {
    return str;
  }
  return str.replace(/\d/g, (d) => EASTERN_DIGITS[Number(d)] ?? d);
}

export interface Translations {
  brand: string;
  nav: {
    home: string;
    games: string;
    daily: string;
    coach: string;
    profile: string;
  };
  auth: {
    signIn: string;
    signOut: string;
    syncPrompt: string;
    guestMode: string;
    syncedAccount: string;
  };
  common: {
    start: string;
    continue: string;
    submit: string;
    hint: string;
    next: string;
    skip: string;
    pause: string;
    resume: string;
    restart: string;
    back: string;
    score: string;
    streak: string;
    level: string;
    xp: string;
    coins: string;
    accuracy: string;
    time: string;
    moves: string;
    correct: string;
    incorrect: string;
    explanation: string;
    askCoach: string;
    loading: string;
    retry: string;
    save: string;
    saved: string;
    clear: string;
    close: string;
    shareResult: string;
    copied: string;
    free: string;
    pro: string;
    upgradePro: string;
  };
  home: {
    greetingMorning: string;
    greetingAfternoon: string;
    greetingEvening: string;
    heroTitle: string;
    heroSubtitle: string;
    dailyGoal: string;
    continuePlaying: string;
    recommended: string;
    brainSummary: string;
    dailyCardTitle: string;
    dailyCardDesc: string;
    coachShortcutTitle: string;
    coachShortcutDesc: string;
    completedChallenges: string;
    avgResponse: string;
    adaptiveRank: string;
  };
  modes: {
    zen: string;
    zenDesc: string;
    arcade: string;
    arcadeDesc: string;
    campaign: string;
    campaignDesc: string;
    daily: string;
    dailyDesc: string;
  };
  categories: {
    all: string;
    mentalMath: string;
    puzzlesLogic: string;
    wordProblems: string;
    spatialReasoning: string;
    sequences: string;
  };
  games: {
    arenaTitle: string;
    arenaSubtitle: string;
    campaignTitle: string;
    campaignSubtitle: string;
    playNow: string;
    lockedLevel: string;
    targetNumber: { title: string; desc: string; instruction: string };
    rapidCalc: { title: string; desc: string; instruction: string };
    mathChains: { title: string; desc: string; instruction: string };
    numberMaster: { title: string; desc: string; instruction: string };
    slidingPuzzle: { title: string; desc: string; instruction: string };
    latinSudoku: { title: string; desc: string; instruction: string };
    matchstickEq: { title: string; desc: string; instruction: string };
    spatialRotation: { title: string; desc: string; instruction: string };
    sequenceLogic: { title: string; desc: string; instruction: string };
    balanceScale: { title: string; desc: string; instruction: string };
    deductionGrid: { title: string; desc: string; instruction: string };
    wordProblems: { title: string; desc: string; instruction: string };
  };
  daily: {
    title: string;
    subtitle: string;
    nextRefresh: string;
    seedLabel: string;
    roundLabel: string;
    completedBanner: string;
    startDaily: string;
    leaderboardTitle: string;
    rank: string;
    player: string;
    pts: string;
  };
  coach: {
    title: string;
    subtitle: string;
    placeholder: string;
    send: string;
    newChat: string;
    history: string;
    generateTitle: string;
    generateDesc: string;
    generateBtn: string;
    quotaRemaining: string;
    suggestions: string[];
    welcomeMessage: string;
    verifiedBadge: string;
  };
  profile: {
    title: string;
    subtitle: string;
    preferences: string;
    languageLabel: string;
    themeLabel: string;
    light: string;
    dark: string;
    numeralsLabel: string;
    westernNumerals: string;
    easternNumerals: string;
    soundLabel: string;
    skillRadar: string;
    errorCenter: string;
    errorCenterDesc: string;
    noErrors: string;
    practiceSimilar: string;
    markReviewed: string;
    achievements: string;
    leaderboard: string;
    subscriptionTitle: string;
    freeFeatures: string[];
    proFeatures: string[];
  };
}

export const TRANSLATIONS: Record<Language, Translations> = {
  en: {
    brand: 'Cortexa',
    nav: {
      home: 'Home',
      games: 'Games',
      daily: 'Daily',
      coach: 'AI Coach',
      profile: 'Profile',
    },
    auth: {
      signIn: 'Sign in',
      signOut: 'Sign out',
      syncPrompt: 'Sign in with Google to save progress, compete on leaderboards, and keep your AI Coach history across devices.',
      guestMode: 'Local session',
      syncedAccount: 'Cloud synced',
    },
    common: {
      start: 'Start',
      continue: 'Continue',
      submit: 'Check Answer',
      hint: 'Hint',
      next: 'Next Challenge',
      skip: 'Skip',
      pause: 'Pause',
      resume: 'Resume',
      restart: 'Restart',
      back: 'Back',
      score: 'Score',
      streak: 'Streak',
      level: 'Level',
      xp: 'XP',
      coins: 'Coins',
      accuracy: 'Accuracy',
      time: 'Time',
      moves: 'Moves',
      correct: 'Correct',
      incorrect: 'Not quite',
      explanation: 'Step-by-step explanation',
      askCoach: 'Ask AI Coach',
      loading: 'Loading...',
      retry: 'Try again',
      save: 'Save',
      saved: 'Saved',
      clear: 'Clear',
      close: 'Close',
      shareResult: 'Share Result',
      copied: 'Copied summary',
      free: 'Free',
      pro: 'Pro',
      upgradePro: 'Switch to Pro preview',
    },
    home: {
      greetingMorning: 'Good morning',
      greetingAfternoon: 'Good afternoon',
      greetingEvening: 'Good evening',
      heroTitle: 'Sharpen your mathematical intuition every day.',
      heroSubtitle: 'Infinite procedural challenges, adaptive difficulty across six mastery tiers, and a personal AI tutor that guides your reasoning.',
      dailyGoal: 'Daily Goal',
      continuePlaying: 'Continue Training',
      recommended: 'Recommended For Your Brain',
      brainSummary: 'Brain Performance Summary',
      dailyCardTitle: 'Daily Brain Gauntlet',
      dailyCardDesc: 'Five deterministic challenges shared worldwide today. Keep your streak alive.',
      coachShortcutTitle: 'Personal AI Brain Coach',
      coachShortcutDesc: 'Ask for hints, step-by-step intuition, or custom difficulty drills.',
      completedChallenges: 'Solved',
      avgResponse: 'Avg Time',
      adaptiveRank: 'Mastery Tier',
    },
    modes: {
      zen: 'Zen Mode',
      zenDesc: 'Untimed deep thinking with hints & AI tutoring',
      arcade: 'Arcade Rush',
      arcadeDesc: '90-second speed blitz with combo multipliers',
      campaign: 'Campaign',
      campaignDesc: '100+ progressive levels across 10 chapters',
      daily: 'Daily Seed',
      dailyDesc: 'Global daily challenge with shared seed',
    },
    categories: {
      all: 'All Disciplines',
      mentalMath: 'Mental Math',
      puzzlesLogic: 'Puzzles & Logic',
      wordProblems: 'Word Problems',
      spatialReasoning: 'Spatial Intelligence',
      sequences: 'Sequences & Deduction',
    },
    games: {
      arenaTitle: 'Training Arena',
      arenaSubtitle: 'Choose a cognitive discipline or launch Campaign mode for progressive unlocks.',
      campaignTitle: 'Mastery Campaign',
      campaignSubtitle: 'Progress through 120 handcrafted procedural stages across 10 mathematical chapters.',
      playNow: 'Play',
      lockedLevel: 'Complete previous level to unlock',
      targetNumber: {
        title: 'Target Number',
        desc: 'Combine given numbers with arithmetic operators to hit the exact target.',
        instruction: 'Tap numbers and operators to build an expression equal to the target. Each tile can be used once.',
      },
      rapidCalc: {
        title: 'Rapid Calculation',
        desc: 'Fast arithmetic, percentages, fractions, decimals, and mental estimation.',
        instruction: 'Compute the exact value mentally and enter your answer.',
      },
      mathChains: {
        title: 'Mental Math Chains',
        desc: 'Follow multi-step chained operations in your head without scratch paper.',
        instruction: 'Apply each operation sequentially from left to right and enter the final number.',
      },
      numberMaster: {
        title: 'Number Master',
        desc: 'Solve missing-value equations and balanced numerical relationships.',
        instruction: 'Find the missing value (?) that makes the mathematical statement true.',
      },
      slidingPuzzle: {
        title: 'Sliding Tile Grid',
        desc: 'Order numbered tiles on 3×3 or 4×4 boards in minimal moves.',
        instruction: 'Tap any tile adjacent to the empty space to slide it into ascending order.',
      },
      latinSudoku: {
        title: 'Mini Sudoku & Latin Grid',
        desc: 'Fill every row and column with unique digits without repetition.',
        instruction: 'Select a blank cell and tap a digit so each row and column contains every number once.',
      },
      matchstickEq: {
        title: 'Matchstick Equations',
        desc: 'Move a single matchstick to transform a false equation into a true one.',
        instruction: 'Tap an active matchstick to pick it up, then tap an empty slot to place it and fix the equation.',
      },
      spatialRotation: {
        title: 'Spatial Matrix & Rotation',
        desc: 'Identify geometric rotations and missing visual pattern tiles.',
        instruction: 'Analyze the transformation rule and select the option that completes the spatial pattern.',
      },
      sequenceLogic: {
        title: 'Sequence Decoder',
        desc: 'Uncover arithmetic, geometric, and higher-order numerical progressions.',
        instruction: 'Identify the underlying pattern rule and compute the next term in the sequence.',
      },
      balanceScale: {
        title: 'Balance Scale Logic',
        desc: 'Deduce unknown geometric weights from equilibrium clues.',
        instruction: 'Use the balanced scales to determine the exact weight of the target shape.',
      },
      deductionGrid: {
        title: 'Logical Deduction',
        desc: 'Solve conditional reasoning, ranking, and truth-teller puzzles.',
        instruction: 'Read every premise carefully and deduce the only logically consistent answer.',
      },
      wordProblems: {
        title: 'Real-World Math Stories',
        desc: 'Procedural scenarios covering budgeting, travel, discounts, geometry, and time.',
        instruction: 'Translate the real-life scenario into math and enter the exact numeric answer.',
      },
    },
    daily: {
      title: 'Daily Brain Challenge',
      subtitle: 'One deterministic 5-round gauntlet generated fresh every day at midnight UTC.',
      nextRefresh: 'Resets in',
      seedLabel: 'Daily Seed',
      roundLabel: 'Round',
      completedBanner: 'Daily challenge completed!',
      startDaily: 'Start Today’s Gauntlet',
      leaderboardTitle: 'Global Standings',
      rank: 'Rank',
      player: 'Player',
      pts: 'Score',
    },
    coach: {
      title: 'AI Brain Coach',
      subtitle: 'Step-by-step mathematical reasoning, custom drills, and mistake diagnostics.',
      placeholder: 'Ask how to solve a problem, why an answer was wrong, or request custom drills...',
      send: 'Send',
      newChat: 'New session',
      history: 'Sessions',
      generateTitle: 'Custom AI Drill Generator',
      generateDesc: 'Ask the AI to craft mathematically verified exercises tuned to your topic.',
      generateBtn: 'Generate Verified Drills',
      quotaRemaining: 'Daily AI messages left',
      suggestions: [
        'Teach me a fast mental trick for percentages',
        'Why do I keep missing order of operations?',
        'Explain how to solve target number puzzles faster',
        'Give me 3 challenging mental math drills',
      ],
      welcomeMessage: 'Hello! I am your personal Brain Coach. Ask me to explain any puzzle step by step without spoiling the fun, diagnose a mistake, or generate custom verified math challenges.',
      verifiedBadge: 'Math verified by deterministic engine',
    },
    profile: {
      title: 'Learner Profile & Analytics',
      subtitle: 'Adaptive mastery tracking, error diagnostics, and personal preferences.',
      preferences: 'Preferences',
      languageLabel: 'Language',
      themeLabel: 'Appearance',
      light: 'Light',
      dark: 'Dark',
      numeralsLabel: 'Arabic Numerals',
      westernNumerals: 'Western (0–9)',
      easternNumerals: 'Eastern (٠–٩)',
      soundLabel: 'Tactile Sound FX',
      skillRadar: 'Adaptive Skill Matrix',
      errorCenter: 'Error Review Center',
      errorCenterDesc: 'Mistakes are analyzed by category so you can practice targeted fixes.',
      noErrors: 'No unreviewed errors yet. Great precision!',
      practiceSimilar: 'Practice Similar',
      markReviewed: 'Mark Reviewed',
      achievements: 'Achievements',
      leaderboard: 'Global Leaderboard',
      subscriptionTitle: 'Membership Plan',
      freeFeatures: ['All 12 procedural games', 'Daily Brain Challenge', '15 AI Coach messages / day', 'Core skill tracking'],
      proFeatures: ['Unlimited AI Coach sessions', 'Custom AI verified drill sets', 'Full error diagnostics & roadmap', 'All 6 mastery tiers unlocked'],
    },
  },
  fr: {
    brand: 'Cortexa',
    nav: {
      home: 'Accueil',
      games: 'Jeux',
      daily: 'Défi du jour',
      coach: 'Coach IA',
      profile: 'Profil',
    },
    auth: {
      signIn: 'Connexion',
      signOut: 'Déconnexion',
      syncPrompt: 'Connectez-vous avec Google pour sauvegarder vos progrès, figurer au classement et conserver votre historique Coach IA.',
      guestMode: 'Session locale',
      syncedAccount: 'Synchronisé',
    },
    common: {
      start: 'Commencer',
      continue: 'Continuer',
      submit: 'Valider',
      hint: 'Indice',
      next: 'Défi suivant',
      skip: 'Passer',
      pause: 'Pause',
      resume: 'Reprendre',
      restart: 'Recommencer',
      back: 'Retour',
      score: 'Score',
      streak: 'Série',
      level: 'Niveau',
      xp: 'XP',
      coins: 'Pièces',
      accuracy: 'Précision',
      time: 'Temps',
      moves: 'Coups',
      correct: 'Exact !',
      incorrect: 'Pas tout à fait',
      explanation: 'Explication détaillée',
      askCoach: 'Demander au Coach IA',
      loading: 'Chargement...',
      retry: 'Réessayer',
      save: 'Enregistrer',
      saved: 'Enregistré',
      clear: 'Effacer',
      close: 'Fermer',
      shareResult: 'Partager le résultat',
      copied: 'Résumé copié',
      free: 'Gratuit',
      pro: 'Pro',
      upgradePro: 'Aperçu Pro',
    },
    home: {
      greetingMorning: 'Bonjour',
      greetingAfternoon: 'Bon après-midi',
      greetingEvening: 'Bonsoir',
      heroTitle: 'Affûtez votre intuition mathématique chaque jour.',
      heroSubtitle: 'Défis procéduraux infinis, difficulté adaptative sur six niveaux et tuteur IA personnel pour guider votre raisonnement.',
      dailyGoal: 'Objectif du jour',
      continuePlaying: 'Reprendre l’entraînement',
      recommended: 'Recommandé pour vous',
      brainSummary: 'Bilan cognitif',
      dailyCardTitle: 'Épreuve Quotidienne',
      dailyCardDesc: 'Cinq défis déterministes partagés dans le monde entier aujourd’hui.',
      coachShortcutTitle: 'Coach Cérébral IA',
      coachShortcutDesc: 'Obtenez des indices progressifs, des astuces de calcul ou des séries sur mesure.',
      completedChallenges: 'Résolus',
      avgResponse: 'Temps moy.',
      adaptiveRank: 'Palier',
    },
    modes: {
      zen: 'Mode Zen',
      zenDesc: 'Réflexion sans chrono avec indices et tuteur IA',
      arcade: 'Arcade Chrono',
      arcadeDesc: 'Sprint de 90 secondes avec multiplicateurs de série',
      campaign: 'Campagne',
      campaignDesc: 'Plus de 100 niveaux progressifs en 10 chapitres',
      daily: 'Graine du jour',
      dailyDesc: 'Défi quotidien mondial synchronisé',
    },
    categories: {
      all: 'Toutes les disciplines',
      mentalMath: 'Calcul mental',
      puzzlesLogic: 'Puzzles & Logique',
      wordProblems: 'Problèmes concrets',
      spatialReasoning: 'Vision spatiale',
      sequences: 'Suites & Déduction',
    },
    games: {
      arenaTitle: 'Arène d’entraînement',
      arenaSubtitle: 'Choisissez une discipline cognitive ou lancez le mode Campagne.',
      campaignTitle: 'Campagne de Maîtrise',
      campaignSubtitle: 'Progressez à travers 120 étapes procédurales réparties sur 10 chapitres.',
      playNow: 'Jouer',
      lockedLevel: 'Terminez le niveau précédent pour débloquer',
      targetNumber: {
        title: 'Compte est Bon',
        desc: 'Combinez les nombres avec les opérations pour atteindre la cible exacte.',
        instruction: 'Touchez les nombres et opérateurs pour former une expression égale à la cible.',
      },
      rapidCalc: {
        title: 'Calcul Rapide',
        desc: 'Arithmétique vive, pourcentages, fractions, décimaux et estimation.',
        instruction: 'Calculez la valeur exacte mentalement et saisissez votre réponse.',
      },
      mathChains: {
        title: 'Chaînes Mentales',
        desc: 'Enchaînez plusieurs opérations de tête sans poser de calcul.',
        instruction: 'Appliquez chaque opération de gauche à droite et indiquez le résultat final.',
      },
      numberMaster: {
        title: 'Maître des Nombres',
        desc: 'Résolvez des équations à inconnue et relations numériques.',
        instruction: 'Trouvez la valeur manquante (?) pour que l’égalité soit vraie.',
      },
      slidingPuzzle: {
        title: 'Taquin Numérique',
        desc: 'Ordonnez les tuiles sur grille 3×3 ou 4×4 en un minimum de coups.',
        instruction: 'Touchez une tuile adjacente à la case vide pour la faire glisser dans l’ordre.',
      },
      latinSudoku: {
        title: 'Mini Sudoku & Carré Latin',
        desc: 'Complétez chaque ligne et colonne sans jamais répéter un chiffre.',
        instruction: 'Sélectionnez une case vide puis choisissez un chiffre unique par ligne et colonne.',
      },
      matchstickEq: {
        title: 'Équations d’Allumettes',
        desc: 'Déplacez une seule allumette pour rendre l’égalité mathématique vraie.',
        instruction: 'Touchez une allumette active pour la saisir, puis un emplacement vide pour la poser.',
      },
      spatialRotation: {
        title: 'Matrices & Rotations',
        desc: 'Repérez les rotations géométriques et complétez les motifs spatiaux.',
        instruction: 'Analysez la règle de transformation et choisissez la figure manquante.',
      },
      sequenceLogic: {
        title: 'Décodeur de Suites',
        desc: 'Découvrez des progressions arithmétiques, géométriques et combinées.',
        instruction: 'Identifiez la logique de la suite et calculez le terme suivant.',
      },
      balanceScale: {
        title: 'Balances Logiques',
        desc: 'Déduisez les masses inconnues à partir des équilibres observés.',
        instruction: 'Utilisez les plateaux en équilibre pour trouver le poids de la figure cible.',
      },
      deductionGrid: {
        title: 'Déduction Pure',
        desc: 'Résolvez des énigmes conditionnelles, classements et logique pure.',
        instruction: 'Lisez attentivement chaque indice et déduisez l’unique solution cohérente.',
      },
      wordProblems: {
        title: 'Problèmes du Quotidien',
        desc: 'Budget, trajets, remises, géométrie et horaires générés à l’infini.',
        instruction: 'Modélisez la situation concrète et saisissez la valeur numérique exacte.',
      },
    },
    daily: {
      title: 'Défi Cérébral du Jour',
      subtitle: 'Une série déterministe de 5 épreuves renouvelée chaque jour à minuit UTC.',
      nextRefresh: 'Renouvellement dans',
      seedLabel: 'Graine du jour',
      roundLabel: 'Épreuve',
      completedBanner: 'Défi quotidien terminé !',
      startDaily: 'Lancer le défi du jour',
      leaderboardTitle: 'Classement Mondial',
      rank: 'Rang',
      player: 'Joueur',
      pts: 'Score',
    },
    coach: {
      title: 'Coach Cérébral IA',
      subtitle: 'Raisonnement étape par étape, séries personnalisées et analyse d’erreurs.',
      placeholder: 'Demandez une explication, une méthode plus rapide ou une série d’exercices...',
      send: 'Envoyer',
      newChat: 'Nouvelle session',
      history: 'Historique',
      generateTitle: 'Générateur de Séries IA',
      generateDesc: 'Demandez à l’IA des exercices vérifiés mathématiquement selon votre thème.',
      generateBtn: 'Générer des exercices vérifiés',
      quotaRemaining: 'Messages IA restants aujourd’hui',
      suggestions: [
        'Apprends-moi une astuce pour calculer les pourcentages vite',
        'Pourquoi je me trompe souvent sur les priorités opératoires ?',
        'Comment aborder le Compte est Bon efficacement ?',
        'Donne-moi 3 défis difficiles de calcul mental',
      ],
      welcomeMessage: 'Bonjour ! Je suis votre Coach Cérébral IA. Demandez-moi d’expliquer un exercice pas à pas sans tout révéler d’un coup, d’analyser une erreur ou de créer des défis sur mesure.',
      verifiedBadge: 'Calcul vérifié par moteur déterministe',
    },
    profile: {
      title: 'Profil & Analytique',
      subtitle: 'Suivi adaptatif par compétence, centre de révision et préférences.',
      preferences: 'Préférences',
      languageLabel: 'Langue',
      themeLabel: 'Thème',
      light: 'Clair',
      dark: 'Sombre',
      numeralsLabel: 'Chiffres arabes',
      westernNumerals: 'Occidentaux (0–9)',
      easternNumerals: 'Orientaux (٠–٩)',
      soundLabel: 'Effets sonores',
      skillRadar: 'Matrice de Compétences',
      errorCenter: 'Centre de Révision des Erreurs',
      errorCenterDesc: 'Chaque erreur est catégorisée pour cibler votre progression.',
      noErrors: 'Aucune erreur en attente de révision. Bravo !',
      practiceSimilar: 'S’entraîner sur ce type',
      markReviewed: 'Marquer révisé',
      achievements: 'Succès',
      leaderboard: 'Classement Général',
      subscriptionTitle: 'Formule',
      freeFeatures: ['Accès aux 12 jeux procéduraux', 'Défi Quotidien mondial', '15 échanges Coach IA / jour', 'Suivi de progression'],
      proFeatures: ['Coach IA illimité', 'Séries IA personnalisées illimitées', 'Diagnostic complet des erreurs', '6 paliers de maîtrise débloqués'],
    },
  },
  ar: {
    brand: 'كورتيكسا',
    nav: {
      home: 'الرئيسية',
      games: 'الألعاب',
      daily: 'تحدي اليوم',
      coach: 'المدرب الذكي',
      profile: 'ملفي',
    },
    auth: {
      signIn: 'تسجيل الدخول',
      signOut: 'تسجيل الخروج',
      syncPrompt: 'سجّل الدخول بحساب Google لحفظ تقدمك، والمنافسة في لوحة الصدارة، والاحتفاظ بسجل المدرب الذكي.',
      guestMode: 'جلسة محلية',
      syncedAccount: 'متزامن سحابياً',
    },
    common: {
      start: 'ابدأ',
      continue: 'متابعة',
      submit: 'تحقق من الإجابة',
      hint: 'تلميح',
      next: 'التحدي التالي',
      skip: 'تخطي',
      pause: 'إيقاف مؤقت',
      resume: 'استئناف',
      restart: 'إعادة المحاولة',
      back: 'رجوع',
      score: 'النقاط',
      streak: 'السلسلة',
      level: 'المستوى',
      xp: 'نقطة خبرة',
      coins: 'عملات',
      accuracy: 'الدقة',
      time: 'الوقت',
      moves: 'الحركات',
      correct: 'إجابة صحيحة!',
      incorrect: 'حاول مرة أخرى',
      explanation: 'الشرح خطوة بخطوة',
      askCoach: 'اسأل المدرب الذكي',
      loading: 'جارٍ التحميل...',
      retry: 'أعد المحاولة',
      save: 'حفظ',
      saved: 'تم الحفظ',
      clear: 'مسح',
      close: 'إغلاق',
      shareResult: 'مشاركة النتيجة',
      copied: 'تم نسخ الملخص',
      free: 'مجاني',
      pro: 'احترافي',
      upgradePro: 'معاينة الخطة الاحترافية',
    },
    home: {
      greetingMorning: 'صباح الخير',
      greetingAfternoon: 'طاب مساؤك',
      greetingEvening: 'مساء الخير',
      heroTitle: 'طوّر حدسك الرياضي وقدراتك الذهنية كل يوم.',
      heroSubtitle: 'تحديات متجددة بلا حدود، صعوبة متكيفة عبر ستة مستويات إتقان، ومدرب ذكاء اصطناعي يوجّه تفكيرك خطوة بخطوة.',
      dailyGoal: 'الهدف اليومي',
      continuePlaying: 'تابع التدريب',
      recommended: 'مقترح لتطوير مهاراتك',
      brainSummary: 'ملخص الأداء الذهني',
      dailyCardTitle: 'التحدي الذهني اليومي',
      dailyCardDesc: 'خمس جولات موحدة عالمياً تتجدد يومياً. حافظ على سلسلتك المتتالية.',
      coachShortcutTitle: 'المدرب الذهني بالذكاء الاصطناعي',
      coachShortcutDesc: 'اطلب تلميحات ذكية، طرق حل أسرع، أو تمارين مخصصة لمستواك.',
      completedChallenges: 'المكتمل',
      avgResponse: 'متوسط الزمن',
      adaptiveRank: 'مستوى الإتقان',
    },
    modes: {
      zen: 'الوضع الهادئ',
      zenDesc: 'تفكير عميق دون مؤقت مع تلميحات وإرشاد ذكي',
      arcade: 'سباق السرعة',
      arcadeDesc: 'تحدي 90 ثانية مع مضاعفات السلسلة المتتالية',
      campaign: 'الحملة التدريبية',
      campaignDesc: 'أكثر من 100 مرحلة متدرجة عبر 10 فصول',
      daily: 'بذرة اليوم',
      dailyDesc: 'التحدي اليومي العالمي الموحّد',
    },
    categories: {
      all: 'جميع المجالات',
      mentalMath: 'الحساب الذهني',
      puzzlesLogic: 'الألغاز والمنطق',
      wordProblems: 'المسائل الحياتية',
      spatialReasoning: 'الذكاء المكاني',
      sequences: 'المتتاليات والاستنتاج',
    },
    games: {
      arenaTitle: 'ساحة التدريب',
      arenaSubtitle: 'اختر مجالاً ذهنياً أو ابدأ وضع الحملة لفتح مراحل جديدة.',
      campaignTitle: 'حملة الإتقان',
      campaignSubtitle: 'تقدّم عبر 120 مرحلة متجددة موزعة على 10 فصول رياضية.',
      playNow: 'العب الآن',
      lockedLevel: 'أكمل المرحلة السابقة للفتح',
      targetNumber: {
        title: 'تحدي الرقم الهدف',
        desc: 'اجمع الأرقام المتاحة بالعمليات الحسابية للوصول إلى الرقم المطلوب.',
        instruction: 'اضغط على الأرقام والعمليات لبناء عبارة رياضية تساوي الرقم الهدف.',
      },
      rapidCalc: {
        title: 'الحساب السريع',
        desc: 'عمليات حسابية سريعة، نسب مئوية، كسور، أعداد عشرية، وتقدير ذهني.',
        instruction: 'احسب القيمة الدقيقة ذهنياً وأدخل الناتج.',
      },
      mathChains: {
        title: 'سلاسل الحساب الذهني',
        desc: 'تابع سلسلة عمليات متتابعة في ذهنك دون ورقة أو قلم.',
        instruction: 'نفّذ كل عملية بالترتيب من اليسار إلى اليمين وأدخل الناتج النهائي.',
      },
      numberMaster: {
        title: 'سيد الأرقام',
        desc: 'أوجد القيمة المجهولة والعلاقات العددية المتوازنة.',
        instruction: 'أوجد الرقم المفقود (?) الذي يجعل المعادلة صحيحة.',
      },
      slidingPuzzle: {
        title: 'لغز المربعات المنزلقة',
        desc: 'رتّب الأرقام في شبكة 3×3 أو 4×4 بأقل عدد من الحركات.',
        instruction: 'اضغط على أي مربع مجاور للفراغ لتحريكه وترتيب الأرقام تصاعدياً.',
      },
      latinSudoku: {
        title: 'السودوكو المصغّر والمربع اللاتيني',
        desc: 'املأ كل صف وعمود بأرقام فريدة دون أي تكرار.',
        instruction: 'اختر خانة فارغة ثم اضغط على الرقم المناسب دون تكراره في الصف أو العمود.',
      },
      matchstickEq: {
        title: 'معادلات أعواد الثقاب',
        desc: 'حرّك عود ثقاب واحداً لتحويل معادلة خاطئة إلى معادلة صحيحة.',
        instruction: 'اضغط على عود مضيء لالتقاطه، ثم اضغط على موضع فارغ لوضعه وإصلاح المعادلة.',
      },
      spatialRotation: {
        title: 'الدوران والأنماط المكانية',
        desc: 'اكتشف قاعدة الدوران الهندسي وأكمل المصفوفة البصرية.',
        instruction: 'حلّل قاعدة التحويل الهندسي واختر الشكل المكمل للنمط.',
      },
      sequenceLogic: {
        title: 'مفكّك المتتاليات',
        desc: 'استنتج القاعدة العددية في المتتاليات الحسابية والهندسية والمركبة.',
        instruction: 'اكتشف النمط الرياضي وأدخل الحد التالي في المتتالية.',
      },
      balanceScale: {
        title: 'ألغاز الميزان',
        desc: 'استنتج الأوزان المجهولة من معادلات التوازن البصرية.',
        instruction: 'استفد من كفتي الميزان المتوازنتين لتحديد وزن الشكل المطلوب.',
      },
      deductionGrid: {
        title: 'الاستنتاج المنطقي',
        desc: 'ألغاز الترتيب والمنطق الشرطي والاحتمالات المترابطة.',
        instruction: 'اقرأ المعطيات بدقة واستنتج الإجابة الوحيدة المتوافقة منطقياً.',
      },
      wordProblems: {
        title: 'مسائل رياضية من الحياة',
        desc: 'قصص متجددة حول التسوق، الميزانية، السفر، الوقت، والهندسة.',
        instruction: 'حوّل المعطيات الحياتية إلى معادلة رياضية وأدخل القيمة الدقيقة.',
      },
    },
    daily: {
      title: 'التحدي الذهني اليومي',
      subtitle: 'خمس جولات موحدة تتجدد تلقائياً كل يوم عند منتصف الليل بتوقيت UTC.',
      nextRefresh: 'يتجدد خلال',
      seedLabel: 'بذرة اليوم',
      roundLabel: 'الجولة',
      completedBanner: 'أحسنت! أكملت تحدي اليوم بنجاح.',
      startDaily: 'ابدأ تحدي اليوم',
      leaderboardTitle: 'لوحة الصدارة العالمية',
      rank: 'الترتيب',
      player: 'المتدرب',
      pts: 'النقاط',
    },
    coach: {
      title: 'المدرب الذهني الذكي',
      subtitle: 'شرح تدريجي، تشخيص للأخطاء، وتوليد تمارين مخصصة لمستواك.',
      placeholder: 'اسأل عن طريقة حل، سبب خطأ، أو اطلب تمارين مخصصة...',
      send: 'إرسال',
      newChat: 'جلسة جديدة',
      history: 'الجلسات',
      generateTitle: 'مولّد التمارين الذكي',
      generateDesc: 'اطلب من المدرب إنشاء تمارين متحقق من صحتها رياضياً حسب مهارتك.',
      generateBtn: 'إنشاء تمارين متحققة',
      quotaRemaining: 'الرسائل المتبقية اليوم',
      suggestions: [
        'علّمني حيلة ذهنية سريعة لحساب النسب المئوية',
        'لماذا أخطئ أحياناً في ترتيب العمليات الحسابية؟',
        'كيف أفكر في حل تحدي الرقم الهدف بسرعة؟',
        'أعطني 3 تحديات حساب ذهني متقدمة',
      ],
      welcomeMessage: 'أهلاً بك! أنا مدربك الذهني الشخصي. اسألني عن أي تمرين لأشرحه لك خطوة بخطوة دون إفساد متعة التفكير، أو اطلب مني تمارين مخصصة لمهاراتك.',
      verifiedBadge: 'تم التحقق الرياضي حتمياً',
    },
    profile: {
      title: 'الملف الشخصي والتحليلات',
      subtitle: 'تتبع المهارات المتكيف، مركز مراجعة الأخطاء، والتفضيلات.',
      preferences: 'التفضيلات',
      languageLabel: 'اللغة',
      themeLabel: 'المظهر',
      light: 'فاتح',
      dark: 'داكن',
      numeralsLabel: 'الأرقام العربية',
      westernNumerals: 'أرقام قياسية (0–9)',
      easternNumerals: 'أرقام هندية/عربية (٠–٩)',
      soundLabel: 'المؤثرات الصوتية',
      skillRadar: 'خريطة المهارات المتكيفة',
      errorCenter: 'مركز مراجعة الأخطاء',
      errorCenterDesc: 'نحلل أخطاءك ونصنف المهارة المستهدفة لنوفر لك تدريباً مشابهاً.',
      noErrors: 'لا توجد أخطاء غير مراجعة حالياً. دقة ممتازة!',
      practiceSimilar: 'تدرب على مثال مشابه',
      markReviewed: 'تمت المراجعة',
      achievements: 'الإنجازات والأوسمة',
      leaderboard: 'لوحة الصدارة',
      subscriptionTitle: 'خطة العضوية',
      freeFeatures: ['جميع الألعاب الـ 12 المتجددة', 'التحدي اليومي العالمي', '15 رسالة للمدرب الذكي يومياً', 'تتبع التقدم والمهارات'],
      proFeatures: ['مدرب ذكي غير محدود', 'توليد تمارين مخصصة بالذكاء الاصطناعي', 'تشخيص متقدم للأخطاء وخطة تعلم', 'فتح جميع مستويات الإتقان الستة'],
    },
  },
};
