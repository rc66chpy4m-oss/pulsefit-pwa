import React, { useState } from 'react';
import { Camera, Home, Plus, ShieldCheck, Trash2, VolumeX } from 'lucide-react';
import { EXERCISES } from '../data/exercises';
import {
  BenchmarkEntry,
  CardioLevel,
  DAY_LABELS,
  DAY_ORDER,
  DayOfWeek,
  EquipmentItem,
  ExperienceLevel,
  FocusArea,
  JointZone,
  MainGoal,
  MobilityResult,
  PushupVariant,
  SkillGoal,
  SportImpact,
  TrainingPreferences,
  UserProfile,
} from '../types';
import { Button, IconButton } from '../ui/Button';
import { Chip, Choice, NumberField, SwitchRow } from '../ui/Controls';
import { Card } from '../ui/Layout';

export interface StepProps {
  profile: UserProfile;
  setProfile: React.Dispatch<React.SetStateAction<UserProfile>>;
  benchmark: BenchmarkEntry;
  setBenchmark: React.Dispatch<React.SetStateAction<BenchmarkEntry>>;
}

const Question: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <fieldset>
    <legend className="mb-2.5 text-title3 text-ink">{title}</legend>
    {children}
  </fieldset>
);

const SubQuestion: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <fieldset>
    <legend className="mb-2 text-sub font-medium text-ink-2">{title}</legend>
    {children}
  </fieldset>
);

type Option<T> = readonly [T, string];

/** Single choice laid out as tiles or as full-width rows. */
function Choices<T extends string | number>({
  options,
  value,
  onSelect,
  columns,
  tone,
}: {
  options: ReadonlyArray<Option<T>>;
  value: T;
  onSelect: (value: T) => void;
  /** Omit for rows */
  columns?: 2 | 3 | 4;
  tone?: (value: T) => 'accent' | 'ok' | 'warn' | 'danger';
}): React.ReactElement {
  const grid = columns === 4 ? 'grid-cols-4' : columns === 3 ? 'grid-cols-3' : columns === 2 ? 'grid-cols-2' : 'grid-cols-1';
  return (
    <div className={`grid gap-2 ${grid}`}>
      {options.map(([id, label]) => (
        <Choice key={id} row={!columns} selected={value === id} tone={tone?.(id)} onClick={() => onSelect(id)}>
          {label}
        </Choice>
      ))}
    </div>
  );
}

/* ---------- Step 1 ---------- */

const ACTIVITY: ReadonlyArray<Option<UserProfile['dailyActivity']>> = [
  ['sedentary', 'Très assis (bureau / cours)'],
  ['moderate', 'Modéré (marche / vélo)'],
  ['very_active', 'Très actif (debout toute la journée)'],
];
const SITTING: ReadonlyArray<Option<UserProfile['sittingHoursPerDay']>> = [
  ['under_4h', '< 4 h'],
  ['4_7h', '4 – 7 h'],
  ['over_7h', '> 7 h'],
];

export const IdentityStep: React.FC<StepProps> = ({ profile, setProfile }) => (
  <>
    <div>
      <label htmlFor="pf-name" className="mb-2 block text-title3 text-ink">
        Prénom ou pseudo
      </label>
      <input
        id="pf-name"
        type="text"
        autoComplete="given-name"
        value={profile.name}
        onChange={(event) => setProfile({ ...profile, name: event.target.value })}
        placeholder="Ex : Alex"
        className="field"
      />
    </div>
    <div className="grid grid-cols-3 gap-2.5">
      <NumberField label="Âge" min={12} max={99} value={profile.age} onCommit={(age) => setProfile({ ...profile, age })} />
      <NumberField
        label="Poids (kg)"
        min={30}
        max={220}
        step={0.5}
        value={profile.weightKg}
        onCommit={(weightKg) => setProfile({ ...profile, weightKg })}
      />
      <NumberField
        label="Taille (cm)"
        min={120}
        max={230}
        value={profile.heightCm}
        onCommit={(heightCm) => setProfile({ ...profile, heightCm })}
      />
    </div>
    <Question title="Activité quotidienne hors sport">
      <Choices
        options={ACTIVITY}
        value={profile.dailyActivity}
        onSelect={(dailyActivity) => setProfile({ ...profile, dailyActivity })}
      />
    </Question>
    <Question title="Temps moyen assis par jour">
      <Choices
        columns={3}
        options={SITTING}
        value={profile.sittingHoursPerDay}
        onSelect={(sittingHoursPerDay) => setProfile({ ...profile, sittingHoursPerDay })}
      />
    </Question>
  </>
);

