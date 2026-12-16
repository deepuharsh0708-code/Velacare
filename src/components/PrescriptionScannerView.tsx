import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  FilePlus2,
  ImageUp,
  Languages,
  Loader2,
  MessageCircleQuestion,
  Pill,
  Send,
  Sparkles,
  Square,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import type {
  ChatMessage,
  ExtractedMedicineDraft,
  PrescriptionRecord,
  UserProfile,
} from '../types/health';
import { generateSamplePrescriptionDataUrl } from '../data/demoSeed';
import { getTodayIsoDate, makeSafeId } from '../utils/healthLogic';
import { isSpeechSupported, speakText, stopSpeech } from '../utils/speech';

interface PrescriptionScannerViewProps {
  uid: string;
  profile: UserProfile;
  prescriptions: PrescriptionRecord[];
  onSavePrescription: (record: PrescriptionRecord) => Promise<void>;
  onUpdateRefinement: (id: string, answeredSymptoms: string, refinedAdvice: string) => Promise<void>;
  onDeletePrescription: (id: string) => Promise<void>;
  onAddExtractedMedicines: (items: ExtractedMedicineDraft[]) => Promise<void>;
}

export const PrescriptionScannerView: React.FC<PrescriptionScannerViewProps> = ({
  uid,
  profile,
  prescriptions,
  onSavePrescription,
  onUpdateRefinement,
  onDeletePrescription,
  onAddExtractedMedicines,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cameraFileInputRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [bannerImgFailed, setBannerImgFailed] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [previewDataUrl, setPreviewDataUrl] = useState<string | null>(null);
  const [imagePayload, setImagePayload] = useState<{ base64: string; mimeType: string } | null>(null);

  const [analyzing, setAnalyzing] = useState(false);
  const [analyzeError, setAnalyzeError] = useState<string | null>(null);

  const [selectedId, setSelectedId] = useState<string>(prescriptions[0]?.id ?? '');
  const [displayLang, setDisplayLang] = useState<'en' | 'hi'>('en');
  const [speakingKey, setSpeakingKey] = useState<string | null>(null);

  const [pendingExtractedMeds, setPendingExtractedMeds] = useState<ExtractedMedicineDraft[]>([]);
  const [medsAddedNotice, setMedsAddedNotice] = useState<string | null>(null);

  // Side-by-side Prescription Q&A Chat state
  const [qaMessages, setQaMessages] = useState<ChatMessage[]>([]);
  const [qaInput, setQaInput] = useState('');
  const [qaSending, setQaSending] = useState(false);
  const [qaError, setQaError] = useState<string | null>(null);

  const [symptomAnswers, setSymptomAnswers] = useState('');
  const [refining, setRefining] = useState(false);
  const [refineError, setRefineError] = useState<string | null>(null);

  const activePrescription =
    prescriptions.find((p) => p.id === selectedId) ?? prescriptions[0] ?? null;

  useEffect(() => {
    if (activePrescription) {
      setSymptomAnswers(activePrescription.answeredSymptoms || '');
      setQaMessages([]);
      setQaError(null);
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
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 960;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
    const base64 = dataUrl.replace(/^data:image\/jpeg;base64,/, '');
    setPreviewDataUrl(dataUrl);
    setImagePayload({ base64, mimeType: 'image/jpeg' });
    setAnalyzeError(null);
    stopCameraStream();
  };

  const handleFileSelected = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setAnalyzeError('Please select a JPEG, PNG, or WebP photo.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const base64 = result.split(',')[1] || '';
      setPreviewDataUrl(result);
      setImagePayload({ base64, mimeType: file.type });
      setAnalyzeError(null);
    };
    reader.readAsDataURL(file);
    event.target.value = '';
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
      setQaMessages([]);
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
    const medsToAdd = pendingExtractedMeds.length > 0
      ? pendingExtractedMeds
      : activePrescription?.extractedMedicines ?? [];
    if (medsToAdd.length === 0) return;
    await onAddExtractedMedicines(medsToAdd);
    setMedsAddedNotice(`Saved ${medsToAdd.length} medicine${medsToAdd.length === 1 ? '' : 's'} to your Medicines schedule.`);
    setPendingExtractedMeds([]);
  };

  const handleSpeakSection = (key: string, text: string, lang: 'en' | 'hi') => {
    if (speakingKey === key) {
      stopSpeech();
      setSpeakingKey(null);
      return;
    }
    speakText({
      text,
      language: lang,
      onStart: () => setSpeakingKey(key),
      onEnd: () => setSpeakingKey(null),
      onError: () => setSpeakingKey(null),
    });
  };

  const handleAskPrescriptionQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePrescription || !qaInput.trim() || qaSending) return;

    const q = qaInput.trim();
    setQaInput('');
    setQaError(null);
    setQaSending(true);

    const userMsg: ChatMessage = {
      id: makeSafeId('qa'),
      role: 'user',
      text: q,
      createdAt: new Date().toISOString(),
      language: displayLang,
    };
    const nextHistory = [...qaMessages, userMsg];
    setQaMessages(nextHistory);

    try {
      const rxSummary = [
        `Issue: ${activePrescription.conditionName}`,
        `Summary: ${activePrescription.diagnosisSummary}`,
        `Causes: ${activePrescription.possibleCauses.join('; ')}`,
        `Doctor guidance: ${activePrescription.medicalGuidance.join('; ')}`,
        `Home care: ${activePrescription.selfCareGuidance.join('; ')}`,
        activePrescription.extractedMedicines?.length
          ? `Medicines: ${activePrescription.extractedMedicines.map((m) => `${m.name} (${m.dosageQuantity}, ${m.scheduledTime}, ${m.mealInstruction})`).join('; ')}`
          : '',
      ]
        .filter(Boolean)
        .join('\n');

      const res = await fetch('/api/prescription-qa', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: q,
          prescriptionContext: rxSummary,
          patientContext: [profile.age ? `Age ${profile.age}` : '', profile.allergies ? `Allergies: ${profile.allergies}` : '']
            .filter(Boolean)
            .join(', '),
          preferredLanguage: displayLang,
          history: qaMessages,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not answer right now.');
      }
      const replyMsg: ChatMessage = {
        id: makeSafeId('qa'),
        role: 'assistant',
        text: String(data.reply || ''),
        createdAt: new Date().toISOString(),
        language: data.language === 'hi' ? 'hi' : 'en',
      };
      setQaMessages((prev) => [...prev, replyMsg]);
    } catch (err) {
      setQaError(err instanceof Error ? err.message : 'Unable to answer right now.');
    } finally {
      setQaSending(false);
    }
  };

  const visibleExtractedMeds =
    pendingExtractedMeds.length > 0
      ? pendingExtractedMeds
      : activePrescription?.extractedMedicines ?? [];

  const hindi = activePrescription?.hindiTranslation;
  const showingHindi = displayLang === 'hi' && Boolean(hindi);

  const displayedProblemName = showingHindi ? hindi!.conditionName : activePrescription?.conditionName || '';
  const displayedProblemSummary = showingHindi ? hindi!.diagnosisSummary : activePrescription?.diagnosisSummary || '';
  const displayedCauses = showingHindi ? hindi!.possibleCauses : activePrescription?.possibleCauses || [];
  const displayedPrevention = showingHindi
    ? hindi!.preventionGuidance
    : activePrescription?.preventionGuidance && activePrescription.preventionGuidance.length > 0
      ? activePrescription.preventionGuidance
      : [
          'Finish the prescribed medicine days fully unless your doctor asks you to stop.',
          'Avoid triggers mentioned by your doctor (dust, cold drinks, or heavy strain) until you recover.',
        ];
  const displayedWhatToDoMedical = showingHindi ? hindi!.medicalGuidance : activePrescription?.medicalGuidance || [];
  const displayedWhatToDoHome = showingHindi ? hindi!.selfCareGuidance : activePrescription?.selfCareGuidance || [];

  const fullSummarySpeechText = activePrescription
    ? [
        displayedProblemName,
        displayedProblemSummary,
        displayedCauses.join('. '),
        displayedPrevention.join('. '),
        displayedWhatToDoMedical.join('. '),
        displayedWhatToDoHome.join('. '),
      ]
        .filter(Boolean)
        .join('. ')
    : '';

  return (
    <div className="space-y-7">
      {/* Capture / Upload Hero */}
      <section className="glass-panel rounded-3xl overflow-hidden">
        <div className="relative p-6 lg:p-7 border-b border-white/75 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          {!bannerImgFailed && (
            <img
              src="/src/assets/images/medicine_explainer_banner_1797426686889.jpg"
              alt=""
              aria-hidden="true"
              onError={() => setBannerImgFailed(true)}
              className="absolute inset-0 w-full h-full object-cover opacity-20 pointer-events-none select-none"
            />
          )}
          <div className="relative z-10">
            <p className="text-xs font-semibold text-[#0F766E] mb-1">
              Simple English &amp; Hindi · Listen Aloud
            </p>
            <h1 className="text-2xl lg:text-3xl font-bold text-[#102421]">Medicine Explainer</h1>
            <p className="text-sm text-[#3B524E] mt-1 max-w-2xl">
              Upload or photograph any prescription to read what the problem is, what caused it, how to prevent getting worse, and what to do — plus ask questions right alongside it.
            </p>
          </div>
          <div className="relative z-10 flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleOpenCamera}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0F766E] text-white text-sm font-semibold hover:bg-[#0D625B] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Camera className="w-4 h-4" />
              Use Camera
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/90 border border-white text-[#102421] text-sm font-medium hover:bg-white transition-colors cursor-pointer whitespace-nowrap"
            >
              <ImageUp className="w-4 h-4 text-[#0F766E]" />
              Upload Photo
            </button>
            <button
              type="button"
              onClick={handleLoadSamplePrescription}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/70 border border-white text-[#102421] text-sm font-medium hover:bg-white transition-colors cursor-pointer whitespace-nowrap"
            >
              <FilePlus2 className="w-4 h-4 text-[#0F766E]" />
              Load Sample Rx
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
            <div role="status" className="p-3 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] text-xs text-[#B45309]">
              {cameraError}
            </div>
          )}

          {cameraOpen && (
            <div className="rounded-2xl overflow-hidden border border-white bg-[#0F172A]">
              <video ref={videoRef} playsInline muted className="w-full max-h-[360px] object-contain mx-auto" />
              <div className="p-4 bg-white/95 flex items-center justify-between gap-3">
                <span className="text-xs text-[#47605C]">Hold the prescription steady inside the frame.</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={stopCameraStream}
                    className="px-3.5 py-2 rounded-lg border border-[#CBD5E1] text-xs font-medium text-[#102421] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleCapturePhoto}
                    className="px-4 py-2 rounded-lg bg-[#0F766E] text-white text-xs font-semibold cursor-pointer"
                  >
                    Capture Photo
                  </button>
                </div>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
            <div className="lg:col-span-5">
              {previewDataUrl ? (
                <div className="relative rounded-2xl border border-white bg-white/75 overflow-hidden">
                  <img
                    src={previewDataUrl}
                    alt="Selected prescription preview"
                    className="w-full max-h-60 object-contain mx-auto"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setPreviewDataUrl(null);
                      setImagePayload(null);
                    }}
                    aria-label="Clear selected prescription image"
                    className="absolute top-2.5 right-2.5 w-8 h-8 rounded-full bg-white/95 border border-[#CBD5E1] flex items-center justify-center text-[#102421] cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <div className="h-44 rounded-2xl border border-dashed border-[#94A3B8]/60 bg-white/50 flex flex-col items-center justify-center p-5 text-center">
                  <ImageUp className="w-7 h-7 text-[#0F766E] mb-2" />
                  <p className="text-sm font-medium text-[#102421]">No prescription photo chosen yet</p>
                  <p className="text-xs text-[#47605C] mt-1">
                    Tap Use Camera, Upload Photo, or Load Sample Rx above.
                  </p>
                </div>
              )}
            </div>

            <div className="lg:col-span-7 space-y-4">
              <div>
                <h2 className="text-base font-semibold text-[#102421]">Plain-Words Explanation + Q&amp;A</h2>
                <p className="text-sm text-[#47605C] leading-relaxed mt-1">
                  We turn confusing doctor handwriting into everyday words: what the issue is, what caused it, what to avoid, what to do next, and every medicine timing you can save in one click.
                </p>
              </div>

              {analyzeError && (
                <div role="alert" className="p-3.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#B91C1C]">
                  {analyzeError}
                </div>
              )}

              <button
                type="button"
                onClick={handleAnalyzePrescription}
                disabled={analyzing || !imagePayload}
                className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#0F766E] text-white text-sm font-semibold hover:bg-[#0D625B] disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
              >
                {analyzing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Reading Prescription...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    Explain This Prescription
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
          <span className="text-xs font-semibold text-[#47605C] mr-1">Saved ({prescriptions.length}):</span>
          {prescriptions.map((item) => {
            const isSelected = activePrescription?.id === item.id;
            return (
              <div
                key={item.id}
                className={`inline-flex items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors ${
                  isSelected
                    ? 'bg-white border-[#0F766E]/40 text-[#0F4C45] shadow-xs'
                    : 'bg-white/55 border-white text-[#334155] hover:bg-white/85'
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
                  className="ml-1 text-[#64748B] hover:text-[#B91C1C] cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })}
        </section>
      )}

      {/* Side-by-Side Structured Simple Explanation + Companion Q&A Chat */}
      {activePrescription ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* LEFT: Simple 4-Section Explanation Card */}
          <section className="lg:col-span-7 glass-panel rounded-3xl p-6 lg:p-7 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-white/75">
              <div>
                <p className="text-xs text-[#47605C] tabular-nums">
                  {activePrescription.recordedDate} · {activePrescription.title}
                </p>
                <h2 className="text-2xl font-bold text-[#102421] mt-1">
                  {displayedProblemName}
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {/* English / Hindi Toggle */}
                <div className="inline-flex items-center p-1 rounded-xl bg-white/75 border border-white text-xs">
                  <button
                    type="button"
                    onClick={() => setDisplayLang('en')}
                    className={`px-2.5 py-1 rounded-lg font-semibold cursor-pointer ${
                      displayLang === 'en' ? 'bg-[#0F766E] text-white' : 'text-[#334155]'
                    }`}
                  >
                    English
                  </button>
                  <button
                    type="button"
                    disabled={!hindi}
                    onClick={() => setDisplayLang('hi')}
                    title={hindi ? 'Switch to Hindi' : 'Scan a new prescription to generate Hindi view'}
                    className={`px-2.5 py-1 rounded-lg font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-45 ${
                      displayLang === 'hi' ? 'bg-[#0F766E] text-white' : 'text-[#334155]'
                    }`}
                  >
                    <Languages className="w-3 h-3" />
                    हिन्दी
                  </button>
                </div>

                {/* Listen Aloud Button */}
                {isSpeechSupported() && (
                  <button
                    type="button"
                    onClick={() =>
                      handleSpeakSection('main-summary', fullSummarySpeechText, showingHindi ? 'hi' : 'en')
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/85 border border-white text-xs font-semibold text-[#0F766E] hover:bg-white cursor-pointer whitespace-nowrap"
                  >
                    {speakingKey === 'main-summary' ? (
                      <>
                        <Square className="w-3.5 h-3.5" />
                        Stop
                      </>
                    ) : (
                      <>
                        <Volume2 className="w-3.5 h-3.5" />
                        Listen
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>

            {/* 1. What is the problem */}
            <div className="p-4 rounded-2xl bg-white/75 border border-white">
              <h3 className="text-xs font-bold uppercase tracking-wide text-[#0F766E] mb-1.5">
                {showingHindi ? '1. समस्या क्या है' : '1. What Is the Problem'}
              </h3>
              <p className="text-sm text-[#102421] leading-relaxed">
                {displayedProblemSummary}
              </p>
            </div>

            {/* 2. What caused it */}
            <div className="p-4 rounded-2xl bg-[#FEF8F2]/85 border border-[#F5DEC2]">
              <h3 className="text-xs font-bold uppercase tracking-wide text-[#B45309] mb-2">
                {showingHindi ? '2. यह क्यों हुआ' : '2. What Caused It'}
              </h3>
              <ul className="space-y-1.5 text-sm text-[#4A3724]">
                {displayedCauses.map((cause) => (
                  <li key={cause} className="flex items-start gap-2">
                    <span className="text-[#C26D18] font-bold">·</span>
                    <span>{cause}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* 3. How to prevent it from getting worse */}
            <div className="p-4 rounded-2xl bg-[#FDF4F5]/85 border border-[#F5CCD2]">
              <h3 className="text-xs font-bold uppercase tracking-wide text-[#B91C1C] mb-2">
                {showingHindi ? '3. इसे बढ़ने से कैसे रोकें' : '3. What to Avoid & How to Prevent Worsening'}
              </h3>
              <ul className="space-y-1.5 text-sm text-[#4A252A]">
                {displayedPrevention.map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <span className="text-[#C83E4D] font-bold">·</span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* 4. What to do */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 rounded-2xl bg-[#F0FAF8]/90 border border-[#BCE5DD]">
                <h3 className="text-xs font-bold uppercase tracking-wide text-[#0F4C45] mb-2">
                  {showingHindi ? '4A. दवा और डॉक्टर की सलाह' : '4A. What to Do (Doctor Steps)'}
                </h3>
                <ul className="space-y-1.5 text-sm text-[#243E3A]">
                  {displayedWhatToDoMedical.map((step) => (
                    <li key={step} className="flex items-start gap-2">
                      <span className="text-[#0F766E] font-bold">·</span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="p-4 rounded-2xl bg-[#F2FBF5]/90 border border-[#C3E9CE]">
                <h3 className="text-xs font-bold uppercase tracking-wide text-[#166534] mb-2">
                  {showingHindi ? '4B. घर पर अपना ध्यान कैसे रखें' : '4B. What to Do From Your Side'}
                </h3>
                <ul className="space-y-1.5 text-sm text-[#243E3A]">
                  {displayedWhatToDoHome.map((step) => (
                    <li key={step} className="flex items-start gap-2">
                      <span className="text-[#15803D] font-bold">·</span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Detected Medicines Quick Save */}
            {visibleExtractedMeds.length > 0 && (
              <div className="border-t border-white/75 pt-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-semibold text-[#102421]">
                      Medicines Found ({visibleExtractedMeds.length})
                    </h3>
                    <p className="text-xs text-[#47605C]">Add these directly to your Medicines schedule.</p>
                  </div>
                  <button
                    type="button"
                    onClick={handleAddMedsToSchedule}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0F766E] text-white text-xs font-semibold hover:bg-[#0D625B] cursor-pointer whitespace-nowrap"
                  >
                    <Pill className="w-3.5 h-3.5" />
                    Save to My Medicines
                  </button>
                </div>
                <div className="divide-y divide-white/80 rounded-2xl bg-white/65 border border-white px-4">
                  {visibleExtractedMeds.map((m, idx) => (
                    <div key={`${m.name}-${idx}`} className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-[#102421]">{m.name}</span>
                      <span className="text-[#47605C] tabular-nums">
                        {m.dosageQuantity} · {m.timingSlot} ({m.scheduledTime}) · {m.mealInstruction}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {medsAddedNotice && (
              <div role="status" className="p-3 rounded-xl bg-[#ECFDF5] border border-[#BBF7D0] text-xs text-[#15803D] flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{medsAddedNotice}</span>
              </div>
            )}

            {/* Quick Symptom Follow-up Refinement */}
            <div className="border-t border-white/75 pt-5">
              <p className="text-xs font-semibold text-[#102421] mb-2">
                Quick check-in questions for you:
              </p>
              <ul className="space-y-1 text-xs text-[#47605C] mb-3">
                {activePrescription.symptomQuestions.map((q, i) => (
                  <li key={q}>
                    <span className="font-mono font-semibold text-[#0F766E] mr-1.5">0{i + 1}.</span>
                    {q}
                  </li>
                ))}
              </ul>
              <form onSubmit={handleRefineDiagnosis} className="space-y-2.5">
                <textarea
                  rows={2}
                  value={symptomAnswers}
                  onChange={(e) => setSymptomAnswers(e.target.value)}
                  maxLength={1000}
                  placeholder="Share how you feel right now for tailored next steps..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white/85 border border-white text-sm text-[#102421] focus:outline-none focus:ring-2 focus:ring-[#0F766E]/25"
                />
                {refineError && <p role="alert" className="text-xs text-[#B91C1C]">{refineError}</p>}
                <button
                  type="submit"
                  disabled={refining}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#4338CA] text-white text-xs font-semibold hover:bg-[#3730A3] disabled:opacity-50 cursor-pointer"
                >
                  {refining ? 'Updating...' : 'Update Advice with My Answers'}
                </button>
              </form>
              {activePrescription.refinedAdvice && (
                <div className="mt-3 p-4 rounded-xl bg-[#EEF2FF]/90 border border-[#C7D2FE] text-sm text-[#102421] whitespace-pre-line leading-relaxed">
                  {activePrescription.refinedAdvice}
                </div>
              )}
            </div>
          </section>

          {/* RIGHT: Companion Side-by-Side Q&A Chat */}
          <aside className="lg:col-span-5 glass-panel rounded-3xl p-5 lg:p-6 flex flex-col min-h-[540px] lg:sticky lg:top-24">
            <div className="flex items-center justify-between gap-2 pb-3.5 border-b border-white/75">
              <div className="flex items-center gap-2">
                <MessageCircleQuestion className="w-5 h-5 text-[#0F766E]" />
                <div>
                  <h2 className="text-base font-semibold text-[#102421]">Ask About This Prescription</h2>
                  <p className="text-[11px] text-[#47605C]">English &amp; Hindi questions welcome</p>
                </div>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto py-4 space-y-3 max-h-[380px] pr-1">
              {qaMessages.length === 0 ? (
                <div className="space-y-3">
                  <p className="text-xs text-[#47605C] bg-white/65 border border-white rounded-xl p-3.5 leading-relaxed">
                    Not sure about a medicine name, food rule, or side effect? Ask below in simple English or Hindi!
                  </p>
                  <div className="space-y-1.5">
                    {[
                      'Can I take this medicine before or after food?',
                      'What if I miss one dose by mistake?',
                      'क्या इन दवाइयों के साथ कोई परहेज करना है?',
                    ].map((sampleQ) => (
                      <button
                        key={sampleQ}
                        type="button"
                        onClick={() => setQaInput(sampleQ)}
                        className="w-full text-left p-2.5 rounded-xl bg-white/75 border border-white hover:bg-white text-xs font-medium text-[#102421] cursor-pointer"
                      >
                        {sampleQ}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                qaMessages.map((msg) => {
                  const isUser = msg.role === 'user';
                  const isSpeaking = speakingKey === msg.id;
                  return (
                    <div key={msg.id} className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}>
                      <div
                        className={`max-w-[90%] rounded-2xl px-3.5 py-2.5 text-xs sm:text-sm leading-relaxed ${
                          isUser
                            ? 'bg-[#0F766E] text-white'
                            : 'bg-white/90 border border-white text-[#102421]'
                        }`}
                      >
                        <p className="whitespace-pre-line">{msg.text}</p>
                        {!isUser && isSpeechSupported() && (
                          <button
                            type="button"
                            onClick={() => handleSpeakSection(msg.id, msg.text, msg.language ?? 'en')}
                            className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-semibold text-[#0F766E] cursor-pointer"
                          >
                            {isSpeaking ? (
                              <>
                                <Square className="w-3 h-3" />
                                Stop
                              </>
                            ) : (
                              <>
                                <Volume2 className="w-3.5 h-3.5" />
                                Listen
                              </>
                            )}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
              {qaSending && (
                <div className="text-xs text-[#47605C] inline-flex items-center gap-2 bg-white/75 rounded-xl px-3 py-2">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#0F766E]" />
                  Writing simple answer...
                </div>
              )}
            </div>

            {qaError && (
              <p role="alert" className="mb-2 text-xs text-[#B91C1C]">
                {qaError}
              </p>
            )}

            <form onSubmit={handleAskPrescriptionQuestion} className="pt-3 border-t border-white/75 flex items-center gap-2">
              <input
                type="text"
                value={qaInput}
                onChange={(e) => setQaInput(e.target.value)}
                maxLength={800}
                placeholder="Ask a question about these medicines..."
                className="flex-1 px-3.5 py-2.5 rounded-xl bg-white/85 border border-white text-xs sm:text-sm text-[#102421] focus:outline-none focus:ring-2 focus:ring-[#0F766E]/30"
              />
              <button
                type="submit"
                disabled={qaSending || !qaInput.trim()}
                aria-label="Send prescription question"
                className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#0F766E] text-white text-xs font-semibold hover:bg-[#0D625B] disabled:opacity-50 inline-flex items-center gap-1 cursor-pointer shrink-0"
              >
                <Send className="w-3.5 h-3.5" />
                Ask
              </button>
            </form>
          </aside>
        </div>
      ) : (
        <section className="glass-panel rounded-3xl p-10 text-center">
          <p className="text-base font-semibold text-[#102421]">No prescription explained yet</p>
          <p className="text-sm text-[#47605C] mt-1">
            Upload a prescription photo above to see a clear English &amp; Hindi breakdown right next to a live Q&amp;A helper.
          </p>
        </section>
      )}
    </div>
  );
};
