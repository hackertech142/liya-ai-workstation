import React, { useState } from 'react';
import { Monitor, Layout, X, AlertCircle, Loader2 } from 'lucide-react';

/**
 * Captures a single crisp frame from a browser-selected Screen, Window, or Tab
 * via getDisplayMedia and immediately stops the stream afterwards.
 */
export async function captureDisplayFrame() {
    if (!navigator.mediaDevices || typeof navigator.mediaDevices.getDisplayMedia !== 'function') {
        throw new Error('Screen sharing is not supported in this browser.');
    }

    let stream = null;
    let video = null;

    try {
        stream = await navigator.mediaDevices.getDisplayMedia({
            video: { cursor: 'always' },
            audio: false
        });

        video = document.createElement('video');
        video.muted = true;
        video.playsInline = true;
        video.srcObject = stream;

        await new Promise((resolve, reject) => {
            const timeout = setTimeout(() => reject(new Error('Timed out waiting for screen video stream.')), 8000);
            video.onloadedmetadata = () => {
                clearTimeout(timeout);
                resolve();
            };
            video.onerror = () => {
                clearTimeout(timeout);
                reject(new Error('Failed to load screen video stream.'));
            };
        });

        await video.play();
        // Give the compositor one frame to render before reading pixels
        await new Promise((resolve) => setTimeout(resolve, 150));

        const srcWidth = video.videoWidth || 1280;
        const srcHeight = video.videoHeight || 720;
        const maxWidth = 1920;
        const scale = srcWidth > maxWidth ? maxWidth / srcWidth : 1;

        const canvas = document.createElement('canvas');
        canvas.width = Math.round(srcWidth * scale);
        canvas.height = Math.round(srcHeight * scale);

        const ctx = canvas.getContext('2d');
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

        return canvas.toDataURL('image/jpeg', 0.9);
    } finally {
        if (video) {
            video.pause();
            video.srcObject = null;
        }
        if (stream) {
            stream.getTracks().forEach((track) => track.stop());
        }
    }
}

const ScreenPickerModal = ({ isOpen, onCaptureDisplay, onCaptureApp, onCancel }) => {
    const [busyMode, setBusyMode] = useState(null);
    const [errorMsg, setErrorMsg] = useState('');

    if (!isOpen) return null;

    const handleShareScreen = async () => {
        setErrorMsg('');
        setBusyMode('screen');
        try {
            const dataUrl = await captureDisplayFrame();
            onCaptureDisplay(dataUrl);
        } catch (err) {
            // User closed the native picker or denied permission — keep modal open for retry or fallback
            setErrorMsg(
                err?.name === 'NotAllowedError'
                    ? 'Screen selection was cancelled or blocked. You can try again or capture LIYA UI instead.'
                    : (err?.message || 'Could not capture screen.')
            );
        } finally {
            setBusyMode(null);
        }
    };

    const handleCaptureApp = async () => {
        setErrorMsg('');
        setBusyMode('app');
        try {
            await onCaptureApp();
        } catch (err) {
            setErrorMsg(err?.message || 'Could not capture LIYA UI.');
        } finally {
            setBusyMode(null);
        }
    };

    return (
        <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
            <div className="bg-white border border-gray-200 rounded-3xl shadow-2xl max-w-md w-full p-6 relative animate-in fade-in zoom-in-95 duration-150">
                <button
                    type="button"
                    onClick={onCancel}
                    disabled={!!busyMode}
                    className="absolute top-4 right-4 p-2 bg-gray-100 hover:bg-gray-200 text-gray-600 rounded-full transition-colors disabled:opacity-50"
                >
                    <X size={16} />
                </button>

                <div className="mb-5">
                    <h3 className="text-lg font-bold text-slate-900">Select Screen to Share</h3>
                    <p className="text-xs text-gray-500 mt-1">
                        Choose which screen, app window, or browser tab LIYA should analyze.
                    </p>
                </div>

                {errorMsg && (
                    <div className="mb-4 p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs flex items-start gap-2">
                        <AlertCircle size={15} className="shrink-0 mt-0.5" />
                        <span>{errorMsg}</span>
                    </div>
                )}

                <div className="space-y-3">
                    <button
                        type="button"
                        onClick={handleShareScreen}
                        disabled={!!busyMode}
                        className="w-full flex items-center gap-3 p-4 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white text-left shadow-sm transition-all disabled:opacity-60"
                    >
                        <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                            {busyMode === 'screen' ? <Loader2 size={20} className="animate-spin" /> : <Monitor size={20} />}
                        </div>
                        <div>
                            <div className="text-sm font-bold">Share Screen / Window / Tab</div>
                            <div className="text-[11px] text-indigo-100">Pick any monitor, VS Code, browser tab, or app</div>
                        </div>
                    </button>

                    <button
                        type="button"
                        onClick={handleCaptureApp}
                        disabled={!!busyMode}
                        className="w-full flex items-center gap-3 p-4 rounded-2xl bg-gray-50 hover:bg-gray-100 border border-gray-200 text-slate-800 text-left transition-all disabled:opacity-60"
                    >
                        <div className="w-10 h-10 rounded-xl bg-gray-200/70 text-slate-700 flex items-center justify-center shrink-0">
                            {busyMode === 'app' ? <Loader2 size={20} className="animate-spin" /> : <Layout size={20} />}
                        </div>
                        <div>
                            <div className="text-sm font-bold">Capture LIYA App Only</div>
                            <div className="text-[11px] text-gray-500">Instant snapshot of LIYA workspace without popup</div>
                        </div>
                    </button>
                </div>

                <div className="mt-4 flex justify-end">
                    <button
                        type="button"
                        onClick={onCancel}
                        disabled={!!busyMode}
                        className="px-4 py-2 text-xs font-semibold text-gray-500 hover:text-gray-800 transition-colors disabled:opacity-50"
                    >
                        Cancel
                    </button>
                </div>
            </div>
        </div>
    );
};

export default ScreenPickerModal;