/* ---------- Step 2 ---------- */

const EXPERIENCE: ReadonlyArray<Option<ExperienceLevel>> = [
  ['never', 'Jamais pratiqué'],
  ['beginner', 'Débutant (< 6 mois)'],
  ['intermediate', 'Intermédiaire (6m–2a)'],
  ['advanced', 'Confirmé (> 2 ans)'],
];
const GOALS: ReadonlyArray<Option<MainGoal>> = [
  ['muscle', 'Prise de muscle (Hypertrophie)'],
  ['strength', 'Force pure'],
  ['endurance', 'Endurance musculaire'],
  ['fat_loss', 'Perte de gras / Cardio-tonicité'],
  ['explosive', 'Explosivité / Athlétique'],
  ['fitness', 'Remise en forme'],
];
const SKILLS: ReadonlyArray<Option<SkillGoal>> = [
  ['none', 'Aucun'],
  ['100_pushups', '100 pompes cumulées'],
  ['archer_pushup', 'Pompes archer'],
  ['10_pullups', '10 tractions strictes'],
  ['pistol_squat', 'Pistol squat'],
  ['l_sit', 'L-Sit'],
];
const FOCUS: ReadonlyArray<Option<FocusArea>> = [
  ['upper_body', 'Haut du corps'],
  ['posture', 'Dos & Posture'],
  ['core', 'Abdos & Gainage'],
  ['legs', 'Jambes & Fessiers'],
  ['full_body', 'Full Body équilibré'],
];

export const GoalsStep: React.FC<StepProps> = ({ profile, setProfile }) => {
  const toggleFocus = (area: FocusArea) =>
    setProfile((prev) => {
      const exists = prev.focusAreas.includes(area);
      if (area === 'full_body') {
        return { ...prev, focusAreas: exists ? [] : ['full_body'] };
      }
      const next = exists
        ? prev.focusAreas.filter((f) => f !== area)
        : [...prev.focusAreas.filter((f) => f !== 'full_body'), area];
      return { ...prev, focusAreas: next.length > 0 ? next : ['full_body'] };
    });

  return (
    <>
      <Question title="Expérience en renforcement">
        <Choices
          columns={2}
          options={EXPERIENCE}
          value={profile.experienceLevel}
          onSelect={(experienceLevel) => setProfile({ ...profile, experienceLevel })}
        />
      </Question>
      <Question title="Objectif principal">
        <Choices options={GOALS} value={profile.goal} onSelect={(goal) => setProfile({ ...profile, goal })} />
      </Question>
      <Question title="Figure / Défi optionnel">
        <Choices
          columns={2}
          options={SKILLS}
          value={profile.skillGoal}
          onSelect={(skillGoal) => setProfile({ ...profile, skillGoal })}
        />
      </Question>
      <Question title="Zones prioritaires (choix multiple)">
        <div className="flex flex-wrap gap-2">
          {FOCUS.map(([id, label]) => (
            <Chip key={id} selected={profile.focusAreas.includes(id)} onClick={() => toggleFocus(id)}>
              {label}
            </Chip>
          ))}
        </div>
      </Question>
    </>
  );
};

/* ---------- Step 3 ---------- */

const PUSHUPS: ReadonlyArray<Option<PushupVariant>> = [
  ['wall', 'Murales'],
  ['incline', 'Inclinées'],
  ['knee', 'Genoux'],
  ['standard', 'Classiques'],
  ['diamond_decline', 'Diamant/Déclinées'],
  ['unknown', 'Je ne sais pas'],
];
const CARDIO: ReadonlyArray<Option<CardioLevel>> = [
  ['easy', 'Facile'],
  ['moderate', 'Gérable'],
  ['hard', 'Très dur'],
];

