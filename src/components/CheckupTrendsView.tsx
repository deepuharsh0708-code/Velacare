import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Download,
  FileUp,
  Loader2,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type { CheckupReport, TrendAnalysisResult, UserProfile } from '../types/health';
import {
  buildHealthProgressSeries,
  buildHealthStatusPieData,
  getTodayIsoDate,
  makeSafeId,
  sortCheckupsChronologically,
} from '../utils/healthLogic';
import { SITE_STRINGS, type AppLanguage } from '../utils/i18n';
import { compressImageFile } from '../utils/imageCompress';
import { exportTrendReportPdf } from '../utils/pdfExport';
import { HealthProgressLineChart, HealthStatusPieChart } from './HealthCharts';

interface CheckupTrendsViewProps {
  uid: string;
  appLanguage: AppLanguage;
  profile: UserProfile;
  checkups: CheckupReport[];
  trendAnalysis: TrendAnalysisResult | null;
  onAddCheckup: (report: CheckupReport) => Promise<void>;
  onDeleteCheckup: (id: string) => Promise<void>;
  onSetTrendAnalysis: (result: TrendAnalysisResult) => void;
}

const ACCEPTED_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
]);

export const CheckupTrendsView: React.FC<CheckupTrendsViewProps> = ({
  uid,
  appLanguage,
  profile,
  checkups,
  trendAnalysis,
  onAddCheckup,
  onDeleteCheckup,
  onSetTrendAnalysis,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [bannerImgFailed, setBannerImgFailed] = useState(false);

  const t = SITE_STRINGS[appLanguage].trends;

  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadNotice, setUploadNotice] = useState<string | null>(null);

  const [analyzingTrends, setAnalyzingTrends] = useState(false);
  const [trendError, setTrendError] = useState<string | null>(null);

  const sortedCheckups = sortCheckupsChronologically(checkups);
  const pieSlices = buildHealthStatusPieData(sortedCheckups, [], trendAnalysis);
  const progressPoints = buildHealthProgressSeries(sortedCheckups, []);

  const processUploadedReport = async (file: File) => {
    setUploadError(null);
    setUploadNotice(null);

    const inferredMime =
      file.type ||
      (file.name.toLowerCase().endsWith('.pdf') ? 'application/pdf' : '');

    if (!ACCEPTED_TYPES.has(inferredMime)) {
      setUploadError('Please upload a PDF file or a JPEG, PNG, or WebP photo of your checkup report.');
      return;
    }

    if (file.size > 12 * 1024 * 1024) {
      setUploadError('Please choose a report smaller than 12 MB.');
      return;
    }

    setUploading(true);

    try {
      let base64 = '';
      let payloadMime = inferredMime;

      if (inferredMime === 'application/pdf') {
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
          reader.onerror = () => reject(new Error('Could not read the selected file.'));
          reader.readAsDataURL(file);
        });
        base64 = dataUrl.split(',')[1] || '';
      } else {
        const compressed = await compressImageFile(file);
        base64 = compressed.base64;
        payloadMime = compressed.mimeType;
      }

      const response = await fetch('/api/extract-checkup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fileBase64: base64,
          mimeType: payloadMime,
          title: file.name.replace(/\.[^/.]+$/, ''),
          reportDate: getTodayIsoDate(),
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Could not read details from this report.');
      }

      const newReport: CheckupReport = {
        id: makeSafeId('chk'),
        ownerId: uid,
        title: String(data.title || file.name.replace(/\.[^/.]+$/, '') || 'Checkup Report'),
        reportDate: String(data.reportDate || getTodayIsoDate()),
        findingsSummary: String(data.findingsSummary || 'Checkup report added.'),
        markersText: String(data.markersText || ''),
      };

      await onAddCheckup(newReport);
      setUploadNotice(`Added "${newReport.title}" (${newReport.reportDate}) and updated your charts.`);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Unable to upload this checkup file.');
    } finally {
      setUploading(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void processUploadedReport(file);
    }
    e.target.value = '';
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void processUploadedReport(file);
    }
  };

  const handleAnalyzeTrends = async () => {
    if (sortedCheckups.length === 0) {
      setTrendError('Upload at least one PDF or photo report first.');
      return;
    }
    setAnalyzingTrends(true);
    setTrendError(null);
    try {
      const response = await fetch('/api/analyze-trends', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reports: sortedCheckups,
          uiLanguage: appLanguage,
          patientContext: [
            profile.age ? `Age ${profile.age}` : '',
            profile.conditions ? `Focus: ${profile.conditions}` : '',
          ]
            .filter(Boolean)
            .join(', '),
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Could not analyze checkup reports.');
      }
      onSetTrendAnalysis(data as TrendAnalysisResult);
    } catch (err) {
      setTrendError(err instanceof Error ? err.message : 'Unable to analyze checkup reports.');
    } finally {
      setAnalyzingTrends(false);
    }
  };

  const handleDownloadPdf = () => {
    if (!trendAnalysis) return;
    exportTrendReportPdf({
      profile,
      reports: sortedCheckups,
      analysis: trendAnalysis,
    });
  };

  return (
    <div className="space-y-6">
      {/* Header + Actions */}
      <section className="glass-card-amber rounded-3xl overflow-hidden relative p-6 lg:p-7 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        {!bannerImgFailed && (
          <img
            src="/src/assets/images/health_trends_editorial_1797426689512.jpg"
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            onError={() => setBannerImgFailed(true)}
            className="absolute inset-0 w-full h-full object-cover opacity-25 pointer-events-none select-none"
          />
        )}
        <div className="relative z-10">
          <p className="text-xs font-semibold text-[#FCD34D] mb-1">{t.eyebrow}</p>
          <h1 className="text-2xl lg:text-3xl font-bold text-[#F0FDFA]">{t.title}</h1>
          <p className="text-sm text-[#FEF3C7] mt-1 max-w-2xl">{t.subtitle}</p>
        </div>

        <div className="relative z-10 flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={handleAnalyzeTrends}
            disabled={analyzingTrends || sortedCheckups.length === 0}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#D97706] to-[#F59E0B] text-white text-sm font-semibold hover:opacity-95 disabled:opacity-45 transition-opacity cursor-pointer whitespace-nowrap"
          >
            {analyzingTrends ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                {t.checkingReports}
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                {t.runAnalysis}
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleDownloadPdf}
            disabled={!trendAnalysis}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/12 border border-white/20 text-[#F0FDFA] text-sm font-semibold hover:bg-white/20 disabled:opacity-45 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Download className="w-4 h-4 text-[#A5B4FC]" />
            {t.createPdf}
          </button>
        </div>
      </section>

      {trendError && (
        <div role="alert" className="p-3.5 rounded-xl bg-[#4C0519]/80 border border-[#FB7185]/35 text-xs text-[#FECDD3]">
          {trendError}
        </div>
      )}

      {/* Dynamic Pie + Progress Charts Side by Side */}
      <section aria-label="Checkup trend charts" className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <HealthStatusPieChart
          slices={pieSlices}
          title={t.pieTitle}
          subtitle={t.pieSubtitle}
          appLanguage={appLanguage}
        />
        <HealthProgressLineChart
          points={progressPoints}
          title={t.lineTitle}
          subtitle={t.lineSubtitle}
          appLanguage={appLanguage}
        />
      </section>

      {/* Plain-Language Trend Analysis Card */}
      {trendAnalysis && (
        <section className="glass-panel rounded-3xl p-6 lg:p-7 space-y-6">
          <div className="pb-4 border-b border-white/10">
            <div className="flex items-center gap-2 text-xs font-semibold">
              {trendAnalysis.overallStatus === 'Improving' ? (
                <span className="inline-flex items-center gap-1.5 text-[#34D399]">
                  <CheckCircle2 className="w-4 h-4" />
                  {t.directionImproving}
                </span>
              ) : trendAnalysis.overallStatus === 'Needs Attention' ? (
                <span className="inline-flex items-center gap-1.5 text-[#FDA4AF]">
                  <AlertTriangle className="w-4 h-4" />
                  {t.directionNeedsCare}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-[#FCD34D]">
                  <AlertTriangle className="w-4 h-4" />
                  {t.directionSteady}
                </span>
              )}
            </div>
            <h2 className="text-xl font-bold text-[#F0FDFA] mt-1">{trendAnalysis.headline}</h2>
            <p className="text-sm text-[#CBE7E3] leading-relaxed mt-2">{trendAnalysis.summary}</p>
          </div>

          {trendAnalysis.markerDeltas.length > 0 && (
            <div className="overflow-x-auto rounded-2xl bg-[#06181F]/80 border border-white/12">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-white/10 text-xs font-semibold text-[#9CD3CB]">
                    <th className="py-3 px-4">{t.colTest}</th>
                    <th className="py-3 px-4">{t.colEarlier}</th>
                    <th className="py-3 px-4">{t.colLatest}</th>
                    <th className="py-3 px-4">{t.colLevel}</th>
                    <th className="py-3 px-4">{t.colMeaning}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/8">
                  {trendAnalysis.markerDeltas.map((row) => (
                    <tr key={row.marker} className="hover:bg-white/5 transition-colors">
                      <td className="py-3 px-4 font-semibold text-[#F0FDFA]">{row.marker}</td>
                      <td className="py-3 px-4 font-mono text-xs text-[#9CD3CB] tabular-nums">{row.previousValue}</td>
                      <td className="py-3 px-4 font-mono text-xs font-semibold text-[#F0FDFA] tabular-nums">{row.latestValue}</td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        {row.direction === 'High' ? (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#FDA4AF]">
                            <ArrowUp className="w-3.5 h-3.5" />
                            {t.high}
                          </span>
                        ) : row.direction === 'Low' ? (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#FCD34D]">
                            <ArrowDown className="w-3.5 h-3.5" />
                            {t.low}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#34D399]">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            {t.normal}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-xs text-[#CBE7E3]">{row.interpretation}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 rounded-2xl glass-card-teal">
              <h3 className="text-sm font-semibold text-[#5EEAD4] mb-2">{t.askDoctorTitle}</h3>
              <ul className="space-y-1.5 text-sm text-[#E2F7F4]">
                {trendAnalysis.medicalSuggestions.map((s) => (
                  <li key={s} className="flex items-start gap-2">
                    <span className="text-[#2DD4BF] font-bold">·</span>
                    <span>{s}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="p-4 rounded-2xl glass-card-indigo">
              <h3 className="text-sm font-semibold text-[#A5B4FC] mb-2">{t.dailyHabitsTitle}</h3>
              <ul className="space-y-1.5 text-sm text-[#E0E7FF]">
                {trendAnalysis.selfCareSuggestions.map((s) => (
                  <li key={s} className="flex items-start gap-2">
                    <span className="text-[#818CF8] font-bold">·</span>
                    <span>{s}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      )}

      {/* Single Unified PDF + Photo Dropzone + All Checkups So Far Side by Side */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-5 glass-panel rounded-3xl p-6 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-[#F0FDFA]">{t.uploadTitle}</h2>
            <p className="text-xs text-[#9CD3CB] mt-0.5">{t.uploadSubtitle}</p>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="application/pdf,image/jpeg,image/png,image/webp"
            onChange={handleFileChange}
            className="hidden"
          />

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={handleDrop}
            disabled={uploading}
            className={`w-full rounded-2xl border-2 border-dashed p-8 text-center transition-colors cursor-pointer ${
              dragging
                ? 'border-[#2DD4BF] bg-[#0F766E]/35'
                : 'border-white/25 bg-white/5 hover:bg-white/10'
            }`}
          >
            {uploading ? (
              <div className="flex flex-col items-center gap-2">
                <Loader2 className="w-8 h-8 animate-spin text-[#2DD4BF]" />
                <p className="text-sm font-semibold text-[#F0FDFA]">{t.readingReport}</p>
                <p className="text-xs text-[#9CD3CB]">{t.extractingSub}</p>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-2">
                <span className="w-12 h-12 rounded-2xl bg-[#0D9488]/30 text-[#5EEAD4] flex items-center justify-center">
                  <FileUp className="w-6 h-6" />
                </span>
                <p className="text-sm font-semibold text-[#F0FDFA]">{t.dropzoneTitle}</p>
                <p className="text-xs text-[#9CD3CB]">{t.dropzoneSub}</p>
              </div>
            )}
          </button>

          {uploadNotice && (
            <div role="status" className="p-3 rounded-xl bg-[#064E3B]/70 border border-[#34D399]/35 text-xs text-[#A7F3D0] flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{uploadNotice}</span>
            </div>
          )}

          {uploadError && (
            <div role="alert" className="p-3 rounded-xl bg-[#4C0519]/80 border border-[#FB7185]/35 text-xs text-[#FECDD3]">
              {uploadError}
            </div>
          )}
        </section>

        <section className="lg:col-span-7 glass-panel rounded-3xl p-6">
          <h2 className="text-base font-semibold text-[#F0FDFA] pb-4 border-b border-white/10">
            {t.allCheckupsTitle} ({sortedCheckups.length})
          </h2>

          {sortedCheckups.length === 0 ? (
            <p className="py-10 text-center text-sm text-[#9CD3CB]">{t.noCheckupsEmpty}</p>
          ) : (
            <ul className="divide-y divide-white/10">
              {sortedCheckups.map((rep) => (
                <li key={rep.id} className="py-4 flex items-start justify-between gap-4">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#9CD3CB]">
                      <span className="font-mono tabular-nums text-[#5EEAD4] font-semibold">
                        {rep.reportDate}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-semibold text-[#F0FDFA] text-sm">{rep.title}</span>
                    </div>
                    <p className="text-sm text-[#CBE7E3] leading-relaxed">{rep.findingsSummary}</p>
                    {rep.markersText && (
                      <p className="text-xs font-mono text-[#E2F7F4] bg-white/8 border border-white/12 rounded-lg px-2.5 py-1.5 inline-block mt-1">
                        {rep.markersText}
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => onDeleteCheckup(rep.id)}
                    aria-label={`Delete checkup ${rep.title}`}
                    className="min-h-[36px] min-w-[36px] flex items-center justify-center text-[#9CD3CB] hover:text-[#FDA4AF] cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
};
