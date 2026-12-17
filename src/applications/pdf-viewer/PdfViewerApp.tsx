import React, { useRef, useState } from 'react';
import { FileText, Upload } from 'lucide-react';

export const PdfViewerApp: React.FC<{ launchPayload?: Record<string, unknown> }> = () => {
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string>('No PDF loaded');
  const inputRef = useRef<HTMLInputElement | null>(null);

  const handleLocalPdf = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (pdfUrl) URL.revokeObjectURL(pdfUrl);
    const nextUrl = URL.createObjectURL(file);
    setPdfUrl(nextUrl);
    setFileName(file.name);
  };

  return (
    <div className="h-full flex flex-col bg-white dark:bg-slate-950 text-xs">
      <div className="px-3 py-2 flex items-center justify-between border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900">
        <div className="flex items-center gap-2 font-medium">
          <FileText className="w-4 h-4 text-rose-500" />
          <span className="truncate">{fileName}</span>
        </div>
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="inline-flex items-center gap-1.5 px-3 py-1 rounded bg-sky-600 text-white font-medium hover:bg-sky-700"
        >
          <Upload className="w-3.5 h-3.5" /> Open Local PDF
        </button>
        <input ref={inputRef} type="file" accept="application/pdf" onChange={handleLocalPdf} className="hidden" />
      </div>

      {pdfUrl ? (
        <iframe src={pdfUrl} title={fileName} className="flex-1 w-full border-0" />
      ) : (
        <div className="flex-1 flex flex-col items-center justify-center p-6 text-center text-slate-500 space-y-3">
          <FileText className="w-10 h-10 opacity-40" />
          <div className="max-w-sm">
            Open any PDF document from your device to inspect it inside Nimbus OS without uploading it to external servers.
          </div>
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="px-3 py-1.5 rounded-md border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            Select PDF File
          </button>
        </div>
      )}
    </div>
  );
};
