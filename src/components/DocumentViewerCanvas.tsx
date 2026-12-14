import React, { useState } from 'react';
import {
  FileText,
  Maximize2,
  RotateCw,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';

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
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [imageError, setImageError] = useState(false);

  const isPdf = mimeType === 'application/pdf';

  const handleZoomOut = () => setZoom((z) => Math.max(0.5, Number((z - 0.25).toFixed(2))));
  const handleZoomIn = () => setZoom((z) => Math.min(2.5, Number((z + 0.25).toFixed(2))));
  const handleReset = () => {
    setZoom(1);
    setRotation(0);
  };
  const handleRotate = () => setRotation((r) => (r + 90) % 360);

  return (
    <div className="flex flex-col h-full bg-slate-100 border border-slate-200 rounded-xl overflow-hidden">
      {/* Viewer Toolbar */}
      <div className="bg-white border-b border-slate-200 px-3 py-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <FileText className="w-4 h-4 text-slate-500 shrink-0" />
          <span className="text-xs font-medium text-slate-700 truncate">
            {fileName}
          </span>
        </div>

        {!isPdf && previewDataUrl && !imageError && (
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={handleZoomOut}
              disabled={zoom <= 0.5}
              aria-label="Zoom out"
              title="Zoom out"
              className="p-1.5 rounded-md text-slate-600 hover:text-slate-900 hover:bg-slate-100 disabled:opacity-40"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <span className="text-xs font-mono tabular-nums text-slate-600 w-11 text-center">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={handleZoomIn}
              disabled={zoom >= 2.5}
              aria-label="Zoom in"
              title="Zoom in"
              className="p-1.5 rounded-md text-slate-600 hover:text-slate-900 hover:bg-slate-100 disabled:opacity-40"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleRotate}
              aria-label="Rotate 90 degrees"
              title="Rotate 90°"
              className="p-1.5 rounded-md text-slate-600 hover:text-slate-900 hover:bg-slate-100"
            >
              <RotateCw className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleReset}
              aria-label="Reset view"
              title="Fit / Reset"
              className="p-1.5 rounded-md text-slate-600 hover:text-slate-900 hover:bg-slate-100"
            >
              <Maximize2 className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      {/* Document Viewport */}
      <div className="flex-1 overflow-auto p-4 flex items-start justify-center min-h-[420px] lg:min-h-[600px]">
        {!previewDataUrl ? (
          <div className="my-auto text-center max-w-xs space-y-2 text-slate-500">
            <FileText className="w-10 h-10 text-slate-300 mx-auto" />
            <p className="text-sm font-medium text-slate-700">
              Preview stripped from cache
            </p>
            <p className="text-xs text-slate-500">
              Structured fields remain saved in local storage. Re-upload the original document to inspect it side-by-side.
            </p>
          </div>
        ) : isPdf ? (
          <iframe
            src={previewDataUrl}
            title={fileName}
            className="w-full h-full min-h-[560px] bg-white rounded-lg border border-slate-200"
          />
        ) : imageError ? (
          <div className="my-auto text-center space-y-2 text-slate-500">
            <FileText className="w-10 h-10 text-slate-300 mx-auto" />
            <p className="text-sm text-slate-700 font-medium">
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
              className="max-w-full h-auto rounded-lg border border-slate-200 bg-white shadow-sm transition-transform duration-150"
            />
          </div>
        )}
      </div>
    </div>
  );
};
