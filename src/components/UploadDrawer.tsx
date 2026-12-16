import React, { useEffect, useRef, useState } from 'react';
import JSZip from 'jszip';
import { CloudUpload, FileText, FolderOpen, X } from 'lucide-react';

interface UploadDrawerProps {
  open: boolean;
  onClose: () => void;
  onImportTexts: (files: { name: string; content: string }[]) => void;
}

interface LoadedItem {
  name: string;
  content: string;
  isZip?: boolean;
  base64?: string;
}

export const UploadDrawer: React.FC<UploadDrawerProps> = ({
  open,
  onClose,
  onImportTexts,
}) => {
  const [dragging, setDragging] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) {
      setDragging(false);
      setStatusMsg(null);
      return;
    }

    const handlePaste = (e: ClipboardEvent) => {
      const text = e.clipboardData?.getData('text');
      if (text && text.includes('Poker Hand #')) {
        onImportTexts([{ name: 'Pasted Hand History', content: text }]);
        onClose();
      }
    };
    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [open, onImportTexts, onClose]);

  if (!open) return null;

  const extractLoadedItems = async (items: LoadedItem[]) => {
    const out: { name: string; content: string }[] = [];
    for (const f of items) {
      if (f.isZip && f.base64) {
        const zip = await JSZip.loadAsync(f.base64, { base64: true });
        for (const [entryName, entry] of Object.entries(zip.files)) {
          if (!entry.dir && entryName.toLowerCase().endsWith('.txt')) {
            out.push({ name: entryName, content: await entry.async('string') });
          }
        }
      } else if (f.content) {
        out.push({ name: f.name, content: f.content });
      }
    }
    return out;
  };

  const handleFileList = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;

    const api = (window as unknown as {
      electronAPI?: {
        getPathForFile?: (file: File) => string;
        readDroppedPaths?: (paths: string[]) => Promise<LoadedItem[]>;
      };
    }).electronAPI;

    if (api?.getPathForFile && api?.readDroppedPaths) {
      const paths: string[] = [];
      for (let i = 0; i < fileList.length; i++) {
        const p = api.getPathForFile(fileList[i]);
        if (p) paths.push(p);
      }
      if (paths.length > 0) {
        const items = await api.readDroppedPaths(paths);
        const loaded = await extractLoadedItems(items);
        if (loaded.length > 0) {
          onImportTexts(loaded);
          onClose();
          return;
        }
        setStatusMsg('No .txt or .zip hand history files found.');
        return;
      }
    }

    // Browser fallback
    const loaded: { name: string; content: string }[] = [];
    for (let i = 0; i < fileList.length; i++) {
      const f = fileList[i];
      const lower = f.name.toLowerCase();
      if (lower.endsWith('.txt')) {
        loaded.push({ name: f.name, content: await f.text() });
      } else if (lower.endsWith('.zip')) {
        const buf = await f.arrayBuffer();
        const zip = await JSZip.loadAsync(buf);
        for (const [entryName, entry] of Object.entries(zip.files)) {
          if (!entry.dir && entryName.toLowerCase().endsWith('.txt')) {
            loaded.push({ name: entryName, content: await entry.async('string') });
          }
        }
      }
    }
    if (loaded.length > 0) {
      onImportTexts(loaded);
      onClose();
    } else {
      setStatusMsg('No .txt or .zip hand history files found.');
    }
  };

  const handlePickFile = async () => {
    const api = (window as unknown as {
      electronAPI?: { openHandFiles?: () => Promise<LoadedItem[]> };
    }).electronAPI;
    if (api?.openHandFiles) {
      const items = await api.openHandFiles();
      const loaded = await extractLoadedItems(items);
      if (loaded.length > 0) {
        onImportTexts(loaded);
        onClose();
      }
    } else {
      fileInputRef.current?.click();
    }
  };

  const handlePickFolder = async () => {
    const api = (window as unknown as {
      electronAPI?: { openHandFolder?: () => Promise<LoadedItem[]> };
    }).electronAPI;
    if (api?.openHandFolder) {
      const items = await api.openHandFolder();
      const loaded = await extractLoadedItems(items);
      if (loaded.length > 0) {
        onImportTexts(loaded);
        onClose();
      } else if (items.length === 0) {
        setStatusMsg('No .txt or .zip files found in selected folder.');
      }
    } else {
      folderInputRef.current?.click();
    }
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(0, 0, 0, 0.45)',
        zIndex: 60,
        display: 'flex',
        justifyContent: 'flex-end',
      }}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        onDragEnter={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setDragging(true);
        }}
        onDragOver={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setDragging(true);
        }}
        onDragLeave={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setDragging(false);
        }}
        onDrop={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setDragging(false);
          handleFileList(e.dataTransfer.files);
        }}
        style={{
          width: 340,
          maxWidth: '90vw',
          height: '100%',
          backgroundColor: dragging ? '#151c19' : '#14161c',
          borderLeft: `1px solid ${dragging ? '#22c55e' : '#262a35'}`,
          display: 'flex',
          flexDirection: 'column',
          position: 'relative',
          boxShadow: '-12px 0 36px rgba(0, 0, 0, 0.65)',
          transition: 'background-color 0.15s, border-color 0.15s',
        }}
      >
        {/* Close button */}
        <button
          onClick={onClose}
          style={{
            position: 'absolute',
            top: 14,
            right: 14,
            background: 'transparent',
            border: 'none',
            color: '#9ca3af',
            cursor: 'pointer',
            padding: 4,
          }}
          title="Close"
        >
          <X size={18} />
        </button>

        {/* Center content matching GTO Wizard drawer */}
        <div
          style={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '24px 32px',
            textAlign: 'center',
            gap: 14,
          }}
        >
          <div
            style={{
              width: 72,
              height: 72,
              borderRadius: '50%',
              backgroundColor: dragging ? 'rgba(34, 197, 94, 0.16)' : 'rgba(255, 255, 255, 0.03)',
              border: `1px solid ${dragging ? '#22c55e' : '#262a35'}`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              marginBottom: 4,
            }}
          >
            <CloudUpload size={36} color={dragging ? '#22c55e' : '#4ade80'} />
          </div>

          <div style={{ fontSize: 16, fontWeight: 700, color: '#f3f4f6', lineHeight: 1.35 }}>
            Drag & Drop or Paste
            <br />
            Your Hand History
          </div>

          <div style={{ fontSize: 11, color: '#6b7280', marginTop: -4 }}>
            Supports `.txt`, `.zip`, or an entire folder
          </div>

          <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 10, marginTop: 8 }}>
            <button onClick={handlePickFile} style={drawerBtnStyle}>
              <FileText size={15} color="#9ca3af" />
              Pick a File
            </button>
            <button onClick={handlePickFolder} style={drawerBtnStyle}>
              <FolderOpen size={15} color="#9ca3af" />
              Pick a Folder
            </button>
          </div>

          {statusMsg && (
            <div style={{ fontSize: 11, color: '#f87171', marginTop: 6 }}>{statusMsg}</div>
          )}

          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept=".txt,.zip"
            style={{ display: 'none' }}
            onChange={(e) => handleFileList(e.target.files)}
          />
          <input
            ref={folderInputRef}
            type="file"
            // @ts-expect-error webkitdirectory is supported in Chromium
            webkitdirectory=""
            multiple
            style={{ display: 'none' }}
            onChange={(e) => handleFileList(e.target.files)}
          />
        </div>
      </div>
    </div>
  );
};

const drawerBtnStyle: React.CSSProperties = {
  width: '100%',
  backgroundColor: '#1b1e27',
  border: '1px solid #2c313f',
  color: '#e5e7eb',
  borderRadius: 8,
  padding: '10px 14px',
  fontSize: 13,
  fontWeight: 600,
  cursor: 'pointer',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: 8,
};