export const BenchmarkStep: React.FC<StepProps> = ({ profile, benchmark, setBenchmark }) => {
  const [customName, setCustomName] = useState('');
  const [customMax, setCustomMax] = useState(10);
  const noBar = benchmark.pullupsMax === null;

  const addCustom = () => {
    const exerciseName = customName.trim();
    if (!exerciseName || benchmark.customExercises.length >= 3) return;
    setBenchmark((prev) => ({
      ...prev,
      customExercises: [...prev.customExercises, { exerciseName, maxReps: Math.max(1, customMax) }],
    }));
    setCustomName('');
    setCustomMax(10);
  };

  return (
    <>
      <Card>
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="text-title3 text-ink">Pompes max d’affilée</h2>
          <NumberField
            ariaLabel="Pompes max d’affilée"
            min={0}
            max={200}
            value={benchmark.pushupsMax}
            onCommit={(pushupsMax) => setBenchmark({ ...benchmark, pushupsMax })}
            className="w-24"
          />
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Type de pompes">
          {PUSHUPS.map(([id, label]) => (
            <Chip
              key={id}
              selected={benchmark.pushupsVariant === id}
              onClick={() => setBenchmark({ ...benchmark, pushupsVariant: id })}
            >
              {label}
            </Chip>
          ))}
        </div>
      </Card>

      <div className="grid grid-cols-2 gap-3">
        <NumberField
          label="Squats max d’affilée"
          min={0}
          max={300}
          value={benchmark.squatsMax}
          onCommit={(squatsMax) => setBenchmark({ ...benchmark, squatsMax })}
        />
        <NumberField
          label="Planche max (sec)"
          min={0}
          max={600}
          value={benchmark.plankMaxSec}
          onCommit={(plankMaxSec) => setBenchmark({ ...benchmark, plankMaxSec })}
        />
      </div>

      <Card>
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-title3 text-ink">Tractions / Chin-ups max</h2>
          <Chip selected={noBar} onClick={() => setBenchmark({ ...benchmark, pullupsMax: noBar ? 0 : null })}>
            Pas de barre
          </Chip>
        </div>
        {benchmark.pullupsMax !== null && (
          <NumberField
            ariaLabel="Tractions max"
            min={0}
            max={60}
            value={benchmark.pullupsMax}
            onCommit={(pullupsMax) => setBenchmark({ ...benchmark, pullupsMax })}
            className="mt-3"
          />
        )}
      </Card>

      <Question title="Après 45s de montées de genoux / jumping jacks, tu te sens :">
        <Choices
          columns={3}
          options={CARDIO}
          value={benchmark.cardioLevel ?? profile.cardioLevel}
          onSelect={(cardioLevel) => setBenchmark({ ...benchmark, cardioLevel })}
        />
      </Question>

      <Card
        title="Exercice(s) libre(s) au choix"
        trailing={<span className="tnum text-sub text-ink-2">{benchmark.customExercises.length}/3</span>}
      >
        {benchmark.customExercises.length > 0 && (
          <ul className="divide-hairline mb-3">
            {benchmark.customExercises.map((custom, index) => (
              <li key={`${custom.exerciseName}-${index}`} className="flex min-h-[48px] items-center justify-between gap-2">
                <span className="tnum min-w-0 truncate text-body text-ink">
                  {custom.exerciseName} — <strong className="font-semibold">{custom.maxReps} reps</strong>
                </span>
                <IconButton
                  icon={Trash2}
                  bare
                  label={`Supprimer ${custom.exerciseName}`}
                  onClick={() =>
                    setBenchmark({
                      ...benchmark,
                      customExercises: benchmark.customExercises.filter((_, i) => i !== index),
                    })
                  }
                />
              </li>
            ))}
          </ul>
        )}
        {benchmark.customExercises.length < 3 && (
          <div className="flex gap-2">
            <input
              list="pf-ex-suggestions"
              type="text"
              aria-label="Nom de l’exercice"
              value={customName}
              onChange={(event) => setCustomName(event.target.value)}
              placeholder="Ex : Dips chaise"
              className="field min-w-0 flex-1"
            />
            <datalist id="pf-ex-suggestions">
              {EXERCISES.filter((e) => e.category !== 'mobility').map((e) => (
                <option key={e.id} value={e.name} />
              ))}
            </datalist>
            <NumberField
              ariaLabel="Répétitions max"
              min={1}
              max={200}
              value={customMax}
              onCommit={setCustomMax}
              className="w-16 shrink-0"
            />
            <Button variant="tinted" aria-label="Ajouter l’exercice" className="w-12 shrink-0 !px-0" icon={Plus} onClick={addCustom} />
          </div>
        )}
      </Card>
    </>
  );
};

/* ---------- Step 4 ---------- */

