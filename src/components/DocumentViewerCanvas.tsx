import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  Box,
  FileText,
  Maximize2,
  RotateCw,
  Square,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { DocumentViewer3D } from './DocumentViewer3D';

interface DocumentViewerCanvasProps {
  fileName: string;
  mimeType: string;
  previewDataUrl: string;
}

export const DocumentViewerCanvas: React.FC<DocumentViewerCanvasProps> = ({
  fileName,
  mimeType,
  previewDataUrl,
}) => {
  const [viewMode, setViewMode] = useState<'2d' | '3d'>('2d');
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [imageError, setImageError] = useState(false);

  const isPdf = mimeType === 'application/pdf';

  const handleZoomOut = () =>
    setZoom((z) => Math.max(0.5, Number((z - 0.25).toFixed(2))));
  const handleZoomIn = () =>
    setZoom((z) => Math.min(2.5, Number((z + 0.25).toFixed(2))));
  const handleReset = () => {
    setZoom(1);
    setRotation(0);
  };
  const handleRotate = () => setRotation((r) => (r + 90) % 360);

  return (
    <div className="flex flex-col h-full bg-slate-100 dark:bg-[#060911] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden transition-colors">
      {/* Viewer Toolbar */}
      <div className="bg-white dark:bg-[#0F1623] border-b border-slate-200 dark:border-slate-800 px-3 py-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <FileText className="w-4 h-4 text-cyan-600 dark:text-cyan-400 shrink-0" />
          <span className="text-xs font-medium text-slate-700 dark:text-slate-200 truncate">
            {fileName}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {/* 2D Flat / 3D Desk Mode Toggle */}
          <div className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-[#070B14] border border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setViewMode('2d')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                viewMode === '2d'
                  ? 'bg-white dark:bg-indigo-600 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <Square className="w-3 h-3" />
              <span>2D Flat</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('3d')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                viewMode === '3d'
                  ? 'bg-white dark:bg-indigo-600 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <Box className="w-3 h-3 text-cyan-500 dark:text-cyan-300" />
              <span>3D Desk</span>
            </button>
          </div>

          {viewMode === '2d' && !isPdf && previewDataUrl && !imageError && (
            <div className="flex items-center gap-1 shrink-0">
              <motion.button
                type="button"
                whileTap={{ scale: 0.9 }}
                onClick={handleZoomOut}
                disabled={zoom <= 0.5}
                aria-label="Zoom out"
                title="Zoom out"
                className="p-1.5 rounded-md text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40"
              >
                <ZoomOut className="w-4 h-4" />
              </motion.button>
              <span className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300 w-11 text-center">
                {Math.round(zoom * 100)}%
              </span>
              <motion.button
                type="button"
                whileTap={{ scale: 0.9 }}
                onClick={handleZoomIn}
                disabled={zoom >= 2.5}
                aria-label="Zoom in"
                title="Zoom in"
                className="p-1.5 rounded-md text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40"
              >
                <ZoomIn className="w-4 h-4" />
              </motion.button>
              <motion.button
                type="button"
                whileTap={{ scale: 0.9 }}
                onClick={handleRotate}
                aria-label="Rotate 90 degrees"
                title="Rotate 90°"
                className="p-1.5 rounded-md text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <RotateCw className="w-4 h-4" />
              </motion.button>
              <motion.button
                type="button"
                whileTap={{ scale: 0.9 }}
                onClick={handleReset}
                aria-label="Reset view"
                title="Fit / Reset"
                className="p-1.5 rounded-md text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <Maximize2 className="w-4 h-4" />
              </motion.button>
            </div>
          )}
        </div>
      </div>

      {/* Document Viewport */}
      {viewMode === '3d' ? (
        <div className="flex-1 min-h-[460px] lg:min-h-[600px]">
          <DocumentViewer3D
            fileName={fileName}
            mimeType={mimeType}
            previewDataUrl={previewDataUrl}
          />
        </div>
      ) : (
        <div className="flex-1 overflow-auto p-4 flex items-start justify-center min-h-[420px] lg:min-h-[600px]">
          {!previewDataUrl ? (
            <div className="my-auto text-center max-w-xs space-y-2 text-slate-500 dark:text-slate-400">
              <FileText className="w-10 h-10 text-slate-300 dark:text-slate-700 mx-auto" />
              <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                Preview stripped from cache
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Structured fields remain saved in local storage. Re-upload the original document to inspect it side-by-side.
              </p>
            </div>
          ) : isPdf ? (
            <iframe
              src={previewDataUrl}
              title={fileName}
              className="w-full h-full min-h-[560px] bg-white rounded-lg border border-slate-200 dark:border-slate-700"
            />
          ) : imageError ? (
            <div className="my-auto text-center space-y-2 text-slate-500 dark:text-slate-400">
              <FileText className="w-10 h-10 text-slate-300 dark:text-slate-700 mx-auto" />
              <p className="text-sm text-slate-700 dark:text-slate-200 font-medium">
                Unable to render image preview
              </p>
            </div>
          ) : (
            <div className="inline-block transition-transform duration-150 origin-top">
              <img
                src={previewDataUrl}
                alt={fileName}
                referrerPolicy="no-referrer"
                onError={() => setImageError(true)}
                style={{
                  transform: `scale(${zoom}) rotate(${rotation}deg)`,
                }}
                className="max-w-full h-auto rounded-lg border border-slate-200 dark:border-slate-700 bg-white shadow-sm transition-transform duration-150"
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
};
