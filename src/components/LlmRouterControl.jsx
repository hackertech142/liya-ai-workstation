import React, { useState } from 'react';
import { Network, ExternalLink, RotateCw } from 'lucide-react';

const getRouterBaseUrl = () => {
    const raw = import.meta.env.VITE_LLM_ROUTER_URL || 'http://localhost:3001';
    return raw.replace(/\/+$/, '').replace(/\/v1$/i, '');
};

const LlmRouterControl = () => {
    const routerUrl = getRouterBaseUrl();
    const [reloadKey, setReloadKey] = useState(0);

    return (
        <div className="p-4 md:p-6 h-full flex flex-col w-full bg-[#f9f9f9]">
            {/* Header bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4 pb-3 border-b border-gray-200">
                <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-sm">
                        <Network size={16} />
                    </div>
                    <div>
                        <h2 className="text-lg font-bold text-slate-900 tracking-tight uppercase">LLM Router</h2>
                        <p className="text-[11px] text-gray-500 font-mono">{routerUrl}</p>
                    </div>
                </div>

                <div className="flex items-center gap-2">
                    <button
                        type="button"
                        onClick={() => setReloadKey((k) => k + 1)}
                        className="bg-white hover:bg-gray-100 text-slate-700 border border-gray-200 px-3 py-2 rounded-xl font-bold text-xs flex items-center gap-1.5 transition-all"
                    >
                        <RotateCw size={14} />
                        Reload
                    </button>
                    <a
                        href={routerUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-xl font-bold text-xs flex items-center gap-1.5 shadow-sm transition-all"
                    >
                        <ExternalLink size={14} />
                        Open in New Tab
                    </a>
                </div>
            </div>

            {/* Embedded LLM Router Dashboard */}
            <div className="flex-1 min-h-0 bg-white border border-gray-200 rounded-2xl overflow-hidden shadow-sm">
                <iframe
                    key={reloadKey}
                    src={routerUrl}
                    title="LLM Router Dashboard"
                    className="w-full h-full border-0"
                />
            </div>
        </div>
    );
};

export default LlmRouterControl;