const JOINTS: ReadonlyArray<Option<JointZone>> = [
  ['wrists', 'Poignets'],
  ['elbows', 'Coudes'],
  ['shoulders', 'Épaules'],
  ['lower_back', 'Bas du dos / Lombaires'],
  ['knees', 'Genoux'],
  ['ankles', 'Chevilles'],
];
const MOBILITY_TESTS = [
  {
    key: 'hamstrings',
    title: 'Chaîne postérieure',
    desc: 'Jambes tendues, peux-tu toucher tes orteils (ou chevilles) sans plier les genoux ?',
  },
  {
    key: 'squatDepth',
    title: 'Chevilles & Hanches',
    desc: 'Peux-tu descendre en squat profond en gardant les talons bien collés au sol ?',
  },
  {
    key: 'overheadShoulders',
    title: 'Épaules & Dos',
    desc: 'Dos collé au mur, peux-tu lever les bras tout droit au-dessus de la tête sans cambrer ?',
  },
] as const;
const MOBILITY_ANSWERS: ReadonlyArray<Option<MobilityResult>> = [
  ['good', 'Oui'],
  ['medium', 'Moyen'],
  ['poor', 'Non'],
];

export const MobilityStep: React.FC<StepProps> = ({ profile, setProfile }) => {
  const toggleJoint = (joint: JointZone) =>
    setProfile((prev) => ({
      ...prev,
      sensitiveJoints: prev.sensitiveJoints.includes(joint)
        ? prev.sensitiveJoints.filter((j) => j !== joint)
        : [...prev.sensitiveJoints, joint],
    }));

  return (
    <>
      <Question title="Zones sensibles ou douleurs à protéger">
        <div className="flex flex-wrap gap-2">
          <Chip
            selected={profile.sensitiveJoints.length === 0}
            tone="ok"
            onClick={() => setProfile({ ...profile, sensitiveJoints: [] })}
          >
            Aucune
          </Chip>
          {JOINTS.map(([id, label]) => (
            <Chip key={id} tone="warn" selected={profile.sensitiveJoints.includes(id)} onClick={() => toggleJoint(id)}>
              {label}
            </Chip>
          ))}
        </div>
      </Question>

      <Question title="Mini auto-bilan de mobilité">
        <div className="space-y-3">
          {MOBILITY_TESTS.map((test) => (
            <Card key={test.key}>
              <h3 className="text-body font-semibold text-ink">{test.title}</h3>
              <p className="mb-3 mt-1 text-body text-ink-2">{test.desc}</p>
              <Choices
                columns={3}
                options={MOBILITY_ANSWERS}
                value={profile.mobilityAssessment[test.key]}
                tone={(value) => (value === 'good' ? 'ok' : value === 'medium' ? 'warn' : 'danger')}
                onSelect={(result) =>
                  setProfile({
                    ...profile,
                    mobilityAssessment: { ...profile.mobilityAssessment, [test.key]: result },
                  })
                }
              />
            </Card>
          ))}
        </div>
      </Question>
    </>
  );
};

/* ---------- Step 5 ---------- */

const EQUIPMENT: ReadonlyArray<Option<EquipmentItem>> = [
  ['chair', 'Chaise solide / Banc'],
  ['table', 'Table robuste (rowing inversé)'],
  ['towel', 'Serviette'],
  ['pullup_bar', 'Barre de traction'],
  ['dip_bars', 'Barres parallèles / Dips'],
  ['rings', 'Anneaux / TRX'],
  ['dumbbells', 'Haltères légers / réglables'],
  ['bands', 'Élastiques'],
  ['kettlebell', 'Kettlebell'],
  ['bench', 'Banc de musculation'],
  ['barbell', 'Barre chargée / Rack'],
  ['mat', 'Tapis de sol'],
  ['gym_machines', 'Machines & poulies (salle)'],
];
const SPACES: ReadonlyArray<Option<UserProfile['spaceAvailable']>> = [
  ['small_room', 'Petit espace (chambre ~2 m²)'],
  ['living_room', 'Espace moyen (salon)'],
  ['large_outdoor', 'Grand espace / Extérieur'],
];

