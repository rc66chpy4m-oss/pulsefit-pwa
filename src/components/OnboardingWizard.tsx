import React, { useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, CircleAlert, Cloud, CloudDownload, Info, Upload } from 'lucide-react';
import { getEffectiveGoogleClientId } from '../config';
import { generateAdaptiveProgram } from '../engine/programGenerator';
import { isDriveSupported, restoreFromGoogleDrive } from '../services/googleDrive';
import { parseImportedJson } from '../services/storage';
import { AppData, BenchmarkEntry, DAY_LABELS, UserProfile, WorkoutProgram, getTodayDateString } from '../types';
import { Button, IconButton } from '../ui/Button';
import { Card, Notice, ProgressBar } from '../ui/Layout';
import { Sheet } from '../ui/Sheet';
import {
  BenchmarkStep,
  EquipmentStep,
  GoalsStep,
  IdentityStep,
  MobilityStep,
  PhotoStep,
  PlanningStep,
  StepProps,
} from './OnboardingSteps';

interface OnboardingWizardProps {
  initialProfile: UserProfile;
  initialBenchmark: BenchmarkEntry;
  initialPhotoDate: string | null;
  isFirstVisit: boolean;
  googleClientId: string;
  driveConnectedNoBackup: boolean;
  onSaveGoogleClientId: (clientId: string) => void;
  onRestoredFromDrive: (restoredData: AppData, driveFileId: string, usedClientId: string) => void;
  onDriveConnectedNoBackup: (usedClientId: string) => void;
  onImportedJson: (importedData: AppData) => void;
  onComplete: (result: {
    profile: UserProfile;
    benchmark: BenchmarkEntry;
    program: WorkoutProgram;
    photoBaselineDate: string | null;
  }) => void;
  onCancel?: () => void;
}

const STEPS: ReadonlyArray<{ title: string; why: string; Content: React.FC<StepProps> | null }> = [
  {
    title: 'Identité & Mode de vie',
    why: 'Ces repères neutres servent à calibrer ta récupération et à repérer le temps passé assis pour renforcer ton dos et ta posture.',
    Content: IdentityStep,
  },
  {
    title: 'Expérience & Objectifs',
    why: 'Ton objectif ajuste le nombre de répétitions, les temps de repos et les figures à débloquer progressivement.',
    Content: GoalsStep,
  },
  {
    title: 'Tes tests physiques de référence',
    why: 'Tes max actuels permettent de démarrer à la bonne intensité (65–75 % de ta capacité) — ni trop facile, ni risqué.',
    Content: BenchmarkStep,
  },
  {
    title: 'Mobilité & Santé articulaire',
    why: 'Chaque douleur ou raideur injecte automatiquement des variantes sûres et des exercices correctifs dans ton échauffement.',
    Content: MobilityStep,
  },
  {
    title: 'Matériel, Espace & Silence',
    why: 'On filtre strictement le programme selon ton espace, ton matériel maison et tes voisins (zéro saut si mode silencieux).',
    Content: EquipmentStep,
  },
  {
    title: 'Planning, Sports & Récupération',
    why: 'Ton agenda, tes autres sports, ton sommeil et ton style évitent le surentraînement et assurent une vraie régularité.',
    Content: PlanningStep,
  },
  {
    title: 'Repère « Photo Jour 1 »',
    why: 'La transformation visuelle se voit sur des mois, pas au jour le jour. Cette photo reste 100 % privée dans ton téléphone.',
    Content: null,
  },
];
const TOTAL_STEPS = STEPS.length;

type RestoreStage = 'idle' | 'auth' | 'searching' | 'downloading';

const RESTORE_LABELS: Record<Exclude<RestoreStage, 'idle'>, string> = {
  auth: 'Connexion à Google…',
  searching: 'Recherche de ta sauvegarde sur Google Drive…',
  downloading: 'Téléchargement de ta sauvegarde…',
};

