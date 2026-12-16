import { jsPDF } from 'jspdf';
import type { CheckupReport, TrendAnalysisResult, UserProfile } from '../types/health';
import { getTodayIsoDate } from './healthLogic';

export function exportTrendReportPdf(params: {
  profile: UserProfile;
  reports: CheckupReport[];
  analysis: TrendAnalysisResult;
}): void {
  const { profile, reports, analysis } = params;
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 44;
  const maxWidth = pageWidth - margin * 2;
  let y = 52;

  const ensureSpace = (needed: number) => {
    if (y + needed > doc.internal.pageSize.getHeight() - 48) {
      doc.addPage();
      y = 52;
    }
  };

  const addWrapped = (text: string, fontSize: number, color: [number, number, number], bold = false) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(fontSize);
    doc.setTextColor(...color);
    const lines = doc.splitTextToSize(text, maxWidth) as string[];
    for (const line of lines) {
      ensureSpace(fontSize * 1.45);
      doc.text(line, margin, y);
      y += fontSize * 1.45;
    }
  };

  // Header
  doc.setFillColor(15, 118, 110);
  doc.rect(0, 0, pageWidth, 8, 'F');

  addWrapped('VelaCare Longitudinal Checkup & Trend Report', 18, [19, 35, 32], true);
  y += 2;
  const displayName = [profile.firstName, profile.surname].filter(Boolean).join(' ') || profile.preferredName;
  addWrapped(
    `Patient: ${displayName}${profile.age ? `  |  Age: ${profile.age}` : ''}${profile.dob ? `  |  DOB: ${profile.dob}` : ''}${profile.bloodGroup ? `  |  Blood: ${profile.bloodGroup}` : ''}${profile.weight ? `  |  Weight: ${profile.weight}` : ''}${profile.height ? `  |  Height: ${profile.height}` : ''}  |  Generated: ${getTodayIsoDate()}`,
    10,
    [78, 97, 93],
  );
  if (profile.allergies) {
    addWrapped(`Allergies: ${profile.allergies}`, 10, [180, 83, 9]);
  }
  y += 10;

  // Overall verdict
  doc.setDrawColor(226, 232, 229);
  doc.line(margin, y, pageWidth - margin, y);
  y += 18;

  addWrapped(`Overall Trajectory: ${analysis.overallStatus}`, 13, [15, 118, 110], true);
  y += 2;
  addWrapped(analysis.headline, 11, [19, 35, 32], true);
  y += 4;
  addWrapped(analysis.summary, 10, [51, 65, 85]);
  y += 12;

  // Marker changes
  if (analysis.markerDeltas.length > 0) {
    addWrapped('Key Markers & Direction Changes', 13, [19, 35, 32], true);
    y += 4;
    for (const delta of analysis.markerDeltas) {
      ensureSpace(44);
      addWrapped(
        `${delta.marker} [${delta.direction}]: ${delta.previousValue} -> ${delta.latestValue}`,
        10.5,
        delta.direction === 'High' || delta.direction === 'Low' ? [180, 83, 9] : [21, 128, 61],
        true,
      );
      addWrapped(delta.interpretation, 9.5, [71, 85, 105]);
      y += 4;
    }
    y += 8;
  }

  // Suggestions
  addWrapped('Medical Follow-Up Suggestions', 13, [19, 35, 32], true);
  y += 4;
  for (const item of analysis.medicalSuggestions) {
    addWrapped(`• ${item}`, 10, [51, 65, 85]);
  }
  y += 8;

  addWrapped('Personal Self-Care Recommendations', 13, [19, 35, 32], true);
  y += 4;
  for (const item of analysis.selfCareSuggestions) {
    addWrapped(`• ${item}`, 10, [51, 65, 85]);
  }
  y += 12;

  // Chronological checkups included
  addWrapped(`Included Checkups (${reports.length})`, 13, [19, 35, 32], true);
  y += 4;
  for (const rep of reports) {
    ensureSpace(46);
    addWrapped(`${rep.reportDate} — ${rep.title}`, 10.5, [19, 35, 32], true);
    addWrapped(rep.findingsSummary, 9.5, [71, 85, 105]);
    if (rep.markersText) {
      addWrapped(`Readings: ${rep.markersText}`, 9, [78, 97, 93]);
    }
    y += 5;
  }

  y += 8;
  addWrapped(
    'Note: This summary supports personal record tracking and doctor conversations. Always verify medical changes with a licensed clinician.',
    8.5,
    [100, 116, 139],
  );

  const safeName = (profile.preferredName || 'patient').toLowerCase().replace(/[^a-z0-9]+/g, '-');
  doc.save(`velacare-trend-report-${safeName}-${getTodayIsoDate()}.pdf`);
}
