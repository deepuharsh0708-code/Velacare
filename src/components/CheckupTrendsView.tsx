import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Download,
  ImageUp,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type { CheckupReport, TrendAnalysisResult, UserProfile } from '../types/health';
import { getTodayIsoDate, makeSafeId, sortCheckupsChronologically } from '../utils/healthLogic';
import { exportTrendReportPdf } from '../utils/pdfExport';

interface CheckupTrendsViewProps {
  uid: string;
  profile: UserProfile;
  checkups: CheckupReport[];
  trendAnalysis: TrendAnalysisResult | null;
  onAddCheckup: (report: CheckupReport) => Promise<void>;
  onDeleteCheckup: (id: string) => Promise<void>;
  onSetTrendAnalysis: (result: TrendAnalysisResult) => void;
}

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

  const [title, setTitle] = useState('');
  const [reportDate, setReportDate] = useState(getTodayIsoDate());
  const [findingsSummary, setFindingsSummary] = useState('');
  const [markersText, setMarkersText] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [extracting, setExtracting] = useState(false);

  const [analyzingTrends, setAnalyzingTrends] = useState(false);
  const [trendError, setTrendError] = useState<string | null>(null);

  const sortedCheckups = sortCheckupsChronologically(checkups);

  const handleExtractFromPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setFormError('Please select a JPEG, PNG, or WebP checkup report image.');
      return;
    }

    setExtracting(true);
    setFormError(null);

    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const result = typeof reader.result === 'string' ? reader.result : '';
        const base64 = result.split(',')[1] || '';
        const response = await fetch('/api/extract-checkup', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            imageBase64: base64,
            mimeType: file.type,
            title,
            reportDate,
          }),
        });
        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.error || 'Could not extract checkup details.');
        }
        setTitle(data.title || 'Checkup Report');
        if (data.reportDate) setReportDate(data.reportDate);
        setFindingsSummary(data.findingsSummary || '');
        setMarkersText(data.markersText || '');
      } catch (err) {
        setFormError(err instanceof Error ? err.message : 'Unable to read checkup image.');
      } finally {
        setExtracting(false);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleAddReport = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!title.trim() || !reportDate.trim() || !findingsSummary.trim()) {
      setFormError('Please fill in the checkup title, date, and findings summary.');
      return;
    }
    try {
      await onAddCheckup({
        id: makeSafeId('chk'),
        ownerId: uid,
        title: title.trim(),
        reportDate: reportDate.trim(),
        findingsSummary: findingsSummary.trim(),
        markersText: markersText.trim(),
      });
      setTitle('');
      setFindingsSummary('');
      setMarkersText('');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save checkup report.');
    }
  };

  const handleAnalyzeTrends = async () => {
    if (sortedCheckups.length === 0) {
      setTrendError('Add at least one checkup report first to run longitudinal analysis.');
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
            profile.conditions ? `Conditions: ${profile.conditions}` : '',
          ]
            .filter(Boolean)
            .join(', '),
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Unable to analyze checkup trends.');
      }
      onSetTrendAnalysis(data as TrendAnalysisResult);
    } catch (err) {
      setTrendError(err instanceof Error ? err.message : 'Unable to analyze trends.');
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
    <div className="space-y-8">
      {/* Header + Primary Actions */}
      <section className="bg-white border border-[#DCE5E2] border-t-2 border-t-[#C26D18] rounded-2xl p-6 lg:p-8 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-[#C26D18] mb-1">Longitudinal Lab &amp; Prescription Trends</p>
          <h1 className="text-2xl font-semibold text-[#132320]">Checkup History &amp; Report Analysis</h1>
          <p className="text-sm text-[#4E615D] mt-1">
            Add past checkup prescriptions or lab reports up to today, see whether your condition is resolving, check high or low markers, and export a PDF report.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={handleAnalyzeTrends}
            disabled={analyzingTrends || sortedCheckups.length === 0}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#C26D18] text-white text-sm font-medium hover:bg-[#A85C12] disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
          >
            {analyzingTrends ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Analyzing Reports...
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
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#EEF2FF] border border-[#C7D2FE] text-[#2F4AC4] text-sm font-medium hover:bg-[#E0E7FF] disabled:opacity-45 transition-colors cursor-pointer whitespace-nowrap"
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

      {/* Analysis Result Card */}
      {trendAnalysis && (
        <section className="bg-white border border-[#E2E8E5] rounded-2xl p-6 lg:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-5 border-b border-[#E2E8E5]">
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold">
                {trendAnalysis.overallStatus === 'Improving' ? (
                  <span className="inline-flex items-center gap-1.5 text-[#15803D]">
                    <CheckCircle2 className="w-4 h-4" />
                    Status: Improving
                  </span>
                ) : trendAnalysis.overallStatus === 'Needs Attention' ? (
                  <span className="inline-flex items-center gap-1.5 text-[#B91C1C]">
                    <AlertTriangle className="w-4 h-4" />
                    Status: Needs Attention
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-[#B45309]">
                    <AlertTriangle className="w-4 h-4" />
                    Status: Stable
                  </span>
                )}
              </div>
              <h2 className="text-xl font-semibold text-[#132320] mt-1">
                {trendAnalysis.headline}
              </h2>
            </div>
          </div>

          <p className="text-sm text-[#334155] leading-relaxed">{trendAnalysis.summary}</p>

          {trendAnalysis.markerDeltas.length > 0 && (
            <div className="overflow-x-auto border border-[#E2E8E5] rounded-xl">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-[#F7F9F8] border-b border-[#E2E8E5] text-xs font-semibold text-[#4E615D]">
                    <th className="py-3 px-4">Marker / Indicator</th>
                    <th className="py-3 px-4">Earlier</th>
                    <th className="py-3 px-4">Latest</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Interpretation</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8E5]">
                  {trendAnalysis.markerDeltas.map((row) => (
                    <tr key={row.marker} className="hover:bg-[#F7F9F8]/70">
                      <td className="py-3 px-4 font-medium text-[#132320]">{row.marker}</td>
                      <td className="py-3 px-4 font-mono text-xs text-[#4E615D] tabular-nums">{row.previousValue}</td>
                      <td className="py-3 px-4 font-mono text-xs font-medium text-[#132320] tabular-nums">{row.latestValue}</td>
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
                      <td className="py-3 px-4 text-xs text-[#4E615D]">{row.interpretation}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 border-t border-[#E2E8E5] pt-5">
            <div className="p-4 rounded-xl bg-[#F1F9F7] border border-[#CBE7E1]">
              <h3 className="text-sm font-semibold text-[#0F4C45] mb-2">Medical Suggestions</h3>
              <ul className="space-y-1.5 text-sm text-[#334155]">
                {trendAnalysis.medicalSuggestions.map((s) => (
                  <li key={s} className="flex items-start gap-2">
                    <span className="text-[#0F766E] font-bold">·</span>
                    <span>{s}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="p-4 rounded-xl bg-[#F2FBF5] border border-[#CBEAD5]">
              <h3 className="text-sm font-semibold text-[#166534] mb-2">Self-Care Suggestions</h3>
              <ul className="space-y-1.5 text-sm text-[#334155]">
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

      {/* Upload / Add Checkup + Chronological History */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-5 bg-white border border-[#E2E8E5] rounded-2xl p-6">
          <div className="flex items-center justify-between gap-3 pb-4 border-b border-[#E2E8E5]">
            <h2 className="text-base font-semibold text-[#132320]">Add Checkup Report</h2>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={extracting}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#CBD5E1] text-xs font-medium text-[#132320] hover:bg-[#F1F5F4] cursor-pointer whitespace-nowrap"
            >
              <ImageUp className="w-3.5 h-3.5 text-[#0F766E]" />
              {extracting ? 'Reading Photo...' : 'Scan from Photo'}
            </button>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleExtractFromPhoto}
            className="hidden"
          />

          <form onSubmit={handleAddReport} className="mt-4 space-y-4">
            <div>
              <label htmlFor="checkup-title" className="block text-xs font-medium text-[#4E615D] mb-1">
                Report or Visit Title
              </label>
              <input
                id="checkup-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={140}
                placeholder="e.g., Follow-up Blood Panel"
                className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-sm text-[#132320]"
              />
            </div>

            <div>
              <label htmlFor="checkup-date" className="block text-xs font-medium text-[#4E615D] mb-1">
                Checkup Date
              </label>
              <input
                id="checkup-date"
                type="date"
                value={reportDate}
                onChange={(e) => setReportDate(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-sm text-[#132320] font-mono tabular-nums"
              />
            </div>

            <div>
              <label htmlFor="checkup-findings" className="block text-xs font-medium text-[#4E615D] mb-1">
                Doctor Findings / Symptoms Summary
              </label>
              <textarea
                id="checkup-findings"
                rows={3}
                value={findingsSummary}
                onChange={(e) => setFindingsSummary(e.target.value)}
                maxLength={1200}
                placeholder="Summary of diagnosis, symptoms, or doctor notes from that visit."
                className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-sm text-[#132320]"
              />
            </div>

            <div>
              <label htmlFor="checkup-markers" className="block text-xs font-medium text-[#4E615D] mb-1">
                Key Readings / Lab Values (Optional)
              </label>
              <input
                id="checkup-markers"
                type="text"
                value={markersText}
                onChange={(e) => setMarkersText(e.target.value)}
                maxLength={800}
                placeholder="e.g., BP 124/80, Glucose 104 mg/dL, CRP 3.2 mg/L"
                className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-sm text-[#132320]"
              />
            </div>

            {formError && (
              <p role="alert" className="text-xs text-[#B91C1C]">{formError}</p>
            )}

            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#0F766E] text-white text-sm font-medium hover:bg-[#115E59] cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Save Checkup to Timeline
            </button>
          </form>
        </section>

        <section className="lg:col-span-7 bg-white border border-[#E2E8E5] rounded-2xl p-6">
          <h2 className="text-base font-semibold text-[#132320] pb-4 border-b border-[#E2E8E5]">
            Chronological Checkups Till Date ({sortedCheckups.length})
          </h2>

          {sortedCheckups.length === 0 ? (
            <p className="py-10 text-center text-sm text-[#4E615D]">
              No checkups recorded yet. Add your past prescriptions or scan a report photo to start tracking progress.
            </p>
          ) : (
            <ul className="divide-y divide-[#E2E8E5]">
              {sortedCheckups.map((rep) => (
                <li key={rep.id} className="py-4 flex items-start justify-between gap-4">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#4E615D]">
                      <span className="font-mono tabular-nums text-[#0F766E] font-medium">
                        {rep.reportDate}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-semibold text-[#132320] text-sm">{rep.title}</span>
                    </div>
                    <p className="text-sm text-[#334155] leading-relaxed">
                      {rep.findingsSummary}
                    </p>
                    {rep.markersText && (
                      <p className="text-xs font-mono text-[#4E615D] bg-[#F7F9F8] border border-[#E2E8E5] rounded-lg px-2.5 py-1.5 inline-block mt-1">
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