export const OnboardingWizard: React.FC<OnboardingWizardProps> = ({
  initialProfile,
  initialBenchmark,
  initialPhotoDate,
  isFirstVisit,
  googleClientId,
  driveConnectedNoBackup,
  onSaveGoogleClientId,
  onRestoredFromDrive,
  onDriveConnectedNoBackup,
  onImportedJson,
  onComplete,
  onCancel,
}) => {
  const [step, setStep] = useState(1);
  const [profile, setProfile] = useState<UserProfile>({ ...initialProfile });
  const [benchmark, setBenchmark] = useState<BenchmarkEntry>({
    ...initialBenchmark,
    date: getTodayDateString(),
    customExercises: [...(initialBenchmark.customExercises ?? [])],
  });
  const [photoDate, setPhotoDate] = useState<string | null>(initialPhotoDate);
  const [generatedProgram, setGeneratedProgram] = useState<WorkoutProgram | null>(null);

  // Direct Google Drive restore / JSON import (new device bypass)
  const jsonFileRef = useRef<HTMLInputElement | null>(null);
  const [restoreStage, setRestoreStage] = useState<RestoreStage>('idle');
  const [restoreError, setRestoreError] = useState<string | null>(null);
  const [askClientId, setAskClientId] = useState(false);
  const [clientIdInput, setClientIdInput] = useState(() => getEffectiveGoogleClientId(googleClientId));
  const [clientIdError, setClientIdError] = useState<string | null>(null);
  const isRestoring = restoreStage !== 'idle';

  const goToStep = (next: number) => {
    setStep(Math.min(TOTAL_STEPS, Math.max(1, next)));
    window.scrollTo(0, 0);
  };

  const openClientIdSheet = () => {
    setClientIdInput('');
    setClientIdError(null);
    setAskClientId(true);
  };

  const runGoogleRestore = async (clientId: string) => {
    setRestoreError(null);
    setRestoreStage('auth');
    try {
      const result = await restoreFromGoogleDrive(clientId, setRestoreStage);
      if (result.found && result.data && result.driveFileId) {
        onRestoredFromDrive(result.data, result.driveFileId, clientId);
        return;
      }
      // Aucune sauvegarde trouvée sur ce compte Google
      onDriveConnectedNoBackup(clientId);
    } catch (err) {
      setRestoreError(
        err instanceof Error ? err.message : 'Impossible de se connecter à Google Drive pour le moment.'
      );
    } finally {
      setRestoreStage('idle');
    }
  };

  const handleGoogleConnectClick = () => {
    const effectiveId = getEffectiveGoogleClientId(googleClientId);
    if (effectiveId) void runGoogleRestore(effectiveId);
    else openClientIdSheet();
  };

  const handleClientIdSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = clientIdInput.trim();
    if (!trimmed.includes('.apps.googleusercontent.com')) {
      setClientIdError('Colle un Google Client ID valide (se terminant par .apps.googleusercontent.com).');
      return;
    }
    setClientIdError(null);
    onSaveGoogleClientId(trimmed);
    setAskClientId(false);
    // Ouvre la pop-up OAuth dans le même geste utilisateur (iOS Safari)
    void runGoogleRestore(trimmed);
  };

  const handleJsonImportChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const input = event.target;
    const file = input.files?.[0];
    if (!file) return;
    try {
      const { data: parsed, error } = parseImportedJson(await file.text());
      if (error || !parsed) {
        setRestoreError(error ?? 'Fichier JSON invalide.');
        setAskClientId(false);
        return;
      }
      setRestoreError(null);
      setAskClientId(false);
      onImportedJson(parsed);
    } catch {
      setRestoreError('Impossible de lire ce fichier JSON.');
    } finally {
      input.value = '';
    }
  };

  const finalProfile = (): UserProfile => ({
    ...profile,
    cardioLevel: benchmark.cardioLevel ?? profile.cardioLevel,
  });

  const handleFinishPhotoStep = (recordPhotoToday: boolean) => {
    setPhotoDate(recordPhotoToday ? getTodayDateString() : photoDate);
    setGeneratedProgram(generateAdaptiveProgram(finalProfile(), benchmark));
    window.scrollTo(0, 0);
  };

  if (generatedProgram) {
    return (
      <div className="flex min-h-dvh flex-col">
        <div className="stagger safe-top mx-auto w-full max-w-lg flex-1 space-y-5 px-4 pb-6">
          <div className="pt-6">
            <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-ok text-ok-on">
              <Check aria-hidden className="h-7 w-7" strokeWidth={3} />
            </span>
            <p className="text-body font-medium text-ink-2">Programme prêt</p>
            <h1 className="text-title1 text-ink">
              {profile.name ? `Bravo ${profile.name} !` : 'Ton plan sur-mesure est prêt'}
            </h1>
          </div>

          <Card title={`Ta semaine calibrée (${generatedProgram.sessions.length} séances)`} flush>
            <ul className="divide-hairline mt-2">
              {generatedProgram.sessions.map((session) => (
                <li key={session.id} className="flex items-center gap-3 px-4 py-3 sm:px-5">
                  <span className="w-11 shrink-0 text-sub font-semibold text-ink-2">
                    {DAY_LABELS[session.dayOfWeek].short}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-body font-semibold text-ink">{session.title}</span>
                    <span className="block text-sub text-ink-2">{session.focusLabel}</span>
                  </span>
                  <span className="tnum shrink-0 text-sub text-ink-2">~{session.estimatedMinutes} min</span>
                </li>
              ))}
            </ul>
          </Card>

          <Card title="Pourquoi ce programme t’a été recommandé">
            <ul className="space-y-2.5 text-body text-ink-2">
              {generatedProgram.recommendationReasons.map((reason) => (
                <li key={reason}>{reason}</li>
              ))}
            </ul>
          </Card>
        </div>

        <div className="bar-glass hairline-t safe-bottom sticky bottom-0 z-20 px-4 pt-3">
          <div className="mx-auto max-w-lg">
            <Button
              variant="primary"
              size="lg"
              block
              trailingIcon={ArrowRight}
              onClick={() =>
                onComplete({
                  profile: finalProfile(),
                  benchmark,
                  program: generatedProgram,
                  photoBaselineDate: photoDate,
                })
              }
            >
              {driveConnectedNoBackup ? 'Terminer & sauvegarder sur Google Drive' : 'Découvrir mon tableau de bord'}
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const { title, why, Content } = STEPS[step - 1];
  const stepProps: StepProps = { profile, setProfile, benchmark, setBenchmark };

  return (
    <div className="flex min-h-dvh flex-col">
      <input
        ref={jsonFileRef}
        type="file"
        accept="application/json,.json"
        aria-label="Fichier de sauvegarde JSON"
        className="hidden"
        onChange={handleJsonImportChange}
      />

      <div className="bar-glass hairline-b safe-top sticky top-0 z-20 px-4 pb-3">
        <div className="mx-auto max-w-lg">
          <div className="mb-2.5 flex min-h-[44px] items-center justify-between gap-3">
            {step > 1 ? (
              <IconButton icon={ArrowLeft} label="Étape précédente" onClick={() => goToStep(step - 1)} />
            ) : onCancel ? (
              <Button size="sm" onClick={onCancel}>
                Annuler
              </Button>
            ) : (
              <span className="text-title3 font-bold text-ink">PulseFit</span>
            )}
            <span className="tnum text-sub font-medium text-ink-2">
              Étape {step} / {TOTAL_STEPS}
            </span>
          </div>
          <ProgressBar label="Progression du bilan" value={step / TOTAL_STEPS} />
        </div>
      </div>

      <div className="mx-auto w-full max-w-lg flex-1 px-4 py-6">
        {step === 1 && isFirstVisit && !driveConnectedNoBackup && (
          <Card className="mb-7">
            <p className="text-title3 text-ink">Déjà un compte ?</p>
            <p className="mb-3 text-sub text-ink-2">Restaure ton profil en 1 clic.</p>
            <div className="flex flex-col gap-2">
              {isDriveSupported() && (
                <Button block icon={Cloud} disabled={isRestoring} onClick={handleGoogleConnectClick}>
                  {restoreStage === 'idle' ? 'Se connecter avec Google' : RESTORE_LABELS[restoreStage]}
                </Button>
              )}
              <Button
                variant="plain"
                size="sm"
                block
                icon={Upload}
                disabled={isRestoring}
                onClick={() => jsonFileRef.current?.click()}
              >
                Importer un JSON
              </Button>
            </div>
            {restoreError && (
              <Notice tone="danger" role="alert" icon={CircleAlert} className="mt-2">
                {restoreError}
              </Notice>
            )}
          </Card>
        )}
        {isFirstVisit && driveConnectedNoBackup && (
          <Notice tone="ok" icon={CloudDownload} className="mb-6">
            Aucune sauvegarde trouvée sur ce compte Google. Crée ton profil ci-dessous, il sera automatiquement
            sauvegardé sur ton Drive à la fin.
          </Notice>
        )}

        <div key={step} className="anim-view space-y-7">
          <div>
            <h1 className="text-title1 text-ink">{title}</h1>
            <p className="mt-2 flex gap-2 text-body text-ink-2">
              <Info aria-hidden className="mt-0.5 h-[18px] w-[18px] shrink-0 text-ink-3" />
              {why}
            </p>
          </div>
          {Content ? <Content {...stepProps} /> : <PhotoStep onFinish={handleFinishPhotoStep} />}
        </div>
      </div>

      {step < TOTAL_STEPS && (
        <div className="bar-glass hairline-t safe-bottom sticky bottom-0 z-20 px-4 pt-3">
          <div className="mx-auto max-w-lg">
            <Button variant="primary" size="lg" block trailingIcon={ArrowRight} onClick={() => goToStep(step + 1)}>
              Continuer
            </Button>
          </div>
        </div>
      )}

      {/* Shown when this device has no Google Client ID yet */}
      <Sheet
        open={askClientId}
        onClose={() => setAskClientId(false)}
        label="Connexion Google Drive"
        eyebrow="Configuration unique sur cet appareil"
        title="Connexion Google Drive"
      >
        <p className="text-body text-ink-2">
          Colle ton <strong className="font-semibold text-ink">Google Client ID</strong> (OAuth 2.0 Web public, sans
          secret) pour restaurer ta sauvegarde <code className="text-sub text-ink">sport_pwa_data.json</code>. Il sera
          enregistré dans cet appareil.
        </p>
        <form onSubmit={handleClientIdSubmit} className="mt-4 space-y-3">
          <input
            type="text"
            autoComplete="off"
            spellCheck={false}
            aria-label="Google Client ID"
            aria-invalid={clientIdError !== null}
            value={clientIdInput}
            onChange={(event) => {
              setClientIdInput(event.target.value);
              setClientIdError(null);
            }}
            placeholder="xxxx.apps.googleusercontent.com"
            className="field"
          />
          {clientIdError && (
            <p role="alert" className="text-sub text-danger-ink">
              {clientIdError}
            </p>
          )}
          <Button type="submit" variant="primary" block icon={Cloud}>
            Enregistrer et se connecter
          </Button>
        </form>
        <Button variant="plain" size="sm" block icon={Upload} className="mt-2" onClick={() => jsonFileRef.current?.click()}>
          Pas de Client ID ? Importer un fichier JSON
        </Button>
      </Sheet>
    </div>
  );
};