export const EquipmentStep: React.FC<StepProps> = ({ profile, setProfile }) => {
  const nothing = profile.homeNoEquipmentOnly && profile.equipment.length === 1;
  const toggleEquipment = (item: EquipmentItem) =>
    setProfile((prev) => {
      const next = prev.equipment.includes(item)
        ? prev.equipment.filter((e) => e !== item)
        : [...prev.equipment, item];
      if (!next.includes('bodyweight')) next.unshift('bodyweight');
      return { ...prev, equipment: next };
    });

  return (
    <>
      <Choice
        row
        selected={nothing}
        className="min-h-[68px]"
        onClick={() => setProfile({ ...profile, homeNoEquipmentOnly: true, equipment: ['bodyweight'] })}
      >
        <span className="flex items-center gap-3">
          <Home aria-hidden className="h-6 w-6 shrink-0" />
          <span>
            <span className="block text-body font-semibold text-ink">100 % Maison — Sans aucun matériel</span>
            <span className="block text-sub text-ink-2">Recommandé · Tout au poids du corps</span>
          </span>
        </span>
      </Choice>

      <Question title="Matériel optionnel disponible">
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {EQUIPMENT.map(([id, label]) => (
            <Choice key={id} row selected={profile.equipment.includes(id)} onClick={() => toggleEquipment(id)}>
              {label}
            </Choice>
          ))}
        </div>
      </Question>

      <Question title="Espace disponible">
        <Choices
          options={SPACES}
          value={profile.spaceAvailable}
          onSelect={(spaceAvailable) => setProfile({ ...profile, spaceAvailable })}
        />
      </Question>

      <Card>
        <SwitchRow
          icon={VolumeX}
          label="Mode Silencieux (Zéro saut / Zéro impact)"
          hint="Supprime burpees sautés, jumping jacks et squats sautés."
          checked={profile.silentMode}
          onChange={() => setProfile({ ...profile, silentMode: !profile.silentMode })}
        />
      </Card>
    </>
  );
};

/* ---------- Step 6 ---------- */

const DURATIONS: ReadonlyArray<Option<UserProfile['sessionDurationMin']>> = [
  [15, '15 min'],
  [25, '25 min'],
  [40, '40 min'],
  [60, '60 min'],
];
const MOMENTS: ReadonlyArray<Option<UserProfile['preferredTimeOfDay']>> = [
  ['morning', 'Matin'],
  ['midday', 'Midi / Après-m.'],
  ['evening', 'Soirée'],
];
const SLEEP: ReadonlyArray<Option<UserProfile['recovery']['sleepHours']>> = [
  ['under_6h', '< 6h'],
  ['6_7h', '6–7h'],
  ['7_8h', '7–8h'],
  ['over_8h', '> 8h'],
];
const STRESS: ReadonlyArray<Option<UserProfile['recovery']['stressLevel']>> = [
  ['low', 'Faible'],
  ['moderate', 'Modéré'],
  ['high', 'Élevé'],
];
const NUTRITION: ReadonlyArray<Option<UserProfile['recovery']['nutritionQuality']>> = [
  ['untracked', 'Pas suivi'],
  ['ok', 'Correct'],
  ['good', 'Soigné / Prot.'],
];
const STYLES: ReadonlyArray<Option<TrainingPreferences['trainingStyle']>> = [
  ['classic', 'Classique (repos)'],
  ['circuit', 'Circuit dynamique'],
  ['hybrid', 'Hybride + Finisher'],
  ['micro', 'Micro-séances'],
];
const VARIETY: ReadonlyArray<Option<TrainingPreferences['variety']>> = [
  ['stable_progression', 'Routine stable (records)'],
  ['varied', 'Séances variées'],
];
const INTENSITY: ReadonlyArray<Option<TrainingPreferences['intensityPreference']>> = [
  ['steady', 'Progression douce'],
  ['challenging', 'Challenge intense'],
];
const SPORT_PRESETS: ReadonlyArray<{ name: string; impact: SportImpact }> = [
  { name: 'Natation', impact: 'upper_cardio' },
  { name: 'Basket', impact: 'legs' },
  { name: 'Football', impact: 'legs' },
  { name: 'Course à pied', impact: 'legs' },
  { name: 'Vélo', impact: 'legs' },
  { name: 'Arts martiaux', impact: 'full_body' },
];

const DayPicker: React.FC<{ selected: DayOfWeek[]; onToggle: (day: DayOfWeek) => void }> = ({ selected, onToggle }) => (
  <div className="grid grid-cols-7 gap-1.5">
    {DAY_ORDER.map((day) => (
      <Choice
        key={day}
        selected={selected.includes(day)}
        aria-label={DAY_LABELS[day].full}
        onClick={() => onToggle(day)}
        className="hit-44 !px-0"
      >
        {DAY_LABELS[day].short}
      </Choice>
    ))}
  </div>
);

