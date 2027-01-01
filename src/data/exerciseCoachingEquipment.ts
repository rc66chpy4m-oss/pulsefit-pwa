import { ExerciseCoachingGuide } from '../types';

function makeGuide(
  setup: [string, string, string, string],
  steps: [
    [string, string, string, string],
    [string, string, string, string],
    [string, string, string, string],
    [string, string, string, string]
  ],
  feelTarget: string,
  avoidFeeling: string,
  tempoCode: string,
  tempoExplained: string,
  romCue: string,
  mistakes: [
    [string, string, string],
    [string, string, string],
    [string, string, string]
  ],
  coachTip: string,
  jointTip: string
): ExerciseCoachingGuide {
  return {
    setupChecklist: setup,
    detailedSteps: steps.map(([title, action, breath, postureCue]) => ({
      title,
      action,
      breath,
      postureCue,
    })),
    feelTarget,
    avoidFeeling,
    tempoCode,
    tempoExplained,
    romCue,
    detailedMistakes: mistakes.map(([mistake, why, correction]) => ({
      mistake,
      why,
      correction,
    })),
    coachTip,
    jointTip,
  };
}

export const EQUIPMENT_COACHING: Record<string, ExerciseCoachingGuide> = {
  // === BARRE DE TRACTION (11) ===
  neutral_grip_pullup: makeGuide(
    ['Barre solide avec poignées parallèles.', 'Paumes face à face largeur d’épaules.', 'Pouces enroulés autour des poignées.', 'Abdos et fessiers serrés avant de tirer.'],
    [
      ['Suspension active', 'Bras tendus, abaisse activement les omoplates.', 'Inspire · prêt', 'Épaules basses'],
      ['Tirage droit', 'Tire les coudes droit vers les côtes.', 'Expire · tire', 'Zéro balancement'],
      ['Menton haut', 'Passe le menton au-dessus des mains 1s.', 'Pause 1s', 'Poitrine fière'],
      ['Descente lente', 'Freine sur 3s jusqu’à extension complète.', 'Inspire 3s', 'Contrôle total'],
    ],
    'Grand dorsal, biceps et avant-bras avec grand confort d’épaule.',
    'Douleur aiguë au coude ou épaule : réduis le volume ou passe au `table_inverted_row`.',
    '1-1-3-0', '1s tirage · 1s maintien haut · 3s descente lente · 0s pause.',
    'Menton clairement au-dessus des poignées puis bras tendus en bas.',
    [
      ['Balancer les jambes', 'Triche le travail dorsal.', 'Verrouille les cuisses serrées en hollow.'],
      ['Demi-descente', 'Perd l’étirement musculaire clé.', 'Reviens jusqu’en suspension active.'],
      ['Épaules haussées', 'Compression cervicale.', 'Garde les trapèzes abaissés.'],
    ],
    'La prise neutre est souvent celle où l’on est le plus fort et le plus à l’aise.',
    'C’est la meilleure variante pour les épaules ou coudes sensibles.'
  ),
  wide_grip_pullup: makeGuide(
    ['Prise pronation ~1,4× largeur d’épaules.', 'Pouces autour de la barre, grip symétrique.', 'Regard droit ou légèrement vers la barre.', 'Position hollow (pieds à peine devant).'],
    [
      ['Suspension large', 'Omoplates abaissées, corps gainé.', 'Inspire · prêt', 'Zéro balancement'],
      ['Tirage en V', 'Tire les coudes vers le bas et les côtés.', 'Expire · tire', 'Poitrine ouverte'],
      ['Clavicule barre', 'Amène le haut du buste près de la barre.', 'Pause 1s', 'Nuque neutre'],
      ['Descente 3s', 'Freine lentement jusqu’à extension.', 'Inspire 3s', 'Tension dorsale'],
    ],
    'Forte largeur du grand dorsal, grand rond et arrière d’épaules.',
    'Pincement sur l’avant d’épaule : rapproche légèrement les mains ou passe en prise neutre.',
    '1-1-3-0', '1s montée · 1s haut · 3s descente · 0s pause basse.',
    'Clavicule/menton au niveau de la barre puis bras tendus.',
    [
      ['Casser le cou vers le haut', 'Fausse sensation de hauteur.', 'Tire la poitrine, pas le menton.'],
      ['Prise excessivement large', 'Réduit l’amplitude et stresse l’épaule.', 'Reste à 1,3–1,5× largeur d’épaules.'],
      ['Chute libre en bas', 'Surcharge les tendons.', 'Contrôle 3 secondes.'],
    ],
    'Imagine que tu veux plier la barre vers le bas comme un arc.',
    'Épaules sensibles : préfère `neutral_grip_pullup`.'
  ),
  commando_pullup: makeGuide(
    ['Sous la barre dans le sens de la longueur.', 'Mains rapprochées l’une devant l’autre.', 'Corps aligné et abdos engagés.', 'Espace libre pour passer la tête à gauche et droite.'],
    [
      ['Suspension alternée', 'Bras tendus, bassin droit.', 'Inspire · prêt', 'Tronc figé'],
      ['Tirage latéral', 'Monte la tête d’un côté de la barre.', 'Expire · tire', 'Zéro élan'],
      ['Épaule barre', 'Effleure la barre de l’épaule 1s.', 'Pause 1s', 'Obliques actifs'],
      ['Retour & alterne', 'Descends en 3s puis change de côté.', 'Inspire 3s', 'Symétrie G/D'],
    ],
    'Grand dorsal, biceps, grip intense et obliques anti-rotation.',
    'Douleur coude/poignet : repasse sur `chinup_supinated`.',
    '1-1-3-0', '1s tirage · 1s épaule barre · 3s descente lente.',
    'Épaule frôle la barre alternativement à droite puis à gauche.',
    [
      ['Tirer toujours du même côté', 'Déséquilibre musculaire.', 'Alterne chaque répétition.'],
      ['Vriller les hanches', 'Perd le gainage.', 'Serre fort les abdos et fessiers.'],
      ['Chute rapide', 'Tension brutale dans le bras.', 'Freine jusqu’à extension.'],
    ],
    'Inverse aussi la main de devant d’une série à l’autre.',
    'Si les coudes tirent, limite le volume ou repasse en prise parallèle.'
  ),
  archer_pullup: makeGuide(
    ['Barre haute très stable, prise large.', 'Poignets et épaules longuement échauffés.', 'Corps en hollow gainé.', 'Au moins 10 tractions strictes maîtrisées.'],
    [
      ['Suspension large', 'Omoplates basses et prêtes.', 'Inspire · prêt', 'Grip ferme'],
      ['Transfert 1 bras', 'Tire tout le poids vers une main.', 'Expire · tire', 'Autre bras tendu'],
      ['Main porteuse', 'Menton au niveau de la main active 1s.', 'Pause 1s', 'Buste face barre'],
      ['Retour centré', 'Redescends en 3s au centre avant d’alterner.', 'Inspire 3s', 'Contrôle total'],
    ],
    'Charge unilatérale énorme sur le grand dorsal, biceps et obliques.',
    'Douleur coude du bras tendu : micro-fléchis légèrement ou reviens aux `wide_grip_pullup`.',
    '2-1-3-0', '2s tirage latéral · 1s pause · 3s retour lent.',
    'Menton atteint la main porteuse bras opposé tendu.',
    [
      ['Plier les deux bras pareil', 'Perd l’effet archer.', 'Garde 75–80 % du poids sur 1 côté.'],
      ['Tourner le buste', 'Triche le levier.', 'Garde les épaules parallèles à la barre.'],
      ['Chuter trop vite', 'Stress tendineux élevé.', 'Contrôle la phase basse.'],
    ],
    'La clé royale pour débloquer la traction à un bras.',
    'Arrête immédiatement si tiraillement interne au coude.'
  ),
  negative_pullup: makeGuide(
    ['Chaise/marche sous la barre pour monter sans s’épuiser.', 'Prise pronation ou supination selon ton niveau.', 'Menton déjà au-dessus de la barre au départ.', 'Espace libre pour poser les pieds doucement.'],
    [
      ['Sommet strict', 'Menton haut, poitrine sortie et coudes bas.', 'Inspire · haut', 'Prêt à freiner'],
      ['Freinage haut', 'Résiste dès le premier cm sans chuter.', 'Expire lent', 'Vitesse constante'],
      ['Moitié basse', 'Ralentis encore plus sur la fin de descente.', 'Expire fort', 'Zéro chute'],
      ['Extension & reset', 'Bras tendus puis remonte avec ton support.', 'Pause basse', 'Rep suivantes'],
    ],
    'Force excentrique massive du dorsal, biceps et avant-bras.',
    'Douleur coude : réduis le temps à 3s et limite le nombre de reps.',
    '0-1-5-1', 'Départ haut · 1s pause · 5s descente freinée · 1s reset.',
    'Descente fluide sur 4–6 secondes sans aucune accélération brutale.',
    [
      ['Tomber vite à mi-chemin', 'C’est justement la zone à renforcer.', 'Freine surtout sous les 90° de coude.'],
      ['Épaules aux oreilles en bas', 'Fatigue capsulaire.', 'Reste gainé jusqu’à extension.'],
      ['Trop de reps d’un coup', 'Courbatures intenses garanties.', 'Fais 3×3–5 belles négatives.'],
    ],
    'Méthode prouvée pour passer de 0 à 1 traction stricte en 4–6 semaines.',
    'Idéal avant d’acheter ou en complément d’un élastique.'
  ),
  scapular_pullup: makeGuide(
    ['Prise pronation largeur d’épaules.', 'Bras STRICTEMENT tendus tout du long.', 'Regard neutre devant.', 'Pieds décollés du sol.'],
    [
      ['Suspension passive', 'Épaules relâchées vers les oreilles.', 'Inspire · relâche', 'Bras tendus'],
      ['Dépression active', 'Abaisse les omoplates pour monter le buste.', 'Expire · tire', 'Coudes verrouillés'],
      ['Squeeze 2s', 'Maintiens le cou dégagé pendant 2 secondes.', 'Maintiens 2s', 'Dos engagé'],
      ['Retour lent', 'Redescends passivement sans tomber.', 'Inspire · bas', 'Contrôle total'],
    ],
    'Travail fin et puissant des trapèzes inférieurs et du début de traction.',
    'Gêne aiguë épaule : réduis légèrement l’amplitude.',
    '2-2-2-0', '2s montée scapulaire · 2s pause · 2s retour.',
    'Montée nette de 5–8 cm sans aucune flexion des coudes.',
    [
      ['Plier les coudes', 'Devient une mini-traction.', 'Garde les triceps légèrement contractés.'],
      ['Mouvement saccadé', 'Perd le contrôle moteur.', 'Glisse lentement en 2 secondes.'],
      ['Balancer les jambes', 'Triche le ressenti.', 'Serre doucement les cuisses.'],
    ],
    'Fais 2×8 reps avant chaque séance de tractions pour débloquer ta force.',
    'Parfait pour tous les niveaux et très doux pour les articulations.'
  ),
  australian_pullup: makeGuide(
    ['Barre basse réglée hauteur de hanches.', 'Talons ancrés au sol, corps droit comme une planche.', 'Prise un peu plus large que les épaules.', 'Regard au plafond au-dessus de la barre.'],
    [
      ['Départ tendu', 'Bras tendus, abdos et fessiers serrés.', 'Inspire · prêt', 'Planche inversée'],
      ['Tirage sternum', 'Tire les coudes vers le bas/arrière.', 'Expire · tire', 'Poitrine fière'],
      ['Barre poitrine', 'Effleure la barre avec le bas des pecs 1s.', 'Pause 1s', 'Omoplates serrées'],
      ['Descente 3s', 'Freine jusqu’à extension complète.', 'Inspire 3s', 'Bassin aligné'],
    ],
    'Grand dorsal, rhomboïdes, biceps et gainage complet.',
    'Bas du dos qui tire : plie légèrement les genoux pour réduire la charge.',
    '2-1-3-0', '2s tirage · 1s pause contact · 3s descente.',
    'Sternum touche la barre puis bras reviennent tendus.',
    [
      ['Hanches qui s’effondrent', 'Perte de gainage.', 'Contracte fessiers à fond.'],
      ['Avancer le menton', 'Amplitude tronquée.', 'Vise le contact du sternum.'],
      ['Descente lâchée', 'Moins de stimulus.', 'Freine 3 secondes.'],
    ],
    'Plus tu baisses la barre (ou avances les pieds), plus c’est difficile.',
    'Progression idéale avant les tractions complètes.'
  ),
  muscle_up_bar: makeGuide(
    ['Barre haute ultra-stable, espace libre au-dessus.', 'Faux grip ou prise solide échauffée.', 'Maîtrise préalable : 12+ tractions strictes et 15+ dips.', 'Préparation poignets/épaules obligatoire.'],
    [
      ['Suspension active', 'Légère tension hollow sous la barre.', 'Inspire · prêt', 'Prise ferme'],
      ['Tirage explosif', 'Tire la barre jusqu’aux bas des pecs / nombril.', 'Expire fort !', 'Puissance max'],
      ['Transition symétrique', 'Bascule les deux poignets ensemble au-dessus.', 'Rapide', 'Zéro chicken wing'],
      ['Poussée haute', 'Verrouille les bras en haut puis redescends en contrôle.', 'Expire haut', 'Appui solide'],
    ],
    'Puissance athlétique totale du haut du corps : dos, pecs, triceps et abdos.',
    'Douleur vive épaule/poignet : travaille séparément tractions explosives et `straight_bar_dips`.',
    'X-X-1-2', 'Tirage explosif · transition rapide · poussée · descente contrôlée.',
    'Extension complète bras tendus au-dessus de la barre.',
    [
      ['Passer un bras avant l’autre', 'Très stressant pour la coiffe.', 'Travaille avec un élastique léger pour la symétrie.'],
      ['Manque de hauteur de tirage', 'Transition impossible.', 'Entraîne des tractions poitrine/nombril.'],
      ['Sauter l’échauffement', 'Risque élevé épaule/poignet.', 'Échauffe 5 minutes minimum.'],
    ],
    'Entraîne-toi avec des séries de 1 à 3 reps fraîches et explosives.',
    'Mouvement expert : stoppe immédiatement à la moindre gêne.'
  ),
  hanging_knee_raise: makeGuide(
    ['Suspendu à la barre, prise pronation ferme.', 'Épaules légèrement engagées (pas effondrées).', 'Jambes jointes, immobiles avant de démarrer.', 'Regard droit devant.'],
    [
      ['Arrêt mort', 'Stoppe tout balancement avant la rep.', 'Inspire · stable', 'Zéro élan'],
      ['Enroulement bassin', 'Monte les genoux au-dessus des hanches.', 'Expire · enroule', 'Pubis vers sternum'],
      ['Squeeze haut', 'Tiens 1 seconde bassin enroulé.', 'Pause 1s', 'Abdos brûlants'],
      ['Descente 3s', 'Redescends sans balancer jusqu’aux jambes droites.', 'Inspire 3s', 'Contrôle total'],
    ],
    'Contraction intense du grand droit (surtout bas des abdos) et grip.',
    'Épaules douloureuses en suspension : passe sur `parallel_bar_knee_raise` ou `leg_raises`.',
    '2-1-3-0', '2s montée · 1s pause · 3s descente.',
    'Genoux montent au-dessus du niveau des hanches avec bas du dos arrondi.',
    [
      ['Balancer d’avant en arrière', 'Utilise l’inertie.', 'Marque 1s immobile en bas.'],
      ['Lever sans enrouler le bassin', 'Travaille surtout le psoas.', 'Imagine montrer tes fesses devant.'],
      ['Grip qui lâche avant les abdos', 'Limite la série.', 'Ajoute `dead_hang` pour renforcer la poigne.'],
    ],
    'L’enroulement pelvien en haut change totalement les sensations.',
    'Épaules fragiles : utilise les barres parallèles en appui.'
  ),
  hanging_leg_raise: makeGuide(
    ['Prise solide à la barre, épaules actives.', 'Jambes tendues et serrées ensemble.', 'Abdos légèrement pré-engagés.', 'Zéro balancement au départ.'],
    [
      ['Suspension droite', 'Bassin neutre, regard droit.', 'Inspire · stable', 'Jambes tendues'],
      ['Montée stricte', 'Lève les pieds tendus jusqu’à 90° (ou barre).', 'Expire · monte', 'Quadriceps actifs'],
      ['Contrôle haut', 'Pause 1 seconde sans jeter la tête en arrière.', 'Pause 1s', 'Bassin enroulé'],
      ['Descente freinée', 'Freine sur 3 secondes sans swing.', 'Inspire 3s', 'Arrêt net bas'],
    ],
    'Gainage abdominal d’acier, fléchisseurs, grip et contrôle du dos.',
    'Pincement lombaire : reviens aux `hanging_knee_raise`.',
    '2-1-3-0', '2s montée · 1s haut · 3s descente lente.',
    'Jambes tendues atteignent au moins l’horizontale (90°).',
    [
      ['Plier les genoux par fatigue', 'Diminue le levier.', 'Fais moins de reps mais strictes.'],
      ['Swing arrière', 'Triche le début.', 'Arrête les talons sous les hanches.'],
      ['Apnée', 'Fait monter la tension.', 'Expire à fond en montant.'],
    ],
    'Dès que 3×10 à 90° passent, vise les orteils à la barre (Toes-to-bar).',
    'Gaine les omoplates si tes épaules sont sensibles.'
  ),
  dead_hang: makeGuide(
    ['Barre haute solide, mains largeur d’épaules.', 'Prise pronation pouces enroulés.', 'Pieds décollés ou orteils effleurant le sol si besoin.', 'Nuque longue détendue.'],
    [
      ['Prise ferme', 'Enroule bien les doigts autour de la barre.', 'Place appuis', 'Pouces fermés'],
      ['Relâchement colonne', 'Laisse le poids du corps étirer le dos en douceur.', 'Inspire · étire', 'Zéro tension cou'],
      ['Maintien calme', 'Respire lentement dans le ventre.', 'Respire fluide', 'Poigne active'],
      ['Descente sûre', 'Repose doucement les pieds avant de lâcher.', 'Expire lent', 'Sortie propre'],
    ],
    'Étirement libérateur du dos/épaules et force de préhension (grip).',
    'Pincement aigu épaule : garde les pieds partiellement en appui au sol.',
    'ISO 20–60s', 'Maintien calme décompressif sans forcer.',
    'Suspension continue détendue jusqu’à la fin du chrono.',
    [
      ['Sauter en lâchant brusquement', 'Choc sur les lombaires étirées.', 'Repose les pieds en douceur.'],
      ['Crisper le cou', 'Bloque la détente.', 'Laisse le regard neutre.'],
      ['Oublier de respirer', 'Écourte la série.', 'Enchaîne de longues expirations.'],
    ],
    'Objectif santé mythique : accumuler 60 secondes propres de suspension.',
    'Bienfait énorme après des heures assis.'
  ),

  // === DIPS, BARRES PARALLÈLES & ANNEAUX (9) ===
  parallel_bar_dips: makeGuide(
    ['Barres parallèles stables largeur d’épaules.', 'Appui bras verrouillés, épaules abaissées.', 'Genoux pliés (chevilles croisées) ou tendus.', 'Buste presque droit (triceps) ou penché (pecs).'],
    [
      ['Verrou haut', 'Repousse les barres, nuque longue.', 'Inspire · prêt', 'Épaules basses'],
      ['Descente 3s', 'Plie les coudes vers l’arrière en contrôle.', 'Inspire 3s', 'Coudes proches'],
      ['Angle 90°', 'Stoppe dès que le coude est à 90°.', 'Pause 1s', 'Zéro rebond'],
      ['Poussée complète', 'Remonte fort jusqu’à extension douce.', 'Expire fort', 'Gainage actif'],
    ],
    'Triceps, pectoraux inférieurs et deltoïdes antérieurs très puissants.',
    'Douleur aiguë devant l’épaule ou sternum : stoppe plus haut ou reviens aux pompes.',
    '3-1-1-0', '3s descente · 1s pause 90° · 1s montée.',
    'Coudes atteignent 90° puis extension complète bras verrouillés.',
    [
      ['Descendre sous les 90°', 'Stresse fortement l’épaule.', 'Contrôle l’arrêt à l’horizontale.'],
      ['Épaules haussées', 'Perd la stabilité scapulaire.', 'Pousse activement les barres bas.'],
      ['Rebondir en bas', 'Risque tendineux.', 'Marque 1 seconde de pause.'],
    ],
    'Le roi du haut du corps au poids du corps avec les tractions.',
    'Épaules fragiles : privilégie `standard_pushup` ou `db_floor_press`.'
  ),
  chest_lean_dips: makeGuide(
    ['Barres parallèles stables.', 'Incline le buste à ~25–30° vers l’avant.', 'Genoux légèrement fléchis vers l’arrière.', 'Regard oblique vers le sol devant.'],
    [
      ['Appui incliné', 'Buste penché, abdos verrouillés.', 'Inspire · prêt', 'Angle 25–30°'],
      ['Descente pecs', 'Coudes ouverts à ~45° vers l’extérieur.', 'Inspire 3s', 'Épaules basses'],
      ['Étirement bas', 'Angle 90° aux coudes sans relâcher.', 'Pause 1s', 'Tension pecs'],
      ['Poussée ferme', 'Pousse vers le haut en gardant le buste penché.', 'Expire fort', 'Zéro redressement'],
    ],
    'Étirement profond et congestion maximale du bas des pectoraux.',
    'Douleur sternum/épaule : réduis l’inclinaison ou la profondeur.',
    '3-1-1-0', '3s descente · 1s étirement · 1s montée.',
    'Épaule au niveau du coude buste incliné maintenu.',
    [
      ['Se redresser en montant', 'Bascule sur les triceps.', 'Garde les yeux fixés 1 m devant.'],
      ['Épaules rentrées devant', 'Pincement articulaire.', 'Ouvre légèrement la poitrine.'],
      ['Rebond bas', 'Perte de contrôle.', 'Arrêt net 1 seconde.'],
    ],
    'Génial pour dessiner le bas et l’extérieur des pectoraux.',
    'Si le sternum tire, réduis l’amplitude de quelques centimètres.'
  ),
  straight_bar_dips: makeGuide(
    ['Barre droite hauteur de taille/poitrine.', 'Paumes dessus, pouces autour, largeur épaules.', 'Jambes légèrement devant (hollow).', 'Poignets bien échauffés.'],
    [
      ['Appui haut', 'Bras verrouillés au-dessus de la barre.', 'Inspire · prêt', 'Orteils devant'],
      ['Descente avant', 'Penche le torse en avant en pliant les coudes.', 'Inspire 3s', 'Coudes proches'],
      ['Contact pecs', 'Bas des pectoraux effleure la barre 1s.', 'Pause 1s', 'Contrôle total'],
      ['Poussée haute', 'Repousse fort jusqu’aux bras tendus.', 'Expire fort', 'Bassin stable'],
    ],
    'Pectoraux, triceps, deltoïdes avant et abdos (stabilisation).',
    'Douleur poignet : passe aux `parallel_bar_dips`.',
    '3-1-1-0', '3s descente · 1s contact barre · 1s montée.',
    'Bas de poitrine touche doucement la barre puis extension complète.',
    [
      ['Pieds balancés arrière', 'Cambrure lombaire.', 'Maintiens la posture hollow.'],
      ['Poignets cassés', 'Douleur rapide.', 'Garde la barre dans le talon de la paume.'],
      ['Demi-reps', 'N’aide pas pour le muscle-up.', 'Touche la barre à chaque rep.'],
    ],
    'Passage obligatoire pour débloquer un muscle-up propre.',
    'Prise neutre (`parallel_bar_dips`) si les poignets protestent.'
  ),
  parallel_bar_lsit: makeGuide(
    ['Barres parallèles ou parallettes stables.', 'Prise ferme bras strictement verrouillés.', 'Épaules abaissées loin des oreilles.', 'Jambes tendues et pointes allongées.'],
    [
      ['Appui tendu', 'Verrouille coudes et omoplates basses.', 'Place appuis', 'Bras rigides'],
      ['Mise en tension', 'Contracte abdos et quadriceps à fond.', 'Inspire · lève', 'Jambes jointes'],
      ['Forme en L', 'Jambes strictement horizontales (90°).', 'Respire fluide', 'Hanches hautes'],
      ['Respiration', 'Tiens par petites respirations puis pose doux.', 'Expire doux', 'Descente lente'],
    ],
    'Abdos d’acier, fléchisseurs de hanches, triceps et abaisseurs d’épaule.',
    'Crampes quadriceps normales au début ; douleur poignet/épaule = stop.',
    'ISO 10–30s', 'Maintien statique strict en angle droit.',
    'Cuisses et mollets parallèles au sol coudes tendus.',
    [
      ['Épaules collées aux oreilles', 'Effondre la hauteur.', 'Repousse activement les barres.'],
      ['Coudes fléchis', 'Perd la force structurelle.', 'Contracte fort les triceps.'],
      ['Genoux pliés', 'Version tuck au lieu de strict.', 'Passe par 1 jambe tendue en transition.'],
    ],
    'Progresse en ajoutant seulement 2 secondes par séance.',
    'Beaucoup plus confortable pour les poignets que le L-Sit au sol.'
  ),
  parallel_bar_knee_raise: makeGuide(
    ['En appui sur les barres parallèles bras tendus.', 'Épaules abaissées, cou dégagé.', 'Jambes jointes immobiles au départ.', 'Regard droit devant.'],
    [
      ['Appui stable', 'Corps immobile bras verrouillés.', 'Inspire · prêt', 'Zéro élan'],
      ['Montée genoux', 'Enroule le bassin pour monter les genoux haut.', 'Expire · enroule', 'Bassin actif'],
      ['Contraction', 'Serre les abdos 1 seconde genoux poitrine.', 'Pause 1s', 'Dos arrondi bas'],
      ['Descente douce', 'Freine jusqu’aux jambes verticales.', 'Inspire 2s', 'Sans swing'],
    ],
    'Abdos inférieurs, fléchisseurs, stabilité triceps/épaules.',
    'Épaules qui chauffent trop : repose les pieds 5s et repars.',
    '2-1-2-0', '2s montée · 1s haut · 2s descente.',
    'Genoux montent au-dessus des hanches sans balancer.',
    [
      ['Balancer les jambes', 'Vole l’effort abdominal.', 'Marque une pause verticale en bas.'],
      ['Tête enfoncée', 'Fatigue les trapèzes.', 'Garde les épaules loin des oreilles.'],
      ['Descente trop rapide', 'Moins de tension.', 'Contrôle sur 2 secondes.'],
    ],
    'Une fois 3×15 maîtrisées, tends une jambe puis les deux (`parallel_bar_lsit`).',
    'Excellente alternative si le grip fatigue en suspension.'
  ),
  ring_dips: makeGuide(
    ['Anneaux gymniques stables réglés hauteur de hanches.', 'Sangles écartées légèrement plus que les épaules.', 'Prérequis : 3×12 dips aux barres parallèles.', 'Épaules abaissées, fessiers serrés.'],
    [
      ['Support haut RTO', 'Bras verrouillés, anneaux collés aux flancs.', 'Inspire · stable', 'Zéro tremblement'],
      ['Descente 3s', 'Descends en contrôlant l’instabilité des sangles.', 'Inspire 3s', 'Coudes près corps'],
      ['Point bas 90°', 'Stoppe bras parallèles au sol.', 'Pause 1s', 'Anneaux serrés'],
      ['Poussée & rotation', 'Pousse jusqu’à verrouiller, paumes tournées devant.', 'Expire fort', 'RTO léger'],
    ],
    'Recrutement exceptionnel des pecs, triceps, épaules et stabilisateurs profonds.',
    'Douleur aiguë épaule/biceps : reviens aux `parallel_bar_dips` immédiatement.',
    '3-1-1-0', '3s descente · 1s pause · 1s montée stabilisée.',
    'Angle 90° aux coudes puis verrouillage complet bras tendus.',
    [
      ['Anneaux qui partent dehors', 'Perte de stabilité dangereuse.', 'Serre les sangles près des épaules.'],
      ['Brûler les étapes', 'Risque élevé de blessure tendineuse.', 'Valide d’abord le support haut immobile 30s.'],
      ['Descendre trop bas', 'Étirer la capsule antérieure.', 'Stoppe à 90°.'],
    ],
    'Le sommet absolu de la poussée aux anneaux.',
    'Respecte les épaules : monte très graduellement.'
  ),
  ring_row: makeGuide(
    ['Anneaux/TRX fixés à un ancrage sûr.', 'Saisis les poignées prise neutre.', 'Recule ou avance les pieds pour régler la difficulté.', 'Corps strictement droit talons ancrés.'],
    [
      ['Incliné tendu', 'Bras tendus, abdos et fessiers serrés.', 'Inspire · prêt', 'Planche droite'],
      ['Tirage côtes', 'Tire les anneaux sur les côtés des côtes.', 'Expire · tire', 'Omoplates basses'],
      ['Squeeze 1s', 'Pince fort le milieu du dos en haut.', 'Pause 1s', 'Poitrine sortie'],
      ['Retour 3s', 'Freine jusqu’à extension complète.', 'Inspire 3s', 'Zéro chute'],
    ],
    'Grand dorsal, rhomboïdes, biceps et gainage global.',
    'Douleur lombaire : avance les pieds d’un pas pour réduire l’inclinaison.',
    '2-1-3-0', '2s tirage · 1s squeeze · 3s retour.',
    'Poitrine dépasse la ligne des mains puis bras reviennent tendus.',
    [
      ['Bassin affaissé', 'Perd la ligne droite.', 'Garde les fessiers serrés.'],
      ['Hausser les trapèzes', 'Tension cou inutile.', 'Tire vers tes poches.'],
      ['Trop rapide', 'Perd le recrutement dorsal.', 'Contrôle 3s de retour.'],
    ],
    'La progression continue la plus simple : avance tes pieds de 5 cm chaque semaine.',
    'Parfaitement adaptable à tous les niveaux et doux pour les épaules.'
  ),
  ring_pushup: makeGuide(
    ['Anneaux réglés à 15–30 cm du sol.', 'Mains dans les anneaux en planche haute.', 'Sangles écartées sans trembler.', 'Fessiers et abdos verrouillés.'],
    [
      ['Planche haute', 'Bras verrouillés, légère protraction.', 'Inspire · stable', 'Anneaux calmes'],
      ['Descente 3s', 'Descends la poitrine entre les anneaux.', 'Inspire 3s', 'Coudes à 45°'],
      ['Amplitude max', 'Pause 1s étirement pectoral doux.', 'Pause 1s', 'Corps droit'],
      ['Squeeze haut', 'Pousse en rapprochant légèrement les mains.', 'Expire fort', 'Forte contraction'],
    ],
    'Pectoraux très recrutés, triceps, épaules et stabilisation du tronc.',
    'Tremblements incontrôlés : remonte les anneaux plus haut (incliné).',
    '3-1-1-0', '3s descente · 1s étirement · 1s poussée.',
    'Poitrine passe sous le niveau des anneaux puis bras tendus.',
    [
      ['Creuser le dos', 'Perd la stabilité.', 'Rétroverse légèrement le bassin.'],
      ['Sangles qui cisaillent les bras', 'Écarte trop ou trop peu.', 'Garde les coudes à 45°.'],
      ['Trop bas trop vite', 'Irritation épaule.', 'Contrôle la profondeur.'],
    ],
    'Rapprocher les anneaux en haut donne une contraction pectorale incomparable.',
    'Poignets souvent plus heureux que sur le sol plat grâce à la liberté de rotation.'
  ),
  ring_face_pull: makeGuide(
    ['Anneaux/TRX hauteur poitrine ou yeux.', 'Corps légèrement incliné en arrière.', 'Paumes face au sol au départ.', 'Épaules abaissées, cou long.'],
    [
      ['Bras tendus', 'Tension légère, corps aligné.', 'Inspire · prêt', 'Zéro cambrure'],
      ['Tirage tempes', 'Tire les anneaux de chaque côté du visage.', 'Expire · tire', 'Coudes hauts'],
      ['Rotation externe', 'Pouces vers l’arrière, squeeze 2s.', 'Pause 2s', 'Arrière épaules'],
      ['Retour doux', 'Reviens bras tendus sans relâcher.', 'Inspire 2s', 'Contrôle'],
    ],
    'Deltoïdes postérieurs, trapèzes moyens et coiffe des rotateurs.',
    'Trapèzes qui brûlent plus que l’arrière d’épaule : baisse les épaules loin des oreilles.',
    '2-2-2-0', '2s tirage · 2s squeeze · 2s retour.',
    'Mains atteignent la hauteur des tempes coudes à l’horizontale.',
    [
      ['Tirer trop bas vers le torse', 'Devient un rowing classique.', 'Vise vraiment le front/tempes.'],
      ['Hausser les épaules', 'Surcharge cervicale.', 'Garde la nuque dégagée.'],
      ['Laisser le corps tomber', 'Perd l’alignement.', 'Serre les fessiers.'],
    ],
    'Fais-en 2 séries en échauffement les jours de poussée.',
    'Exercice préventif majeur contre les douleurs d’épaule.'
  ),

  // === HALTÈRES (14) ===
  db_bench_press: makeGuide(
    ['Banc plat solide, pieds fermement ancrés au sol.', 'Haltères au-dessus des épaules, poignets neutres.', 'Omoplates serrées et plaquées contre le banc.', 'Légère courbure naturelle du bas du dos (fesses posées).'],
    [
      ['Position haute', 'Bras tendus au-dessus de la poitrine.', 'Inspire · prêt', 'Omoplates serrées'],
      ['Descente 3s', 'Descends les haltères à côté du sternum.', 'Inspire 3s', 'Coudes à 45°'],
      ['Point bas', 'Pause 1s étirement pectoral contrôlé.', 'Pause 1s', 'Poignets droits'],
      ['Poussée', 'Repousse droit sans cogner les haltères.', 'Expire fort', 'Fesses posées'],
    ],
    'Pectoraux complets, triceps et deltoïdes antérieurs.',
    'Pincement épaule : rapproche les coudes à 45° ou passe au `db_floor_press`.',
    '3-1-1-0', '3s descente · 1s pause basse · 1s montée.',
    'Haltères descendent à hauteur du buste puis extension complète.',
    [
      ['Coudes ouverts à 90°', 'Stress d’épaule important.', 'Forme une flèche à 45°.'],
      ['Cogner les haltères en haut', 'Perd la tension en fin de rep.', 'Stoppe à quelques cm.'],
      ['Pieds qui dansent', 'Instabilité.', 'Ancre les pieds au sol.'],
    ],
    'Les haltères corrigent naturellement les asymétries droite/gauche.',
    'Épaules sensibles : essaie une prise neutre (paumes face à face).'
  ),
  db_incline_press: makeGuide(
    ['Banc incliné autour de 30° (pas trop vertical).', 'Pieds ancrés, fesses collées au siège.', 'Omoplates serrées dans le dossier.', 'Haltères au-dessus du haut des pectoraux.'],
    [
      ['Départ haut', 'Bras tendus au-dessus des épaules.', 'Inspire · prêt', 'Banc ~30°'],
      ['Descente contrôlée', 'Descends coudes à 45° vers le haut des pecs.', 'Inspire 3s', 'Poignets neutres'],
      ['Pause 1s', 'Étirement doux en bas sans rebondir.', 'Pause 1s', 'Contrôle total'],
      ['Poussée verticale', 'Pousse droit vers le plafond.', 'Expire fort', 'Omoplates fixes'],
    ],
    'Faisceau claviculaire (haut des pectoraux), épaules et triceps.',
    'Épaules qui prennent tout : baisse l’inclinaison du banc à 20–30°.',
    '3-1-1-0', '3s descente · 1s pause · 1s montée.',
    'Haltères frôlent le haut des pectoraux puis bras tendus.',
    [
      ['Banc réglé trop haut (60°)', 'Devient un développé épaules.', 'Garde 25–35°.'],
      ['Coudes à 90°', 'Irritation épaule.', 'Garde les coudes légèrement devant.'],
      ['Poignets cassés', 'Douleur poignet.', 'Aligne poignet et avant-bras.'],
    ],
    'Super combo avec des pompes classiques ou dips.',
    'Très doux si les coudes restent à 45°.'
  ),
  db_floor_press: makeGuide(
    ['Allongé sur tapis au sol, genoux pliés pieds à plat.', 'Haltères en main, omoplates bien posées.', 'Coudes à ~45° du buste.', 'Regard droit au plafond.'],
    [
      ['Haut stable', 'Bras tendus au-dessus de la poitrine.', 'Inspire · prêt', 'Dos neutre'],
      ['Descente contrôlée', 'Freine jusqu’à frôler le sol avec les triceps.', 'Inspire 3s', 'Zéro choc coudes'],
      ['Pause sol 1s', 'Arrêt mort total sans rebond.', 'Pause 1s', 'Tension pure'],
      ['Poussée explosive', 'Pousse fort vers le plafond.', 'Expire fort', 'Poignets droits'],
    ],
    'Triceps puissants et pectoraux en toute sécurité.',
    'Douleur coude : ralentis les derniers centimètres avant le sol.',
    '3-1-1-0', '3s descente · 1s arrêt sol · 1s montée.',
    'Contact doux des bras au sol puis extension complète.',
    [
      ['Cogner les coudes au sol', 'Risque blessure.', 'Freine avant de toucher.'],
      ['Cambrer le bas du dos', 'Perte de stabilité.', 'Garde les côtes basses.'],
      ['Oublier la pause', 'Utilise le rebond.', 'Compte 1 seconde pleine.'],
    ],
    'L’amplitude réduite est géniale pour protéger tes épaules.',
    'Meilleure option haltères sans banc à la maison.'
  ),
  db_overhead_press: makeGuide(
    ['Debout pieds largeur d’épaules (ou assis dos droit).', 'Haltères hauteur d’oreilles, coudes légèrement devant (30°).', 'Abdos et fessiers serrés à fond.', 'Regard droit horizontal.'],
    [
      ['Rack épaules', 'Poignets droits, côtes basses.', 'Inspire · gaine', 'Colonne verrouillée'],
      ['Poussée verticale', 'Pousse droit vers le ciel au-dessus des épaules.', 'Expire · pousse', 'Zéro cambrure'],
      ['Extension haute', 'Biceps proches des oreilles 1s.', 'Pause 1s', 'Fessiers serrés'],
      ['Descente 3s', 'Freine le retour jusqu’aux épaules.', 'Inspire 3s', 'Contrôle strict'],
    ],
    'Deltoïdes complets, triceps et gainage vertical du tronc.',
    'Bas du dos qui tire : serre fessiers/abdos ou baisse légèrement la charge.',
    '2-1-3-0', '2s poussée · 1s haut · 3s descente.',
    'Extension complète au-dessus des épaules sans cambrer.',
    [
      ['Cambrer pour passer le poids', 'Surcharge lombaire.', 'Rentre les côtes et serre les fesses.'],
      ['Coudes ouverts à 90° strict', 'Stress épaule.', 'Avance les coudes de 30°.'],
      ['Demi-amplitude basse', 'Réduit le travail épaule.', 'Descends jusqu’aux épaules.'],
    ],
    'En unilatéral (1 bras), tu doubles le travail de gainage.',
    'Si les épaules tirent, essaie en prise neutre (paumes face à face).'
  ),
  db_lateral_raise: makeGuide(
    ['Debout, haltères légers le long des cuisses.', 'Buste à peine penché vers l’avant.', 'Coudes légèrement déverrouillés (fixés).', 'Épaules abaissées avant de monter.'],
    [
      ['Position basse', 'Tension légère à quelques cm des cuisses.', 'Inspire · prêt', 'Épaules basses'],
      ['Montée latérale', 'Monte dans le plan scapulaire (légèrement devant).', 'Expire · monte', 'Guide par coudes'],
      ['Hauteur épaule', 'Arrêt net à l’horizontale pendant 1s.', 'Pause 1s', 'Zéro trapèze'],
      ['Descente 3s', 'Freine la redescente sous tension.', 'Inspire 3s', 'Lent et propre'],
    ],
    'Brûlure ciblée sur le deltoïde latéral (largeur d’épaules).',
    'Pincement dessus d’épaule : baisse légèrement la charge et avance les mains de 20°.',
    '2-1-3-0', '2s montée · 1s pause · 3s descente.',
    'Bras montent jusqu’à l’horizontale (jamais plus haut).',
    [
      ['Trop lourd + élan du dos', 'Ne travaille pas l’épaule.', 'Baisse le poids et tiens 1s en haut.'],
      ['Monter au-dessus des épaules', 'Sur-sollicite les trapèzes.', 'Stoppe à hauteur d’épaules.'],
      ['Pouces vers le bas', 'Pincement articulaire.', 'Garde les mains neutres.'],
    ],
    'Pense à repousser les murs à gauche et à droite plutôt qu’à lever.',
    'Toujours léger et propre pour respecter la coiffe des rotateurs.'
  ),
  db_one_arm_row: makeGuide(
    ['Main et/ou genou libre calés pour un dos bien plat.', 'Haltère suspendu sous l’épaule.', 'Regard oblique vers le sol (nuque neutre).', 'Épaules strictement parallèles au sol.'],
    [
      ['Bras tendu bas', 'Épaule étirée sans vriller le torse.', 'Inspire · prêt', 'Dos plat'],
      ['Arc vers hanche', 'Tire le coude en arc vers la poche arrière.', 'Expire · tire', 'Grand dorsal'],
      ['Squeeze 1s', 'Serre l’omoplate 1 seconde en haut.', 'Pause 1s', 'Zéro rotation'],
      ['Descente 3s', 'Contrôle le retour jusqu’à extension.', 'Inspire 3s', 'Hanches fixes'],
    ],
    'Grand dorsal, rhomboïdes, biceps et obliques anti-rotation.',
    'Bas du dos fatigué : appuie mieux la main libre sur une chaise/banc.',
    '2-1-3-0', '2s tirage · 1s squeeze · 3s descente.',
    'Haltère arrive à hauteur de la hanche puis bras tendu.',
    [
      ['Tirer tout droit vers l’épaule', 'Surcharge biceps/trapèze.', 'Vise la hanche arrière.'],
      ['Tourner le torse', 'Triche avec l’élan.', 'Épaules parallèles au sol.'],
      ['Lâcher la descente', 'Perd la moitié du travail.', 'Freine 3 secondes.'],
    ],
    'Commence toujours par le côté le plus faible.',
    'Très protecteur pour le dos quand la main libre est en appui.'
  ),
  db_bent_over_row: makeGuide(
    ['Debout pieds largeur de hanches, genoux souples.', 'Hanches reculées, buste incliné à ~45° dos plat.', 'Haltères sous les épaules bras tendus.', 'Abdos fortement gainés.'],
    [
      ['Dos plat 45°', 'Poitrine sortie, regard oblique sol.', 'Inspire · gaine', 'Angle fixe'],
      ['Tirage double', 'Tire les coudes vers le bas des côtes.', 'Expire · tire', 'Omoplates serrées'],
      ['Squeeze dos', 'Arrêt 1 seconde en haut sous tension.', 'Pause 1s', 'Poitrine fière'],
      ['Retour lent', 'Redescends bras tendus sans arrondir.', 'Inspire 3s', 'Buste immobile'],
    ],
    'Épaisseur du dos complet, grand dorsal, lombaires et biceps.',
    'Douleur bas du dos : repasse sur `db_one_arm_row` avec appui.',
    '2-1-3-0', '2s tirage · 1s squeeze · 3s descente.',
    'Haltères touchent presque les côtes puis extension complète.',
    [
      ['Dos rond', 'Risque discal lombaire.', 'Pousse les fesses en arrière et sors la poitrine.'],
      ['Se relever à chaque rep', 'Devient un hausser d’épaules.', 'Maintiens le buste fixe à 45°.'],
      ['Élan rapide', 'Moins de tension dorsale.', 'Stoppe 1s en haut.'],
    ],
    'Pense à rapprocher tes deux coudes derrière ton dos.',
    'Lombaires sensibles : préfère le rowing 1 bras avec support.'
  ),
  db_bicep_curl: makeGuide(
    ['Debout, pieds largeur d’épaules, fessiers serrés.', 'Haltères paumes vers l’avant.', 'Coudes collés contre les flancs.', 'Épaules basses et immobiles.'],
    [
      ['Bras tendus', 'Poignets neutres et épaules fixes.', 'Inspire · prêt', 'Coudes collés'],
      ['Flexion stricte', 'Monte les haltères en gardant les coudes bas.', 'Expire · monte', 'Zéro élan'],
      ['Contraction 1s', 'Serre fort les biceps au sommet.', 'Pause 1s', 'Buste droit'],
      ['Descente 3s', 'Freine jusqu’à extension presque complète.', 'Inspire 3s', 'Tension pure'],
    ],
    'Contraction franche et congestion des biceps.',
    'Gêne poignet : passe en prise marteau (`db_hammer_curl`).',
    '2-1-3-0', '2s montée · 1s squeeze · 3s descente lente.',
    'Extension presque complète en bas puis flexion maximale.',
    [
      ['Balancer le dos', 'Fait travailler les lombaires.', 'Dos contre un mur pour tricher zéro.'],
      ['Avancer les coudes', 'Charge transférée à l’épaule.', 'Colle-les aux côtes.'],
      ['Lâcher la descente', 'Perd l’hypertrophie.', 'Compte 3 secondes.'],
    ],
    'Adosse-toi à un mur pour un curl biceps 100 % strict.',
    'Doux et sécuritaire quand le poids reste maîtrisé.'
  ),
  db_hammer_curl: makeGuide(
    ['Debout, haltères en prise neutre (pouces vers le haut).', 'Coudes fixes le long du corps.', 'Buste droit, abdos doux.', 'Épaules abaissées.'],
    [
      ['Prise neutre', 'Bras détendus le long des cuisses.', 'Inspire · prêt', 'Pouces avant'],
      ['Montée stricte', 'Plie les avant-bras sans avancer les coudes.', 'Expire · monte', 'Biceps + avant-bras'],
      ['Pause 1s', 'Contracte fort à hauteur d’épaule.', 'Pause 1s', 'Poignets neutres'],
      ['Descente 3s', 'Freine jusqu’en bas en contrôle.', 'Inspire 3s', 'Zéro élan'],
    ],
    'Biceps brachial, long supinateur (avant-bras) et poigne solide.',
    'Élan du dos : réduis légèrement la charge.',
    '2-1-3-0', '2s montée · 1s pause · 3s descente.',
    'Haltères montent jusqu’aux épaules puis descente complète.',
    [
      ['Élan des hanches', 'Triche le mouvement.', 'Reste parfaitement droit.'],
      ['Coudes reculent', 'Perd la tension.', 'Garde les coudes sous les épaules.'],
      ['Descente rapide', 'Moins efficace.', 'Freine 3s.'],
    ],
    'Souvent plus confortable pour les poignets et coudes que le curl classique.',
    'Variante numéro 1 en cas de poignets sensibles.'
  ),
  db_overhead_tricep: makeGuide(
    ['Debout ou assis dos droit, abdos engagés.', 'Un haltère tenu à deux mains au-dessus de la tête.', 'Coudes proches des tempes dirigés devant.', 'Côtes basses (évite de cambrer).'],
    [
      ['Bras hauts', 'Haltère verrouillé au-dessus de la nuque.', 'Inspire · prêt', 'Coudes serrés'],
      ['Flexion arrière', 'Descends lentement l’haltère derrière la tête.', 'Inspire 3s', 'Zéro cambrure'],
      ['Étirement 1s', 'Ressens l’étirement profond du triceps.', 'Pause 1s', 'Coudes fixes'],
      ['Extension', 'Tends les bras vers le plafond.', 'Expire fort', 'Verrou doux'],
    ],
    'Étirement et contraction intenses de la longue portion des triceps.',
    'Pincement coude : écarte très légèrement les coudes ou passe à `band_tricep_pushdown`.',
    '3-1-1-0', '3s descente · 1s étirement · 1s extension.',
    'Avant-bras sous l’horizontale puis extension complète.',
    [
      ['Coudes très écartés', 'Stress articulaire.', 'Rapproche-les vers les tempes.'],
      ['Cambrer le dos', 'Compense un manque de mobilité épaule.', 'Assieds-toi et serre les abdos.'],
      ['Chute rapide derrière', 'Risque nuque/coude.', 'Contrôle 3 secondes.'],
    ],
    'Garde la tête droite et laisse seulement les avant-bras bouger.',
    'Coudes sensibles : passe aux `band_tricep_pushdown`.'
  ),
  db_goblet_squat: makeGuide(
    ['Pieds largeur d’épaules, pointes ouvertes 20–30°.', 'Haltère vertical collé contre le sternum à deux mains.', 'Coudes serrés devant les côtes.', 'Regard droit horizontal.'],
    [
      ['Haltère collé', 'Respire dans le ventre et ancre les talons.', 'Inspire · prêt', 'Buste fier'],
      ['Descente 3s', 'Descends entre tes hanches talons collés.', 'Inspire 3s', 'Genoux ouverts'],
      ['Profond 1s', 'Coudes frôlent l’intérieur des genoux.', 'Pause 1s', 'Dos droit'],
      ['Poussée', 'Repousse fort et serre les fessiers en haut.', 'Expire fort', 'Extension complète'],
    ],
    'Quadriceps, fessiers et super gainage du haut du dos.',
    'Douleur genou : stoppe à la parallèle.',
    '3-1-1-0', '3s descente · 1s pause · 1s montée.',
    'Creux des hanches sous ou au niveau des genoux, talons collés.',
    [
      ['Haltère éloigné du corps', 'Fatigue lombaires/bras.', 'Colle-le au sternum.'],
      ['Genoux qui rentrent', 'Stress genoux.', 'Écarte avec les coudes en bas.'],
      ['Talons qui lèvent', 'Surcharge rotule.', 'Travaille `ankle_wall_mobility`.'],
    ],
    'Le contrepoids avant facilite une posture droite irréprochable.',
    'Meilleur squat d’apprentissage avec charge.'
  ),
  db_rdl: makeGuide(
    ['Debout pieds largeur de hanches.', 'Haltères devant les cuisses, genoux légèrement déverrouillés.', 'Épaules abaissées et serrées.', 'Colonne parfaitement neutre.'],
    [
      ['Départ gainé', 'Fixe abdos et épaules loin des oreilles.', 'Inspire · prêt', 'Genoux souples'],
      ['Charnière hanches', 'Pousse les fesses loin derrière haltères collés.', 'Inspire 3s', 'Dos plat strict'],
      ['Mi-tibia', 'Stoppe dès que l’étirement ischio est fort.', 'Pause 1s', 'Tibias verticaux'],
      ['Fessiers haut', 'Ramène les hanches et serre les fessiers.', 'Expire fort', 'Zéro cambrure'],
    ],
    'Étirement et force profonde des ischio-jambiers et fessiers.',
    'Tension aiguë bas du dos : rapproche les haltères des jambes et arrête plus haut.',
    '3-1-1-0', '3s descente hinge · 1s étirement · 1s montée.',
    'Descente jusqu’à mi-tibia dos plat puis extension complète.',
    [
      ['Dos rond', 'Risque discal lombaire.', 'Stoppe dès que le bassin arrête de reculer.'],
      ['Transformer en squat', 'Perd le ciblage ischios.', 'Garde les tibias quasi verticaux.'],
      ['Haltères éloignés devant', 'Multiplie la charge lombaire.', 'Rase cuisses et tibias.'],
    ],
    'Imagine fermer une porte derrière toi avec tes fesses.',
    'Lombaires sensibles : reste léger et très contrôlé.'
  ),
  db_bulgarian_squat: makeGuide(
    ['Chaise stable derrière toi.', 'Deux haltères tenus le long du corps.', '80 % du poids déjà sur la jambe avant.', 'Buste très légèrement incliné devant.'],
    [
      ['Appui avant', 'Stabilise le talon avant et serre les abdos.', 'Inspire · prêt', 'Équilibre net'],
      ['Descente 3s', 'Descends le genou arrière vers le sol.', 'Inspire 3s', 'Genou avant fixe'],
      ['Parallèle 1s', 'Cuisse avant parallèle sans relâcher.', 'Pause 1s', 'Fessier étiré'],
      ['Poussée jambe', 'Repousse fort sur le pied avant.', 'Expire fort', 'Chaise passive'],
    ],
    'Développement massif des quadriceps et fessiers en unilatéral.',
    'Douleur genou avant : avance le pied de quelques centimètres.',
    '3-1-1-0', '3s descente · 1s pause · 1s montée.',
    'Cuisse avant parallèle au sol puis extension quasi complète.',
    [
      ['Pousser avec la jambe arrière', 'Triche le levier.', 'Jambe arrière = support léger.'],
      ['Dos qui s’arrondit', 'Perd la posture.', 'Sors la poitrine.'],
      ['Genou valgus', 'Danger genou.', 'Aligne genou sur les orteils.'],
    ],
    'Commence par ta jambe la plus faible pour équilibrer la force.',
    'Reviens au `bulgarian_split_squat` sans poids si la posture vacille.'
  ),
  db_farmers_walk: makeGuide(
    ['Haltères lourds posés de chaque côté.', 'Ramasse-les dos plat comme un soulevé de terre.', 'Épaules abaissées, poitrine fière.', 'Couloir dégagé sans obstacles.'],
    [
      ['Ramassage sûr', 'Hanches basses, dos plat, saisie ferme.', 'Place appuis', 'Prise symétrique'],
      ['Posture royale', 'Épaules basses, regarde droit devant.', 'Inspire · gaine', 'Abdos béton'],
      ['Marche contrôlée', 'Petits pas fluides sans balancer.', 'Respire fluide', 'Zéro inclinaison'],
      ['Pose propre', 'Freine et repose dos droit en pliant les genoux.', 'Expire doux', 'Pose contrôlée'],
    ],
    'Grip d’acier, trapèzes, gainage latéral et stabilité de hanche.',
    'Épaules qui s’affaissent : baisse la charge.',
    'ISO marche 25–45s', 'Marche continue à rythme vif et contrôlé.',
    'Haltères maintenus stables tout au long de la durée cible.',
    [
      ['Pencher d’un côté', 'Triche le gainage.', 'Reste droit comme un fil à plomb.'],
      ['Poser dos rond', 'Risque lombaire bête.', 'Fléchis toujours les genoux.'],
      ['Grands pas lents', 'Moins de tension stabilisatrice.', 'Petits pas rapides propres.'],
    ],
    'Exercice simple mais redoutable pour tout le corps.',
    'Très sûr quand le ramassage et la pose sont propres.'
  ),

  // === ÉLASTIQUES (6) ===
  band_assisted_pullup: makeGuide(
    ['Élastique bouclé solidement sur la barre.', 'Un pied (ou genou) glissé dans la boucle.', 'Prise pronation largeur d’épaules.', 'Vérifie que l’élastique ne peut pas glisser.'],
    [
      ['Suspension aidée', 'Élastique tendu, épaules abaissées.', 'Inspire · prêt', 'Zéro élan'],
      ['Tirage droit', 'Tire les coudes vers les hanches.', 'Expire · tire', 'Poitrine fière'],
      ['Menton haut', 'Passe le menton au-dessus 1 seconde.', 'Pause 1s', 'Dos engagé'],
      ['Descente 3s', 'Contrôle la fin de descente contre le rappel.', 'Inspire 3s', 'Extension'],
    ],
    'Apprentissage parfait de la trajectoire de traction complète.',
    'Élastique trop fort qui catapulte : réduis d’une épaisseur.',
    '1-1-3-0', '1s montée · 1s haut · 3s descente lente.',
    'Menton au-dessus de la barre puis bras tendus contrôlés.',
    [
      ['Se laisser éjecter en bas', 'Supprime le travail.', 'Freine jusqu’à extension.'],
      ['Rester avec un élastique trop épais', 'Ralentit la progression.', 'Passe au plus fin dès 3×10.'],
      ['Pied qui décroche', 'Dangereux.', 'Croise l’autre pied par-dessus.'],
    ],
    'Associe-le à 2 séries de `negative_pullup` pour progresser deux fois plus vite.',
    'Idéal pour débuter en douceur sans traumatiser les coudes.'
  ),
  band_face_pull: makeGuide(
    ['Élastique fixé à hauteur d’yeux.', 'Mains en pronation, bras tendus devant.', 'Un pied légèrement en arrière pour stabilité.', 'Abdos doux et épaules basses.'],
    [
      ['Tension initiale', 'Léger étirement bras tendus.', 'Inspire · prêt', 'Zéro cambrure'],
      ['Tirage tempes', 'Tire les mains vers chaque côté du visage.', 'Expire · tire', 'Coudes hauts'],
      ['Squeeze 2s', 'Pouces vers l’arrière, omoplates pincées.', 'Pause 2s', 'Arrière épaules'],
      ['Retour freiné', 'Contrôle la détente de l’élastique.', 'Inspire 2s', 'Tension continue'],
    ],
    'Deltoïdes postérieurs, rotateurs externes et milieu du dos.',
    'Bas du dos qui cambre : serre les abdos et avance un pied.',
    '2-2-2-0', '2s tirage · 2s squeeze · 2s retour.',
    'Mains atteignent les tempes coudes à l’horizontale.',
    [
      ['Tirer vers la poitrine basse', 'Manque l’arrière d’épaule.', 'Vise vraiment le front.'],
      ['Cambrer les lombaires', 'Triche l’extension.', 'Garde les côtes basses.'],
      ['Aller trop vite', 'Claque l’élastique.', 'Tiens 2s serrées.'],
    ],
    'Le meilleur exercice posture à faire 3× par semaine.',
    'Ultra-protecteur pour les épaules (surtout si natation ou bureau).'
  ),
  band_seated_row: makeGuide(
    ['Assis jambes tendues (ou légèrement fléchies).', 'Élastique passé autour de la plante des pieds.', 'Colonne longue, poitrine sortie.', 'Épaules abaissées loin des oreilles.'],
    [
      ['Dos droit', 'Tension initiale légère dans l’élastique.', 'Inspire · prêt', 'Colonne neutre'],
      ['Tirage coudes', 'Tire les coudes loin derrière le long des flancs.', 'Expire · tire', 'Grand dorsal'],
      ['Squeeze 1s', 'Pince fort les omoplates en haut.', 'Pause 1s', 'Poitrine haute'],
      ['Retour lent', 'Reviens sans arrondir le bas du dos.', 'Inspire 2s', 'Contrôle'],
    ],
    'Milieu du dos, grand dorsal et biceps.',
    'Tension lombaire : plie légèrement les genoux.',
    '2-1-2-0', '2s tirage · 1s squeeze · 2s retour.',
    'Coudes dépassent nettement la ligne du dos.',
    [
      ['Dos rond', 'Charge sur les disques.', 'Redresse le sternum.'],
      ['Tirer trop haut vers le cou', 'Surcharge trapèzes.', 'Vise le bas des côtes.'],
      ['Élastique relâché', 'Temps mort inutile.', 'Garde la tension en bas.'],
    ],
    'Fais un tour d’élastique supplémentaire autour des pieds pour plus de force.',
    'Doux et parfait pour un volume propre à la maison.'
  ),
  band_pushup: makeGuide(
    ['Élastique passé derrière le milieu du dos (omoplates).', 'Extrémités bloquées fermement sous les paumes.', 'Planche haute gainée, coudes prêts à 45°.', 'Vérifie la symétrie de tension.'],
    [
      ['Tension haute', 'Bras tendus contre le rappel maximal.', 'Inspire · prêt', 'Dos gainé'],
      ['Descente 3s', 'Contrôle le retour vers le sol.', 'Inspire 3s', 'Coudes à 45°'],
      ['Point bas', 'Poitrine frôle le sol pendant 1s.', 'Pause 1s', 'Nuque alignée'],
      ['Poussée forte', 'Explose vers le haut contre la résistance.', 'Expire fort', 'Verrou haut'],
    ],
    'Congestion massive des pectoraux et triceps en haut de rep.',
    'Élastique glissant vers la nuque : abaisse-le sur les omoplates.',
    '3-1-1-0', '3s descente · 1s bas · 1s poussée résistée.',
    'Poitrine rase le sol puis extension complète contre tension.',
    [
      ['Élastique sur le cou', 'Inconfortable et dangereux.', 'Place-le sous les aisselles/omoplates.'],
      ['Hanches creusées', 'Charge lombaire.', 'Rétroverse légèrement le bassin.'],
      ['Coudes en T (90°)', 'Pincement épaule.', 'Garde l’angle flèche 45°.'],
    ],
    'Résistance progressive : parfait quand les pompes classiques deviennent trop faciles.',
    'Si les poignets tirent, passe l’élastique autour des pouces sur support.'
  ),
  band_tricep_pushdown: makeGuide(
    ['Élastique fixé en hauteur (porte/barre).', 'Coudes soudés contre les flancs.', 'Buste droit, abdos doux.', 'Prise ferme largeur d’épaules.'],
    [
      ['Coudes 90°', 'Avant-bras fléchis sous légère tension.', 'Inspire · prêt', 'Coudes fixes'],
      ['Poussée bas', 'Tends les avant-bras vers le sol.', 'Expire · pousse', 'Zéro mouvement épaule'],
      ['Verrou triceps', 'Contracte fort les triceps 1s en bas.', 'Pause 1s', 'Extension pleine'],
      ['Retour 2s', 'Remonte en freinant jusqu’à 90°.', 'Inspire 2s', 'Contrôle'],
    ],
    'Brûlure isolée nette des triceps sans stress articulaire.',
    'Douleur coude : baisse la résistance et ralentis.',
    '2-1-2-0', '2s poussée · 1s squeeze · 2s retour.',
    'Extension complète des coudes puis retour à 90°.',
    [
      ['Avancer les coudes', 'Perd l’isolation.', 'Colle-les aux côtes.'],
      ['Se pencher sur l’élastique', 'Triche avec le poids du corps.', 'Reste droit immobile.'],
      ['Relâcher vite', 'Perd la tension.', 'Freine 2 secondes.'],
    ],
    'Tourne légèrement les poignets vers l’extérieur en bas pour finir la contraction.',
    'Super alternative aux dips quand les épaules fatiguent.'
  ),
  band_pallof_press: makeGuide(
    ['Élastique ancré à hauteur de sternum.', 'Debout de profil face à l’ancrage.', 'Pieds largeur d’épaules, genoux déverrouillés.', 'Décale-toi jusqu’à sentir une vraie tension latérale.'],
    [
      ['Mains sternum', 'Épaules et hanches strictement carrées.', 'Inspire · prêt', 'Zéro rotation'],
      ['Extension avant', 'Tends les bras tout droit devant la poitrine.', 'Expire · tends', 'Anti-rotation'],
      ['Résiste 2s', 'Tiens parfaitement droit contre le tirage latéral.', 'Maintiens 2s', 'Obliques béton'],
      ['Retour poitrine', 'Ramène contrôlé puis change de côté.', 'Inspire 2s', 'Même reps G/D'],
    ],
    'Obliques profonds, transverse et stabilité anti-rotation du dos.',
    'Buste qui pivote : fais un petit pas vers le point d’ancrage.',
    '2-2-2-0', '2s poussée · 2s résistance · 2s retour.',
    'Bras complètement tendus devant le sternum sans rotation.',
    [
      ['Laisser tourner les épaules', 'Annule l’exercice.', 'Verrouille hanches et sternum devant.'],
      ['Cambrer les lombaires', 'Perd l’engagement abdos.', 'Rentre les côtes.'],
      ['Ancrage trop mou', 'Pas de stimulus.', 'Éloigne-toi d’un pas.'],
    ],
    'Bouclier exceptionnel pour tous les sports de rotation (basket, foot, arts martiaux).',
    'Totalement sûr pour le bas du dos et les poignets.'
  ),

  // === KETTLEBELL & BARRE (6) ===
  kb_swing: makeGuide(
    ['Pieds plus larges que les épaules, orteils légèrement ouverts.', 'Kettlebell posée devant toi, dos plat.', 'Saisis à deux mains, épaules basses.', 'Regard oblique devant (nuque neutre).'],
    [
      ['Charge hanches', 'Pousse les hanches loin derrière en charnière.', 'Inspire · hinge', 'Dos plat strict'],
      ['Claquement hanches', 'Projette violemment le bassin vers l’avant.', 'Expire fort !', 'Fessiers serrés'],
      ['Flotte poitrine', 'Bras tendus souples (zéro tirage d’épaule).', 'Suspension', 'Ligne droite haut'],
      ['Retour contrôlé', 'Attends le retour près des hanches avant de plier.', 'Inspire · recule', 'Cadence fluide'],
    ],
    'Explosivité des fessiers, ischio-jambiers et cardio métabolique intense.',
    'Douleur bas du dos : arrête de te pencher si tôt et verrouille plus fort les fessiers.',
    'Hinge explosif', 'Charnière rapide · extension explosive · flottement.',
    'Extension complète hanches/genoux et kettlebell hauteur de poitrine.',
    [
      ['Transformer en squat', 'Perd le travail explosif de hanches.', 'Recule les fesses au lieu de baisser.'],
      ['Lever la boule avec les bras', 'Fatigue les épaules.', 'Laisse les hanches propulser.'],
      ['Dos rond en bas', 'Risque lombaire.', 'Poitrine fière et épaules engagées.'],
    ],
    'Une seule série propre de 15–20 swings réveille tout le corps.',
    'Lombaires sensibles : maîtrise d’abord `glute_bridge` et `db_rdl`.'
  ),
  kb_goblet_squat: makeGuide(
    ['Kettlebell tenue par les cornes contre le sternum.', 'Pieds largeur d’épaules ouverts à 20–30°.', 'Coudes serrés devant les côtes.', 'Abdos engagés avant de descendre.'],
    [
      ['Rack poitrine', 'Colonne longue et pieds bien à plat.', 'Inspire · prêt', 'Talons ancrés'],
      ['Descente 3s', 'Descends profond entre tes hanches.', 'Inspire 3s', 'Genoux ouverts'],
      ['Pause profonde', 'Coudes frôlent l’intérieur des genoux 1s.', 'Pause 1s', 'Dos droit'],
      ['Poussée ferme', 'Repousse fort talons collés.', 'Expire fort', 'Fessiers haut'],
    ],
    'Quadriceps, fessiers, gainage du tronc et posture droite.',
    'Gêne genoux : arrête à la parallèle.',
    '3-1-1-0', '3s descente · 1s pause · 1s montée.',
    'Creux des hanches aligné ou sous les genoux, talons collés.',
    [
      ['Laisser la boule glisser devant', 'Fatigue les bras et le dos.', 'Colle-la au sternum.'],
      ['Genoux valgus', 'Stress ligamentaire.', 'Ouvre avec les coudes.'],
      ['Talons levés', 'Surcharge rotule.', 'Travaille la mobilité cheville.'],
    ],
    'Excellente école du squat profond avant la barre.',
    'Plus confortable et sûr pour le dos que le squat arrière.'
  ),
  kb_clean_press: makeGuide(
    ['Kettlebell devant entre les pieds.', 'Poignée saisie fermement, pouce vers toi.', 'Dos plat, épaules basses.', 'Espace libre au-dessus de la tête.'],
    [
      ['Hinge prêt', 'Charge les hanches dos parfaitement droit.', 'Inspire · prêt', 'Colonne neutre'],
      ['Rack propre', 'Amène la boule contre la poitrine en glissant la main.', 'Expire · clean', 'Zéro choc poignet'],
      ['Press vertical', 'Presse droit au-dessus de l’épaule sans cambrer.', 'Expire · presse', 'Biceps près oreille'],
      ['Retour rack', 'Redescends en contrôle avant de repartir.', 'Inspire · pose', 'Abdos gainés'],
    ],
    'Mouvement complet : épaules, fessiers, triceps, abdos et cardio.',
    'Choc sur l’avant-bras : garde le coude très près des côtes pendant le clean.',
    'Dynamique + strict', 'Clean fluide · pause rack · press strict contrôlé.',
    'Bras verrouillé verticalement au-dessus de l’épaule en haut.',
    [
      ['Boule qui claque l’avant-bras', 'Douleur rapide.', 'Insère la main autour de la boule tôt.'],
      ['Cambrer sous la poussée', 'Surcharge lombaire.', 'Serre fessiers et côtes basses.'],
      ['Poignet cassé en rack', 'Gêne articulaire.', 'Garde le poignet droit aligné.'],
    ],
    'Alterne bras droit et gauche à chaque série pour une symétrie totale.',
    'Épaules sensibles : reste sur `db_overhead_press` plus léger.'
  ),
  bb_back_squat: makeGuide(
    ['Barre posée sur le haut des trapèzes (jamais sur les cervicales).', 'Pieds largeur d’épaules ouverts à 15–30°.', 'Grosse inspiration abdominale avant chaque rep.', 'Sécurités du rack bien réglées si possible.'],
    [
      ['Rack & bracing', 'Omoplates serrées, abdos béton.', 'Inspire · bloque', 'Barre stable'],
      ['Descente 3s', 'Recule les hanches et contrôle les genoux.', 'Inspire 3s', 'Talons collés'],
      ['Parallèle', 'Hanches alignées ou sous les genoux.', 'Pause 1s', 'Dos neutre'],
      ['Poussée forte', 'Repousse tout le pied vers le haut.', 'Expire haut', 'Extension pleine'],
    ],
    'Puissance maximale des quadriceps, fessiers et gainage global.',
    'Barre qui fait mal à la nuque : descends-la de 2 cm sur le coussin des trapèzes.',
    '3-1-1-0', '3s descente · 1s pause basse · 1s montée.',
    'Cuisses parallèles au sol puis extension complète debout.',
    [
      ['Barre sur la cervicale C7', 'Douleur et mauvaise posture.', 'Repose-la sur les trapèzes.'],
      ['Genoux qui rentrent', 'Risque élevé sous charge.', 'Pousse activement vers l’extérieur.'],
      ['Bas du dos arrondi', 'Pression discale.', 'Stoppe avant le butt-wink.'],
    ],
    'Priorité absolue à la technique propre avant d’ajouter du poids.',
    'Lombaires ou genoux sensibles : préfère `db_goblet_squat`.'
  ),
  bb_deadlift: makeGuide(
    ['Barre centrée au-dessus du milieu du pied.', 'Tibias tout près de la barre, pieds largeur de hanches.', 'Mains juste dehors des tibias.', 'Mise en tension complète (bras tendus) avant de lever.'],
    [
      ['Départ sol', 'Poitrine sortie, dos parfaitement plat.', 'Inspire · tends', 'Barre collée'],
      ['Pousse jambes', 'Pousse le sol en rasant les tibias.', 'Tension forte', 'Zéro dos rond'],
      ['Verrouillage', 'Debout droit fessiers serrés (pas d’hyperextension).', 'Expire haut', 'Colonne neutre'],
      ['Descente plat', 'Recule les hanches puis plie les genoux.', 'Inspire 3s', 'Pose propre'],
    ],
    'Force absolue de toute la chaîne postérieure : ischios, fessiers, dos et grip.',
    'Dos qui s’arrondit : baisse la charge immédiatement.',
    '1-1-3-0', '1s tirage · 1s verrou · 3s descente contrôlée.',
    'Alignement complet debout puis pose contrôlée au sol.',
    [
      ['Dos rond dès le décollage', 'Risque lombaire majeur.', 'Sors la poitrine et abaisse les hanches.'],
      ['Barre éloignée des jambes', 'Multiplie le levier sur le dos.', 'Rase tibias et cuisses.'],
      ['Se jeter en arrière en haut', 'Hyperextension inutile.', 'Stoppe droit fessiers serrés.'],
    ],
    'Écoute le petit « clic » de la barre tendue avant d’initier chaque répétition.',
    'Lombaires fragiles : remplace par `db_rdl` léger.'
  ),
  bb_bench_press: makeGuide(
    ['Banc plat solide, yeux sous la barre au départ.', 'Omoplates serrées et ancrées dans le banc.', 'Pieds bien plantés au sol, fesses posées.', 'Prise symétrique un peu plus large que les épaules.'],
    [
      ['Départ haut', 'Barre verrouillée au-dessus des épaules.', 'Inspire · prêt', 'Poignets droits'],
      ['Descente 3s', 'Contrôle vers le bas des pectoraux coudes 45–60°.', 'Inspire 3s', 'Zéro rebond'],
      ['Sternum 1s', 'Effleure la poitrine avec arrêt doux.', 'Pause 1s', 'Fesses posées'],
      ['Poussée ferme', 'Pousse vers le haut/légèrement arrière.', 'Expire fort', 'Extension complète'],
    ],
    'Force maximale des pectoraux, triceps et deltoïdes antérieurs.',
    'Pincement épaule : rapproche légèrement la prise et baisse les coudes.',
    '3-1-1-0', '3s descente · 1s pause · 1s poussée.',
    'Barre effleure le bas du sternum puis extension complète.',
    [
      ['Rebondir sur la poitrine', 'Dangereux et triché.', 'Marque une pause douce.'],
      ['Fesses qui décollent', 'Triche le levier.', 'Garde le bassin sur le banc.'],
      ['Coudes trop écartés (90°)', 'Irritation épaule.', 'Garde un angle 45–60°.'],
    ],
    'Entraîne-toi toujours avec sécurités ou pareur pour les séries lourdes.',
    'En solo à la maison, `db_bench_press` ou `db_floor_press` sont souvent plus sûrs.'
  ),
};
