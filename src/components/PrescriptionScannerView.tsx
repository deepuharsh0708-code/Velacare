import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  FilePlus2,
  ImageUp,
  Loader2,
  MessageSquareHeart,
  Pill,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type {
  ExtractedMedicineDraft,
  PrescriptionRecord,
  UserProfile,
} from '../types/health';
import { generateSamplePrescriptionDataUrl } from '../data/demoSeed';
import { getTodayIsoDate, makeSafeId } from '../utils/healthLogic';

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

  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [previewDataUrl, setPreviewDataUrl] = useState<string | null>(null);
  const [imagePayload, setImagePayload] = useState<{ base64: string; mimeType: string } | null>(null);

  const [analyzing, setAnalyzing] = useState(false);
  const [analyzeError, setAnalyzeError] = useState<string | null>(null);

  const [selectedId, setSelectedId] = useState<string>(prescriptions[0]?.id ?? '');
  const [pendingExtractedMeds, setPendingExtractedMeds] = useState<ExtractedMedicineDraft[]>([]);
  const [medsAddedNotice, setMedsAddedNotice] = useState<string | null>(null);

  const [symptomAnswers, setSymptomAnswers] = useState('');
  const [refining, setRefining] = useState(false);
  const [refineError, setRefineError] = useState<string | null>(null);

  const activePrescription =
    prescriptions.find((p) => p.id === selectedId) ?? prescriptions[0] ?? null;

  useEffect(() => {
    if (activePrescription) {
      setSymptomAnswers(activePrescription.answeredSymptoms || '');
    }
  }, [activePrescription?.id]);

  useEffect(() => {
    return () => {
      stopCameraStream();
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
      setCameraError('Live camera access was blocked or unavailable. You can use Gallery Upload or mobile camera capture instead.');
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
      setAnalyzeError('Please select a JPEG, PNG, or WebP prescription photo.');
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
      setAnalyzeError('Please capture a photo, upload from gallery, or load the sample prescription first.');
      return;
    }
    setAnalyzing(true);
    setAnalyzeError(null);
    setMedsAddedNotice(null);

    try {
      const contextParts = [
        profile.age ? `Age: ${profile.age}` : '',
        profile.allergies ? `Allergies: ${profile.allergies}` : '',
        profile.conditions ? `Known conditions: ${profile.conditions}` : '',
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
        throw new Error(data.error || 'Failed to analyze prescription.');
      }

      const newRecord: PrescriptionRecord = {
        id: makeSafeId('rx'),
        ownerId: uid,
        title: data.title || 'Uploaded Prescription',
        recordedDate: getTodayIsoDate(),
        conditionName: data.conditionName || 'Clinical Review',
        diagnosisSummary: data.diagnosisSummary || '',
        possibleCauses: Array.isArray(data.possibleCauses) ? data.possibleCauses : [],
        medicalGuidance: Array.isArray(data.medicalGuidance) ? data.medicalGuidance : [],
        selfCareGuidance: Array.isArray(data.selfCareGuidance) ? data.selfCareGuidance : [],
        symptomQuestions: Array.isArray(data.symptomQuestions) ? data.symptomQuestions : [],
        answeredSymptoms: '',
        refinedAdvice: '',
        status: 'active',
        extractedMedicines: Array.isArray(data.extractedMedicines) ? data.extractedMedicines : [],
      };

      await onSavePrescription(newRecord);
      setSelectedId(newRecord.id);
      setPendingExtractedMeds(newRecord.extractedMedicines ?? []);
      setSymptomAnswers('');
    } catch (err) {
      setAnalyzeError(err instanceof Error ? err.message : 'Unable to analyze prescription.');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleRefineDiagnosis = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePrescription) return;
    if (!symptomAnswers.trim()) {
      setRefineError('Please enter brief answers to the symptom questions above.');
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
        throw new Error(data.error || 'Unable to refine symptom advice.');
      }
      const advice = [
        data.refinedAdvice,
        Array.isArray(data.updatedSelfCare) && data.updatedSelfCare.length > 0
          ? `Tailored actions: ${data.updatedSelfCare.join(' · ')}`
          : '',
      ]
        .filter(Boolean)
        .join('\n\n');
      await onUpdateRefinement(activePrescription.id, symptomAnswers.trim(), advice);
    } catch (err) {
      setRefineError(err instanceof Error ? err.message : 'Unable to refine advice.');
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
    setMedsAddedNotice(`Added ${medsToAdd.length} medicine${medsToAdd.length === 1 ? '' : 's'} to your daily schedule.`);
    setPendingExtractedMeds([]);
  };

  const visibleExtractedMeds =
    pendingExtractedMeds.length > 0
      ? pendingExtractedMeds
      : activePrescription?.extractedMedicines ?? [];

  return (
    <div className="space-y-8">
      {/* Capture / Upload Workbench */}
      <section className="bg-white border border-[#DCE5E2] border-t-2 border-t-[#0F766E] rounded-2xl p-6 lg:p-8">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-6 border-b border-[#E2E8E5]">
          <div>
            <p className="text-xs font-semibold text-[#0F766E] mb-1">Camera &amp; Gallery AI Translation</p>
            <h1 className="text-2xl font-semibold text-[#132320]">Prescription Diagnosis Scanner</h1>
            <p className="text-sm text-[#4E615D] mt-1">
              Use your camera or upload from gallery to decode what happened, possible causes, symptom follow-ups, medical guidance, and self-care steps.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleOpenCamera}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#0F766E] text-white text-sm font-medium hover:bg-[#115E59] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Camera className="w-4 h-4" />
              Use Camera
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-white border border-[#CBD5E1] text-[#132320] text-sm font-medium hover:bg-[#F1F5F4] transition-colors cursor-pointer whitespace-nowrap"
            >
              <ImageUp className="w-4 h-4" />
              Upload from Gallery
            </button>
            <button
              type="button"
              onClick={handleLoadSamplePrescription}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#F7F9F8] border border-[#CBD5E1] text-[#132320] text-sm font-medium hover:bg-[#EBF0EE] transition-colors cursor-pointer whitespace-nowrap"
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

        {cameraError && (
          <div role="status" className="mt-4 p-3 rounded-lg bg-[#FFFBEB] border border-[#FDE68A] text-xs text-[#B45309]">
            {cameraError}
          </div>
        )}

        {cameraOpen && (
          <div className="mt-6 rounded-xl overflow-hidden border border-[#CBD5E1] bg-[#0F172A] relative">
            <video
              ref={videoRef}
              playsInline
              muted
              className="w-full max-h-[380px] object-contain mx-auto"
            />
            <div className="p-4 bg-white border-t border-[#E2E8E5] flex items-center justify-between gap-3">
              <span className="text-xs text-[#4E615D]">Align the handwritten or printed prescription inside the frame.</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={stopCameraStream}
                  className="px-3.5 py-2 rounded-lg border border-[#CBD5E1] text-xs font-medium text-[#132320] hover:bg-[#F1F5F4] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleCapturePhoto}
                  className="px-4 py-2 rounded-lg bg-[#0F766E] text-white text-xs font-medium hover:bg-[#115E59] cursor-pointer"
                >
                  Capture Photo
                </button>
              </div>
            </div>
          </div>
        )}

        <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-5">
            {previewDataUrl ? (
              <div className="relative rounded-xl border border-[#E2E8E5] bg-[#F7F9F8] overflow-hidden">
                <img
                  src={previewDataUrl}
                  alt="Selected prescription preview"
                  className="w-full max-h-72 object-contain mx-auto"
                />
                <button
                  type="button"
                  onClick={() => {
                    setPreviewDataUrl(null);
                    setImagePayload(null);
                  }}
                  aria-label="Clear selected prescription image"
                  className="absolute top-2.5 right-2.5 w-8 h-8 rounded-full bg-white/90 border border-[#CBD5E1] flex items-center justify-center text-[#132320] hover:bg-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="h-52 rounded-xl border border-dashed border-[#CBD5E1] bg-[#F7F9F8] flex flex-col items-center justify-center p-6 text-center">
                <ImageUp className="w-8 h-8 text-[#0F766E] mb-2" />
                <p className="text-sm font-medium text-[#132320]">No prescription image selected</p>
                <p className="text-xs text-[#4E615D] mt-1">
                  Capture via camera, pick from gallery, or load the sample prescription above.
                </p>
              </div>
            )}
          </div>

          <div className="lg:col-span-7 space-y-4">
            <div className="space-y-1.5">
              <h2 className="text-base font-semibold text-[#132320]">Ready for AI Clinical Translation</h2>
              <p className="text-sm text-[#4E615D] leading-relaxed">
                Our analyzer reads handwritten or printed prescriptions, identifies the underlying condition and likely causes, generates clarifying symptom questions, separates clinical next steps from home self-care, and detects medicines for your schedule.
              </p>
            </div>

            {analyzeError && (
              <div role="alert" className="p-3.5 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#B91C1C]">
                {analyzeError}
              </div>
            )}

            <button
              type="button"
              onClick={handleAnalyzePrescription}
              disabled={analyzing || !imagePayload}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-[#0F766E] text-white text-sm font-medium hover:bg-[#115E59] disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              {analyzing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Analyzing Prescription...
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  Analyze Prescription
                </>
              )}
            </button>
          </div>
        </div>
      </section>

      {/* Saved Prescriptions Selector + Structured Diagnosis */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <aside className="lg:col-span-4 bg-white border border-[#E2E8E5] rounded-2xl p-5">
          <h2 className="text-base font-semibold text-[#132320] pb-3 border-b border-[#E2E8E5]">
            Saved Diagnoses ({prescriptions.length})
          </h2>
          {prescriptions.length === 0 ? (
            <p className="py-6 text-sm text-[#4E615D]">
              Your analyzed prescriptions will appear here for future reference.
            </p>
          ) : (
            <ul className="divide-y divide-[#E2E8E5] mt-1">
              {prescriptions.map((item) => {
                const isSelected = activePrescription?.id === item.id;
                return (
                  <li key={item.id} className="py-3 flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedId(item.id)}
                      className={`text-left flex-1 rounded-lg p-2 transition-colors cursor-pointer ${
                        isSelected ? 'bg-[#F0FDFA] text-[#0F766E]' : 'hover:bg-[#F7F9F8] text-[#132320]'
                      }`}
                    >
                      <p className="text-sm font-semibold truncate">{item.conditionName}</p>
                      <p className="text-xs text-[#4E615D] mt-0.5 tabular-nums">
                        {item.recordedDate} · {item.title}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeletePrescription(item.id)}
                      aria-label={`Delete diagnosis ${item.conditionName}`}
                      className="min-h-[36px] min-w-[36px] flex items-center justify-center text-[#64748B] hover:text-[#B91C1C] cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </aside>

        <section className="lg:col-span-8 bg-white border border-[#E2E8E5] rounded-2xl p-6 lg:p-8">
          {!activePrescription ? (
            <div className="py-12 text-center">
              <p className="text-base font-medium text-[#132320]">No diagnosis selected</p>
              <p className="text-sm text-[#4E615D] mt-1">
                Scan a prescription above to view the exact problem, causes, symptom questions, and care steps.
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="pb-5 border-b border-[#E2E8E5]">
                <p className="text-xs text-[#4E615D] tabular-nums">
                  {activePrescription.recordedDate} · {activePrescription.title}
                </p>
                <h2 className="text-2xl font-semibold text-[#132320] mt-1">
                  {activePrescription.conditionName}
                </h2>
                <p className="text-sm text-[#334155] leading-relaxed mt-3">
                  {activePrescription.diagnosisSummary}
                </p>
              </div>

              {/* Possible Causes */}
              <div className="p-4 rounded-xl bg-[#FEF8F2] border border-[#F5DEC2]">
                <h3 className="text-sm font-semibold text-[#9A4E0B] mb-2.5">
                  What Could Have Caused This
                </h3>
                <ul className="space-y-2 text-sm text-[#5C4530]">
                  {activePrescription.possibleCauses.map((cause) => (
                    <li key={cause} className="flex items-start gap-2.5">
                      <span className="text-[#C26D18] font-bold">·</span>
                      <span>{cause}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Medical Terms vs Self Care */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
                <div className="p-4 rounded-xl bg-[#F1F9F7] border border-[#CBE7E1]">
                  <h3 className="text-sm font-semibold text-[#0F4C45] mb-2.5">
                    What to Do Medically
                  </h3>
                  <ul className="space-y-2 text-sm text-[#334155]">
                    {activePrescription.medicalGuidance.map((step) => (
                      <li key={step} className="flex items-start gap-2.5">
                        <span className="text-[#0F766E] font-bold">·</span>
                        <span>{step}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="p-4 rounded-xl bg-[#F2FBF5] border border-[#CBEAD5]">
                  <h3 className="text-sm font-semibold text-[#166534] mb-2.5">
                    What to Do From Your Own Side
                  </h3>
                  <ul className="space-y-2 text-sm text-[#334155]">
                    {activePrescription.selfCareGuidance.map((step) => (
                      <li key={step} className="flex items-start gap-2.5">
                        <span className="text-[#15803D] font-bold">·</span>
                        <span>{step}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Detected Medicines Action */}
              {visibleExtractedMeds.length > 0 && (
                <div className="border-t border-[#E2E8E5] pt-6">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-3">
                    <div>
                      <h3 className="text-sm font-semibold text-[#132320]">
                        Medicines Detected on Prescription ({visibleExtractedMeds.length})
                      </h3>
                      <p className="text-xs text-[#4E615D]">
                        Save these directly into your daily Medicine Schedule with timings and quantity.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleAddMedsToSchedule}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0F766E] text-white text-xs font-medium hover:bg-[#115E59] cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <Pill className="w-3.5 h-3.5" />
                      Save to My Medicines
                    </button>
                  </div>
                  <div className="divide-y divide-[#E2E8E5] border border-[#E2E8E5] rounded-xl px-4">
                    {visibleExtractedMeds.map((m, idx) => (
                      <div key={`${m.name}-${idx}`} className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-[#132320]">{m.name}</span>
                        <span className="text-[#4E615D] tabular-nums">
                          {m.dosageQuantity} · {m.timingSlot} ({m.scheduledTime}) · {m.mealInstruction}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {medsAddedNotice && (
                <div role="status" className="p-3 rounded-lg bg-[#ECFDF5] border border-[#BBF7D0] text-xs text-[#15803D] flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{medsAddedNotice}</span>
                </div>
              )}

              {/* Symptom Follow-up Questions */}
              <div className="border-t border-[#E2E8E5] pt-6">
                <div className="flex items-center gap-2 mb-2">
                  <MessageSquareHeart className="w-4 h-4 text-[#3B5BDB]" />
                  <h3 className="text-sm font-semibold text-[#132320]">
                    Symptom Check Questions
                  </h3>
                </div>
                <ul className="space-y-2 text-sm text-[#4E615D] mb-4">
                  {activePrescription.symptomQuestions.map((q, i) => (
                    <li key={q}>
                      <span className="font-mono text-xs font-semibold text-[#3B5BDB] mr-2">0{i + 1}.</span>
                      {q}
                    </li>
                  ))}
                </ul>

                <form onSubmit={handleRefineDiagnosis} className="space-y-3">
                  <label htmlFor="symptom-answers-input" className="block text-xs font-medium text-[#4E615D]">
                    Share how you feel right now to personalize this guidance:
                  </label>
                  <textarea
                    id="symptom-answers-input"
                    rows={3}
                    value={symptomAnswers}
                    onChange={(e) => setSymptomAnswers(e.target.value)}
                    maxLength={1000}
                    placeholder="e.g., Mild cheek pressure when bending forward, fever dropped to 99°F, no stomach upset so far."
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#CBD5E1] text-sm text-[#132320] focus:outline-none focus:ring-2 focus:ring-[#3B5BDB]/25 focus:border-[#3B5BDB]"
                  />
                  {refineError && (
                    <p role="alert" className="text-xs text-[#B91C1C]">{refineError}</p>
                  )}
                  <button
                    type="submit"
                    disabled={refining}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#3B5BDB] text-white text-xs font-medium hover:bg-[#2F4AC4] disabled:opacity-50 cursor-pointer"
                  >
                    {refining ? 'Updating Guidance...' : 'Refine Advice with My Answers'}
                  </button>
                </form>

                {activePrescription.refinedAdvice && (
                  <div className="mt-4 p-4 rounded-xl bg-[#EEF2FF] border border-[#C7D2FE]">
                    <p className="text-xs font-semibold text-[#2F4AC4] mb-1">
                      Personalized Follow-up Advice
                    </p>
                    <p className="text-sm text-[#132320] whitespace-pre-line leading-relaxed">
                      {activePrescription.refinedAdvice}
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