export const PlanningStep: React.FC<StepProps> = ({ profile, setProfile }) => {
  const [sportName, setSportName] = useState('');
  const [sportImpact, setSportImpact] = useState<SportImpact>('legs');
  const [sportDays, setSportDays] = useState<DayOfWeek[]>(['sat']);

  const toggleDay = (day: DayOfWeek) =>
    setProfile((prev) => {
      const next = prev.preferredDays.includes(day)
        ? prev.preferredDays.filter((d) => d !== day)
        : [...prev.preferredDays, day];
      return { ...prev, preferredDays: next.length > 0 ? next : [day] };
    });

  const addSport = (nameOverride?: string, impactOverride?: SportImpact) => {
    const name = (nameOverride ?? sportName).trim();
    if (!name || sportDays.length === 0) return;
    setProfile((prev) => ({
      ...prev,
      otherSports: [
        ...prev.otherSports.filter((s) => s.name !== name),
        { name, days: [...sportDays], impact: impactOverride ?? sportImpact },
      ],
    }));
    setSportName('');
  };

  const setRecovery = (patch: Partial<UserProfile['recovery']>) =>
    setProfile((prev) => ({ ...prev, recovery: { ...prev.recovery, ...patch } }));
  const setPreferences = (patch: Partial<TrainingPreferences>) =>
    setProfile((prev) => ({ ...prev, preferences: { ...prev.preferences, ...patch } }));

  return (
    <>
      <Question title="Jours disponibles">
        <DayPicker selected={profile.preferredDays} onToggle={toggleDay} />
      </Question>

      <Question title="Durée cible par séance">
        <Choices
          columns={4}
          options={DURATIONS}
          value={profile.sessionDurationMin}
          onSelect={(sessionDurationMin) => setProfile({ ...profile, sessionDurationMin })}
        />
      </Question>

      <Question title="Moment habituel">
        <Choices
          columns={3}
          options={MOMENTS}
          value={profile.preferredTimeOfDay}
          onSelect={(preferredTimeOfDay) => setProfile({ ...profile, preferredTimeOfDay })}
        />
      </Question>

      <Card title="Autres sports dans ta semaine">
        <div className="space-y-4">
          <SubQuestion title="1. Jours de pratique">
            <DayPicker
              selected={sportDays}
              onToggle={(day) =>
                setSportDays((prev) => (prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]))
              }
            />
          </SubQuestion>
          <SubQuestion title="2. Sport à ajouter">
            <div className="flex flex-wrap gap-2">
              {SPORT_PRESETS.map((preset) => (
                <Chip key={preset.name} selected={false} icon={Plus} onClick={() => addSport(preset.name, preset.impact)}>
                  {preset.name}
                </Chip>
              ))}
            </div>
            <div className="mt-3 flex gap-2">
              <input
                type="text"
                aria-label="Nom du sport"
                value={sportName}
                onChange={(event) => setSportName(event.target.value)}
                placeholder="Autre sport…"
                className="field min-w-0 flex-1"
              />
              <select
                aria-label="Zone sollicitée"
                value={sportImpact}
                onChange={(event) => setSportImpact(event.target.value as SportImpact)}
                className="field !w-[124px] shrink-0 !px-2"
              >
                <option value="legs">Jambes</option>
                <option value="upper_cardio">Épaules/Cardio</option>
                <option value="full_body">Full Body</option>
              </select>
              <Button variant="tinted" icon={Plus} aria-label="Ajouter ce sport" className="w-12 shrink-0 !px-0" onClick={() => addSport()} />
            </div>
          </SubQuestion>
          {profile.otherSports.length > 0 && (
            <ul className="divide-hairline hairline-t">
              {profile.otherSports.map((sport) => (
                <li key={sport.name} className="flex min-h-[48px] items-center justify-between gap-2">
                  <span className="text-body text-ink">
                    <strong className="font-semibold">{sport.name}</strong>{' '}
                    <span className="text-ink-2">· {sport.days.map((d) => DAY_LABELS[d].short).join(', ')}</span>
                  </span>
                  <IconButton
                    icon={Trash2}
                    bare
                    label={`Supprimer ${sport.name}`}
                    onClick={() =>
                      setProfile({
                        ...profile,
                        otherSports: profile.otherSports.filter((other) => other.name !== sport.name),
                      })
                    }
                  />
                </li>
              ))}
            </ul>
          )}
        </div>
      </Card>

      <Card title="Récupération moyenne">
        <div className="space-y-4">
          <SubQuestion title="Sommeil habituel">
            <Choices columns={4} options={SLEEP} value={profile.recovery.sleepHours} onSelect={(sleepHours) => setRecovery({ sleepHours })} />
          </SubQuestion>
          <SubQuestion title="Niveau de stress / fatigue">
            <Choices columns={3} options={STRESS} value={profile.recovery.stressLevel} onSelect={(stressLevel) => setRecovery({ stressLevel })} />
          </SubQuestion>
          <SubQuestion title="Alimentation / hydratation">
            <Choices
              columns={3}
              options={NUTRITION}
              value={profile.recovery.nutritionQuality}
              onSelect={(nutritionQuality) => setRecovery({ nutritionQuality })}
            />
          </SubQuestion>
        </div>
      </Card>

      <Card title="Style & Préférences">
        <div className="space-y-4">
          <SubQuestion title="Format des séances">
            <Choices columns={2} options={STYLES} value={profile.preferences.trainingStyle} onSelect={(trainingStyle) => setPreferences({ trainingStyle })} />
          </SubQuestion>
          <SubQuestion title="Variété">
            <Choices columns={2} options={VARIETY} value={profile.preferences.variety} onSelect={(variety) => setPreferences({ variety })} />
          </SubQuestion>
          <SubQuestion title="Intensité">
            <Choices
              columns={2}
              options={INTENSITY}
              value={profile.preferences.intensityPreference}
              onSelect={(intensityPreference) => setPreferences({ intensityPreference })}
            />
          </SubQuestion>
          <div className="divide-hairline hairline-t">
            <SwitchRow
              label="Échauffement"
              checked={profile.preferences.includeWarmup}
              onChange={() => setPreferences({ includeWarmup: !profile.preferences.includeWarmup })}
            />
            <SwitchRow
              label="Étirements"
              checked={profile.preferences.includeCooldown}
              onChange={() => setPreferences({ includeCooldown: !profile.preferences.includeCooldown })}
            />
          </div>
        </div>
      </Card>
    </>
  );
};

