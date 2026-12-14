import React, { useState, useMemo, useRef, useEffect } from 'react';
import { ActivityEntry, Goal } from '../types';
import {
  ExternalLink,
  CheckCircle2,
  Zap,
  DatabaseBackup,
  Download,
  Upload,
  X,
  Copy,
  Share2,
  Eye,
  Mail,
  Globe,
  Loader2,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { getDB } from '../db';
import AndroidIcon from '../assets/icons/android.png';
import { Browser } from '@capacitor/browser';
import { Share } from '@capacitor/share';
import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { FileOpener } from '@capawesome-team/capacitor-file-opener';
import MonthlyReportGenerator from './MonthlyReportGenerator';
import AnnuallyReportGenerator from './AnnuallyReportGenerator';

interface StatsViewProps {
  userName: string;
  entries: ActivityEntry[];
  goals: Goal[];
  onRefresh?: () => void;
  onFullscreenChange?: (isFullscreen: boolean) => void;
}

const StatsView: React.FC<StatsViewProps> = ({ userName, entries, goals, onRefresh, onFullscreenChange }) => {
  const [showExportModal, setShowExportModal] = useState(false);
  const [showJsonWebView, setShowJsonWebView] = useState(false);
  const [exportData, setExportData] = useState<string>('');
  const [copied, setCopied] = useState(false);
  const [activeReport, setActiveReport] = useState<'monthly' | 'annual'>('monthly');
  const [inlinePreview, setInlinePreview] = useState<'monthly' | 'annual' | null>(null);
  const [isMonthlyDesktop, setIsMonthlyDesktop] = useState(false);
  const [isAnnualDesktop, setIsAnnualDesktop] = useState(false);
  const isAnyDesktop = isMonthlyDesktop || isAnnualDesktop;
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    onFullscreenChange?.(isAnyDesktop);
  }, [isAnyDesktop, onFullscreenChange]);

  // Export Portal Manifest Preview & Action States
  const [isFullCodeVisible, setIsFullCodeVisible] = useState(false);
  const [isLoadingFullCode, setIsLoadingFullCode] = useState(false);
  const [hasScrolledPre, setHasScrolledPre] = useState(false);
  const [exportLoadingButton, setExportLoadingButton] = useState<'download' | 'share' | 'gmail' | 'close' | null>(null);
  const preContainerRef = useRef<HTMLDivElement>(null);
  const [isImporting, setIsImporting] = useState(false);

  const exportDataLines = useMemo(() => {
    if (!exportData) return [];
    return exportData.split('\n');
  }, [exportData]);

  const isLongExportData = exportDataLines.length > 30;

  const displayedExportCode = useMemo(() => {
    if (!exportData) return '';
    if (isFullCodeVisible || !isLongExportData) {
      return exportData;
    }
    return (
      exportDataLines.slice(0, 30).join('\n') +
      '\n\n  // ... [Preview truncated: ' +
      (exportDataLines.length - 30) +
      ' more lines hidden. Scroll down & click "Show More" to load full code]'
    );
  }, [exportData, exportDataLines, isFullCodeVisible, isLongExportData]);

  const handlePreScroll = (e: React.UIEvent<HTMLDivElement>) => {
    if (!isFullCodeVisible && isLongExportData) {
      if (e.currentTarget.scrollTop > 8) {
        setHasScrolledPre(true);
      }
    }
  };

  const handleShowMoreCode = () => {
    setIsLoadingFullCode(true);
    setTimeout(() => {
      setIsFullCodeVisible(true);
      setIsLoadingFullCode(false);
    }, 500);
  };

  const handleShowLessCode = () => {
    setIsFullCodeVisible(false);
    setHasScrolledPre(false);
    if (preContainerRef.current) {
      preContainerRef.current.scrollTop = 0;
    }
  };

  const handleExport = async () => {
    try {
      const db = await getDB();
      const [allEntries, allGoals, allTemplates, allAutoTemplates] = await Promise.all([
        db.getAll('entries'),
        db.getAll('goals'),
        db.getAll('activity_templates'),
        db.getAll('auto_templates'),
      ]);

      const data = {
        user: userName,
        entries: allEntries,
        goals: allGoals,
        templates: allTemplates,
        autoTemplates: allAutoTemplates,
        exportedAt: new Date().toISOString(),
        version: '1.0.0',
        device: navigator.userAgent,
      };

      const jsonString = JSON.stringify(data, null, 2);
      setExportData(jsonString);
      setIsFullCodeVisible(false);
      setIsLoadingFullCode(false);
      setHasScrolledPre(false);
      setExportLoadingButton(null);
      setShowExportModal(true);
      setCopied(false);
    } catch (error) {
      console.error('Export failed:', error);
      alert('Export failed. Please try again.');
    }
  };

  const showCopyFeedback = () => {
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleCopy = async () => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(exportData);
        setCopied(true);
        showCopyFeedback();
        return;
      }

      const textArea = document.createElement('textarea');
      textArea.value = exportData;
      textArea.style.position = 'fixed';
      textArea.style.left = '-999999px';
      textArea.style.top = '-999999px';
      document.body.appendChild(textArea);
      textArea.focus();
      textArea.select();

      try {
        document.execCommand('copy');
        setCopied(true);
        showCopyFeedback();
      } catch (err) {
        console.error('Fallback copy failed:', err);
        prompt('Copy this data manually:', exportData);
      }

      document.body.removeChild(textArea);
    } catch (error) {
      console.error('Copy failed:', error);
      alert('Copy failed. You can manually select and copy the text.');
    }
  };

  const handleGmailShare = async () => {
    const filename = `SoloDiary-Backup-${Date.now()}.json`;
    const subject = encodeURIComponent(`SoloDiary Backup - ${userName}`);
    const body = encodeURIComponent(
      `Here's my SoloDiary data backup:\n\n${exportData}\n\nExported: ${new Date().toLocaleString()}`
    );

    try {
      if (Capacitor.isNativePlatform()) {
        const result = await Filesystem.writeFile({
          path: filename,
          data: exportData,
          directory: Directory.Cache,
          encoding: Encoding.UTF8,
        });

        await Share.share({
          title: 'SoloDiary Backup',
          text: 'Here is my data backup file.',
          url: result.uri,
          dialogTitle: 'Share Backup File',
        });
      } else {
        const blob = new Blob([exportData], { type: 'application/json' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        a.click();
        window.location.href = `mailto:?subject=${subject}&body=${body}`;
      }
    } catch (error) {
      console.error('Big data share failed:', error);
      alert('Backup too large for direct share. Try downloading instead.');
    }
  };

  const blobToBase64 = (blob: Blob): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = reject;
      reader.onload = () => resolve(reader.result as string);
      reader.readAsDataURL(blob);
    });
  };

  const universalDownload = async (blob: Blob, filename: string, mimeType: string) => {
    const isNative = Capacitor.isNativePlatform();

    if (isNative) {
      try {
        const base64Data = await blobToBase64(blob);

        const savedFile = await Filesystem.writeFile({
          path: filename,
          data: base64Data,
          directory: Directory.Documents,
        });

        await FileOpener.openFile({
          path: savedFile.uri,
          mimeType: mimeType,
        });
      } catch (error) {
        console.error('Native download failed:', error);
        alert('Could not save file to device.');
      }
    } else {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      setTimeout(() => {
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      }, 100);
    }
  };

  const handleDownload = async () => {
    const fileName = `solodiary-export-${userName.replace(/\s+/g, '-').toLowerCase()}-${new Date().toISOString().split('T')[0]}.json`;
    const blob = new Blob([exportData], { type: 'application/json' });
    await universalDownload(blob, fileName, 'application/json');
  };

  const handleNativeOrWebShare = async () => {
    const cleanName = userName.replace(/[^a-zA-Z0-9]/g, '-').toLowerCase() || 'user';
    const date = new Date().toISOString().split('T')[0];
    const filename = `solodiary-export-${cleanName}-${date}.json`;

    try {
      if (Capacitor.isNativePlatform()) {
        const result = await Filesystem.writeFile({
          path: filename,
          data: exportData,
          directory: Directory.Cache,
          encoding: Encoding.UTF8,
        });
        await Share.share({
          title: `SoloDiary Backup - ${userName}`,
          text: 'Here is my SoloDiary data backup file.',
          url: result.uri,
          dialogTitle: 'Share Backup File',
        });
      } else if (navigator.share) {
        try {
          const file = new File([exportData], filename, { type: 'application/json' });
          if (navigator.canShare && navigator.canShare({ files: [file] })) {
            await navigator.share({
              title: `SoloDiary Export - ${userName}`,
              text: 'SoloDiary JSON Export File',
              files: [file],
            });
            return;
          }
        } catch (e) {
          console.warn('File share check failed, trying text share:', e);
        }

        await navigator.share({
          title: `SoloDiary Export - ${userName}`,
          text: exportData,
        });
      } else {
        handleDownload();
      }
    } catch (error: any) {
      if (error?.name !== 'AbortError') {
        console.error('Share failed:', error);
        handleDownload();
      }
    }
  };

  const handleWebView = async () => {
    let jsonString = exportData;
    if (!jsonString) {
      try {
        const db = await getDB();
        const [allEntries, allGoals, allTemplates, allAutoTemplates] = await Promise.all([
          db.getAll('entries'),
          db.getAll('goals'),
          db.getAll('activity_templates'),
          db.getAll('auto_templates'),
        ]);
        const data = {
          user: userName,
          entries: allEntries,
          goals: allGoals,
          templates: allTemplates,
          autoTemplates: allAutoTemplates,
          exportedAt: new Date().toISOString(),
          version: '1.0.0',
          device: navigator.userAgent,
        };
        jsonString = JSON.stringify(data, null, 2);
        setExportData(jsonString);
      } catch (err) {
        console.error('Failed to get export data:', err);
      }
    }

    if (Capacitor.isNativePlatform()) {
      setShowJsonWebView(true);
      return;
    }

    const cleanName = userName.replace(/[^a-zA-Z0-9]/g, '-').toLowerCase() || 'user';
    const fileName = `solodiary-export-${cleanName}-${new Date().toISOString().split('T')[0]}.json`;
    const escapedExportData = (jsonString || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
    const safeUserName = userName.replace(/</g, '&lt;').replace(/>/g, '&gt;');

    const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
  <title>SoloDiary Export - ${safeUserName}</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      background-color: #0b1120;
      color: #f1f5f9;
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace;
      min-height: 100vh;
      display: flex;
      flex-direction: column;
      padding-bottom: 90px;
    }
    .header {
      position: sticky;
      top: 0;
      z-index: 20;
      background: rgba(15, 23, 42, 0.95);
      backdrop-filter: blur(12px);
      -webkit-backdrop-filter: blur(12px);
      border-bottom: 1px solid rgba(255, 255, 255, 0.1);
      padding: 14px 20px;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .title-area {
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .badge {
      background: #2563eb;
      color: #ffffff;
      font-size: 10px;
      font-weight: 800;
      padding: 4px 8px;
      border-radius: 6px;
      text-transform: uppercase;
      letter-spacing: 0.05em;
    }
    .title-text {
      font-size: 13px;
      font-weight: 700;
      color: #ffffff;
      letter-spacing: -0.01em;
    }
    .meta-text {
      font-size: 10px;
      color: #94a3b8;
      margin-top: 2px;
    }
    .content-container {
      flex: 1;
      max-width: 1200px;
      width: 100%;
      margin: 0 auto;
    }
    pre {
      background: #020617;
      border: 1px solid rgba(255, 255, 255, 0.08);
      border-radius: 12px;
      padding: 18px;
      color: #38bdf8;
      font-size: 9px;
      line-height: 1.6;
      white-space: pre-wrap;
      word-break: break-all;
      overflow-x: auto;
      box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.5);
      user-select: all;
      -webkit-user-select: all;
    }
    .bottom-bar {
      position: fixed;
      bottom: 0;
      left: 0;
      right: 0;
      z-index: 30;
      background: rgba(15, 23, 42, 0.95);
      backdrop-filter: blur(12px);
      -webkit-backdrop-filter: blur(12px);
      border-top: 1px solid rgba(255, 255, 255, 0.1);
      padding: 14px 20px;
      display: flex;
      justify-content: center;
      align-items: center;
      gap: 16px;
    }
    .btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      font-size: 12px;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      padding: 12px 28px;
      border-radius: 12px;
      border: none;
      cursor: pointer;
      transition: all 0.2s ease;
      min-width: 140px;
    }
    .btn-share {
      background: #10b981;
      color: #ffffff;
      box-shadow: 0 4px 14px rgba(16, 185, 129, 0.35);
    }
    .btn-share:hover {
      background: #059669;
      transform: translateY(-1px);
    }
    .btn-share:active {
      transform: scale(0.97);
    }
    .btn-close {
      background: #475569;
      color: #ffffff;
      box-shadow: 0 4px 14px rgba(0, 0, 0, 0.2);
    }
    .btn-close:hover {
      background: #334155;
      transform: translateY(-1px);
    }
    .btn-close:active {
      transform: scale(0.97);
    }
    .toast {
      position: fixed;
      bottom: 80px;
      left: 50%;
      transform: translateX(-50%);
      background: #1e293b;
      color: #fff;
      border: 1px solid #334155;
      padding: 8px 16px;
      border-radius: 8px;
      font-size: 11px;
      opacity: 0;
      pointer-events: none;
      transition: opacity 0.2s ease;
      z-index: 40;
    }
    .toast.show {
      opacity: 1;
    }
  </style>
</head>
<body>
  <div class="header">
    <div class="title-area">
      <span class="badge">JSON</span>
      <div>
        <div class="title-text">SoloDiary Export • ${safeUserName}</div>
        <div class="meta-text">${new Date().toLocaleString()}</div>
      </div>
    </div>
  </div>

  <div class="content-container">
    <pre id="json-content">${escapedExportData}</pre>
  </div>

  <div id="toast" class="toast"></div>

  <div class="bottom-bar">
    <button type="button" class="btn btn-share" id="btn-share" onclick="handleShare()">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>
      Share
    </button>
    <button type="button" class="btn btn-close" id="btn-close" onclick="handleClose()">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
      Close
    </button>
  </div>

  <script>
    function showToast(msg) {
      var t = document.getElementById('toast');
      if (t) {
        t.innerText = msg;
        t.classList.add('show');
        setTimeout(function() { t.classList.remove('show'); }, 2200);
      }
    }

    async function handleShare() {
      var el = document.getElementById('json-content');
      var raw = el ? el.textContent : '';
      var fn = ${JSON.stringify(fileName)};

      try {
        if (navigator.share && typeof File !== 'undefined') {
          var file = new File([raw], fn, { type: 'application/json' });
          if (navigator.canShare && navigator.canShare({ files: [file] })) {
            await navigator.share({
              title: 'SoloDiary Backup',
              text: 'Here is my SoloDiary data backup file.',
              files: [file]
            });
            showToast('Shared successfully!');
            return;
          }
        }
      } catch (e) {
        if (e.name === 'AbortError') return;
        console.warn('File share failed, attempting text share:', e);
      }

      try {
        if (navigator.share) {
          await navigator.share({
            title: 'SoloDiary Backup',
            text: raw
          });
          showToast('Shared successfully!');
          return;
        }
      } catch (e) {
        if (e.name === 'AbortError') return;
        console.warn('Text share failed, falling back to download:', e);
      }

      try {
        var blob = new Blob([raw], { type: 'application/json' });
        var url = URL.createObjectURL(blob);
        var a = document.createElement('a');
        a.href = url;
        a.download = fn;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        showToast('Downloaded ' + fn);
      } catch (err) {
        alert('Could not share or download: ' + err);
      }
    }

    function handleClose() {
      try {
        window.close();
      } catch (e) {}

      setTimeout(function() {
        if (!window.closed) {
          if (window.history.length > 1) {
            window.history.back();
          } else {
            window.close();
          }
        }
      }, 100);
    }
  </script>
</body>
</html>`;

    const newWindow = window.open('', '_blank');
    if (newWindow) {
      newWindow.document.write(html);
      newWindow.document.close();
    } else {
      setShowJsonWebView(true);
    }
  };

  const handleShare = async () => {
    const shareTitle = `SoloDiary Export - ${userName}`;
    const shareText = `My activity and goals backup from ${new Date().toLocaleDateString()}`;

    try {
      if (Capacitor.isNativePlatform()) {
        await Share.share({
          title: shareTitle,
          text: exportData,
          dialogTitle: 'Share your backup',
        });
      } else {
        if (navigator.share) {
          await navigator.share({
            title: shareTitle,
            text: shareText,
          });
        } else {
          handleDownload();
        }
      }
    } catch (error) {
      console.error('Share failed:', error);
      handleDownload();
    }
  };

  const handleDownloadWithLoading = async () => {
    if (exportLoadingButton) return;
    setExportLoadingButton('download');
    try {
      await handleDownload();
      await new Promise(resolve => setTimeout(resolve, 600));
    } catch (err) {
      console.error('Download failed:', err);
    } finally {
      setExportLoadingButton(null);
    }
  };

  const handleShareWithLoading = async () => {
    if (exportLoadingButton) return;
    setExportLoadingButton('share');
    try {
      await handleShare();
      await new Promise(resolve => setTimeout(resolve, 600));
    } catch (err) {
      console.error('Share failed:', err);
    } finally {
      setExportLoadingButton(null);
    }
  };

  const handleGmailShareWithLoading = async () => {
    if (exportLoadingButton) return;
    setExportLoadingButton('gmail');
    try {
      await handleGmailShare();
      await new Promise(resolve => setTimeout(resolve, 600));
    } catch (err) {
      console.error('Gmail share failed:', err);
    } finally {
      setExportLoadingButton(null);
    }
  };

  const handleCloseWithLoading = () => {
    if (exportLoadingButton) return;
    setExportLoadingButton('close');
    setTimeout(() => {
      setShowExportModal(false);
      setExportLoadingButton(null);
    }, 350);
  };

  const openExternalLink = async () => {
    try {
      await Browser.open({ url: 'https://solo-diary-khaki.vercel.app/' });
    } catch (error) {
      window.open('https://solo-diary-khaki.vercel.app/', '_system');
      console.error('Browser plugin error:', error);
    }
  };

  const openAndroidLink = async () => {
    try {
      await Browser.open({
        url: 'https://raw.githubusercontent.com/rajprajapati2001/SoloDiary/refs/heads/main/android/app/build/outputs/apk/release/app-release.apk',
      });
    } catch (error) {
      window.open(
        'https://raw.githubusercontent.com/rajprajapati2001/SoloDiary/refs/heads/main/android/app/build/outputs/apk/release/app-release.apk',
        '_system'
      );
      console.error('Browser plugin error:', error);
    }
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async event => {
      try {
        const data = JSON.parse(event.target?.result as string);
        if (window.confirm('This will merge the imported data with your existing records. Continue?')) {
          setIsImporting(true);

          const db = await getDB();

          if (data.entries) {
            const tx = db.transaction('entries', 'readwrite');
            await Promise.all(data.entries.map((entry: any) => tx.store.put(entry)));
            await tx.done;
          }
          if (data.goals) {
            const tx = db.transaction('goals', 'readwrite');
            await Promise.all(data.goals.map((g: any) => tx.store.put(g)));
            await tx.done;
          }
          if (data.templates) {
            const tx = db.transaction('activity_templates', 'readwrite');
            await Promise.all(data.templates.map((t: any) => tx.store.put(t)));
            await tx.done;
          }
          if (data.autoTemplates) {
            const tx = db.transaction('auto_templates', 'readwrite');
            await Promise.all(data.autoTemplates.map((t: any) => tx.store.put(t)));
            await tx.done;
          }

          alert('Import successful!');
          if (onRefresh) onRefresh();
        }
      } catch (err) {
        alert('Error importing data. Please check the file format.');
        console.error(err);
      } finally {
        setIsImporting(false);
      }
    };
    reader.readAsText(file);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  return (
    <>
      {isImporting && (
        <div className="relative w-full md:max-w-full mx-auto pt-20 pb-20 p-8 bg-slate-900 border border-slate-800 rounded-2xl flex flex-col items-center justify-center text-white shadow-2xl overflow-hidden">
          <div className="relative flex items-center justify-center mb-4">
            <div className="w-16 h-16 border-4 border-pink-500/20 border-t-pink-500 rounded-full animate-spin"></div>
            <Zap size={24} className="absolute text-pink-500 animate-pulse" />
          </div>

          <h3 className="text-xl font-black tracking-tight uppercase">Importing Database...</h3>
          <p className="text-xs text-gray-400 font-bold tracking-widest mt-1 uppercase text-center">
            Please do not close or refresh this page
          </p>
        </div>
      )}

      <div
        className={
          isImporting
            ? 'hidden'
            : isAnyDesktop
              ? 'pb-20 animate-in fade-in duration-500'
              : 'grid grid-cols-2 gap-3 sm:gap-4 max-w-[850px] mx-auto w-full pb-20 animate-in fade-in duration-500'
        }
      >
        {!isAnyDesktop && (
          <>
            {/* SoloDiary Branding Section */}
            <div className="col-span-2 order-1 w-full bg-white dark:bg-slate-900 p-2 md:p-3 rounded-2xl border border-gray-200/60 dark:border-slate-700/50 shadow-xl shadow-rose-500/5 no-print">
              <div className="flex justify-between items-center gap-3">
                {/* Left Side: Branding */}
                <div className="flex items-center gap-3">
                  <div className="relative group">
                    <div className="absolute -inset-1 bg-gradient-to-r from-rose-600 to-orange-500 rounded-xl blur opacity-20 group-hover:opacity-40 transition duration-1000"></div>
                    <div className="relative p-2 md:p-3 bg-rose-500 rounded-xl text-white shadow-md">
                      <Globe size={20} className="md:w-7 md:h-7" strokeWidth={2.5} />
                    </div>
                  </div>
                  <div className="flex flex-col">
                    <h2 className="text-base md:text-xl font-black uppercase tracking-tighter text-slate-800 dark:text-white leading-none">
                      SoloDiary
                    </h2>
                    <p className="hidden md:block text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] mt-1">
                      Experience the full version with enhanced performance.
                    </p>
                  </div>
                </div>

                {/* Right Side: Links */}
                <div className="flex items-center gap-2">
                  <button
                    onClick={openAndroidLink}
                    className="group flex items-center justify-center gap-2 bg-slate-900 dark:bg-white text-white dark:text-slate-900 p-2 md:px-4 md:py-2 rounded-xl font-bold shadow-lg hover:-translate-y-0.5 transition-all active:scale-95 text-[10px] uppercase tracking-widest"
                  >
                    <img
                      src={AndroidIcon}
                      className="w-4 h-4 md:w-5 md:h-5 brightness-0 invert dark:brightness-100 dark:invert-0"
                      alt="Android"
                    />
                    <span className="hidden md:inline">Android App</span>
                  </button>

                  <button
                    onClick={openExternalLink}
                    className="group flex items-center justify-center gap-2 bg-rose-600 text-white p-2 md:px-4 md:py-2 rounded-xl font-bold shadow-lg shadow-rose-500/20 hover:bg-rose-700 hover:-translate-y-0.5 transition-all active:scale-95 text-[10px] uppercase tracking-widest"
                  >
                    <span className="hidden md:inline">Visit</span>
                    <span>Website</span>
                    <ExternalLink size={14} className="group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                  </button>
                </div>
              </div>
            </div>

            {/* Backup Utility Section */}
            <div className="col-span-2 order-2 w-full bg-white dark:bg-slate-900 p-3 md:p-4 rounded-2xl border border-gray-200/60 dark:border-slate-700 shadow-xl shadow-gray-200/20 dark:shadow-none no-print">
              <div className="flex items-center justify-between gap-3">
                {/* Left Side: Text and Icon */}
                <div className="flex items-center gap-3">
                  <div className="p-2 md:p-2.5 bg-blue-600 rounded-xl text-white shadow-md shadow-blue-500/20">
                    <DatabaseBackup size={24} className="md:w-7 md:h-7" />
                  </div>
                  <div className="flex flex-col">
                    <h2 className="text-base md:text-lg font-black uppercase tracking-tighter text-slate-800 dark:text-white leading-tight">
                      Backup
                    </h2>
                    <p className="text-[9px] font-bold text-gray-500 dark:text-slate-400 uppercase tracking-widest leading-tight flex items-center gap-1.5">
                      <span className="h-1.5 w-1.5 bg-yellow-400 rounded-full animate-pulse shadow-[0_0_5px_rgba(250,204,21,0.5)]"></span>
                      JSON Storage &amp; Restoration
                    </p>
                  </div>
                </div>

                {/* Right Side: Buttons */}
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    className="group flex items-center justify-center gap-1.5 bg-emerald-600 text-white p-2 md:px-4 md:py-2 rounded-xl font-black shadow-sm hover:bg-emerald-700 hover:-translate-y-0.5 transition-all active:scale-95 text-[9px] uppercase tracking-widest whitespace-nowrap"
                  >
                    <Upload size={14} strokeWidth={2.5} />
                    <span className="hidden md:inline">Import</span>
                  </button>

                  <input type="file" ref={fileInputRef} onChange={handleImport} accept=".json" className="hidden" />

                  <button
                    onClick={handleExport}
                    className="group flex items-center justify-center gap-1.5 bg-indigo-600 text-white p-2 md:px-4 md:py-2 rounded-xl font-black shadow-sm hover:bg-indigo-700 hover:-translate-y-0.5 transition-all active:scale-95 text-[9px] uppercase tracking-widest whitespace-nowrap"
                  >
                    <Download size={14} strokeWidth={2.5} />
                    <span className="hidden md:inline">Export</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Export Utility Modal */}
            {showExportModal && (
              <div className="col-span-2 order-2 flex justify-center items-center">
                <div className="bg-white dark:bg-slate-900 w-full max-w-3xl rounded-[2.5rem] shadow-2xl flex flex-col max-h-[85vh] border border-white/20 overflow-hidden">
                  <div className="md:p-8 p-4 pl-6 pr-6 border-b border-gray-100 dark:border-white/10 flex justify-between items-center bg-gray-50/50 dark:bg-slate-800/50 shrink-0">
                    <div>
                      <h2 className="text-2xl font-black uppercase tracking-tighter text-gray-900 dark:text-white">
                        Export Portal
                      </h2>
                      <p className="text-[10px] font-bold opacity-50 uppercase tracking-[0.2em] text-gray-500 dark:text-slate-400">
                        Multi-Channel Data Sharing
                      </p>
                    </div>
                    <button
                      onClick={() => setShowExportModal(false)}
                      className="p-3 hover:bg-gray-100 dark:hover:bg-white/10 rounded-full transition-all"
                      title="Close"
                    >
                      <X size={28} className="text-gray-900 dark:text-white" />
                    </button>
                  </div>

                  <div className="md:p-6 p-4 overflow-y-auto bg-gray-100 dark:bg-black/40 font-mono text-[11px] dark:text-emerald-400 flex flex-col flex-1 min-h-0">
                    <div className="flex justify-between items-center pb-3 shrink-0">
                      <div className="flex items-center gap-2">
                        <Eye size={14} className="opacity-60" />
                        <span className="text-[10px] font-black uppercase opacity-60 tracking-widest">
                          Manifest Preview
                        </span>
                      </div>
                      <div className="flex gap-2">
                        <button
                          onClick={handleWebView}
                          className="flex items-center gap-2 px-4 py-1.5 rounded-full text-[10px] font-black uppercase bg-slate-200 dark:bg-slate-700 dark:text-white hover:opacity-80 transition-all"
                        >
                          <Globe size={12} /> Web View
                        </button>
                        <button
                          onClick={handleCopy}
                          className={`flex items-center gap-2 px-4 py-1.5 rounded-full text-[10px] font-black uppercase transition-all ${
                            copied
                              ? 'bg-emerald-500 text-white'
                              : 'bg-gray-200 dark:bg-slate-700 dark:text-white hover:bg-gray-300 dark:hover:bg-slate-600'
                          }`}
                        >
                          {copied ? <CheckCircle2 size={12} /> : <Copy size={12} />}
                          {copied ? 'Copied!' : <span className="hidden md:inline">Copy</span>}
                        </button>
                      </div>
                    </div>

                    {/* Scrollable Code Box */}
                    <div className="relative flex flex-col flex-1 min-h-0">
                      <div
                        ref={preContainerRef}
                        onScroll={handlePreScroll}
                        className={`overflow-y-auto bg-white/50 dark:bg-slate-950/80 rounded-xl border border-black/5 dark:border-white/10 p-3 md:p-4 transition-all duration-300 relative ${
                          isFullCodeVisible ? 'max-h-[380px] md:max-h-[440px]' : 'max-h-[220px] md:max-h-[260px]'
                        }`}
                      >
                        <pre className="whitespace-pre-wrap leading-relaxed select-all text-slate-800 dark:text-emerald-400 font-mono text-[11px] break-all">
                          {displayedExportCode}
                        </pre>

                        {isLoadingFullCode && (
                          <div className="my-4 p-4 bg-emerald-500/10 border border-emerald-500/30 rounded-xl flex items-center justify-center gap-3 text-emerald-600 dark:text-emerald-400 animate-pulse">
                            <Loader2 size={18} className="animate-spin text-emerald-500" />
                            <span className="text-xs font-black uppercase tracking-wider">
                              Loading remaining {exportDataLines.length - 30} database records...
                            </span>
                          </div>
                        )}

                        {!isFullCodeVisible && isLongExportData && !isLoadingFullCode && hasScrolledPre && (
                          <div className="sticky bottom-0 left-0 right-0 pt-6 pb-1 bg-gradient-to-t from-gray-200 dark:from-slate-950 via-gray-200/90 dark:via-slate-950/90 to-transparent flex flex-col items-center justify-center animate-in fade-in duration-200">
                            <button
                              type="button"
                              onClick={handleShowMoreCode}
                              className="group flex items-center gap-2 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-full text-xs font-black uppercase tracking-wider shadow-lg shadow-emerald-900/30 active:scale-95 transition-all cursor-pointer border border-emerald-400/30"
                            >
                              <ChevronDown size={15} className="group-hover:translate-y-0.5 transition-transform" />
                              <span>Show More ({exportDataLines.length - 30} remaining lines)</span>
                            </button>
                          </div>
                        )}
                      </div>

                      {!isFullCodeVisible && isLongExportData && !hasScrolledPre && (
                        <div className="text-center mt-2">
                          <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest bg-slate-200/60 dark:bg-slate-800/60 px-3 py-1 rounded-full">
                            ↓ Scroll code to reveal Show More
                          </span>
                        </div>
                      )}

                      {isFullCodeVisible && isLongExportData && (
                        <div className="flex justify-between items-center px-1 pt-2 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 shrink-0">
                          <span className="text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                            <CheckCircle2 size={12} /> All {exportDataLines.length} lines loaded
                          </span>
                          <button
                            type="button"
                            onClick={handleShowLessCode}
                            className="hover:text-slate-900 dark:hover:text-white flex items-center gap-1 transition-colors cursor-pointer"
                          >
                            <ChevronUp size={13} /> Show Less
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="md:p-8 p-5 border-t border-gray-100 dark:border-white/10 grid grid-cols-2 md:grid-cols-4 gap-3 bg-gray-50/50 dark:bg-slate-800/50 shrink-0">
                    <button
                      onClick={handleDownloadWithLoading}
                      disabled={!!exportLoadingButton}
                      className="px-6 py-4 bg-blue-600 text-white font-black rounded-2xl shadow-xl flex items-center justify-center gap-3 uppercase tracking-widest text-[11px] hover:scale-105 active:scale-95 transition-all disabled:opacity-70 disabled:cursor-not-allowed disabled:transform-none"
                    >
                      {exportLoadingButton === 'download' ? (
                        <>
                          <Loader2 size={20} className="animate-spin text-white" />
                          <span>Loading...</span>
                        </>
                      ) : (
                        <>
                          <Download size={20} />
                          <span>JSON</span>
                        </>
                      )}
                    </button>

                    <button
                      onClick={handleShareWithLoading}
                      disabled={!!exportLoadingButton}
                      className="px-6 py-4 bg-emerald-600 text-white font-black rounded-2xl shadow-xl flex items-center justify-center gap-3 uppercase tracking-widest text-[11px] hover:scale-105 active:scale-95 transition-all disabled:opacity-70 disabled:cursor-not-allowed disabled:transform-none"
                    >
                      {exportLoadingButton === 'share' ? (
                        <>
                          <Loader2 size={20} className="animate-spin text-white" />
                          <span>Loading...</span>
                        </>
                      ) : (
                        <>
                          <Share2 size={20} />
                          <span>Share</span>
                        </>
                      )}
                    </button>

                    <button
                      onClick={handleGmailShareWithLoading}
                      disabled={!!exportLoadingButton}
                      className="px-6 py-4 bg-red-600 text-white font-black rounded-2xl shadow-xl flex items-center justify-center gap-3 uppercase tracking-widest text-[11px] hover:scale-105 active:scale-95 transition-all disabled:opacity-70 disabled:cursor-not-allowed disabled:transform-none"
                    >
                      {exportLoadingButton === 'gmail' ? (
                        <>
                          <Loader2 size={20} className="animate-spin text-white" />
                          <span>Loading...</span>
                        </>
                      ) : (
                        <>
                          <Mail size={20} />
                          <span>Gmail</span>
                        </>
                      )}
                    </button>

                    <button
                      onClick={handleCloseWithLoading}
                      disabled={!!exportLoadingButton}
                      className="px-6 py-4 bg-gray-400 dark:bg-slate-700 text-white font-black rounded-2xl shadow-xl flex items-center justify-center gap-3 uppercase tracking-widest text-[11px] hover:opacity-80 active:scale-95 transition-all disabled:opacity-70 disabled:cursor-not-allowed disabled:transform-none"
                    >
                      {exportLoadingButton === 'close' ? (
                        <>
                          <Loader2 size={20} className="animate-spin text-white" />
                          <span>Closing...</span>
                        </>
                      ) : (
                        <>
                          <X size={20} />
                          <span>Close</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Full-Screen JSON Web View */}
            {showJsonWebView && (
              <div className="fixed inset-0 z-[200] bg-slate-950 flex flex-col animate-in fade-in duration-200">
                <div className="p-4 px-6 bg-slate-900 border-b border-slate-800 flex justify-between items-center shrink-0">
                  <div className="flex items-center gap-3">
                    <span className="bg-blue-600 text-white text-[10px] font-black uppercase px-2.5 py-1 rounded-md tracking-wider">
                      JSON
                    </span>
                    <div>
                      <h2 className="text-sm font-bold text-white uppercase tracking-tight">
                        SoloDiary Export • {userName}
                      </h2>
                      <p className="text-[10px] text-slate-400 font-mono">
                        {new Date().toLocaleDateString()} • {exportData.length} chars
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => setShowJsonWebView(false)}
                    className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-xl transition-colors"
                    title="Close"
                  >
                    <X size={22} />
                  </button>
                </div>

                <div className="flex-1 overflow-auto p-4 md:p-6 bg-slate-950">
                  <pre className="p-4 md:p-6 bg-slate-900/90 text-sky-400 font-mono text-xs md:text-sm leading-relaxed rounded-2xl border border-slate-800/80 shadow-2xl whitespace-pre-wrap break-all select-all">
                    {exportData}
                  </pre>
                </div>

                <div className="p-4 px-6 bg-slate-900/95 backdrop-blur border-t border-slate-800 flex items-center justify-center gap-4 shrink-0">
                  <button
                    onClick={handleNativeOrWebShare}
                    className="flex-1 max-w-xs py-3.5 px-6 bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-white font-black text-xs uppercase tracking-wider rounded-xl shadow-lg shadow-emerald-900/30 flex items-center justify-center gap-2.5 transition-all"
                  >
                    <Share2 size={16} />
                    <span>Share</span>
                  </button>
                  <button
                    onClick={() => setShowJsonWebView(false)}
                    className="flex-1 max-w-xs py-3.5 px-6 bg-slate-700 hover:bg-slate-600 active:scale-95 text-white font-black text-xs uppercase tracking-wider rounded-xl shadow-lg flex items-center justify-center gap-2.5 transition-all"
                  >
                    <X size={16} />
                    <span>Close</span>
                  </button>
                </div>
              </div>
            )}
          </>
        )}

        {/* Extracted Monthly Report Generator */}
        <MonthlyReportGenerator
          userName={userName}
          entries={entries}
          goals={goals}
          isDesktop={isMonthlyDesktop}
          onDesktopChange={setIsMonthlyDesktop}
          isPreviewOpen={inlinePreview === 'monthly'}
          onPreviewToggle={() => {
            setActiveReport('monthly');
            setInlinePreview(prev => (prev === 'monthly' ? null : 'monthly'));
          }}
          isActiveReport={activeReport === 'monthly'}
          onActivateReport={() => setActiveReport('monthly')}
          hideControls={isAnnualDesktop}
        />

        {/* Extracted Annual Report Generator */}
        <AnnuallyReportGenerator
          userName={userName}
          entries={entries}
          goals={goals}
          isDesktop={isAnnualDesktop}
          onDesktopChange={setIsAnnualDesktop}
          isPreviewOpen={inlinePreview === 'annual'}
          onPreviewToggle={() => {
            setActiveReport('annual');
            setInlinePreview(prev => (prev === 'annual' ? null : 'annual'));
          }}
          isActiveReport={activeReport === 'annual'}
          onActivateReport={() => setActiveReport('annual')}
          hideControls={isMonthlyDesktop}
        />
      </div>
    </>
  );
};

export default StatsView;
