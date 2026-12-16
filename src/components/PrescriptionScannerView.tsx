import React, { useEffect, useRef, useState } from 'react';
import {
  Bot,
  Camera,
  CheckCircle2,
  FilePlus2,
  ImageUp,
  Languages,
  Loader2,
  Pill,
  Sparkles,
  Square,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import type {
  ExtractedMedicineDraft,
  PrescriptionRecord,
  UserProfile,
} from '../types/health';
import { generateSamplePrescriptionDataUrl } from '../data/demoSeed';
import { getTodayIsoDate, makeSafeId } from '../utils/healthLogic';
import { SITE_STRINGS, type AppLanguage } from '../utils/i18n';
import { compressImageFile } from '../utils/imageCompress';
import { isSpeechSupported, speakSections, stopSpeech } from '../utils/speech';

interface PrescriptionScannerViewProps {
  uid: string;
  appLanguage: AppLanguage;
  profile: UserProfile;
  prescriptions: PrescriptionRecord[];
  onSavePrescription: (record: PrescriptionRecord) => Promise<void>;
  onUpdateRefinement: (id: string, answeredSymptoms: string, refinedAdvice: string) => Promise<void>;
  onDeletePrescription: (id: string) => Promise<void>;
  onAddExtractedMedicines: (items: ExtractedMedicineDraft[]) => Promise<void>;
  onOpenVcBot: () => void;
}

export const PrescriptionScannerView: React.FC<PrescriptionScannerViewProps> = ({
  uid,
  appLanguage,
  profile,
  prescriptions,
  onSavePrescription,
  onUpdateRefinement,
  onDeletePrescription,
  onAddExtractedMedicines,
  onOpenVcBot,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cameraFileInputRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const t = SITE_STRINGS[appLanguage].explainer;

  const [bannerImgFailed, setBannerImgFailed] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [previewDataUrl, setPreviewDataUrl] = useState<string | null>(null);
  const [imagePayload, setImagePayload] = useState<{ base64: string; mimeType: string } | null>(null);

  const [analyzing, setAnalyzing] = useState(false);
  const [analyzeError, setAnalyzeError] = useState<string | null>(null);

  const [selectedId, setSelectedId] = useState<string>(prescriptions[0]?.id ?? '');
  const [displayLang, setDisplayLang] = useState<'en' | 'hi'>(appLanguage);
  const [speakingKey, setSpeakingKey] = useState<string | null>(null);

  const [pendingExtractedMeds, setPendingExtractedMeds] = useState<ExtractedMedicineDraft[]>([]);
  const [medsAddedNotice, setMedsAddedNotice] = useState<string | null>(null);

  const [symptomAnswers, setSymptomAnswers] = useState('');
  const [refining, setRefining] = useState(false);
  const [refineError, setRefineError] = useState<string | null>(null);

  const activePrescription =
    prescriptions.find((p) => p.id === selectedId) ?? prescriptions[0] ?? null;

  useEffect(() => {
    setDisplayLang(appLanguage);
  }, [appLanguage]);

  useEffect(() => {
    if (activePrescription) {
      setSymptomAnswers(activePrescription.answeredSymptoms || '');
      if (displayLang === 'hi' && !activePrescription.hindiTranslation) {
        setDisplayLang('en');
      }
    }
  }, [activePrescription?.id]);

  useEffect(() => {
    return () => {
      stopCameraStream();
      stopSpeech();
    };
  }, []);

  const stopCameraStream = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setCameraOpen(false);
  };

  const handleOpenCamera = async () => {
    setCameraError(null);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      cameraFileInputRef.current?.click();
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false,
      });
      streamRef.current = stream;
      setCameraOpen(true);
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play();
        }
      });
    } catch {
      setCameraError('Live camera was blocked. Use Upload Photo or mobile camera capture instead.');
      cameraFileInputRef.current?.click();
    }
  };

  const handleCapturePhoto = () => {
    const video = videoRef.current;
    if (!video) return;
    const rawW = video.videoWidth || 1280;
    const rawH = video.videoHeight || 960;
    const scale = Math.min(1, 1280 / Math.max(rawW, rawH));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(rawW * scale));
    canvas.height = Math.max(1, Math.round(rawH * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
    const base64 = dataUrl.replace(/^data:image\/jpeg;base64,/, '');
    setPreviewDataUrl(dataUrl);
    setImagePayload({ base64, mimeType: 'image/jpeg' });
    setAnalyzeError(null);
    stopCameraStream();
  };

  const handleFileSelected = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setAnalyzeError('Please select a JPEG, PNG, or WebP photo.');
      return;
    }
    try {
      const compressed = await compressImageFile(file);
      setPreviewDataUrl(compressed.dataUrl);
      setImagePayload({ base64: compressed.base64, mimeType: compressed.mimeType });
      setAnalyzeError(null);
    } catch {
      setAnalyzeError('Could not read the selected photo.');
    }
  };

  const handleLoadSamplePrescription = () => {
    const sample = generateSamplePrescriptionDataUrl();
    if (!sample.base64) return;
    setPreviewDataUrl(sample.dataUrl);
    setImagePayload({ base64: sample.base64, mimeType: sample.mimeType });
    setAnalyzeError(null);
  };

  const handleAnalyzePrescription = async () => {
    if (!imagePayload) {
      setAnalyzeError('First take a photo, pick one from your gallery, or tap Load Sample Rx.');
      return;
    }
    setAnalyzing(true);
    setAnalyzeError(null);
    setMedsAddedNotice(null);

    try {
      const contextParts = [
        profile.age ? `Age: ${profile.age}` : '',
        profile.allergies ? `Allergies: ${profile.allergies}` : '',
        profile.conditions ? `Known health focus: ${profile.conditions}` : '',
      ]
        .filter(Boolean)
        .join(', ');

      const response = await fetch('/api/analyze-prescription', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: imagePayload.base64,
          mimeType: imagePayload.mimeType,
          patientContext: contextParts,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Could not explain this prescription.');
      }

      const newRecord: PrescriptionRecord = {
        id: makeSafeId('rx'),
        ownerId: uid,
        title: data.title || 'Uploaded Prescription',
        recordedDate: getTodayIsoDate(),
        conditionName: data.conditionName || 'Prescription Summary',
        diagnosisSummary: data.diagnosisSummary || '',
        possibleCauses: Array.isArray(data.possibleCauses) ? data.possibleCauses : [],
        preventionGuidance: Array.isArray(data.preventionGuidance) ? data.preventionGuidance : [],
        medicalGuidance: Array.isArray(data.medicalGuidance) ? data.medicalGuidance : [],
        selfCareGuidance: Array.isArray(data.selfCareGuidance) ? data.selfCareGuidance : [],
        symptomQuestions: Array.isArray(data.symptomQuestions) ? data.symptomQuestions : [],
        answeredSymptoms: '',
        refinedAdvice: '',
        status: 'active',
        extractedMedicines: Array.isArray(data.extractedMedicines) ? data.extractedMedicines : [],
        hindiTranslation: data.hindiTranslation,
      };

      await onSavePrescription(newRecord);
      setSelectedId(newRecord.id);
      setPendingExtractedMeds(newRecord.extractedMedicines ?? []);
      setSymptomAnswers('');
    } catch (err) {
      setAnalyzeError(err instanceof Error ? err.message : 'Unable to read this prescription.');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleRefineDiagnosis = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePrescription) return;
    if (!symptomAnswers.trim()) {
      setRefineError('Write a short note on how you feel first.');
      return;
    }
    setRefining(true);
    setRefineError(null);

    try {
      const response = await fetch('/api/refine-diagnosis', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          conditionName: activePrescription.conditionName,
          diagnosisSummary: activePrescription.diagnosisSummary,
          symptomQuestions: activePrescription.symptomQuestions,
          userAnswers: symptomAnswers.trim(),
          patientContext: [profile.allergies, profile.conditions].filter(Boolean).join('; '),
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Could not update advice.');
      }
      const advice = [
        data.refinedAdvice,
        Array.isArray(data.updatedSelfCare) && data.updatedSelfCare.length > 0
          ? `Helpful home steps: ${data.updatedSelfCare.join(' · ')}`
          : '',
      ]
        .filter(Boolean)
        .join('\n\n');
      await onUpdateRefinement(activePrescription.id, symptomAnswers.trim(), advice);
    } catch (err) {
      setRefineError(err instanceof Error ? err.message : 'Unable to update advice.');
    } finally {
      setRefining(false);
    }
  };

  const handleAddMedsToSchedule = async () => {
    const medsToAdd =
      pendingExtractedMeds.length > 0
        ? pendingExtractedMeds
        : activePrescription?.extractedMedicines ?? [];
    if (medsToAdd.length === 0) return;
    await onAddExtractedMedicines(medsToAdd);
    setMedsAddedNotice(
      `Saved ${medsToAdd.length} medicine${medsToAdd.length === 1 ? '' : 's'} to your Medicines schedule.`,
    );
    setPendingExtractedMeds([]);
  };

  const hindi = activePrescription?.hindiTranslation;
  const showingHindi = displayLang === 'hi' && Boolean(hindi);
  const speechLang: 'en' | 'hi' = showingHindi ? 'hi' : 'en';

  const displayedProblemName = showingHindi ? hindi!.conditionName : activePrescription?.conditionName || '';
  const displayedProblemSummary = showingHindi ? hindi!.diagnosisSummary : activePrescription?.diagnosisSummary || '';
  const displayedCauses = showingHindi ? hindi!.possibleCauses : activePrescription?.possibleCauses || [];
  const displayedPrevention = showingHindi
    ? hindi!.preventionGuidance
    : activePrescription?.preventionGuidance && activePrescription.preventionGuidance.length > 0
      ? activePrescription.preventionGuidance
      : [t.fallbackPrevention1, t.fallbackPrevention2];
  const displayedWhatToDoMedical = showingHindi ? hindi!.medicalGuidance : activePrescription?.medicalGuidance || [];
  const displayedWhatToDoHome = showingHindi ? hindi!.selfCareGuidance : activePrescription?.selfCareGuidance || [];

  const sectionStrings = showingHindi ? SITE_STRINGS.hi.explainer : SITE_STRINGS.en.explainer;

  const speakSingleOrGroup = (
    key: string,
    sections: Array<{ title: string; body: string }>,
  ) => {
    if (speakingKey === key) {
      stopSpeech();
      setSpeakingKey(null);
      return;
    }
    speakSections({
      sections: sections.map((s) => ({ ...s, language: speechLang })),
      language: speechLang,
      onStart: () => setSpeakingKey(key),
      onEnd: () => setSpeakingKey(null),
      onError: () => setSpeakingKey(null),
    });
  };

  const visibleExtractedMeds =
    pendingExtractedMeds.length > 0
      ? pendingExtractedMeds
      : activePrescription?.extractedMedicines ?? [];

  const renderSectionListenBtn = (key: string, title: string, body: string) => {
    if (!isSpeechSupported()) return null;
    const active = speakingKey === key;
    return (
      <button
        type="button"
        onClick={() => speakSingleOrGroup(key, [{ title, body }])}
        aria-label={`${active ? t.stop : t.listenSection} ${title}`}
        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
          active
            ? 'bg-[#0D9488] text-white border-[#2DD4BF]'
            : 'bg-white/10 text-[#E2F7F4] border-white/15 hover:bg-white/20'
        }`}
      >
        {active ? (
          <>
            <Square className="w-3 h-3" />
            {t.stop}
          </>
        ) : (
          <>
            <Volume2 className="w-3.5 h-3.5" />
            {t.listenSection}
          </>
        )}
      </button>
    );
  };

  return (
    <div className="space-y-6">
      {/* Capture / Upload Hero */}
      <section className="glass-panel rounded-3xl overflow-hidden">
        <div className="relative p-6 lg:p-7 border-b border-white/10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          {!bannerImgFailed && (
            <img
              src="/src/assets/images/medicine_explainer_banner_1797426686889.jpg"
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              onError={() => setBannerImgFailed(true)}
              className="absolute inset-0 w-full h-full object-cover opacity-25 pointer-events-none select-none"
            />
          )}
          <div className="relative z-10">
            <p className="text-xs font-semibold text-[#5EEAD4] mb-1">{t.eyebrow}</p>
            <h1 className="text-2xl lg:text-3xl font-bold text-[#F0FDFA]">{t.title}</h1>
            <p className="text-sm text-[#CBE7E3] mt-1 max-w-2xl">{t.subtitle}</p>
          </div>
          <div className="relative z-10 flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleOpenCamera}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#0D9488] to-[#14B8A6] text-white text-sm font-semibold hover:opacity-95 transition-opacity cursor-pointer whitespace-nowrap"
            >
              <Camera className="w-4 h-4" />
              {t.useCamera}
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/12 border border-white/20 text-[#F0FDFA] text-sm font-medium hover:bg-white/20 transition-colors cursor-pointer whitespace-nowrap"
            >
              <ImageUp className="w-4 h-4 text-[#5EEAD4]" />
              {t.uploadPhoto}
            </button>
            <button
              type="button"
              onClick={handleLoadSamplePrescription}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#4F46E5]/30 border border-[#818CF8]/40 text-[#E0E7FF] text-sm font-medium hover:bg-[#4F46E5]/45 transition-colors cursor-pointer whitespace-nowrap"
            >
              <FilePlus2 className="w-4 h-4 text-[#A5B4FC]" />
              {t.loadSampleRx}
            </button>
          </div>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={handleFileSelected}
          className="hidden"
        />
        <input
          ref={cameraFileInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          onChange={handleFileSelected}
          className="hidden"
        />

        <div className="p-6 lg:p-7 space-y-5">
          {cameraError && (
            <div role="status" className="p-3 rounded-xl bg-[#451A03]/70 border border-[#FBBF24]/35 text-xs text-[#FDE68A]">
              {cameraError}
            </div>
          )}

          {cameraOpen && (
            <div className="rounded-2xl overflow-hidden border border-white/20 bg-[#051115]">
              <video ref={videoRef} playsInline muted className="w-full max-h-[360px] object-contain mx-auto" />
              <div className="p-4 bg-[#0D232A] flex items-center justify-between gap-3">
                <span className="text-xs text-[#CBE7E3]">{t.holdSteady}</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={stopCameraStream}
                    className="px-3.5 py-2 rounded-lg border border-white/20 text-xs font-medium text-[#F0FDFA] cursor-pointer"
                  >
                    {t.cancel}
                  </button>
                  <button
                    type="button"
                    onClick={handleCapturePhoto}
                    className="px-4 py-2 rounded-lg bg-[#0D9488] text-white text-xs font-semibold cursor-pointer"
                  >
                    {t.capturePhoto}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Neat 2-column Preview + Action Row */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
            <div className="lg:col-span-5">
              {previewDataUrl ? (
                <div className="relative rounded-2xl border border-white/20 bg-[#07191E]/85 overflow-hidden">
                  <img
                    src={previewDataUrl}
                    alt="Selected prescription preview"
                    className="w-full max-h-56 object-contain mx-auto"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setPreviewDataUrl(null);
                      setImagePayload(null);
                    }}
                    aria-label="Clear selected prescription image"
                    className="absolute top-2.5 right-2.5 w-8 h-8 rounded-full bg-[#091D22]/90 border border-white/25 flex items-center justify-center text-[#F0FDFA] cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <div className="h-44 rounded-2xl border border-dashed border-[#2DD4BF]/35 bg-white/5 flex flex-col items-center justify-center p-5 text-center">
                  <ImageUp className="w-7 h-7 text-[#5EEAD4] mb-2" />
                  <p className="text-sm font-medium text-[#F0FDFA]">{t.noPhotoChosen}</p>
                  <p className="text-xs text-[#9CD3CB] mt-1">{t.noPhotoHint}</p>
                </div>
              )}
            </div>

            <div className="lg:col-span-7 space-y-4">
              <div>
                <h2 className="text-base font-semibold text-[#F0FDFA]">{t.cardHeading}</h2>
                <p className="text-sm text-[#CBE7E3] leading-relaxed mt-1">{t.cardBody}</p>
              </div>

              {analyzeError && (
                <div role="alert" className="p-3.5 rounded-xl bg-[#4C0519]/80 border border-[#FB7185]/35 text-xs text-[#FECDD3]">
                  {analyzeError}
                </div>
              )}

              <button
                type="button"
                onClick={handleAnalyzePrescription}
                disabled={analyzing || !imagePayload}
                className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-gradient-to-r from-[#0D9488] to-[#14B8A6] text-white text-sm font-semibold hover:opacity-95 disabled:opacity-45 transition-opacity cursor-pointer whitespace-nowrap"
              >
                {analyzing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    {t.readingRx}
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    {t.explainRxBtn}
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Saved Prescriptions Switcher Strip */}
      {prescriptions.length > 0 && (
        <section className="glass-card rounded-2xl p-4 flex flex-wrap items-center gap-2.5">
          <span className="text-xs font-semibold text-[#9CD3CB] mr-1">
            {t.savedHeading} ({prescriptions.length}):
          </span>
          {prescriptions.map((item) => {
            const isSelected = activePrescription?.id === item.id;
            return (
              <div
                key={item.id}
                className={`inline-flex items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors ${
                  isSelected
                    ? 'bg-[#0F766E]/45 border-[#2DD4BF]/50 text-[#F0FDFA]'
                    : 'bg-white/8 border-white/15 text-[#CBE7E3] hover:bg-white/15'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setSelectedId(item.id)}
                  className="cursor-pointer whitespace-nowrap"
                >
                  {item.conditionName} ({item.recordedDate})
                </button>
                <button
                  type="button"
                  onClick={() => onDeletePrescription(item.id)}
                  aria-label={`Delete ${item.conditionName}`}
                  className="ml-1 text-[#9CD3CB] hover:text-[#FDA4AF] cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })}
        </section>
      )}

      {/* Clean, Uncrowded 2-Column Prescription Breakdown + Highlighted VC Bot Callout */}
      {activePrescription ? (
        <div className="space-y-6">
          {/* Header + Headline Speaker + Full Explanation Listen + Highlighted VC Bot Callout Side by Side */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            <section className="lg:col-span-7 glass-panel-teal rounded-3xl p-6 flex flex-col justify-between gap-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs text-[#9CD3CB] tabular-nums">
                    {activePrescription.recordedDate} · {activePrescription.title}
                  </p>
                  <h2 className="text-2xl font-bold text-[#F0FDFA] mt-1">{displayedProblemName}</h2>
                </div>

                {/* English / Hindi Content Switcher */}
                <div className="inline-flex items-center p-1 rounded-xl bg-white/10 border border-white/15 text-xs shrink-0">
                  <button
                    type="button"
                    onClick={() => setDisplayLang('en')}
                    className={`px-2.5 py-1 rounded-lg font-semibold cursor-pointer ${
                      displayLang === 'en' ? 'bg-[#0D9488] text-white' : 'text-[#CBE7E3]'
                    }`}
                  >
                    English
                  </button>
                  <button
                    type="button"
                    disabled={!hindi}
                    onClick={() => setDisplayLang('hi')}
                    title={hindi ? 'Switch to Hindi' : 'Scan a prescription to generate Hindi view'}
                    className={`px-2.5 py-1 rounded-lg font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-45 ${
                      displayLang === 'hi' ? 'bg-[#0D9488] text-white' : 'text-[#CBE7E3]'
                    }`}
                  >
                    <Languages className="w-3 h-3" />
                    हिन्दी
                  </button>
                </div>
              </div>

              {/* Headline Speaker + Full Structured Explanation Speaker */}
              {isSpeechSupported() && (
                <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-white/10">
                  <button
                    type="button"
                    onClick={() =>
                      speakSingleOrGroup('headline', [
                        {
                          title: displayedProblemName,
                          body: activePrescription.title,
                        },
                      ])
                    }
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-semibold cursor-pointer whitespace-nowrap ${
                      speakingKey === 'headline'
                        ? 'bg-[#0D9488] text-white border-[#2DD4BF]'
                        : 'bg-white/10 border-white/20 text-[#F0FDFA] hover:bg-white/20'
                    }`}
                  >
                    {speakingKey === 'headline' ? (
                      <>
                        <Square className="w-3.5 h-3.5" />
                        {t.stop}
                      </>
                    ) : (
                      <>
                        <Volume2 className="w-3.5 h-3.5 text-[#5EEAD4]" />
                        {t.listenHeader}
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      speakSingleOrGroup('full-explanation', [
                        { title: displayedProblemName, body: '' },
                        { title: sectionStrings.section1Title, body: displayedProblemSummary },
                        { title: sectionStrings.section2Title, body: displayedCauses.join('. ') },
                        { title: sectionStrings.section3Title, body: displayedPrevention.join('. ') },
                        { title: sectionStrings.section4ATitle, body: displayedWhatToDoMedical.join('. ') },
                        { title: sectionStrings.section4BTitle, body: displayedWhatToDoHome.join('. ') },
                      ])
                    }
                    className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap ${
                      speakingKey === 'full-explanation'
                        ? 'bg-[#E11D48] text-white'
                        : 'bg-gradient-to-r from-[#0D9488] to-[#14B8A6] text-white hover:opacity-95'
                    }`}
                  >
                    {speakingKey === 'full-explanation' ? (
                      <>
                        <Square className="w-3.5 h-3.5" />
                        {t.stop}
                      </>
                    ) : (
                      <>
                        <Volume2 className="w-3.5 h-3.5" />
                        {t.listenAll}
                      </>
                    )}
                  </button>
                </div>
              )}
            </section>

            {/* Highlighted VC Bot Banner (Replaces Old Separate Explainer Chat) */}
            <aside className="lg:col-span-5 glass-card-indigo rounded-3xl p-6 flex flex-col justify-between gap-4 border border-[#818CF8]/40">
              <div className="space-y-2">
                <p className="text-xs font-semibold text-[#A5B4FC] flex items-center gap-1.5">
                  <Bot className="w-4 h-4" />
                  {t.vcBotBannerBadge}
                </p>
                <h3 className="text-lg font-bold text-[#F0FDFA]">{t.vcBotBannerTitle}</h3>
                <p className="text-xs sm:text-sm text-[#E0E7FF] leading-relaxed">{t.vcBotBannerBody}</p>
              </div>
              <button
                type="button"
                onClick={onOpenVcBot}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#4F46E5] to-[#6366F1] text-white text-xs sm:text-sm font-semibold hover:opacity-95 transition-opacity cursor-pointer whitespace-nowrap"
              >
                <Bot className="w-4 h-4" />
                {t.vcBotBannerCta}
              </button>
            </aside>
          </div>

          {/* Row 1 Side-by-Side: Section 1 (Problem) & Section 2 (Causes) */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <section className="glass-card-teal rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-white/10">
                <h3 className="text-xs font-bold uppercase tracking-wide text-[#5EEAD4]">
                  {sectionStrings.section1Title}
                </h3>
                {renderSectionListenBtn('sec-1', sectionStrings.section1Title, displayedProblemSummary)}
              </div>
              <p className="text-sm text-[#F0FDFA] leading-relaxed">{displayedProblemSummary}</p>
            </section>

            <section className="glass-card-amber rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-white/10">
                <h3 className="text-xs font-bold uppercase tracking-wide text-[#FCD34D]">
                  {sectionStrings.section2Title}
                </h3>
                {renderSectionListenBtn('sec-2', sectionStrings.section2Title, displayedCauses.join('. '))}
              </div>
              <ul className="space-y-2 text-sm text-[#FEF3C7]">
                {displayedCauses.map((cause) => (
                  <li key={cause} className="flex items-start gap-2">
                    <span className="text-[#FBBF24] font-bold">·</span>
                    <span>{cause}</span>
                  </li>
                ))}
              </ul>
            </section>
          </div>

          {/* Row 2: Section 3 (Prevention) + Section 4A & Section 4B Side by Side */}
          <section className="glass-card-rose rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-white/10">
              <h3 className="text-xs font-bold uppercase tracking-wide text-[#FDA4AF]">
                {sectionStrings.section3Title}
              </h3>
              {renderSectionListenBtn('sec-3', sectionStrings.section3Title, displayedPrevention.join('. '))}
            </div>
            <ul className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-2 text-sm text-[#FFE4E6]">
              {displayedPrevention.map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <span className="text-[#FB7185] font-bold">·</span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </section>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <section className="glass-card-teal rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-white/10">
                <h3 className="text-xs font-bold uppercase tracking-wide text-[#5EEAD4]">
                  {sectionStrings.section4ATitle}
                </h3>
                {renderSectionListenBtn(
                  'sec-4a',
                  sectionStrings.section4ATitle,
                  displayedWhatToDoMedical.join('. '),
                )}
              </div>
              <ul className="space-y-2 text-sm text-[#E2F7F4]">
                {displayedWhatToDoMedical.map((step) => (
                  <li key={step} className="flex items-start gap-2">
                    <span className="text-[#2DD4BF] font-bold">·</span>
                    <span>{step}</span>
                  </li>
                ))}
              </ul>
            </section>

            <section className="glass-card-indigo rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-white/10">
                <h3 className="text-xs font-bold uppercase tracking-wide text-[#A5B4FC]">
                  {sectionStrings.section4BTitle}
                </h3>
                {renderSectionListenBtn(
                  'sec-4b',
                  sectionStrings.section4BTitle,
                  displayedWhatToDoHome.join('. '),
                )}
              </div>
              <ul className="space-y-2 text-sm text-[#E0E7FF]">
                {displayedWhatToDoHome.map((step) => (
                  <li key={step} className="flex items-start gap-2">
                    <span className="text-[#818CF8] font-bold">·</span>
                    <span>{step}</span>
                  </li>
                ))}
              </ul>
            </section>
          </div>

          {/* Row 3 Side-by-Side: Detected Medicines + Quick Symptom Check-In */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
            {visibleExtractedMeds.length > 0 && (
              <section className="glass-card rounded-2xl p-5 space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/10">
                  <div>
                    <h3 className="text-sm font-semibold text-[#F0FDFA]">
                      {t.medicinesFoundTitle} ({visibleExtractedMeds.length})
                    </h3>
                    <p className="text-xs text-[#9CD3CB]">{t.medicinesFoundSub}</p>
                  </div>
                  <button
                    type="button"
                    onClick={handleAddMedsToSchedule}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0D9488] text-white text-xs font-semibold hover:bg-[#14B8A6] cursor-pointer whitespace-nowrap"
                  >
                    <Pill className="w-3.5 h-3.5" />
                    {t.saveToMedicines}
                  </button>
                </div>

                <div className="divide-y divide-white/10 rounded-xl bg-white/5 border border-white/10 px-4">
                  {visibleExtractedMeds.map((m, idx) => (
                    <div
                      key={`${m.name}-${idx}`}
                      className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                    >
                      <span className="font-semibold text-[#F0FDFA]">{m.name}</span>
                      <span className="text-[#CBE7E3] tabular-nums">
                        {m.dosageQuantity} · {m.timingSlot} ({m.scheduledTime}) · {m.mealInstruction}
                      </span>
                    </div>
                  ))}
                </div>

                {medsAddedNotice && (
                  <div
                    role="status"
                    className="p-3 rounded-xl bg-[#064E3B]/70 border border-[#34D399]/35 text-xs text-[#A7F3D0] flex items-center gap-2"
                  >
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{medsAddedNotice}</span>
                  </div>
                )}
              </section>
            )}

            <section
              className={`glass-card rounded-2xl p-5 space-y-3 ${
                visibleExtractedMeds.length === 0 ? 'lg:col-span-2' : ''
              }`}
            >
              <p className="text-sm font-semibold text-[#F0FDFA]">{t.quickCheckInLabel}</p>
              <ul className="space-y-1.5 text-xs text-[#CBE7E3]">
                {activePrescription.symptomQuestions.map((q, i) => (
                  <li key={q}>
                    <span className="font-mono font-semibold text-[#5EEAD4] mr-1.5">0{i + 1}.</span>
                    {q}
                  </li>
                ))}
              </ul>
              <form onSubmit={handleRefineDiagnosis} className="space-y-2.5 pt-1">
                <textarea
                  rows={2}
                  value={symptomAnswers}
                  onChange={(e) => setSymptomAnswers(e.target.value)}
                  maxLength={1000}
                  placeholder={t.feelPlaceholder}
                  className="glass-input w-full px-3.5 py-2.5 rounded-xl text-sm"
                />
                {refineError && (
                  <p role="alert" className="text-xs text-[#FDA4AF]">
                    {refineError}
                  </p>
                )}
                <button
                  type="submit"
                  disabled={refining}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#4F46E5] text-white text-xs font-semibold hover:bg-[#6366F1] disabled:opacity-50 cursor-pointer"
                >
                  {refining ? t.updatingAdvice : t.updateAdviceBtn}
                </button>
              </form>
              {activePrescription.refinedAdvice && (
                <div className="mt-2 p-4 rounded-xl bg-[#312E81]/45 border border-[#818CF8]/35 text-sm text-[#E0E7FF] whitespace-pre-line leading-relaxed">
                  {activePrescription.refinedAdvice}
                </div>
              )}
            </section>
          </div>
        </div>
      ) : (
        <section className="glass-panel rounded-3xl p-10 text-center">
          <p className="text-base font-semibold text-[#F0FDFA]">{t.emptyTitle}</p>
          <p className="text-sm text-[#9CD3CB] mt-1">{t.emptyBody}</p>
        </section>
      )}
    </div>
  );
};