/* ---------- Step 7 ---------- */

const PHOTO_TIPS = [
  'Même lumière et même endroit (face + profil) pour comparer honnêtement.',
  'Même distance du miroir, posture relâchée naturelle.',
  'Range-la dans l’album « Masquées » ou un dossier privé sur ton iPhone.',
];

export const PhotoStep: React.FC<{ onFinish: (recordPhotoToday: boolean) => void }> = ({ onFinish }) => (
  <>
    <Card>
      <div className="mb-4 flex items-center gap-3">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-ok/15 text-ok-ink">
          <Camera aria-hidden className="h-6 w-6" />
        </span>
        <div>
          <h2 className="text-title3 text-ink">100 % privé hors du site</h2>
          <p className="text-sub text-ink-2">Zéro photo importée ou hébergée</p>
        </div>
      </div>
      <p className="text-body text-ink-2">
        Parce qu’on se voit dans le miroir tous les jours, les progrès passent souvent inaperçus. Prends une photo
        « Jour 1 » directement dans l’appareil photo de ton téléphone : PulseFit ne la demande jamais et n’y a aucun
        accès.
      </p>
      <ul className="mt-4 space-y-2.5 text-body text-ink">
        {PHOTO_TIPS.map((tip) => (
          <li key={tip} className="flex gap-2.5">
            <ShieldCheck aria-hidden className="mt-0.5 h-[18px] w-[18px] shrink-0 text-ok-ink" />
            {tip}
          </li>
        ))}
      </ul>
      <p className="mt-4 text-sub text-ink-2">
        On enregistrera uniquement la date d’aujourd’hui pour te rappeler de comparer en privé à J+30, 3 mois, 6 mois, 1
        an et 2 ans.
      </p>
    </Card>
    <div className="space-y-2.5">
      <Button variant="primary" block icon={Camera} className="min-h-[56px]" onClick={() => onFinish(true)}>
        Photo prise ! Enregistrer la date
      </Button>
      <Button block onClick={() => onFinish(false)}>
        Plus tard — Générer mon programme
      </Button>
    </div>
  </>
);
