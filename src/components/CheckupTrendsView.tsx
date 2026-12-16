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
import { exportTrendReportPdf } from '../utils/pdfExport';
import { HealthProgressLineChart, HealthStatusPieChart } from './HealthCharts';

interface CheckupTrendsViewProps {
  uid: string;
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
  profile,
  checkups,
  trendAnalysis,
  onAddCheckup,
  onDeleteCheckup,
  onSetTrendAnalysis,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [bannerImgFailed, setBannerImgFailed] = useState(false);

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
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
        reader.onerror = () => reject(new Error('Could not read the selected file.'));
        reader.readAsDataURL(file);
      });

      const base64 = dataUrl.split(',')[1] || '';
      const response = await fetch('/api/extract-checkup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fileBase64: base64,
          mimeType: inferredMime,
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
    <div className="space-y-7">
      {/* Header + Actions */}
      <section className="glass-panel rounded-3xl overflow-hidden relative p-6 lg:p-7 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        {!bannerImgFailed && (
          <img
            src="/src/assets/images/health_trends_editorial_1797426689512.jpg"
            alt=""
            aria-hidden="true"
            onError={() => setBannerImgFailed(true)}
            className="absolute inset-0 w-full h-full object-cover opacity-20 pointer-events-none select-none"
          />
        )}
        <div className="relative z-10">
          <p className="text-xs font-semibold text-[#B45309] mb-1">PDF &amp; Photo Checkup Comparison</p>
          <h1 className="text-2xl lg:text-3xl font-bold text-[#102421]">Checkup Trends &amp; Progress</h1>
          <p className="text-sm text-[#3B524E] mt-1 max-w-2xl">
            Drop any PDF lab report or prescription photo below. Your charts update right away so you can see what got better, what is high or low, and download a clean PDF summary.
          </p>
        </div>

        <div className="relative z-10 flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={handleAnalyzeTrends}
            disabled={analyzingTrends || sortedCheckups.length === 0}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#B45309] text-white text-sm font-semibold hover:bg-[#92400E] disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
          >
            {analyzingTrends ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Checking Reports...
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                Run Report Analysis
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleDownloadPdf}
            disabled={!trendAnalysis}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/85 border border-white text-[#3730A3] text-sm font-semibold hover:bg-white disabled:opacity-45 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            Create PDF Report
          </button>
        </div>
      </section>

      {trendError && (
        <div role="alert" className="p-3.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#B91C1C]">
          {trendError}
        </div>
      )}

      {/* Dynamic Pie + Progress Charts */}
      <section aria-label="Checkup trend charts" className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <HealthStatusPieChart
          slices={pieSlices}
          title="Health Readings Breakdown"
          subtitle="Updates dynamically with every checkup report you upload"
        />
        <HealthProgressLineChart
          points={progressPoints}
          title="Your Health Path Over Time"
          subtitle="Tracks improvement across every checkup date"
        />
      </section>

      {/* Plain-Language Trend Analysis Card */}
      {trendAnalysis && (
        <section className="glass-panel rounded-3xl p-6 lg:p-7 space-y-6">
          <div className="pb-4 border-b border-white/75">
            <div className="flex items-center gap-2 text-xs font-semibold">
              {trendAnalysis.overallStatus === 'Improving' ? (
                <span className="inline-flex items-center gap-1.5 text-[#15803D]">
                  <CheckCircle2 className="w-4 h-4" />
                  Overall Direction: Getting Better
                </span>
              ) : trendAnalysis.overallStatus === 'Needs Attention' ? (
                <span className="inline-flex items-center gap-1.5 text-[#B91C1C]">
                  <AlertTriangle className="w-4 h-4" />
                  Overall Direction: Needs Care
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-[#B45309]">
                  <AlertTriangle className="w-4 h-4" />
                  Overall Direction: Steady
                </span>
              )}
            </div>
            <h2 className="text-xl font-bold text-[#102421] mt-1">{trendAnalysis.headline}</h2>
            <p className="text-sm text-[#3B524E] leading-relaxed mt-2">{trendAnalysis.summary}</p>
          </div>

          {trendAnalysis.markerDeltas.length > 0 && (
            <div className="overflow-x-auto rounded-2xl bg-white/75 border border-white">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-[#E2E8E5] text-xs font-semibold text-[#47605C]">
                    <th className="py-3 px-4">Test / Reading</th>
                    <th className="py-3 px-4">Earlier</th>
                    <th className="py-3 px-4">Latest</th>
                    <th className="py-3 px-4">Level</th>
                    <th className="py-3 px-4">What It Means</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8E5]/70">
                  {trendAnalysis.markerDeltas.map((row) => (
                    <tr key={row.marker}>
                      <td className="py-3 px-4 font-semibold text-[#102421]">{row.marker}</td>
                      <td className="py-3 px-4 font-mono text-xs text-[#47605C] tabular-nums">{row.previousValue}</td>
                      <td className="py-3 px-4 font-mono text-xs font-semibold text-[#102421] tabular-nums">{row.latestValue}</td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        {row.direction === 'High' ? (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#B91C1C]">
                            <ArrowUp className="w-3.5 h-3.5" />
                            High
                          </span>
                        ) : row.direction === 'Low' ? (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#B45309]">
                            <ArrowDown className="w-3.5 h-3.5" />
                            Low
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#15803D]">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Normal
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-xs text-[#3B524E]">{row.interpretation}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 rounded-2xl bg-[#F0FAF8]/90 border border-[#BCE5DD]">
              <h3 className="text-sm font-semibold text-[#0F4C45] mb-2">Things to Ask Your Doctor</h3>
              <ul className="space-y-1.5 text-sm text-[#243E3A]">
                {trendAnalysis.medicalSuggestions.map((s) => (
                  <li key={s} className="flex items-start gap-2">
                    <span className="text-[#0F766E] font-bold">·</span>
                    <span>{s}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="p-4 rounded-2xl bg-[#F2FBF5]/90 border border-[#C3E9CE]">
              <h3 className="text-sm font-semibold text-[#166534] mb-2">Simple Daily Habits That Help</h3>
              <ul className="space-y-1.5 text-sm text-[#243E3A]">
                {trendAnalysis.selfCareSuggestions.map((s) => (
                  <li key={s} className="flex items-start gap-2">
                    <span className="text-[#15803D] font-bold">·</span>
                    <span>{s}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      )}

      {/* Single Unified PDF + Photo Dropzone + All Checkups So Far */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-5 glass-panel rounded-3xl p-6 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-[#102421]">Upload Checkup Report</h2>
            <p className="text-xs text-[#47605C] mt-0.5">
              One place for any PDF lab report or photo — we read the numbers and update your charts automatically.
            </p>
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
                ? 'border-[#0F766E] bg-[#ECFDF5]/80'
                : 'border-[#94A3B8]/60 bg-white/55 hover:bg-white/85'
            }`}
          >
            {uploading ? (
              <div className="flex flex-col items-center gap-2">
                <Loader2 className="w-8 h-8 animate-spin text-[#0F766E]" />
                <p className="text-sm font-semibold text-[#102421]">Reading your report...</p>
                <p className="text-xs text-[#47605C]">Extracting readings and updating your charts</p>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-2">
                <span className="w-12 h-12 rounded-2xl bg-[#E6F4F1] text-[#0F766E] flex items-center justify-center">
                  <FileUp className="w-6 h-6" />
                </span>
                <p className="text-sm font-semibold text-[#102421]">
                  Tap or Drop a Checkup PDF or Photo
                </p>
                <p className="text-xs text-[#47605C]">
                  Accepts PDF, JPG, PNG, or WebP (up to 12 MB)
                </p>
              </div>
            )}
          </button>

          {uploadNotice && (
            <div role="status" className="p-3 rounded-xl bg-[#ECFDF5] border border-[#BBF7D0] text-xs text-[#15803D] flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{uploadNotice}</span>
            </div>
          )}

          {uploadError && (
            <div role="alert" className="p-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#B91C1C]">
              {uploadError}
            </div>
          )}
        </section>

        <section className="lg:col-span-7 glass-panel rounded-3xl p-6">
          <h2 className="text-base font-semibold text-[#102421] pb-4 border-b border-white/75">
            All Checkups So Far ({sortedCheckups.length})
          </h2>

          {sortedCheckups.length === 0 ? (
            <p className="py-10 text-center text-sm text-[#47605C]">
              No checkup reports uploaded yet. Upload a PDF or photo on the left to start seeing your charts.
            </p>
          ) : (
            <ul className="divide-y divide-white/75">
              {sortedCheckups.map((rep) => (
                <li key={rep.id} className="py-4 flex items-start justify-between gap-4">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#47605C]">
                      <span className="font-mono tabular-nums text-[#0F766E] font-semibold">
                        {rep.reportDate}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-semibold text-[#102421] text-sm">{rep.title}</span>
                    </div>
                    <p className="text-sm text-[#3B524E] leading-relaxed">{rep.findingsSummary}</p>
                    {rep.markersText && (
                      <p className="text-xs font-mono text-[#334155] bg-white/75 border border-white rounded-lg px-2.5 py-1.5 inline-block mt-1">
                        {rep.markersText}
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => onDeleteCheckup(rep.id)}
                    aria-label={`Delete checkup ${rep.title}`}
                    className="min-h-[36px] min-w-[36px] flex items-center justify-center text-[#64748B] hover:text-[#B91C1C] cursor-pointer shrink-0"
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
